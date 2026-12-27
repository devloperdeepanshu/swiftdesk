const mongoose = require('mongoose');

const openingHoursSchema = new mongoose.Schema(
  {
    open: { type: String, default: '09:00' },
    close: { type: String, default: '23:00' },
    closedDays: { type: [String], default: [] },
  },
  { _id: false }
);

const billingPrefsSchema = new mongoose.Schema(
  {
    billPrefix: { type: String, default: 'SD', trim: true, maxlength: 10 },
    receiptHeader: { type: String, default: '', trim: true, maxlength: 200 },
    receiptFooter: { type: String, default: 'Thank you for dining with us! Powered by SwiftDesk.', trim: true, maxlength: 240 },
    showGstOnReceipt: { type: Boolean, default: true },
    autoPrintReceipt: { type: Boolean, default: false },
    roundOffGrandTotal: { type: Boolean, default: true },
  },
  { _id: false }
);

const restaurantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    ownerName: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true, maxlength: 30 },
    logo: { type: String, default: '' },
    address: { type: String, default: '', trim: true, maxlength: 300 },
    businessType: {
      type: String,
      enum: ['Restaurant', 'Cafe', 'Bakery', 'QSR', 'Cloud Kitchen', 'Food Truck', 'Fine Dining', 'Bar & Kitchen', 'Other'],
      default: 'Restaurant',
    },
    gstNumber: { type: String, default: '', trim: true, uppercase: true, maxlength: 25 },
    currency: { type: String, default: 'INR', uppercase: true, trim: true, maxlength: 6 },
    currencySymbol: { type: String, default: '₹', trim: true, maxlength: 5 },
    timezone: { type: String, default: 'Asia/Kolkata', trim: true },
    taxRate: { type: Number, default: 5, min: 0, max: 100 },
    taxInclusive: { type: Boolean, default: false },
    taxLabel: { type: String, default: 'GST', trim: true, maxlength: 20 },
    openingHours: { type: openingHoursSchema, default: () => ({}) },
    initialTableCount: { type: Number, default: 0, min: 0, max: 200 },
    billingPreferences: { type: billingPrefsSchema, default: () => ({}) },
    qrCodeToken: { type: String, required: true, unique: true, index: true },
    menuTheme: {
      style: { type: String, enum: ['auto', 'classic', 'luxury', 'funky'], default: 'auto' },
      welcomeText: { type: String, default: '', trim: true, maxlength: 80 },
      showWelcome: { type: Boolean, default: true },
      accentColor: { type: String, default: '', maxlength: 7 },
    },
    geoFence: {
      enabled: { type: Boolean, default: false },
      lat: { type: Number, default: null, min: -90, max: 90 },
      lng: { type: Number, default: null, min: -180, max: 180 },
      radiusMeters: { type: Number, default: 150, min: 50, max: 2000 },
    },
    offers: {
      type: [
        new mongoose.Schema(
          {
            title: { type: String, required: true, trim: true, maxlength: 80 },
            detail: { type: String, default: '', trim: true, maxlength: 160 },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    androidApkUrl: { type: String, default: '', trim: true },
    appDisplayName: { type: String, default: '', trim: true, maxlength: 40 },
    onboardingCompleted: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
      index: true,
    },
    suspensionReason: { type: String, default: '' },
    orderCounter: { type: Number, default: 0 },
  },
  { timestamps: true }
);

restaurantSchema.index({ createdAt: -1 });
restaurantSchema.index({ name: 'text', email: 'text', slug: 'text' });

module.exports = mongoose.model('Restaurant', restaurantSchema);
