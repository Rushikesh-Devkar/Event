import { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../utils/http';

export const requireAuth: RequestHandler = (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  try {
    const payload = jwt.verify(token ?? '', env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] }) as { sub: string };
    res.locals.userId = payload.sub;
    next();
  } catch {
    next(new AppError(401, 'UNAUTHENTICATED', 'Please log in again'));
  }
};
