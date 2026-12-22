const { v2: cloudinary } = require('cloudinary');
const env = require('./env');

function isCloudinaryConfigured() {
  return Boolean(env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret);
}

function getCloudinary() {
  if (!isCloudinaryConfigured()) {
    return null;
  }
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  });
  return cloudinary;
}

function uploadBufferToCloudinary(buffer, { restaurantId, category = 'menu' }) {
  return new Promise((resolve, reject) => {
    const client = getCloudinary();
    if (!client) {
      const err = new Error('Cloudinary is not fully configured.');
      err.statusCode = 503;
      err.code = 'CLOUDINARY_NOT_CONFIGURED';
      return reject(err);
    }

    const safeCategory = category === 'logo' ? 'logo' : 'menu';
    const folder = `swiftdesk/${String(restaurantId)}/${safeCategory}`;

    const stream = client.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [
          safeCategory === 'logo'
            ? { width: 512, height: 512, crop: 'limit', quality: 'auto', fetch_format: 'auto' }
            : { width: 1000, height: 1000, crop: 'limit', quality: 'auto', fetch_format: 'auto' },
        ],
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    stream.end(buffer);
  });
}

async function deleteCloudinaryImage(publicId, restaurantId) {
  const client = getCloudinary();
  if (!client) return null;
  const expectedPrefix = `swiftdesk/${String(restaurantId)}/`;
  if (!String(publicId || '').startsWith(expectedPrefix)) {
    const err = new Error('You do not have permission to delete this image.');
    err.statusCode = 403;
    throw err;
  }
  return client.uploader.destroy(publicId, { resource_type: 'image' });
}

module.exports = {
  isCloudinaryConfigured,
  getCloudinary,
  uploadBufferToCloudinary,
  deleteCloudinaryImage,
};
