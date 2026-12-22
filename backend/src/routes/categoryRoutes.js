const express = require('express');
const router = express.Router();
const controller = require('../controllers/categoryController');
const { authenticate } = require('../middleware/auth');
const { enforceTenant } = require('../middleware/tenant');
const { requirePermission } = require('../middleware/rbac');

router.use(authenticate, enforceTenant);
router.get('/', controller.listCategories);
router.post('/', requirePermission('manageMenu', ['owner']), controller.createCategory);
router.put('/:id', requirePermission('manageMenu', ['owner']), controller.updateCategory);
router.delete('/:id', requirePermission('manageMenu', ['owner']), controller.deleteCategory);

module.exports = router;
