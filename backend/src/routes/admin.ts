import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { Advertisement, Event, EventMember, Session, User } from '../models';
import { Entry } from '../models/entry';
import { Activity, Usage, today } from '../models/admin';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../utils/http';

const router = Router();

router.get('/public-ad', async (_req, res) => {
  const ads = await Advertisement.find({ _id: { $in: ['ad1', 'ad2', 'ad3', 'landing'] } }).lean();
  const byId = new Map(ads.map(ad => [ad._id, ad]));
  const publicAds = ['ad1', 'ad2', 'ad3'].map(slot => {
    const ad = byId.get(slot) ?? (slot === 'ad1' ? byId.get('landing') : undefined);
    return ad ? { ...ad, _id: slot } : undefined;
  })
    .filter(ad => ad?.active);
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, data: publicAds });
});

router.post('/ping', requireAuth, async (_req, res) => {
  // Counts at most one minute per 55 seconds.
  await Usage.updateOne(
    { userId: res.locals.userId, day: today(), $or: [{ lastPing: null }, { lastPing: { $lt: new Date(Date.now() - 55_000) } }] },
    { $inc: { minutes: 1 }, lastPing: new Date() }, { upsert: true },
  ).catch(e => { if (e.code !== 11000) throw e; });
  res.json({ success: true });
});

router.use('/admin', requireAuth, (_req, res, next) => next(res.locals.isAdmin ? undefined : new AppError(403, 'FORBIDDEN', 'Admin only')));

router.get('/admin/ads', async (_req, res) => {
  const ads = await Advertisement.find({ _id: { $in: ['ad1', 'ad2', 'ad3', 'landing'] } }).lean();
  const byId = new Map(ads.map(ad => [ad._id, ad]));
  res.json({ success: true, data: ['ad1', 'ad2', 'ad3'].map(slot => {
    const ad = byId.get(slot) ?? (slot === 'ad1' ? byId.get('landing') : undefined);
    return ad ? { ...ad, _id: slot, imageDataUrl: ad.imageDataUrl ?? '' } : { _id: slot, title: '', message: '', linkLabel: '', linkUrl: '', imageDataUrl: '', active: false };
  }) });
});
router.put('/admin/ads/:slot', async (req, res) => {
  const slot = req.params.slot;
  if (!['ad1', 'ad2', 'ad3', 'all'].includes(slot)) throw new AppError(404, 'NOT_FOUND', 'Advertisement slot not found');
  const input = z.object({
    title: z.string().trim().max(100), message: z.string().trim().max(280),
    linkLabel: z.string().trim().max(40), linkUrl: z.string().trim().max(500),
    imageDataUrl: z.string().max(2_000_000).default('').refine(value => !value || /^data:image\/(?:png|jpeg|webp);base64,[a-z\d+/]+=*$/i.test(value), 'Upload a PNG, JPEG, or WebP image'),
    active: z.boolean(),
  }).refine(value => !value.linkUrl || /^https:\/\//i.test(value.linkUrl) || /^\/(?!\/)/.test(value.linkUrl), { path: ['linkUrl'], message: 'Use an HTTPS or site-relative URL' }).parse(req.body);
  if (input.active && (!input.title || (!input.message && !input.imageDataUrl))) throw new AppError(400, 'VALIDATION', 'An active announcement needs a title and either a message or an image');
  const slots = slot === 'all' ? ['ad1', 'ad2', 'ad3'] : [slot];
  const ads = await Promise.all(slots.map(id => Advertisement.findByIdAndUpdate(id, { $set: input }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean()));
  res.json({ success: true, data: slot === 'all' ? ads : ads[0] });
});

// Admin sees accounts and usage, never amounts or donor details.
router.get('/admin/overview', async (_req, res) => {
  const [users, events, usage, made, entered, activity, logins] = await Promise.all([
    User.find().select('name email active isAdmin createdAt').sort({ createdAt: -1 }).lean(),
    Event.find().select('name category scope status ownerId createdAt').populate('ownerId', 'name email').sort({ createdAt: -1 }).lean(),
    Usage.find({ day: { $gte: today(6) } }).lean(),
    Event.aggregate([{ $group: { _id: '$ownerId', n: { $sum: 1 } } }]),
    Entry.aggregate([{ $group: { _id: '$createdBy', n: { $sum: 1 }, cancelled: { $sum: { $cond: [{ $ifNull: ['$cancelReason', false] }, 1, 0] } } } }]),
    Activity.find().sort({ at: -1 }).limit(100).populate('userId', 'name email').lean(),
    Activity.aggregate([{ $match: { action: 'login' } }, { $group: { _id: '$userId', at: { $max: '$at' } } }]),
  ]);
  const by = (list: any[]) => new Map(list.map(x => [String(x._id), x]));
  const m = by(made), e = by(entered), l = by(logins);
  const admins = new Set(users.filter(u => u.isAdmin).map(u => String(u._id)));
  const dailyActive = new Map<string, Set<string>>();
  usage.forEach(item => {
    if (!item.day || item.minutes <= 0 || admins.has(String(item.userId))) return;
    const active = dailyActive.get(item.day) ?? new Set<string>();
    active.add(String(item.userId));
    dailyActive.set(item.day, active);
  });
  const activeUsersByDay = Array.from({ length: 7 }, (_, index) => {
    const day = today(6 - index);
    return { day, activeUsers: dailyActive.get(day)?.size ?? 0 };
  });
  res.json({ success: true, data: { events, activity, activeUsersByDay, users: users.map(u => {
    const id = String(u._id), mine = usage.filter(x => String(x.userId) === id);
    return { _id: id, name: u.name, email: u.email, active: u.active !== false, isAdmin: !!u.isAdmin, lastLogin: l.get(id)?.at,
      createdAt: u.createdAt, today: mine.find(x => x.day === today())?.minutes ?? 0, week: mine.reduce((n, x) => n + x.minutes, 0),
      events: m.get(id)?.n ?? 0, entries: e.get(id)?.n ?? 0, cancelled: e.get(id)?.cancelled ?? 0 };
  }) } });
});

async function target(id: unknown) {
  const user = typeof id === 'string' && isValidObjectId(id) ? await User.findById(id) : null;
  if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');
  if (user.isAdmin) throw new AppError(403, 'FORBIDDEN', 'An admin account cannot be changed here');
  return user;
}
router.patch('/admin/users/:id', async (req, res) => {
  const { active } = z.object({ active: z.boolean() }).parse(req.body);
  const user = await target(req.params.id);
  await user.set('active', active).save();
  if (!active) await Session.deleteMany({ userId: user._id });
  res.json({ success: true });
});
router.delete('/admin/users/:id', async (req, res) => {
  const user = await target(req.params.id);
  if (await Event.exists({ ownerId: user._id })) throw new AppError(409, 'HAS_EVENTS', 'Delete this user\'s events first, or deactivate the user');
  await Promise.all([Session.deleteMany({ userId: user._id }), EventMember.deleteMany({ userId: user._id }), Usage.deleteMany({ userId: user._id }), user.deleteOne()]);
  res.json({ success: true });
});
router.delete('/admin/events/:id', async (req, res) => {
  const id = req.params.id;
  if (!isValidObjectId(id)) throw new AppError(404, 'NOT_FOUND', 'Event not found');
  await Promise.all([Entry.deleteMany({ eventId: id }), EventMember.deleteMany({ eventId: id }), Event.deleteOne({ _id: id })]);
  res.json({ success: true });
});
export default router;
