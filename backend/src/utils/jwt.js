const jwt = require('jsonwebtoken');
const env = require('../config/env');

function signUserToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      rid: user.restaurantId.toString(),
      role: user.role,
      type: 'tenant_user',
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function verifyUserToken(token) {
  const payload = jwt.verify(token, env.jwtSecret);
  if (payload.type !== 'tenant_user') {
    throw new Error('Invalid token type');
  }
  return payload;
}

function signSuperAdminToken(admin) {
  return jwt.sign(
    {
      sub: admin._id.toString(),
      role: 'super_admin',
      type: 'super_admin',
    },
    env.superAdminJwtSecret,
    { expiresIn: env.superAdminJwtExpiresIn }
  );
}

function verifySuperAdminToken(token) {
  const payload = jwt.verify(token, env.superAdminJwtSecret);
  if (payload.type !== 'super_admin') {
    throw new Error('Invalid admin token type');
  }
  return payload;
}

module.exports = {
  signUserToken,
  verifyUserToken,
  signSuperAdminToken,
  verifySuperAdminToken,
};
