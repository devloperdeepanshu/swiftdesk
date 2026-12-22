const express = require('express');
const router = express.Router();
const controller = require('../controllers/menuItemController');
const { authenticate } = require('../middleware/auth');
const { enforceTenant } = require('../middleware/tenant');
const { requirePermission } = require('../middleware/rbac');

router.use(authenticate, enforceTenant);
router.get('/', controller.listMenuItems);
router.post('/', requirePermission('manageMenu', ['owner']), controller.createMenuItem);
router.put('/:id', requirePermission('manageMenu', ['owner']), controller.updateMenuItem);
router.delete('/:id', requirePermission('manageMenu', ['owner']), controller.deleteMenuItem);

module.exports = router;
