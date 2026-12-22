const express = require('express');
const router = express.Router();
const controller = require('../controllers/subscriptionController');
const { authenticate } = require('../middleware/auth');
const { enforceTenant } = require('../middleware/tenant');
const { requireRoles } = require('../middleware/rbac');

router.get('/plans', controller.listPublicPlans);
router.post('/webhook/razorpay', controller.razorpayWebhook);

router.use(authenticate, enforceTenant);
router.get('/me', controller.getMySubscription);
router.post('/checkout', requireRoles('owner'), controller.createCheckoutOrder);
router.post('/verify', requireRoles('owner'), controller.verifyCheckoutPayment);
router.post('/cancel', requireRoles('owner'), controller.cancelSubscription);

module.exports = router;
