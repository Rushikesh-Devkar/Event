import { AppError } from './http';

export function hasDeadlinePassed(endDate?: Date | null) {
  if (!endDate) return false;
  const deadline = new Date(endDate);
  deadline.setUTCHours(23, 59, 59, 999);
  return Date.now() > deadline.getTime();
}

export function assertBeforeDeadline(endDate?: Date | null) {
  if (hasDeadlinePassed(endDate)) throw new AppError(403, 'DEADLINE', 'The event management deadline has passed');
}
