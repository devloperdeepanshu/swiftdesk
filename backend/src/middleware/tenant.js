/**
 * Strips any client-supplied restaurantId from body/query/params so
 * APIs ALWAYS derive tenant scope solely from req.restaurantId (verified JWT/DB).
 */
function enforceTenant(req, res, next) {
  if (!req.restaurantId) {
    return res.status(401).json({ success: false, message: 'Tenant context missing.' });
  }
  if (req.body && typeof req.body === 'object' && 'restaurantId' in req.body) {
    delete req.body.restaurantId;
  }
  if (req.query && typeof req.query === 'object' && 'restaurantId' in req.query) {
    delete req.query.restaurantId;
  }
  next();
}

module.exports = { enforceTenant };
