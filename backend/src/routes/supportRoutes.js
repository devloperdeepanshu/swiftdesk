const express = require('express');
const router = express.Router();
const controller = require('../controllers/supportController');
const { authLimiter } = require('../middleware/rateLimiter');

router.post('/', authLimiter, controller.createSupportRequest);

module.exports = router;
