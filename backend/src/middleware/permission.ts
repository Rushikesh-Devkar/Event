import { RequestHandler } from 'express';
import { isValidObjectId } from 'mongoose';
import { Event, EventMember, Role } from '../models';
import { AppError } from '../utils/http';

const view = ['event:view'];
const finance = [...view, 'finance:view', 'income:add', 'expense:add', 'receipt:generate', 'report:view'];
export const PERMISSIONS: Record<Role, string[]> = {
  owner: ['*'],
  admin: [...finance, 'expense:approve', 'member:manage', 'event:edit'],
  treasurer: [...finance, 'expense:approve'],
  accountant: finance,
  collector: [...view, 'income:add', 'receipt:generate'],
  organiser: [...view, 'finance:view', 'task:manage'],
  volunteer: view,
  viewer: view,
};

export const requirePermission = (permission: string): RequestHandler => async (req, res, next) => {
  const notFound = new AppError(404, 'NOT_FOUND', 'Event not found'); // never reveal others' events
  const { eventId } = req.params;
  if (typeof eventId !== 'string' || !isValidObjectId(eventId)) throw notFound;
  const event = await Event.findById(eventId);
  if (!event) throw notFound;
  const userId: string = res.locals.userId;
  const role: Role | undefined = event.ownerId.toString() === userId
    ? 'owner'
    : event.scope === 'personal' ? undefined
    : (await EventMember.findOne({ eventId, userId, active: true }))?.role;
  if (!role) throw notFound;
  const allowed = PERMISSIONS[role];
  if (!allowed.includes('*') && !allowed.includes(permission))
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission for this action');
  Object.assign(res.locals, { event, role });
  next();
};
