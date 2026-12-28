import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env';
import { User } from '../models';
import { Activity } from '../models/admin';
import { consumeRefresh, issueTokens } from '../services/auth';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../utils/http';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60_000, limit: 30 });
const password = z.string().min(8).max(72).regex(/[A-Za-z]/).regex(/\d/);
const language = z.enum(['mr', 'en', 'hi']);
const register = z.object({
  language: language.default('mr'),
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
  mobile: z.string().max(15).optional(),
  password,
  acceptTerms: z.literal(true),
});
const login = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().max(72) });
const cookie = { httpOnly: true, sameSite: 'strict' as const, secure: env.NODE_ENV === 'production', path: '/api/v1/auth' };
const DUMMY = bcrypt.hashSync('timing-safety-placeholder', 12);

async function signIn(res: Response, userId: string, status = 200) {
  const { access, refresh, maxAge } = await issueTokens(userId);
  res.cookie('refresh', refresh, { ...cookie, maxAge }).status(status).json({ success: true, data: { accessToken: access } });
}
router.post('/register', limiter, async (req, res) => {
  const { password: pw, acceptTerms, ...data } = register.parse(req.body);
  const user = await User.create({ ...data, passwordHash: await bcrypt.hash(pw, 12), termsAcceptedAt: new Date() });
  await Activity.create({ userId: user._id, action: 'login' });
  await signIn(res, user.id, 201);
});
router.post('/login', limiter, async (req, res) => {
  const body = login.parse(req.body);
  const user = await User.findOne({ email: body.email }).select('+passwordHash');
  const ok = await bcrypt.compare(body.password, user?.passwordHash ?? DUMMY);
  if (!user || !ok) throw new AppError(401, 'BAD_CREDENTIALS', 'Wrong email or password');
  if (user.active === false) throw new AppError(403, 'INACTIVE', 'Account is deactivated');
  await Activity.create({ userId: user._id, action: 'login' });
  await signIn(res, user.id);
});
router.post('/refresh', async (req, res) => {
  const session = await consumeRefresh(req.cookies.refresh ?? '');
  if (!session) throw new AppError(401, 'SESSION_EXPIRED', 'Please log in again');
  await signIn(res, session.userId.toString());
});
router.post('/logout', async (req, res) => {
  await consumeRefresh(req.cookies.refresh ?? '');
  res.clearCookie('refresh', cookie).json({ success: true });
});
router.get('/me', requireAuth, async (_req, res) => {
  res.json({ success: true, data: await User.findById(res.locals.userId) });
});
router.patch('/me', requireAuth, async (req, res) => {
  const body = z.object({ language }).parse(req.body);
  res.json({ success: true, data: await User.findByIdAndUpdate(res.locals.userId, body, { new: true }) });
});
export default router;
