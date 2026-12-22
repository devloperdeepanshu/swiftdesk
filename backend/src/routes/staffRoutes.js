const express = require('express');
const router = express.Router();
const controller = require('../controllers/staffController');
const { authenticate } = require('../middleware/auth');
const { enforceTenant } = require('../middleware/tenant');
const { requireRoles } = require('../middleware/rbac');

router.use(authenticate, enforceTenant, requireRoles('owner', 'manager'));
router.get('/', controller.listStaff);
router.post('/', controller.createStaff);
router.put('/:id', controller.updateStaff);
router.delete('/:id', controller.deleteStaff);

module.exports = router;
