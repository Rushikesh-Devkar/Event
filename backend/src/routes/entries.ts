import { Router, Response } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { Event, EventMember, MEMBER_POSITIONS, ROLES, User } from '../models';
import { Entry } from '../models/entry';
import { requireAuth } from '../middleware/auth';
import { MEMBER_PERMISSIONS, PERMISSIONS, isEventAdmin, isEventManager, requirePermission } from '../middleware/permission';
import { AppError } from '../utils/http';
import { assertBeforeDeadline } from '../utils/eventDeadline';

const router = Router({ mergeParams: true });
router.use(requireAuth);
const can = (res: Response, p: string) => (res.locals.permissions as string[] | undefined ?? PERMISSIONS[res.locals.role as keyof typeof PERMISSIONS]).some(x => x === '*' || x === p);
const open = (res: Response) => {
  if (['completed', 'archived'].includes(res.locals.event.status)) throw new AppError(409, 'CLOSED', 'Event is closed');
};
const amount = z.number().int().positive().max(1e12);
const mode = z.enum(['cash', 'upi', 'bank', 'cheque']);
const expenseImage = z.string().max(1_400_000).default('').refine(
  value => !value || /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/i.test(value),
  'Upload a PNG, JPEG, or WebP image',
);
const nextReceipt = async (eventId: unknown) =>
  (await Event.collection.findOneAndUpdate({ _id: eventId as any }, { $inc: { receiptSeq: 1 } }, { returnDocument: 'after' }))!.receiptSeq;

// Collectors see only their own entries; totals need finance:view.
router.get('/entries', requirePermission('event:view'), async (_req, res) => {
  const all = can(res, 'finance:view') || can(res, 'report:view');
  if (!all && !can(res, 'income:add') && !can(res, 'expense:add') && !can(res, 'receipt:generate') && !can(res, 'expense:approve')) throw new AppError(403, 'FORBIDDEN', 'Not allowed');
  const filters = all ? {} : can(res, 'expense:approve') ? { $or: [{ kind: 'expense' }, { kind: 'income', createdBy: res.locals.userId }] } : { createdBy: res.locals.userId };
  const entries = await Entry.find({ eventId: res.locals.event._id, ...filters }).sort({ createdAt: -1 }).lean();
  const recipientUsers = await User.find({ _id: { $in: [...new Set(entries.map(entry => entry.createdBy.toString()))] } }).select('name mobile').lean();
  const recipientById = new Map(recipientUsers.map(user => [user._id.toString(), { name: user.name, mobile: user.mobile }]));
  const entriesWithPermissions = entries.map(entry => ({
    ...entry,
    canEdit: can(res, 'finance:view') || (entry.kind === 'expense' && can(res, 'expense:approve')) || entry.createdBy.toString() === res.locals.userId,
    receivedBy: can(res, 'receipt:generate') ? recipientById.get(entry.createdBy.toString()) ?? null : null,
  }));
  let summary = null;
  if (all) {
    const s = { income: 0, expense: 0, receivable: 0, payable: 0 };
    for (const e of entries) if (!e.cancelReason) {
      const paid = e.payments.reduce((n, p) => n + p.amount, 0);
      s[e.kind] += paid;
      s[e.kind === 'income' ? 'receivable' : 'payable'] += e.amount - paid;
    }
    summary = { ...s, opening: res.locals.event.openingBalance, balance: res.locals.event.openingBalance + s.income - s.expense };
  }
  res.json({ success: true, data: { entries: entriesWithPermissions, summary } });
});

router.post('/entries', requirePermission('event:view'), async (req, res) => {
  open(res);
  const b = z.object({ kind: z.enum(['income', 'expense']), party: z.string().trim().min(1).max(120), phone: z.string().max(15).optional(),
    category: z.string().max(60).optional(), address: z.string().max(240).optional(), description: z.string().max(500).optional(),
    referenceNo: z.string().max(80).optional(), entryDate: z.coerce.date().optional(), receiptImageDataUrl: expenseImage,
    purchaseImageDataUrl: expenseImage, amount, paid: z.number().int().min(0), mode, requestKey: z.string().uuid() })
    .superRefine((entry, context) => {
      if (entry.kind === 'expense' && entry.amount > 50_000 && !entry.receiptImageDataUrl) {
        context.addIssue({ code: 'custom', path: ['receiptImageDataUrl'], message: 'A receipt is required for expenses over ₹500' });
      }
      if (entry.kind === 'income' && (entry.receiptImageDataUrl || entry.purchaseImageDataUrl)) {
        context.addIssue({ code: 'custom', path: ['receiptImageDataUrl'], message: 'Expense images are only allowed for expense entries' });
      }
    })
    .refine(x => x.paid <= x.amount, { message: 'Paid exceeds total', path: ['paid'] }).parse(req.body);
  if (!can(res, `${b.kind}:add`)) throw new AppError(403, 'FORBIDDEN', 'Not allowed');
  const { paid, mode: m, ...data } = b;
  const eventId = res.locals.event._id, userId = res.locals.userId;
  let entry = await Entry.create({ ...data, eventId, createdBy: userId, payments: paid ? [{ amount: paid, mode: m, by: userId, ...(data.entryDate && { date: data.entryDate }) }] : [] });
  if (entry.kind === 'income' && paid) { entry.receiptNo = await nextReceipt(eventId); await entry.save(); }
  res.status(201).json({ success: true, data: entry });
});

async function find(res: Response, id: unknown, allowApprover = false) {
  const e = typeof id === 'string' && isValidObjectId(id) ? await Entry.findOne({ _id: id, eventId: res.locals.event._id }) : null;
  if (!e || (!can(res, 'finance:view') && !(allowApprover && can(res, 'expense:approve')) && e.createdBy.toString() !== res.locals.userId)) throw new AppError(404, 'NOT_FOUND', 'Entry not found');
  return e;
}

router.post('/entries/:id/pay', requirePermission('event:view'), async (req, res) => {
  open(res);
  const b = z.object({ amount, mode }).parse(req.body);
  const e = await find(res, req.params.id);
  if (!can(res, `${e.kind}:add`)) throw new AppError(403, 'FORBIDDEN', 'Not allowed');
  // Atomic guard: two simultaneous payments cannot exceed the total.
  const done = await Entry.findOneAndUpdate(
    { _id: e._id, cancelReason: null, $expr: { $lte: [{ $add: [{ $sum: '$payments.amount' }, b.amount] }, '$amount'] } },
    { $push: { payments: { ...b, by: res.locals.userId } } }, { new: true });
  if (!done) throw new AppError(409, 'OVERPAID', 'Payment exceeds pending amount');
  if (done.kind === 'income' && !done.receiptNo) { done.receiptNo = await nextReceipt(done.eventId); await done.save(); }
  res.json({ success: true, data: done });
});

router.post('/entries/:id/cancel', requirePermission('expense:approve'), async (req, res) => {
  open(res);
  const { reason } = z.object({ reason: z.string().trim().min(3).max(200) }).parse(req.body);
  const e = await find(res, req.params.id, true);
  if (e.cancelReason) throw new AppError(409, 'CANCELLED', 'Already cancelled');
  e.cancelReason = reason; e.cancelledBy = res.locals.userId; await e.save();
  res.json({ success: true, data: e });
});

router.patch('/entries/:id', requirePermission('event:view'), async (req, res) => {
  open(res);
  const b = z.object({
    party: z.string().trim().min(1).max(120),
    phone: z.string().max(15).optional(),
    category: z.string().max(60).optional(),
    address: z.string().max(240).optional(),
    description: z.string().max(500).optional(),
    referenceNo: z.string().max(80).optional(),
    entryDate: z.coerce.date().optional(),
    amount,
    paid: z.number().int().min(0).optional(),
    mode: mode.optional(),
    receiptImageDataUrl: expenseImage.optional(),
    purchaseImageDataUrl: expenseImage.optional(),
  }).parse(req.body);
  const entry = await find(res, req.params.id, true);
  const canManageAllEntries = can(res, 'finance:view') || (entry.kind === 'expense' && can(res, 'expense:approve'));
  if (!canManageAllEntries && entry.createdBy.toString() !== res.locals.userId) throw new AppError(403, 'FORBIDDEN', 'You can only edit entries you created');
  if (entry.cancelReason) throw new AppError(409, 'CANCELLED', 'Cancelled entries cannot be edited');
  if (entry.kind === 'income' && (b.receiptImageDataUrl || b.purchaseImageDataUrl)) {
    throw new AppError(400, 'VALIDATION', 'Expense images are only allowed for expense entries');
  }
  const paid = b.paid ?? entry.payments.reduce((total, payment) => total + payment.amount, 0);
  if (paid > b.amount) throw new AppError(400, 'VALIDATION', 'Paid amount cannot exceed the total');
  const receiptImageDataUrl = b.receiptImageDataUrl ?? entry.receiptImageDataUrl ?? '';
  if (entry.kind === 'expense' && b.amount > 50_000 && !receiptImageDataUrl) {
    throw new AppError(400, 'VALIDATION', 'A receipt is required for expenses over ₹500');
  }
  entry.set({
    party: b.party,
    phone: b.phone,
    category: b.category,
    address: b.address,
    description: b.description,
    referenceNo: b.referenceNo,
    entryDate: b.entryDate,
    amount: b.amount,
    ...(b.receiptImageDataUrl !== undefined && { receiptImageDataUrl: b.receiptImageDataUrl }),
    ...(b.purchaseImageDataUrl !== undefined && { purchaseImageDataUrl: b.purchaseImageDataUrl }),
  });
  if (b.paid !== undefined) {
    let remaining = paid;
    for (let index = 0; index < entry.payments.length;) {
      const payment = entry.payments[index];
      const adjustedAmount = Math.min(payment.amount, remaining);
      remaining -= adjustedAmount;
      if (adjustedAmount === 0) entry.payments.splice(index, 1);
      else {
        payment.amount = adjustedAmount;
        index++;
      }
    }
    if (remaining > 0) {
      const lastPayment = entry.payments[entry.payments.length - 1];
      entry.payments.push({ amount: remaining, date: new Date(), mode: b.mode ?? lastPayment?.mode ?? 'cash', by: res.locals.userId });
    }
  }
  if (entry.kind === 'income' && paid > 0 && !entry.receiptNo) entry.receiptNo = await nextReceipt(entry.eventId);
  await entry.save();
  res.json({ success: true, data: entry });
});

router.delete('/entries/:id', requirePermission('event:view'), async (req, res) => {
  open(res);
  const { reason } = z.object({ reason: z.string().trim().min(3).max(200) }).parse(req.body);
  const entry = await find(res, req.params.id, true);
  const canManageAllEntries = can(res, 'finance:view') || (entry.kind === 'expense' && can(res, 'expense:approve'));
  if (!canManageAllEntries && entry.createdBy.toString() !== res.locals.userId) throw new AppError(403, 'FORBIDDEN', 'You can only delete entries you created');
  if (entry.cancelReason) throw new AppError(409, 'CANCELLED', 'Entry is already cancelled');
  entry.cancelReason = reason;
  entry.cancelledBy = res.locals.userId;
  await entry.save();
  res.json({ success: true, data: entry });
});

router.get('/members', requirePermission('member:manage'), async (_req, res) => {
  const members = await EventMember.find({ eventId: res.locals.event._id, active: true }).populate('userId', 'name email').lean();
  res.json({ success: true, data: members.map(member => {
    const positions = member.positions?.length ? member.positions : member.position ? [member.position] : [];
    const effectivePermissions = isEventManager(member.role, positions) ? [...MEMBER_PERMISSIONS] : [...(member.permissions ?? PERMISSIONS[member.role as keyof typeof PERMISSIONS])];
    return { ...member, positions, effectivePermissions };
  }) });
});
router.post('/members', requirePermission('member:invite'), async (req, res) => {
  assertBeforeDeadline(res.locals.event.endDate);
  const b = z.object({ email: z.string().trim().toLowerCase().email(), role: z.enum(ROLES).exclude(['owner']), positions: z.array(z.enum(MEMBER_POSITIONS)).min(1).optional(), position: z.enum(MEMBER_POSITIONS).optional(), permissions: z.array(z.enum(MEMBER_PERMISSIONS)).optional() }).parse(req.body);
  if (res.locals.event.scope === 'personal') throw new AppError(403, 'FORBIDDEN', 'Personal events cannot have members');
  const user = await User.findOne({ email: b.email });
  if (!user) throw new AppError(404, 'NO_USER', 'This person has not registered yet');
  const eventId = res.locals.event._id;
  const current = await EventMember.findOne({ eventId, userId: user._id });
  const positions = b.positions ?? (b.position ? [b.position] : []);
  if (!res.locals.isAdmin && (b.role === 'admin' || positions.some(position => ['admin', 'president'].includes(position)))) throw new AppError(403, 'FORBIDDEN', 'Only an admin can assign admin or president positions');
  if (user._id.equals(res.locals.event.ownerId)) throw new AppError(409, 'DUPLICATE', 'Owner is already a member');
  const role = positions.some(position => ['admin', 'president'].includes(position)) ? 'admin' : positions.includes('treasurer') ? 'treasurer' : b.role;
  await EventMember.updateOne({ eventId, userId: user._id }, { role, positions, position: positions[0], ...(b.permissions !== undefined && { permissions: b.permissions }), active: true }, { upsert: true });
  res.json({ success: true });
});
router.patch('/members/:memberId', requirePermission('member:manage'), async (req, res) => {
  assertBeforeDeadline(res.locals.event.endDate);
  if (!isValidObjectId(req.params.memberId)) throw new AppError(404, 'NOT_FOUND', 'Member not found');
  const b = z.object({ permissions: z.array(z.enum(MEMBER_PERMISSIONS)).optional(), positions: z.array(z.enum(MEMBER_POSITIONS)).min(1).optional() }).parse(req.body);
  const member = await EventMember.findOne({ _id: req.params.memberId, eventId: res.locals.event._id, active: true });
  if (!member) throw new AppError(404, 'NOT_FOUND', 'Member not found');
  if (member.userId.toString() === res.locals.event.ownerId.toString()) throw new AppError(403, 'FORBIDDEN', 'The event owner cannot be changed here');
  const currentPositions = member.positions?.length ? member.positions : member.position ? [member.position] : [];
  if (res.locals.isPresident && !res.locals.isAdmin && currentPositions.some(position => ['admin', 'president'].includes(position))) throw new AppError(403, 'FORBIDDEN', 'Only an admin can change admin or president positions');
  if (b.positions && !res.locals.isAdmin && b.positions.some(position => ['admin', 'president'].includes(position))) throw new AppError(403, 'FORBIDDEN', 'Only an admin can assign admin or president positions');
  if (b.permissions !== undefined) { member.permissions = b.permissions; member.canInviteMembers = b.permissions.includes('member:invite'); }
  if (b.positions !== undefined) { member.positions = b.positions; member.position = b.positions[0]; member.role = b.positions.some(position => ['admin', 'president'].includes(position)) ? 'admin' : b.positions.includes('treasurer') ? 'treasurer' : 'viewer'; }
  await member.save();
  res.json({ success: true, data: member });
});
router.delete('/members/:memberId', requirePermission('member:manage'), async (req, res) => {
  assertBeforeDeadline(res.locals.event.endDate);
  if (!isValidObjectId(req.params.memberId)) throw new AppError(404, 'NOT_FOUND', 'Member not found');
  const member = await EventMember.findOne({ _id: req.params.memberId, eventId: res.locals.event._id, active: true });
  if (!member) throw new AppError(404, 'NOT_FOUND', 'Member not found');
  const positions = member.positions?.length ? member.positions : member.position ? [member.position] : [];
  if (member.userId.toString() === res.locals.event.ownerId.toString() || (res.locals.isPresident && !res.locals.isAdmin && positions.some(position => ['admin', 'president'].includes(position)))) throw new AppError(403, 'FORBIDDEN', 'Only an admin can remove an admin or president');
  member.active = false;
  await member.save();
  res.json({ success: true });
});
router.post('/close', requirePermission('event:close'), async (_req, res) => {
  await res.locals.event.set('status', 'completed').save();
  res.json({ success: true });
});
export default router;
