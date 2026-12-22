const express = require('express');
const router = express.Router();
const controller = require('../controllers/restaurantController');
const { authenticate } = require('../middleware/auth');
const { enforceTenant } = require('../middleware/tenant');
const { requireRoles } = require('../middleware/rbac');

router.use(authenticate, enforceTenant);
router.get('/profile', controller.getProfile);
router.get('/mobile-app', controller.getMobileAppStatus);
router.post('/request-apk', requireRoles('owner'), controller.requestBrandedApk);
router.post('/onboarding', requireRoles('owner'), controller.completeOnboarding);
router.put('/settings', requireRoles('owner'), controller.updateSettings);

module.exports = router;
