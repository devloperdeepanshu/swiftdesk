const express = require('express');
const router = express.Router();
const controller = require('../controllers/qrPublicController');
const { publicOrderLimiter } = require('../middleware/rateLimiter');

router.get('/menu/:qrToken', controller.getPublicMenu);
router.post('/menu/:qrToken/order', publicOrderLimiter, controller.placePublicOrder);
router.get('/track/:trackingToken', controller.trackPublicOrder);
router.get('/app-manifest/:qrToken', controller.getBrandedAppManifest);

module.exports = router;
