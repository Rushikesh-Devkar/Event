import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { Session } from '../models';
const DAYS_7 = 7 * 864e5;
const hash = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

export async function issueTokens(userId: string) {
  const refresh = crypto.randomBytes(48).toString('hex');
  await Session.create({ userId, tokenHash: hash(refresh), expiresAt: new Date(Date.now() + DAYS_7) });
  const access = jwt.sign({ sub: userId }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
  return { access, refresh, maxAge: DAYS_7 };
}
// Atomic delete: a refresh token works exactly once.
export const consumeRefresh = (t: string) =>
  Session.findOneAndDelete({ tokenHash: hash(t), expiresAt: { $gt: new Date() } });
