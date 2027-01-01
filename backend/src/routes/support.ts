import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { Event, EventMember, SupportTicket } from '../models';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../utils/http';

const router = Router();

router.get('/support/tickets', requireAuth, async (_req, res) => {
  const tickets = await SupportTicket.find({ userId: res.locals.userId }).sort({ createdAt: -1 }).limit(30).populate('eventId', 'name').lean();
  res.json({ success: true, data: tickets });
});

router.post('/support/tickets', requireAuth, async (req, res) => {
  const input = z.object({
    category: z.enum(['account', 'events', 'payments', 'receipts', 'team', 'other']),
    subject: z.string().trim().min(4).max(120),
    message: z.string().trim().min(10).max(2000),
    eventId: z.string().optional().default(''),
  }).parse(req.body);
  let eventId;
  if (input.eventId) {
    if (!isValidObjectId(input.eventId)) throw new AppError(400, 'VALIDATION', 'Choose a valid event');
    const [owned, member] = await Promise.all([
      Event.exists({ _id: input.eventId, ownerId: res.locals.userId }),
      EventMember.exists({ eventId: input.eventId, userId: res.locals.userId, active: true }),
    ]);
    if (!owned && !member) throw new AppError(403, 'FORBIDDEN', 'You cannot attach a request to this event');
    eventId = input.eventId;
  }
  const ticket = await SupportTicket.create({ category: input.category, subject: input.subject, message: input.message, eventId, userId: res.locals.userId });
  res.status(201).json({ success: true, data: ticket });
});

router.get('/admin/support', requireAuth, (_req, res, next) => {
  if (!res.locals.isAdmin) return next(new AppError(403, 'FORBIDDEN', 'Admin only'));
  next();
}, async (_req, res) => {
  const tickets = await SupportTicket.find().sort({ createdAt: -1 }).limit(300).populate('userId', 'name email').populate('eventId', 'name').lean();
  res.json({ success: true, data: tickets });
});

router.patch('/admin/support/:id', requireAuth, (_req, res, next) => {
  if (!res.locals.isAdmin) return next(new AppError(403, 'FORBIDDEN', 'Admin only'));
  next();
}, async (req, res) => {
  const { status } = z.object({ status: z.enum(['open', 'in_progress', 'resolved']) }).parse(req.body);
  const ticket = await SupportTicket.findByIdAndUpdate(req.params.id, { $set: { status } }, { new: true }).lean();
  if (!ticket) throw new AppError(404, 'NOT_FOUND', 'Support request not found');
  res.json({ success: true, data: ticket });
});

export default router;
