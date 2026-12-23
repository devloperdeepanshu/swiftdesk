const { v2: cloudinary } = require('cloudinary');
const env = require('./env');

function resolveCloudinaryCredentials() {
  if (env.cloudinaryUrl && env.cloudinaryUrl.startsWith('cloudinary://')) {
    try {
      const parsed = new URL(env.cloudinaryUrl);
      return {
        cloud_name: parsed.hostname,
        api_key: decodeURIComponent(parsed.username),
        api_secret: decodeURIComponent(parsed.password),
      };
    } catch (err) {
      // fall back to individual variables
    }
  }
  return {
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
  };
}

function isCloudinaryConfigured() {
  const c = resolveCloudinaryCredentials();
  return Boolean(c.cloud_name && c.api_key && c.api_secret);
}

function getCloudinary() {
  if (!isCloudinaryConfigured()) {
    return null;
  }
  const c = resolveCloudinaryCredentials();
  cloudinary.config({
    cloud_name: c.cloud_name,
    api_key: c.api_key,
    api_secret: c.api_secret,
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
        if (error) {
          const wrapped = new Error(error.message || 'Cloudinary upload failed.');
          // Never return 401 for 3rd-party upstream auth failures so clients don't log users out
          const upstreamCode = Number(error.http_code || 0);
          wrapped.statusCode = upstreamCode === 401 ? 502 : upstreamCode >= 400 && upstreamCode < 600 ? upstreamCode : 502;
          wrapped.code = 'CLOUDINARY_UPLOAD_ERROR';
          return reject(wrapped);
        }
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
