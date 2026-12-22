const Category = require('../models/Category');
const MenuItem = require('../models/MenuItem');
const { sanitizeString, isValidObjectId } = require('../middleware/validate');
const { emitToRestaurant } = require('../utils/notifications');

async function listCategories(req, res, next) {
  try {
    const categories = await Category.find({ restaurantId: req.restaurantId })
      .sort({ sortOrder: 1, name: 1 })
      .lean();

    const itemCounts = await MenuItem.aggregate([
      { $match: { restaurantId: req.restaurantId } },
      { $group: { _id: '$categoryId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(itemCounts.map((c) => [String(c._id), c.count]));

    const data = categories.map((cat) => ({
      ...cat,
      itemCount: countMap.get(String(cat._id)) || 0,
    }));

    return res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const name = sanitizeString(req.body.name, 80);
    if (!name) {
      return res.status(400).json({ success: false, message: 'Category name is required.' });
    }
    const category = await Category.create({
      restaurantId: req.restaurantId,
      name,
      description: sanitizeString(req.body.description, 240),
      sortOrder: Number(req.body.sortOrder || 0),
      isActive: req.body.isActive !== false,
    });

    emitToRestaurant(req.restaurantId, 'menu:updated', { type: 'category_created' });

    return res.status(201).json({
      success: true,
      message: 'Category created.',
      data: category,
    });
  } catch (err) {
    next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid category ID.' });
    }
    const category = await Category.findOne({
      _id: req.params.id,
      restaurantId: req.restaurantId,
    });
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    if (req.body.name !== undefined) {
      const name = sanitizeString(req.body.name, 80);
      if (!name) return res.status(400).json({ success: false, message: 'Category name cannot be empty.' });
      category.name = name;
    }
    if (req.body.description !== undefined) category.description = sanitizeString(req.body.description, 240);
    if (req.body.sortOrder !== undefined) category.sortOrder = Number(req.body.sortOrder || 0);
    if (req.body.isActive !== undefined) category.isActive = Boolean(req.body.isActive);

    await category.save();
    emitToRestaurant(req.restaurantId, 'menu:updated', { type: 'category_updated' });

    return res.json({ success: true, message: 'Category updated.', data: category });
  } catch (err) {
    next(err);
  }
}

async function deleteCategory(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid category ID.' });
    }
    const category = await Category.findOne({
      _id: req.params.id,
      restaurantId: req.restaurantId,
    });
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    const linkedItems = await MenuItem.countDocuments({
      restaurantId: req.restaurantId,
      categoryId: category._id,
    });
    if (linkedItems > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete "${category.name}" because it still has ${linkedItems} menu item(s). Move or delete them first.`,
      });
    }

    await category.deleteOne();
    emitToRestaurant(req.restaurantId, 'menu:updated', { type: 'category_deleted' });

    return res.json({ success: true, message: 'Category deleted.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { listCategories, createCategory, updateCategory, deleteCategory };
