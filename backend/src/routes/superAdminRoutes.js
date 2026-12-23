const express = require('express');
const router = express.Router();
const controller = require('../controllers/superAdminController');
const { authenticateSuperAdmin } = require('../middleware/superAdminAuth');
const { authLimiter } = require('../middleware/rateLimiter');

router.post('/login', authLimiter, controller.login);

router.use(authenticateSuperAdmin);
router.get('/me', controller.me);
router.get('/overview', controller.getOverview);
router.get('/restaurants', controller.listRestaurants);
router.patch('/restaurants/:id/status', controller.updateRestaurantStatus);
router.patch('/restaurants/:id/plan', controller.assignRestaurantPlan);
router.patch('/restaurants/:id/subscription', controller.changeSubscription);
router.patch('/restaurants/:id/apk', controller.updateRestaurantApk);
router.get('/plans', controller.listPlans);
router.post('/plans', controller.upsertPlan);
router.get('/support', controller.listSupportRequests);
router.patch('/support/:id', controller.updateSupportRequest);
router.get('/activity', controller.listActivity);

module.exports = router;
