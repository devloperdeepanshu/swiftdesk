const express = require('express');
const router = express.Router();
const controller = require('../controllers/notificationController');
const { authenticate } = require('../middleware/auth');
const { enforceTenant } = require('../middleware/tenant');

router.use(authenticate, enforceTenant);
router.get('/', controller.listNotifications);
router.patch('/read-all', controller.markAllRead);
router.patch('/:id/read', controller.markRead);
router.delete('/', controller.clearNotifications);

module.exports = router;
