const express = require('express');
const router = express.Router();
const controller = require('../controllers/orderController');
const { authenticate } = require('../middleware/auth');
const { enforceTenant } = require('../middleware/tenant');
const { requireRoles, requireActiveSubscription, requireModule } = require('../middleware/rbac');

router.use(authenticate, enforceTenant);
router.get('/kds', requireModule('kds'), requireRoles('owner', 'manager', 'kitchen', 'cashier'), controller.listKdsOrders);
router.get('/', requireRoles('owner', 'manager', 'cashier', 'kitchen'), controller.listOrders);
router.get('/:id', requireRoles('owner', 'manager', 'cashier', 'kitchen'), controller.getOrderById);
router.post('/', requireActiveSubscription, requireRoles('owner', 'manager', 'cashier'), controller.createOrder);
router.patch('/:id/status', requireRoles('owner', 'manager', 'cashier', 'kitchen'), controller.updateOrderStatus);
router.post('/:id/payment', requireActiveSubscription, requireRoles('owner', 'manager', 'cashier'), controller.recordOrderPayment);

module.exports = router;
