import { Schema, model } from 'mongoose';
export const ROLES = ['owner','admin','treasurer','accountant','collector','organiser','volunteer','viewer'] as const;
export type Role = (typeof ROLES)[number];
export const MEMBER_POSITIONS = ['admin','treasurer','president','vice_president','secretary','joint_secretary','member'] as const;
export const CATEGORIES = ['ganesh','navratri','college','birthday','wedding','corporate','cultural','community','charity','custom'] as const;

export const User = model('User', new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  mobile: String,
  active: { type: Boolean, default: true },
  isAdmin: { type: Boolean, default: false },
  language: { type: String, enum: ['mr', 'en', 'hi'], default: 'mr' },
  passwordHash: { type: String, required: true, select: false },
  termsAcceptedAt: { type: Date, required: true },
}, { timestamps: true }));

const session = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
});
session.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Session = model('Session', session);

const money = { type: Number, default: 0, min: 0, validate: Number.isInteger }; // paise
export const Event = model('Event', new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, enum: CATEGORIES, required: true },
  description: String,
  scope: { type: String, enum: ['personal', 'community'], default: 'community' },
  startDate: Date,
  endDate: Date,
  venue: String,
  receiptSettings: {
    mandalName: { type: String, maxlength: 120 },
    organizerName: { type: String, maxlength: 80 },
    organizerMobile: { type: String, maxlength: 15 },
    address: { type: String, maxlength: 240 },
    sponsorName: { type: String, maxlength: 100 },
    sponsorLogoDataUrl: { type: String, maxlength: 1_400_000 },
    eventImageDataUrl: { type: String, maxlength: 1_400_000 },
    color: { type: String, maxlength: 7 },
    layout: { type: String, enum: ['classic', 'modern', 'thermal'] },
    include: {
      words: Boolean,
      mode: Boolean,
      qr: Boolean,
      seal: Boolean,
      signature: Boolean,
      duplicate: Boolean,
    },
  },
  openingBalance: money,
  budget: money,
  target: money,
  status: { type: String, enum: ['draft','upcoming','active','closing','completed','archived'], default: 'draft' },
}, { timestamps: true }));

const member = new Schema({
  eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  role: { type: String, enum: ROLES, required: true },
  position: { type: String, enum: MEMBER_POSITIONS },
  positions: { type: [{ type: String, enum: MEMBER_POSITIONS }], default: undefined },
  permissions: { type: [String], default: undefined },
  canInviteMembers: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
}, { timestamps: true });
member.index({ eventId: 1, userId: 1 }, { unique: true });
export const EventMember = model('EventMember', member);

export const Advertisement = model('Advertisement', new Schema({
  _id: { type: String, required: true, immutable: true },
  title: { type: String, trim: true, maxlength: 100, default: '' },
  message: { type: String, trim: true, maxlength: 280, default: '' },
  linkLabel: { type: String, trim: true, maxlength: 40, default: '' },
  linkUrl: { type: String, trim: true, maxlength: 500, default: '' },
  imageDataUrl: { type: String, maxlength: 2_000_000, default: '' },
  active: { type: Boolean, default: false },
}, { timestamps: true, versionKey: false }));

export const SupportTicket = model('SupportTicket', new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  eventId: { type: Schema.Types.ObjectId, ref: 'Event' },
  category: { type: String, enum: ['account', 'events', 'payments', 'receipts', 'team', 'other'], required: true },
  subject: { type: String, required: true, trim: true, maxlength: 120 },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  status: { type: String, enum: ['open', 'in_progress', 'resolved'], default: 'open', index: true },
}, { timestamps: true }));
