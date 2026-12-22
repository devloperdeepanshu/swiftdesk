const mongoose = require('mongoose');

const variantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const addonSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const menuItemSchema = new mongoose.Schema(
  {
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: true,
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 400 },
    price: { type: Number, required: true, min: 0 },
    image: { type: String, default: '' },
    foodType: {
      type: String,
      enum: ['veg', 'non_veg', 'vegan', 'beverage', 'other'],
      default: 'veg',
    },
    variants: { type: [variantSchema], default: [] },
    // Name of the plain-price size shown beside variants; empty means only the variants can be ordered.
    baseLabel: { type: String, default: 'Regular', trim: true, maxlength: 30 },
    addons: { type: [addonSchema], default: [] },
    isAvailable: { type: Boolean, default: true, index: true },
    isPopular: { type: Boolean, default: false, index: true },
    sortOrder: { type: Number, default: 0 },
    preparationTimeMinutes: { type: Number, default: 15, min: 1, max: 180 },
  },
  { timestamps: true }
);

menuItemSchema.index({ restaurantId: 1, categoryId: 1, isAvailable: 1 });
menuItemSchema.index({ restaurantId: 1, isPopular: 1 });
menuItemSchema.index({ restaurantId: 1, name: 'text', description: 'text' });

module.exports = mongoose.model('MenuItem', menuItemSchema);
