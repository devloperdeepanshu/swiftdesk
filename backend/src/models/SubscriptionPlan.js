const mongoose = require('mongoose');

const subscriptionPlanSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    monthlyPrice: { type: Number, required: true, min: 0 },
    yearlyPrice: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    trialDays: { type: Number, default: 14, min: 0 },
    features: { type: [String], default: [] },
    limits: {
      maxStaff: { type: Number, default: 5, min: 1 },
      maxTables: { type: Number, default: 15, min: 1 },
      maxMenuItems: { type: Number, default: 150, min: 1 },
    },
    modules: {
      pos: { type: Boolean, default: true },
      qrMenu: { type: Boolean, default: true },
      kds: { type: Boolean, default: true },
      reports: { type: Boolean, default: true },
      exports: { type: Boolean, default: true },
      multiStaff: { type: Boolean, default: true },
      mobileApp: { type: Boolean, default: false },
    },
    isHighlighted: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SubscriptionPlan', subscriptionPlanSchema);
