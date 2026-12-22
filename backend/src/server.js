const http = require('http');
const bcrypt = require('bcryptjs');
const env = require('./config/env');
const { connectDB, isUsingMemoryDb } = require('./config/db');
const app = require('./app');
const { initSocket } = require('./socket');
const SuperAdmin = require('./models/SuperAdmin');
const { ensureDefaultPlans } = require('./controllers/authController');

async function bootstrapDefaults() {
  await ensureDefaultPlans();

  const existingAdmin = await SuperAdmin.findOne({ email: env.superAdminEmail.toLowerCase() });
  if (!existingAdmin && env.isProd && !process.env.SUPER_ADMIN_PASSWORD) {
    console.warn('SUPER_ADMIN_PASSWORD is not set; skipping Super Admin creation with the public default.');
  } else if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(env.superAdminPassword, 12);
    await SuperAdmin.create({
      name: env.superAdminName,
      email: env.superAdminEmail.toLowerCase(),
      passwordHash,
      role: 'super_admin',
    });
    console.log(`Super Admin initialized: ${env.superAdminEmail}`);
  }
}

async function startServer() {
  try {
    await connectDB();
    await bootstrapDefaults();

    if (isUsingMemoryDb()) {
      const { seedDemoData } = require('./seeds/seed');
      await seedDemoData({ skipConnect: true, silent: true });
      console.log('In-memory dev DB detected: seeded starter plans, Super Admin, and demo workspace.');
    }

    const httpServer = http.createServer(app);
    initSocket(httpServer);

    httpServer.listen(env.port, () => {
      console.log(`SwiftDesk API running on http://localhost:${env.port} (${env.nodeEnv})`);
    });
  } catch (err) {
    console.error('Failed to start SwiftDesk server:', err);
    process.exit(1);
  }
}

startServer();
