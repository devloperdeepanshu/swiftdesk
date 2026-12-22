const express = require('express');
const router = express.Router();
const controller = require('../controllers/reportController');
const { authenticate } = require('../middleware/auth');
const { enforceTenant } = require('../middleware/tenant');
const { requirePermission, requireModule } = require('../middleware/rbac');

router.use(authenticate, enforceTenant, requirePermission('viewReports', ['owner']), requireModule('reports'));
router.get('/', controller.getReports);
router.get('/export', requireModule('exports'), controller.exportReports);

module.exports = router;
