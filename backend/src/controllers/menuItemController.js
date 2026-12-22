const MenuItem = require('../models/MenuItem');
const Category = require('../models/Category');
const { sanitizeString, isValidObjectId } = require('../middleware/validate');
const { emitToRestaurant } = require('../utils/notifications');

function sanitizeVariants(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((v) => ({
      name: sanitizeString(v?.name, 60),
      price: Math.max(0, Number(v?.price || 0)),
    }))
    .filter((v) => v.name);
}

function sanitizeAddons(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((a) => ({
      name: sanitizeString(a?.name, 60),
      price: Math.max(0, Number(a?.price || 0)),
    }))
    .filter((a) => a.name);
}

async function listMenuItems(req, res, next) {
  try {
    const query = { restaurantId: req.restaurantId };

    if (req.query.categoryId && isValidObjectId(req.query.categoryId)) {
      query.categoryId = req.query.categoryId;
    }
    if (req.query.available === 'true') query.isAvailable = true;
    if (req.query.available === 'false') query.isAvailable = false;
    if (req.query.popular === 'true') query.isPopular = true;
    if (req.query.foodType) query.foodType = req.query.foodType;
    if (req.query.search) {
      const escaped = String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { description: { $regex: escaped, $options: 'i' } },
      ];
    }

    const items = await MenuItem.find(query)
      .populate('categoryId', 'name isActive')
      .sort({ isPopular: -1, sortOrder: 1, name: 1 })
      .lean();

    return res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

async function createMenuItem(req, res, next) {
  try {
    const maxItems = req.subscription?.limitsSnapshot?.maxMenuItems || 400;
    const currentCount = await MenuItem.countDocuments({ restaurantId: req.restaurantId });
    if (currentCount >= maxItems) {
      return res.status(403).json({
        success: false,
        code: 'PLAN_LIMIT_REACHED',
        message: `Your current plan allows up to ${maxItems} menu items. Upgrade to add more.`,
      });
    }

    const name = sanitizeString(req.body.name, 120);
    const price = Number(req.body.price);
    const categoryId = req.body.categoryId;

    if (!name) return res.status(400).json({ success: false, message: 'Item name is required.' });
    if (!Number.isFinite(price) || price < 0) {
      return res.status(400).json({ success: false, message: 'Valid item price is required.' });
    }
    if (!isValidObjectId(categoryId)) {
      return res.status(400).json({ success: false, message: 'Valid category is required.' });
    }

    const category = await Category.findOne({ _id: categoryId, restaurantId: req.restaurantId });
    if (!category) {
      return res.status(404).json({ success: false, message: 'Selected category not found.' });
    }

    const item = await MenuItem.create({
      restaurantId: req.restaurantId,
      categoryId: category._id,
      name,
      description: sanitizeString(req.body.description, 400),
      price,
      image: sanitizeString(req.body.image, 500),
      foodType: req.body.foodType || 'veg',
      variants: sanitizeVariants(req.body.variants),
      baseLabel: req.body.baseLabel === undefined ? 'Regular' : sanitizeString(req.body.baseLabel, 30),
      addons: sanitizeAddons(req.body.addons),
      isAvailable: req.body.isAvailable !== false,
      isPopular: Boolean(req.body.isPopular),
      sortOrder: Number(req.body.sortOrder || 0),
      preparationTimeMinutes: Math.max(1, Math.min(180, Number(req.body.preparationTimeMinutes || 15))),
    });

    await item.populate('categoryId', 'name isActive');
    emitToRestaurant(req.restaurantId, 'menu:updated', { type: 'item_created', itemId: item._id });

    return res.status(201).json({ success: true, message: 'Menu item added.', data: item });
  } catch (err) {
    next(err);
  }
}

async function updateMenuItem(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid menu item ID.' });
    }
    const item = await MenuItem.findOne({ _id: req.params.id, restaurantId: req.restaurantId });
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found.' });
    }

    if (req.body.categoryId !== undefined) {
      if (!isValidObjectId(req.body.categoryId)) {
        return res.status(400).json({ success: false, message: 'Invalid category ID.' });
      }
      const cat = await Category.findOne({ _id: req.body.categoryId, restaurantId: req.restaurantId });
      if (!cat) return res.status(404).json({ success: false, message: 'Selected category not found.' });
      item.categoryId = cat._id;
    }

    if (req.body.name !== undefined) {
      const name = sanitizeString(req.body.name, 120);
      if (!name) return res.status(400).json({ success: false, message: 'Item name cannot be empty.' });
      item.name = name;
    }
    if (req.body.description !== undefined) item.description = sanitizeString(req.body.description, 400);
    if (req.body.price !== undefined) {
      const price = Number(req.body.price);
      if (!Number.isFinite(price) || price < 0) {
        return res.status(400).json({ success: false, message: 'Invalid item price.' });
      }
      item.price = price;
    }
    if (req.body.image !== undefined) item.image = sanitizeString(req.body.image, 500);
    if (req.body.foodType !== undefined) item.foodType = req.body.foodType;
    if (req.body.baseLabel !== undefined) item.baseLabel = sanitizeString(req.body.baseLabel, 30);
    if (req.body.variants !== undefined) item.variants = sanitizeVariants(req.body.variants);
    if (req.body.addons !== undefined) item.addons = sanitizeAddons(req.body.addons);
    if (req.body.isAvailable !== undefined) item.isAvailable = Boolean(req.body.isAvailable);
    if (req.body.isPopular !== undefined) item.isPopular = Boolean(req.body.isPopular);
    if (req.body.sortOrder !== undefined) item.sortOrder = Number(req.body.sortOrder || 0);
    if (req.body.preparationTimeMinutes !== undefined) {
      item.preparationTimeMinutes = Math.max(1, Math.min(180, Number(req.body.preparationTimeMinutes || 15)));
    }

    await item.save();
    await item.populate('categoryId', 'name isActive');
    emitToRestaurant(req.restaurantId, 'menu:updated', { type: 'item_updated', itemId: item._id });

    return res.json({ success: true, message: 'Menu item updated.', data: item });
  } catch (err) {
    next(err);
  }
}

async function deleteMenuItem(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid menu item ID.' });
    }
    const item = await MenuItem.findOneAndDelete({
      _id: req.params.id,
      restaurantId: req.restaurantId,
    });
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found.' });
    }

    emitToRestaurant(req.restaurantId, 'menu:updated', { type: 'item_deleted', itemId: item._id });

    return res.json({ success: true, message: 'Menu item deleted.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { listMenuItems, createMenuItem, updateMenuItem, deleteMenuItem };
