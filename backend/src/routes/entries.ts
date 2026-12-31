import { Router, Response } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { Event, EventMember, MEMBER_POSITIONS, ROLES, User } from '../models';
import { Entry } from '../models/entry';
import { requireAuth } from '../middleware/auth';
import { PERMISSIONS, requirePermission } from '../middleware/permission';
import { AppError } from '../utils/http';

const router = Router({ mergeParams: true });
router.use(requireAuth);
const can = (res: Response, p: string) => PERMISSIONS[res.locals.role as keyof typeof PERMISSIONS].some(x => x === '*' || x === p);
const open = (res: Response) => {
  if (['completed', 'archived'].includes(res.locals.event.status)) throw new AppError(409, 'CLOSED', 'Event is closed');
};
const amount = z.number().int().positive().max(1e12);
const mode = z.enum(['cash', 'upi', 'bank', 'cheque']);
const nextReceipt = async (eventId: unknown) =>
  (await Event.collection.findOneAndUpdate({ _id: eventId as any }, { $inc: { receiptSeq: 1 } }, { returnDocument: 'after' }))!.receiptSeq;

// Collectors see only their own entries; totals need finance:view.
router.get('/entries', requirePermission('event:view'), async (_req, res) => {
  const all = can(res, 'finance:view');
  if (!all && !can(res, 'income:add')) throw new AppError(403, 'FORBIDDEN', 'Not allowed');
  const entries = await Entry.find({ eventId: res.locals.event._id, ...(!all && { createdBy: res.locals.userId }) }).sort({ createdAt: -1 }).lean();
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
  res.json({ success: true, data: { entries, summary } });
});

router.post('/entries', requirePermission('event:view'), async (req, res) => {
  open(res);
  const b = z.object({ kind: z.enum(['income', 'expense']), party: z.string().trim().min(1).max(120), phone: z.string().max(15).optional(),
    category: z.string().max(60).optional(), address: z.string().max(240).optional(), description: z.string().max(500).optional(),
    referenceNo: z.string().max(80).optional(), entryDate: z.coerce.date().optional(), amount, paid: z.number().int().min(0), mode, requestKey: z.string().uuid() })
    .refine(x => x.paid <= x.amount, { message: 'Paid exceeds total', path: ['paid'] }).parse(req.body);
  if (!can(res, `${b.kind}:add`)) throw new AppError(403, 'FORBIDDEN', 'Not allowed');
  const { paid, mode: m, ...data } = b;
  const eventId = res.locals.event._id, userId = res.locals.userId;
  let entry = await Entry.create({ ...data, eventId, createdBy: userId, payments: paid ? [{ amount: paid, mode: m, by: userId, ...(data.entryDate && { date: data.entryDate }) }] : [] });
  if (entry.kind === 'income' && paid) { entry.receiptNo = await nextReceipt(eventId); await entry.save(); }
  res.status(201).json({ success: true, data: entry });
});

async function find(res: Response, id: unknown) {
  const e = typeof id === 'string' && isValidObjectId(id) ? await Entry.findOne({ _id: id, eventId: res.locals.event._id }) : null;
  if (!e || (!can(res, 'finance:view') && e.createdBy.toString() !== res.locals.userId)) throw new AppError(404, 'NOT_FOUND', 'Entry not found');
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
  const e = await find(res, req.params.id);
  if (e.cancelReason) throw new AppError(409, 'CANCELLED', 'Already cancelled');
  e.cancelReason = reason; e.cancelledBy = res.locals.userId; await e.save();
  res.json({ success: true, data: e });
});

router.get('/members', requirePermission('member:manage'), async (_req, res) => {
  res.json({ success: true, data: await EventMember.find({ eventId: res.locals.event._id, active: true }).populate('userId', 'name email') });
});
router.post('/members', requirePermission('member:invite'), async (req, res) => {
  const b = z.object({ email: z.string().trim().toLowerCase().email(), role: z.enum(ROLES).exclude(['owner']), position: z.enum(MEMBER_POSITIONS).optional(), canInviteMembers: z.boolean().optional() }).parse(req.body);
  if (res.locals.event.scope === 'personal') throw new AppError(403, 'FORBIDDEN', 'Personal events cannot have members');
  const user = await User.findOne({ email: b.email });
  if (!user) throw new AppError(404, 'NO_USER', 'This person has not registered yet');
  const eventId = res.locals.event._id;
  const current = await EventMember.findOne({ eventId, userId: user._id });
  const canManageMembers = ['owner', 'admin'].includes(res.locals.role);
  if (!canManageMembers && (current || b.role !== 'viewer' || b.canInviteMembers === true))
    throw new AppError(403, 'FORBIDDEN', 'Invite-only access can only add regular members');
  if (res.locals.role !== 'owner' && (b.role === 'admin' || current?.role === 'admin' || user.id === res.locals.userId))
    throw new AppError(403, 'FORBIDDEN', 'Only the owner can do this');
  if (b.canInviteMembers && !['owner', 'admin'].includes(res.locals.role))
    throw new AppError(403, 'FORBIDDEN', 'Only an admin can grant invite permission');
  if (user._id.equals(res.locals.event.ownerId)) throw new AppError(409, 'DUPLICATE', 'Owner is already a member');
  await EventMember.updateOne({ eventId, userId: user._id }, { role: b.role, ...(b.position && { position: b.position }), ...(b.canInviteMembers !== undefined && { canInviteMembers: b.canInviteMembers }), active: true }, { upsert: true });
  res.json({ success: true });
});
router.post('/close', requirePermission('event:close'), async (_req, res) => {
  await res.locals.event.set('status', 'completed').save();
  res.json({ success: true });
});
export default router;
