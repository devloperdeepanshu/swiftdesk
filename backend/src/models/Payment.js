const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: true,
      index: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    orderNumber: { type: String, required: true },
    billNumber: { type: String, default: '' },
    amount: { type: Number, required: true, min: 0 },
    method: {
      type: String,
      enum: ['cash', 'upi', 'card', 'other'],
      required: true,
    },
    reference: { type: String, default: '', trim: true, maxlength: 100 },
    status: {
      type: String,
      enum: ['completed', 'refunded'],
      default: 'completed',
    },
    idempotencyKey: { type: String, default: null },
    recordedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    recordedByName: { type: String, default: '' },
  },
  { timestamps: true }
);

paymentSchema.index({ restaurantId: 1, createdAt: -1 });
paymentSchema.index(
  { restaurantId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('Payment', paymentSchema);
