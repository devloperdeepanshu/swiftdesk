const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      default: null,
      index: true,
    },
    actorType: {
      type: String,
      enum: ['user', 'super_admin', 'system', 'customer'],
      default: 'user',
    },
    actorId: { type: String, default: '' },
    actorName: { type: String, default: 'System' },
    action: { type: String, required: true, trim: true, index: true },
    entity: { type: String, required: true, trim: true },
    entityId: { type: String, default: '' },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    ipAddress: { type: String, default: '' },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ restaurantId: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
