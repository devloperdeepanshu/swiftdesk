const Notification = require('../models/Notification');

let ioInstance = null;

function setSocketIO(io) {
  ioInstance = io;
}

function getSocketIO() {
  return ioInstance;
}

async function createAndEmitNotification({ restaurantId, title, message, type, link = '', metadata = {} }) {
  try {
    const doc = await Notification.create({
      restaurantId,
      title,
      message,
      type,
      link,
      metadata,
    });
    if (ioInstance) {
      ioInstance.to(`restaurant:${String(restaurantId)}`).emit('notification:new', doc);
    }
    return doc;
  } catch (err) {
    console.error('Failed to create notification:', err.message);
    return null;
  }
}

function emitToRestaurant(restaurantId, event, payload) {
  if (ioInstance) {
    ioInstance.to(`restaurant:${String(restaurantId)}`).emit(event, payload);
  }
}

function emitOrderTrackingUpdate(trackingToken, payload) {
  if (ioInstance && trackingToken) {
    ioInstance.to(`track:${trackingToken}`).emit('order:track_update', payload);
  }
}

module.exports = {
  setSocketIO,
  getSocketIO,
  createAndEmitNotification,
  emitToRestaurant,
  emitOrderTrackingUpdate,
};
