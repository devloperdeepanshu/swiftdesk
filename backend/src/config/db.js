const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;

async function connectDB() {
  mongoose.set('strictQuery', true);

  let uri = env.mongodbUri;

  if (!env.isProd && env.useInMemoryDb) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 2000 });
      console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
      return mongoose.connection;
    } catch (err) {
      console.warn('Local MongoDB not reachable; starting mongodb-memory-server for local development...');
      const { MongoMemoryServer } = require('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create({
        instance: { dbName: 'swiftdesk' },
      });
      uri = memoryServer.getUri();
    }
  }

  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

function isUsingMemoryDb() {
  return Boolean(memoryServer);
}

module.exports = { connectDB, disconnectDB, isUsingMemoryDb };
