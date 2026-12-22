const Notification = require('../models/Notification');
const { isValidObjectId } = require('../middleware/validate');

async function listNotifications(req, res, next) {
  try {
    const [items, unreadCount] = await Promise.all([
      Notification.find({ restaurantId: req.restaurantId })
        .sort({ createdAt: -1 })
        .limit(60)
        .lean(),
      Notification.countDocuments({ restaurantId: req.restaurantId, isRead: false }),
    ]);

    return res.json({ success: true, data: items, unreadCount });
  } catch (err) {
    next(err);
  }
}

async function markRead(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification ID.' });
    }
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.restaurantId },
      { isRead: true },
      { new: true }
    );
    if (!notif) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }
    return res.json({ success: true, data: notif });
  } catch (err) {
    next(err);
  }
}

async function markAllRead(req, res, next) {
  try {
    await Notification.updateMany(
      { restaurantId: req.restaurantId, isRead: false },
      { isRead: true }
    );
    return res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
}

async function clearNotifications(req, res, next) {
  try {
    await Notification.deleteMany({ restaurantId: req.restaurantId });
    return res.json({ success: true, message: 'Notifications cleared.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { listNotifications, markRead, markAllRead, clearNotifications };
