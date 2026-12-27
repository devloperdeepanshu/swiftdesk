const express = require('express');
const router = express.Router();
const controller = require('../controllers/restaurantController');
const { authenticate } = require('../middleware/auth');
const { enforceTenant } = require('../middleware/tenant');
const { requireRoles } = require('../middleware/rbac');

router.use(authenticate, enforceTenant);
router.get('/profile', controller.getProfile);
router.get('/mobile-app', controller.getMobileAppStatus);
router.post('/request-apk', requireRoles('owner', 'manager'), controller.requestBrandedApk);
router.post('/onboarding', requireRoles('owner'), controller.completeOnboarding);
router.get('/activity', requireRoles('owner', 'manager'), controller.listActivity);
router.put('/settings', requireRoles('owner', 'manager'), controller.updateSettings);

router.put('/location', requireRoles('owner', 'manager'), controller.updateGeoFence);

module.exports = router;
