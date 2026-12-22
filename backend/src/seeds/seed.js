const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const Restaurant = require('../models/Restaurant');
const User = require('../models/User');
const SuperAdmin = require('../models/SuperAdmin');
const Category = require('../models/Category');
const MenuItem = require('../models/MenuItem');
const Table = require('../models/Table');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const Subscription = require('../models/Subscription');
const Notification = require('../models/Notification');
const { ensureDefaultPlans } = require('../controllers/authController');
const { generateSecureToken, generateShortToken } = require('../utils/generators');

async function seedDemoData({ skipConnect = false, silent = false } = {}) {
  if (!skipConnect) {
    await connectDB();
  }
  await ensureDefaultPlans();

  const existingAdmin = await SuperAdmin.findOne({ email: env.superAdminEmail.toLowerCase() });
  if (!existingAdmin) {
    await SuperAdmin.create({
      name: env.superAdminName,
      email: env.superAdminEmail.toLowerCase(),
      passwordHash: await bcrypt.hash(env.superAdminPassword, 12),
      role: 'super_admin',
    });
  }

  const demoEmail = 'owner@blueflamecafe.in';
  let restaurant = await Restaurant.findOne({ slug: 'blue-flame-cafe' });

  if (!restaurant) {
    restaurant = await Restaurant.create({
      name: 'Blue Flame Café & Bistro',
      slug: 'blue-flame-cafe',
      ownerName: 'Aarav Mehta',
      email: demoEmail,
      phone: '+91 98765 43210',
      address: '42 Linking Road, Bandra West, Mumbai 400050',
      businessType: 'Cafe',
      gstNumber: '27AABCU9603R1ZM',
      currency: 'INR',
      currencySymbol: '₹',
      timezone: 'Asia/Kolkata',
      taxRate: 5,
      taxInclusive: false,
      taxLabel: 'GST',
      initialTableCount: 8,
      onboardingCompleted: true,
      qrCodeToken: `r_${generateSecureToken(12)}`,
      billingPreferences: {
        billPrefix: 'BFC',
        receiptHeader: 'Freshly brewed daily',
        receiptFooter: 'Thank you for visiting Blue Flame Café!',
        showGstOnReceipt: true,
        autoPrintReceipt: false,
        roundOffGrandTotal: true,
      },
      orderCounter: 5,
    });

    const growthPlan = await SubscriptionPlan.findOne({ code: 'growth' });
    const now = new Date();
    const end = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    await Subscription.create({
      restaurantId: restaurant._id,
      planId: growthPlan._id,
      planCode: growthPlan.code,
      planName: growthPlan.name,
      billingCycle: 'trial',
      status: 'trial',
      trialStartAt: now,
      trialEndAt: end,
      currentPeriodStart: now,
      currentPeriodEnd: end,
      renewalDate: end,
      limitsSnapshot: { ...growthPlan.limits },
      modulesSnapshot: { ...growthPlan.modules },
    });

    const ownerHash = await bcrypt.hash('Demo@1234', 12);
    const owner = await User.create({
      restaurantId: restaurant._id,
      name: 'Aarav Mehta',
      email: demoEmail,
      phone: '+91 98765 43210',
      passwordHash: ownerHash,
      role: 'owner',
      permissions: { manageMenu: true, viewReports: true, manageTables: true, manageOrders: true },
    });

    await User.create({
      restaurantId: restaurant._id,
      name: 'Priya Nair',
      email: 'cashier@blueflamecafe.in',
      phone: '+91 98765 43211',
      passwordHash: ownerHash,
      role: 'cashier',
      permissions: { manageMenu: false, viewReports: false, manageTables: true, manageOrders: true },
    });

    await User.create({
      restaurantId: restaurant._id,
      name: 'Rohan Sharma',
      email: 'kitchen@blueflamecafe.in',
      phone: '+91 98765 43212',
      passwordHash: ownerHash,
      role: 'kitchen',
      permissions: { manageMenu: false, viewReports: false, manageTables: false, manageOrders: true },
    });

    const catCoffee = await Category.create({ restaurantId: restaurant._id, name: 'Coffee & Brews', description: 'Specialty espresso and cold brews', sortOrder: 1 });
    const catFood = await Category.create({ restaurantId: restaurant._id, name: 'Burgers & Sandwiches', description: 'Grilled sourdough and artisan burgers', sortOrder: 2 });
    const catPizza = await Category.create({ restaurantId: restaurant._id, name: 'Wood-Fired Pizza', description: 'Hand-stretched thin crust pizzas', sortOrder: 3 });
    const catDessert = await Category.create({ restaurantId: restaurant._id, name: 'Desserts', description: 'Fresh baked sweet plates', sortOrder: 4 });

    const menuItems = await MenuItem.insertMany([
      {
        restaurantId: restaurant._id,
        categoryId: catCoffee._id,
        name: 'Signature Cappuccino',
        description: 'Double ristretto shot topped with velvety steamed milk foam.',
        price: 180,
        foodType: 'beverage',
        isPopular: true,
        variants: [
          { name: 'Regular', price: 180 },
          { name: 'Large', price: 230 },
        ],
        addons: [
          { name: 'Oat Milk', price: 45 },
          { name: 'Extra Espresso Shot', price: 40 },
          { name: 'Vanilla Syrup', price: 30 },
        ],
      },
      {
        restaurantId: restaurant._id,
        categoryId: catCoffee._id,
        name: 'Iced Caramel Macchiato',
        description: 'Chilled espresso layered with cold milk and house caramel drizzle.',
        price: 220,
        foodType: 'beverage',
        isPopular: true,
        variants: [
          { name: 'Regular', price: 220 },
          { name: 'Tall', price: 270 },
        ],
        addons: [{ name: 'Whipped Cream', price: 35 }],
      },
      {
        restaurantId: restaurant._id,
        categoryId: catCoffee._id,
        name: 'Classic Cold Brew',
        description: '18-hour slow steeped dark roast served over crystal ice.',
        price: 195,
        foodType: 'beverage',
      },
      {
        restaurantId: restaurant._id,
        categoryId: catFood._id,
        name: 'Crispy Paneer Melt Burger',
        description: 'Spiced cottage cheese patty, charred onions, mint mayo on brioche.',
        price: 280,
        foodType: 'veg',
        isPopular: true,
        addons: [
          { name: 'Extra Cheese', price: 40 },
          { name: 'Peri-Peri Fries', price: 90 },
        ],
      },
      {
        restaurantId: restaurant._id,
        categoryId: catFood._id,
        name: 'Smoked Chicken Club Sandwich',
        description: 'Herb-roasted chicken, egg, cheddar, crisp lettuce on toasted sourdough.',
        price: 320,
        foodType: 'non_veg',
        addons: [
          { name: 'Jalapeño Dip', price: 30 },
          { name: 'Side Fries', price: 85 },
        ],
      },
      {
        restaurantId: restaurant._id,
        categoryId: catPizza._id,
        name: 'Margherita Classico',
        description: 'San Marzano tomato sauce, fresh buffalo mozzarella and sweet basil.',
        price: 360,
        foodType: 'veg',
        isPopular: true,
        variants: [
          { name: '8 inch', price: 360 },
          { name: '12 inch', price: 540 },
        ],
        addons: [
          { name: 'Extra Mozzarella', price: 70 },
          { name: 'Chilli Oil', price: 25 },
        ],
      },
      {
        restaurantId: restaurant._id,
        categoryId: catPizza._id,
        name: 'Farmhouse Pesto Pizza',
        description: 'Roasted peppers, olives, zucchini and basil pesto finish.',
        price: 420,
        foodType: 'veg',
        variants: [
          { name: '8 inch', price: 420 },
          { name: '12 inch', price: 620 },
        ],
      },
      {
        restaurantId: restaurant._id,
        categoryId: catDessert._id,
        name: 'Belgian Chocolate Brownie',
        description: 'Warm fudgy dark chocolate brownie served with vanilla glaze.',
        price: 190,
        foodType: 'veg',
        isPopular: true,
        addons: [{ name: 'Vanilla Ice Cream Scoop', price: 65 }],
      },
    ]);

    const tables = [];
    for (let i = 1; i <= 8; i += 1) {
      tables.push({
        restaurantId: restaurant._id,
        tableNumber: String(i),
        label: `Table ${i}`,
        capacity: i % 3 === 0 ? 6 : i % 2 === 0 ? 4 : 2,
        zone: i <= 4 ? 'Main Hall' : 'Outdoor Patio',
        status: 'available',
        qrToken: `tbl_${generateSecureToken(12)}`,
      });
    }
    const createdTables = await Table.insertMany(tables);

    // Seed 3 real historical orders for today so demo dashboard shows real DB calculations
    const nowTime = new Date();
    const o1 = await Order.create({
      restaurantId: restaurant._id,
      orderNumber: 'BFC-DEMO-0001',
      billNumber: 'BILL-BFC-0001',
      trackingToken: generateShortToken('trk'),
      orderType: 'dine_in',
      source: 'pos',
      tableId: createdTables[0]._id,
      tableNumber: '1',
      customerName: 'Vikram Patel',
      items: [
        {
          menuItemId: menuItems[0]._id,
          categoryId: catCoffee._id,
          categoryName: catCoffee.name,
          name: menuItems[0].name,
          variantName: 'Large',
          unitPrice: 230,
          addons: [],
          addonsTotal: 0,
          quantity: 2,
          discountType: 'none',
          discountValue: 0,
          discountAmount: 0,
          lineSubtotal: 460,
          lineTotal: 460,
        },
        {
          menuItemId: menuItems[5]._id,
          categoryId: catPizza._id,
          categoryName: catPizza.name,
          name: menuItems[5].name,
          variantName: '8 inch',
          unitPrice: 360,
          addons: [],
          addonsTotal: 0,
          quantity: 1,
          discountType: 'none',
          discountValue: 0,
          discountAmount: 0,
          lineSubtotal: 360,
          lineTotal: 360,
        },
      ],
      subtotal: 820,
      taxableAmount: 820,
      taxRate: 5,
      taxLabel: 'GST',
      taxAmount: 41,
      roundOff: 0,
      grandTotal: 861,
      paymentMethod: 'upi',
      paymentStatus: 'paid',
      paidAt: nowTime,
      status: 'completed',
      statusHistory: [
        { status: 'pending', changedAt: nowTime, changedByName: owner.name },
        { status: 'completed', changedAt: nowTime, changedByName: owner.name },
      ],
      createdByUserId: owner._id,
      createdByName: owner.name,
    });

    await Payment.create({
      restaurantId: restaurant._id,
      orderId: o1._id,
      orderNumber: o1.orderNumber,
      billNumber: o1.billNumber,
      amount: o1.grandTotal,
      method: 'upi',
      status: 'completed',
      recordedByUserId: owner._id,
      recordedByName: owner.name,
    });

    const o2 = await Order.create({
      restaurantId: restaurant._id,
      orderNumber: 'BFC-DEMO-0002',
      billNumber: 'BILL-BFC-0002',
      trackingToken: generateShortToken('trk'),
      orderType: 'takeaway',
      source: 'pos',
      customerName: 'Neha Rao',
      items: [
        {
          menuItemId: menuItems[3]._id,
          categoryId: catFood._id,
          categoryName: catFood.name,
          name: menuItems[3].name,
          variantName: '',
          unitPrice: 280,
          addons: [{ name: 'Peri-Peri Fries', price: 90 }],
          addonsTotal: 90,
          quantity: 1,
          discountType: 'none',
          discountValue: 0,
          discountAmount: 0,
          lineSubtotal: 370,
          lineTotal: 370,
        },
      ],
      subtotal: 370,
      taxableAmount: 370,
      taxRate: 5,
      taxLabel: 'GST',
      taxAmount: 18.5,
      roundOff: 0.5,
      grandTotal: 389,
      paymentMethod: 'card',
      paymentStatus: 'paid',
      paidAt: nowTime,
      status: 'completed',
      statusHistory: [
        { status: 'pending', changedAt: nowTime, changedByName: owner.name },
        { status: 'completed', changedAt: nowTime, changedByName: owner.name },
      ],
      createdByUserId: owner._id,
      createdByName: owner.name,
    });

    await Payment.create({
      restaurantId: restaurant._id,
      orderId: o2._id,
      orderNumber: o2.orderNumber,
      billNumber: o2.billNumber,
      amount: o2.grandTotal,
      method: 'card',
      status: 'completed',
      recordedByUserId: owner._id,
      recordedByName: owner.name,
    });

    const o3 = await Order.create({
      restaurantId: restaurant._id,
      orderNumber: 'BFC-DEMO-0003',
      trackingToken: generateShortToken('trk'),
      orderType: 'qr',
      source: 'qr_customer',
      tableId: createdTables[3]._id,
      tableNumber: '4',
      customerName: 'Kabir Sen',
      items: [
        {
          menuItemId: menuItems[1]._id,
          categoryId: catCoffee._id,
          categoryName: catCoffee.name,
          name: menuItems[1].name,
          variantName: 'Regular',
          unitPrice: 220,
          addons: [],
          addonsTotal: 0,
          quantity: 2,
          discountType: 'none',
          discountValue: 0,
          discountAmount: 0,
          lineSubtotal: 440,
          lineTotal: 440,
        },
        {
          menuItemId: menuItems[7]._id,
          categoryId: catDessert._id,
          categoryName: catDessert.name,
          name: menuItems[7].name,
          variantName: '',
          unitPrice: 190,
          addons: [],
          addonsTotal: 0,
          quantity: 1,
          discountType: 'none',
          discountValue: 0,
          discountAmount: 0,
          lineSubtotal: 190,
          lineTotal: 190,
        },
      ],
      subtotal: 630,
      taxableAmount: 630,
      taxRate: 5,
      taxLabel: 'GST',
      taxAmount: 31.5,
      roundOff: -0.5,
      grandTotal: 661,
      paymentMethod: 'pending',
      paymentStatus: 'unpaid',
      status: 'preparing',
      notes: 'Less ice on one Macchiato please.',
      statusHistory: [
        { status: 'pending', changedAt: nowTime, changedByName: 'QR Table 4' },
        { status: 'accepted', changedAt: nowTime, changedByName: 'Rohan Sharma' },
        { status: 'preparing', changedAt: nowTime, changedByName: 'Rohan Sharma' },
      ],
      createdByName: 'QR Table 4',
    });

    await Table.findByIdAndUpdate(createdTables[3]._id, {
      status: 'occupied',
      activeOrderId: o3._id,
    });

    await Notification.create({
      restaurantId: restaurant._id,
      title: 'New QR Order BFC-DEMO-0003',
      message: 'Table 4 placed a QR order for ₹661 (Kabir Sen).',
      type: 'order_new',
      link: '/app/kds',
    });
  }

  if (!silent) {
    console.log('Seed completed successfully.');
    console.log(`Super Admin: ${env.superAdminEmail} / ${env.superAdminPassword}`);
    console.log('Demo Owner:  owner@blueflamecafe.in / Demo@1234');
    console.log('Demo Cashier: cashier@blueflamecafe.in / Demo@1234');
    console.log('Demo Kitchen: kitchen@blueflamecafe.in / Demo@1234');
  }

  if (!skipConnect) {
    await disconnectDB();
  }
}

if (require.main === module) {
  seedDemoData()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed error:', err);
      process.exit(1);
    });
}

module.exports = { seedDemoData };
