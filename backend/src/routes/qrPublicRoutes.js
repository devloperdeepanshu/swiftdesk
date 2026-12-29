const express = require('express');
const router = express.Router();
const controller = require('../controllers/qrPublicController');
const { publicOrderLimiter } = require('../middleware/rateLimiter');

router.get('/menu/:qrToken', controller.getPublicMenu);
router.post('/menu/:qrToken/order', publicOrderLimiter, controller.placePublicOrder);
router.post('/menu/:qrToken/assist', publicOrderLimiter, controller.requestAssist);
router.post('/track/:trackingToken/assist', publicOrderLimiter, controller.requestTrackAssist);
router.post('/track/:trackingToken/rate', publicOrderLimiter, controller.ratePublicOrder);
router.get('/track/:trackingToken', controller.trackPublicOrder);
router.get('/app-manifest/:qrToken', controller.getBrandedAppManifest);

module.exports = router;
