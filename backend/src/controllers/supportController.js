const SupportRequest = require('../models/SupportRequest');
const { isValidEmail, sanitizeString } = require('../middleware/validate');

async function createSupportRequest(req, res, next) {
  try {
    const name = sanitizeString(req.body.name || req.user?.name, 100);
    const email = String(req.body.email || req.user?.email || '').trim().toLowerCase();
    const phone = sanitizeString(req.body.phone || req.restaurant?.phone, 30);
    const businessName = sanitizeString(req.body.businessName || req.restaurant?.name, 120);
    const subject = sanitizeString(req.body.subject, 160);
    const message = sanitizeString(req.body.message, 2000);

    if (!name || !isValidEmail(email) || !subject || !message) {
      return res.status(400).json({
        success: false,
        message: 'Name, valid email, subject, and message are required.',
      });
    }

    const ticket = await SupportRequest.create({
      restaurantId: req.restaurantId || null,
      name,
      email,
      phone,
      businessName,
      subject,
      message,
    });

    return res.status(201).json({
      success: true,
      message: 'Your support request has been submitted. Our team will reach out shortly.',
      data: ticket,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { createSupportRequest };
