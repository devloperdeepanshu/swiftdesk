const express = require('express');
const router = express.Router();
const controller = require('../controllers/tableController');
const { authenticate } = require('../middleware/auth');
const { enforceTenant } = require('../middleware/tenant');
const { requirePermission, requireRoles } = require('../middleware/rbac');

router.use(authenticate, enforceTenant);
router.get('/', controller.listTables);
router.post('/', requirePermission('manageTables', ['owner']), controller.createTable);
router.put('/:id', requirePermission('manageTables', ['owner']), controller.updateTable);
router.post('/:id/close', requireRoles('owner', 'manager', 'cashier'), controller.closeTable);
router.delete('/:id/requests/:type', requireRoles('owner', 'manager', 'cashier'), controller.resolveTableRequest);
router.delete('/:id', requirePermission('manageTables', ['owner']), controller.deleteTable);

module.exports = router;
