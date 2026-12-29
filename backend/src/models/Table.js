const mongoose = require('mongoose');

const tableSchema = new mongoose.Schema(
  {
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: true,
      index: true,
    },
    tableNumber: { type: String, required: true, trim: true, maxlength: 20 },
    label: { type: String, default: '', trim: true, maxlength: 60 },
    capacity: { type: Number, default: 4, min: 1, max: 50 },
    zone: { type: String, default: 'Main Hall', trim: true, maxlength: 50 },
    status: {
      type: String,
      enum: ['available', 'occupied', 'reserved'],
      default: 'available',
      index: true,
    },
    activeOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    activeRequests: {
      type: [
        {
          type: { type: String, enum: ['waiter', 'water', 'bill'], required: true },
          requestedAt: { type: Date, default: Date.now },
          _id: false,
        },
      ],
      default: [],
    },
    qrToken: { type: String, required: true, unique: true, index: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

tableSchema.index({ restaurantId: 1, tableNumber: 1 }, { unique: true });

module.exports = mongoose.model('Table', tableSchema);
