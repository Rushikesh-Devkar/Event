import { Schema, model } from 'mongoose';
const int = { type: Number, required: true, min: 1, validate: Number.isInteger }; // paise
const schema = new Schema({
  eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
  kind: { type: String, enum: ['income', 'expense'], required: true },
  party: { type: String, required: true, trim: true },
  phone: String,
  category: String,
  address: String,
  description: String,
  referenceNo: String,
  entryDate: Date,
  receiptImageDataUrl: String,
  purchaseImageDataUrl: String,
  amount: int,
  payments: [{ amount: int, mode: { type: String, enum: ['cash', 'upi', 'bank', 'cheque'] }, date: { type: Date, default: Date.now }, by: { type: Schema.Types.ObjectId, ref: 'User' } }],
  receiptNo: Number,
  cancelReason: String,
  cancelledBy: { type: Schema.Types.ObjectId, ref: 'User' },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  requestKey: { type: String, required: true },
}, { timestamps: true });
schema.index({ eventId: 1, requestKey: 1 }, { unique: true });
export const Entry = model('Entry', schema);
