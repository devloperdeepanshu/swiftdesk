const mongoose = require('mongoose');

const orderItemAddonSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const orderItemSchema = new mongoose.Schema(
  {
    menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    categoryName: { type: String, default: '' },
    name: { type: String, required: true },
    variantName: { type: String, default: '' },
    unitPrice: { type: Number, required: true, min: 0 },
    addons: { type: [orderItemAddonSchema], default: [] },
    addonsTotal: { type: Number, default: 0, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 500 },
    discountType: { type: String, enum: ['none', 'fixed', 'percent'], default: 'none' },
    discountValue: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    lineSubtotal: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    notes: { type: String, default: '', trim: true, maxlength: 200 },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    changedAt: { type: Date, default: Date.now },
    changedByName: { type: String, default: 'System' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: true,
      index: true,
    },
    orderNumber: { type: String, required: true, trim: true },
    billNumber: { type: String, default: '', trim: true },
    trackingToken: { type: String, required: true, unique: true, index: true },
    idempotencyKey: { type: String, default: null },
    orderType: {
      type: String,
      enum: ['dine_in', 'takeaway', 'online', 'qr'],
      default: 'dine_in',
      index: true,
    },
    source: {
      type: String,
      enum: ['pos', 'qr_customer', 'staff', 'online'],
      default: 'pos',
    },
    tableId: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', default: null, index: true },
    tableNumber: { type: String, default: '' },
    customerName: { type: String, default: '', trim: true, maxlength: 100 },
    customerPhone: { type: String, default: '', trim: true, maxlength: 30 },
    notes: { type: String, default: '', trim: true, maxlength: 400 },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    itemDiscountTotal: { type: Number, default: 0, min: 0 },
    billDiscountType: { type: String, enum: ['none', 'fixed', 'percent'], default: 'none' },
    billDiscountValue: { type: Number, default: 0, min: 0 },
    billDiscountAmount: { type: Number, default: 0, min: 0 },
    discountTotal: { type: Number, default: 0, min: 0 },
    taxableAmount: { type: Number, default: 0, min: 0 },
    taxRate: { type: Number, default: 0, min: 0 },
    taxLabel: { type: String, default: 'GST' },
    taxInclusive: { type: Boolean, default: false },
    taxAmount: { type: Number, default: 0, min: 0 },
    roundOff: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['pending', 'cash', 'upi', 'card', 'other'],
      default: 'pending',
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'paid', 'refunded'],
      default: 'unpaid',
      index: true,
    },
    paidAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'preparing', 'ready', 'completed', 'cancelled'],
      default: 'pending',
      index: true,
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
    createdByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdByName: { type: String, default: 'Customer (QR)' },
    rating: { type: Number, min: 1, max: 5, default: null },
    cancelReason: { type: String, default: '' },
  },
  { timestamps: true }
);

orderSchema.index({ restaurantId: 1, orderNumber: 1 }, { unique: true });
orderSchema.index({ restaurantId: 1, createdAt: -1 });
orderSchema.index({ restaurantId: 1, status: 1, createdAt: -1 });
orderSchema.index({ restaurantId: 1, paymentStatus: 1, createdAt: -1 });
orderSchema.index(
  { restaurantId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('Order', orderSchema);
