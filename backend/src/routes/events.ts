import { Router } from 'express';
import { z } from 'zod';
import { CATEGORIES, Event, EventMember, MEMBER_POSITIONS, User } from '../models';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { AppError } from '../utils/http';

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
  initialMembers: z.array(z.object({ email: z.string().trim().toLowerCase().email(), position: z.enum(MEMBER_POSITIONS), canInviteMembers: z.boolean().default(false) })).max(30).default([]),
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
    await EventMember.insertMany(initialMembers.map(member => ({ eventId: event._id, userId: byEmail.get(member.email)!._id, role: member.position === 'admin' ? 'admin' : member.position === 'treasurer' ? 'treasurer' : 'viewer', position: member.position, canInviteMembers: member.canInviteMembers })));
  }
  res.status(201).json({ success: true, data: event });
});
router.get('/', async (req, res) => {
  const page = z.coerce.number().int().min(1).default(1).parse(req.query.page);
  const userId = res.locals.userId;
  const memberships = await EventMember.find({ userId, active: true }).select('eventId role canInviteMembers').lean();
  const shared = memberships.map(member => member.eventId);
  const membershipByEvent = new Map(memberships.map(member => [String(member.eventId), member]));
  const data = await Event.find({ $or: [{ ownerId: userId }, { _id: { $in: shared }, scope: { $ne: 'personal' } }] })
    .sort({ createdAt: -1 }).skip((page - 1) * 20).limit(20);
  res.json({ success: true, data: data.map(e => {
    const owner = e.ownerId.toString() === userId;
    const member = membershipByEvent.get(String(e._id));
    const safe = owner ? e.toObject() : { ...e.toObject(), openingBalance: undefined, budget: undefined, target: undefined };
    return { ...safe, myRole: owner ? 'owner' : member?.role, canInviteMembers: owner || member?.role === 'admin' || !!member?.canInviteMembers };
  }) });
});
router.get('/:eventId', requirePermission('event:view'), (_req, res) => {
  const { event, role, canInviteMembers } = res.locals;
  const data = event.toObject();
  if (['volunteer', 'viewer', 'collector'].includes(role)) { delete data.openingBalance; delete data.budget; delete data.target; }
  res.json({ success: true, data: { ...data, myRole: role, canInviteMembers } });
});
export default router;
