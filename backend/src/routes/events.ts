import { Router } from 'express';
import { z } from 'zod';
import { CATEGORIES, Event, EventMember } from '../models';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';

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
}).refine(e => !e.startDate || !e.endDate || e.endDate >= e.startDate, { message: 'End date is before start date', path: ['endDate'] });

router.post('/', async (req, res) => {
  const event = await Event.create({ ...create.parse(req.body), ownerId: res.locals.userId });
  res.status(201).json({ success: true, data: event });
});
router.get('/', async (req, res) => {
  const page = z.coerce.number().int().min(1).default(1).parse(req.query.page);
  const userId = res.locals.userId;
  const shared = await EventMember.find({ userId, active: true }).distinct('eventId');
  const data = await Event.find({ $or: [{ ownerId: userId }, { _id: { $in: shared }, scope: { $ne: 'personal' } }] })
    .sort({ createdAt: -1 }).skip((page - 1) * 20).limit(20);
  res.json({ success: true, data: data.map(e => e.ownerId.toString() === userId ? e : { ...e.toObject(), openingBalance: undefined, budget: undefined, target: undefined }) });
});
router.get('/:eventId', requirePermission('event:view'), (_req, res) => {
  const { event, role } = res.locals;
  const data = event.toObject();
  if (['volunteer', 'viewer', 'collector'].includes(role)) { delete data.openingBalance; delete data.budget; delete data.target; }
  res.json({ success: true, data: { ...data, myRole: role } });
});
export default router;
