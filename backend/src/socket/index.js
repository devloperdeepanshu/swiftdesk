const { Server } = require('socket.io');
const env = require('../config/env');
const { verifyUserToken } = require('../utils/jwt');
const { setSocketIO } = require('../utils/notifications');
const User = require('../models/User');

function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (env.isOriginAllowed(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Socket origin not allowed: ${origin}`));
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    // Authenticated tenant staff room join
    socket.on('join:restaurant', async ({ token }) => {
      try {
        if (!token) return;
        const payload = verifyUserToken(token);
        const user = await User.findById(payload.sub).select('restaurantId isActive role').lean();
        if (!user || !user.isActive || String(user.restaurantId) !== String(payload.rid)) {
          return;
        }
        const room = `restaurant:${String(user.restaurantId)}`;
        socket.join(room);
        socket.emit('joined:restaurant', { restaurantId: String(user.restaurantId) });
      } catch (err) {
        socket.emit('auth_error', { message: 'Socket authentication failed.' });
      }
    });

    // Public customer order tracking room (scoped strictly to opaque trackingToken)
    socket.on('join:track', ({ trackingToken }) => {
      if (typeof trackingToken === 'string' && /^[a-zA-Z0-9_-]{12,80}$/.test(trackingToken)) {
        socket.join(`track:${trackingToken}`);
      }
    });

    socket.on('leave:track', ({ trackingToken }) => {
      if (typeof trackingToken === 'string') {
        socket.leave(`track:${trackingToken}`);
      }
    });
  });

  setSocketIO(io);
  return io;
}

module.exports = { initSocket };
