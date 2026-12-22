const express = require('express');
const router = express.Router();
const controller = require('../controllers/dashboardController');
const { authenticate } = require('../middleware/auth');
const { enforceTenant } = require('../middleware/tenant');
const { requireRoles } = require('../middleware/rbac');

router.use(authenticate, enforceTenant, requireRoles('owner', 'manager', 'cashier'));
router.get('/overview', controller.getDashboardOverview);

module.exports = router;
