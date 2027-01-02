import { RequestHandler } from 'express';
import { isValidObjectId } from 'mongoose';
import { Event, EventMember, Role } from '../models';
import { AppError } from '../utils/http';

const view = ['event:view'];
const finance = [...view, 'finance:view', 'income:add', 'expense:add', 'receipt:generate', 'report:view'];
export const MEMBER_PERMISSIONS = ['event:view', 'finance:view', 'income:add', 'expense:add', 'receipt:generate', 'report:view', 'expense:approve', 'event:edit', 'event:close', 'member:invite'] as const;
const positionsOf = (positions?: string[] | string | null) => Array.isArray(positions) ? positions : positions ? [positions] : [];
export const isEventManager = (role?: Role, positions?: string[] | string | null) => role === 'owner' || role === 'admin' || positionsOf(positions).some(position => position === 'admin' || position === 'president');
export const isEventAdmin = (role?: Role, positions?: string[] | string | null) => role === 'owner' || role === 'admin' || positionsOf(positions).includes('admin');
export const PERMISSIONS: Record<Role, string[]> = {
  owner: ['*'],
  admin: ['*'],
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
  const member = event.scope === 'personal' ? null : await EventMember.findOne({ eventId, userId, active: true });
  const role: Role | undefined = event.ownerId.toString() === userId ? 'owner' : member?.role;
  if (!role) throw notFound;
  const positions = member?.positions?.length ? member.positions : member?.position ? [member.position] : [];
  const manager = isEventManager(role, positions);
  const allowed = manager ? ['*'] : member?.permissions ?? PERMISSIONS[role];
  if (!allowed.includes('event:view')) allowed.push('event:view');
  if (member?.canInviteMembers && !allowed.includes('member:invite')) allowed.push('member:invite');
  if (['member:invite', 'member:manage', 'event:delete'].includes(permission) && !manager) throw new AppError(403, 'FORBIDDEN', 'Only the event admin or president can manage members');
  const inviteOnly = false;
  if (!allowed.includes('*') && !allowed.includes(permission) && !inviteOnly)
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission for this action');
  Object.assign(res.locals, { event, role: manager && role !== 'owner' ? 'admin' : role, permissions: allowed.includes('*') ? MEMBER_PERMISSIONS : allowed, isManager: manager, isAdmin: isEventAdmin(role, positions), isPresident: positions.includes('president'), canInviteMembers: manager });
  next();
};
