const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema(
  {
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: true,
      unique: true,
      index: true,
    },
    planId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SubscriptionPlan',
      required: true,
    },
    planCode: { type: String, required: true },
    planName: { type: String, required: true },
    billingCycle: {
      type: String,
      enum: ['trial', 'monthly', 'yearly'],
      default: 'trial',
    },
    status: {
      type: String,
      enum: ['trial', 'active', 'past_due', 'cancelled', 'expired'],
      default: 'trial',
      index: true,
    },
    trialStartAt: { type: Date, default: Date.now },
    trialEndAt: { type: Date, default: null },
    currentPeriodStart: { type: Date, default: Date.now },
    currentPeriodEnd: { type: Date, default: null },
    renewalDate: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    limitsSnapshot: {
      maxStaff: { type: Number, default: 5 },
      maxTables: { type: Number, default: 15 },
      maxMenuItems: { type: Number, default: 150 },
    },
    modulesSnapshot: {
      pos: { type: Boolean, default: true },
      qrMenu: { type: Boolean, default: true },
      kds: { type: Boolean, default: true },
      reports: { type: Boolean, default: true },
      exports: { type: Boolean, default: true },
      multiStaff: { type: Boolean, default: true },
      mobileApp: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Subscription', subscriptionSchema);
