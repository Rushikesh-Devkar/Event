import { Router } from 'express';
import { z } from 'zod';
import { CATEGORIES, Event, EventMember, MEMBER_POSITIONS, User } from '../models';
import { requireAuth } from '../middleware/auth';
import { isEventManager, requirePermission } from '../middleware/permission';
import { AppError } from '../utils/http';
import { Entry } from '../models/entry';
import { assertBeforeDeadline, hasDeadlinePassed } from '../utils/eventDeadline';

const router = Router();
router.use(requireAuth);
const paise = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).default(0);
const create = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.enum(CATEGORIES),
  scope: z.enum(['personal', 'community']).default('community'),
  description: z.string().max(2000).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  venue: z.string().max(200).optional(),
  openingBalance: paise,
  budget: paise,
  target: paise,
  initialMembers: z.array(z.object({ email: z.string().trim().toLowerCase().email(), positions: z.array(z.enum(MEMBER_POSITIONS)).min(1).optional(), position: z.enum(MEMBER_POSITIONS).optional() }).refine(member => !!member.positions?.length || !!member.position)).max(30).default([]),
}).refine(e => !e.startDate || !e.endDate || e.endDate >= e.startDate, { message: 'End date is before start date', path: ['endDate'] });

router.post('/', async (req, res) => {
  const { initialMembers, ...fields } = create.parse(req.body);
  if (fields.scope === 'personal' && initialMembers.length) throw new AppError(400, 'FORBIDDEN', 'Personal events cannot have members');
  const emails = initialMembers.map(member => member.email);
  if (new Set(emails).size !== emails.length) throw new AppError(400, 'DUPLICATE', 'Each member email can only be used once');
  const users = emails.length ? await User.find({ email: { $in: emails } }) : [];
  if (users.length !== emails.length) throw new AppError(404, 'NO_USER', 'Every committee member must already have a registered account');
  if (users.some(user => user.id === res.locals.userId)) throw new AppError(409, 'DUPLICATE', 'The event creator is already the owner');
  const event = await Event.create({ ...fields, ownerId: res.locals.userId });
  if (initialMembers.length) {
    const byEmail = new Map(users.map(user => [user.email, user]));
    await EventMember.insertMany(initialMembers.map(member => {
      const positions = member.positions ?? (member.position ? [member.position] : []);
      return { eventId: event._id, userId: byEmail.get(member.email)!._id, role: positions.some(position => ['admin', 'president'].includes(position)) ? 'admin' : positions.includes('treasurer') ? 'treasurer' : 'viewer', positions };
    }));
  }
  res.status(201).json({ success: true, data: event });
});
router.get('/', async (req, res) => {
  const page = z.coerce.number().int().min(1).default(1).parse(req.query.page);
  const userId = res.locals.userId;
  const memberships = await EventMember.find({ userId, active: true }).select('eventId role position positions permissions canInviteMembers').lean();
  const shared = memberships.map(member => member.eventId);
  const membershipByEvent = new Map(memberships.map(member => [String(member.eventId), member]));
  const data = await Event.find({ $or: [{ ownerId: userId }, { _id: { $in: shared }, scope: { $ne: 'personal' } }] })
    .sort({ createdAt: -1 }).skip((page - 1) * 20).limit(20);
  res.json({ success: true, data: data.map(e => {
    const owner = e.ownerId.toString() === userId;
    const member = membershipByEvent.get(String(e._id));
    const safe = owner ? e.toObject() : { ...e.toObject(), openingBalance: undefined, budget: undefined, target: undefined };
    const positions = member?.positions?.length ? member.positions : member?.position;
    const manager = owner || isEventManager(member?.role, positions);
    return { ...safe, myRole: owner ? 'owner' : manager ? 'admin' : member?.role, canInviteMembers: manager };
  }) });
});
router.get('/:eventId', requirePermission('event:view'), async (_req, res) => {
  const { event, role, canInviteMembers } = res.locals;
  const data = event.toObject();
  if (['volunteer', 'viewer', 'collector'].includes(role)) { delete data.openingBalance; delete data.budget; delete data.target; }
  const member = role === 'owner' ? null : await EventMember.findOne({ eventId: event._id, userId: res.locals.userId, active: true }).select('permissions position positions').lean();
  const memberCount = await EventMember.countDocuments({ eventId: event._id, active: true });
  res.json({ success: true, data: { ...data, myRole: role, canInviteMembers, permissions: res.locals.permissions, positions: member?.positions?.length ? member.positions : member?.position ? [member.position] : [], memberCount: memberCount + 1, managementDeadlinePassed: hasDeadlinePassed(event.endDate) } });
});
router.put('/:eventId/receipt-settings', requirePermission('event:edit'), async (req, res) => {
  const { event } = res.locals;
  assertBeforeDeadline(event.endDate);
  const image = z.string().max(1_400_000).refine(
    value => !value || /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/i.test(value),
    'Upload a PNG, JPEG, or WebP image',
  );
  const settings = z.object({
    mandalName: z.string().trim().max(120),
    organizerName: z.string().trim().max(80),
    organizerMobile: z.string().trim().max(15),
    address: z.string().trim().max(240),
    sponsorName: z.string().trim().max(100),
    sponsorLogoDataUrl: image,
    eventImageDataUrl: image,
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
    layout: z.enum(['classic', 'modern', 'thermal']),
    include: z.object({
      words: z.boolean(),
      mode: z.boolean(),
      qr: z.boolean(),
      seal: z.boolean(),
      signature: z.boolean(),
      duplicate: z.boolean(),
    }),
  }).parse(req.body);
  event.receiptSettings = settings;
  await event.save();
  res.json({ success: true, data: settings });
});
router.delete('/:eventId', requirePermission('event:delete'), async (_req, res) => {
  assertBeforeDeadline(res.locals.event.endDate);
  await Promise.all([Entry.deleteMany({ eventId: res.locals.event._id }), EventMember.deleteMany({ eventId: res.locals.event._id }), Event.deleteOne({ _id: res.locals.event._id })]);
  res.json({ success: true });
});

export default router;
