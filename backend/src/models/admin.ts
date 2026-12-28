import { Schema, model } from 'mongoose';
const user = { type: Schema.Types.ObjectId, ref: 'User', required: true };
const usage = new Schema({ userId: user, day: String, minutes: { type: Number, default: 0 }, lastPing: Date });
usage.index({ userId: 1, day: 1 }, { unique: true });
export const Usage = model('Usage', usage);
export const Activity = model('Activity', new Schema({ userId: user, action: String, at: { type: Date, default: Date.now, expires: '90d' } }));
export const today = (back = 0) => new Date(Date.now() + 5.5 * 36e5 - back * 864e5).toISOString().slice(0, 10); // IST
