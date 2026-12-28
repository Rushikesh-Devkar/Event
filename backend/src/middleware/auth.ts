import { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User } from '../models';
import { Activity } from '../models/admin';
import { AppError } from '../utils/http';

export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  let id: string;
  try {
    id = (jwt.verify(token ?? '', env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] }) as { sub: string }).sub;
  } catch {
    return next(new AppError(401, 'UNAUTHENTICATED', 'Please log in again'));
  }
  const user = await User.findById(id);
  if (!user || user.active === false) return next(new AppError(401, 'UNAUTHENTICATED', 'Account is not active'));
  res.locals.userId = id;
  res.locals.isAdmin = user.isAdmin === true;
  const url = req.originalUrl.split('?')[0];
  if (req.method !== 'GET' && !url.endsWith('/ping')) res.on('finish', () => {
    if (res.statusCode < 400) Activity.create({ userId: id, action: `${req.method} ${url.replace('/api/v1', '')}` }).catch(console.error);
  });
  next();
};
