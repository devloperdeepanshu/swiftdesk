const AuditLog = require('../models/AuditLog');

async function logAudit({
  restaurantId = null,
  actorType = 'user',
  actorId = '',
  actorName = 'System',
  action,
  entity,
  entityId = '',
  details = {},
  ipAddress = '',
}) {
  try {
    await AuditLog.create({
      restaurantId,
      actorType,
      actorId: String(actorId || ''),
      actorName: String(actorName || 'System'),
      action,
      entity,
      entityId: String(entityId || ''),
      details,
      ipAddress: String(ipAddress || ''),
    });
  } catch (err) {
    console.error('Audit log write failed:', err.message);
  }
}

module.exports = { logAudit };
