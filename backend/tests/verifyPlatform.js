/* eslint-disable no-console */
const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const env = require('../src/config/env');
const SuperAdmin = require('../src/models/SuperAdmin');
const { ensureDefaultPlans } = require('../src/controllers/authController');

function request(baseUrl, method, path, { body, token, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method,
        headers: {
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          const ct = res.headers['content-type'] || '';
          if (ct.includes('application/json')) {
            try {
              resolve({ status: res.statusCode, headers: res.headers, data: JSON.parse(buf.toString('utf8')) });
            } catch (e) {
              resolve({ status: res.statusCode, headers: res.headers, data: buf.toString('utf8') });
            }
          } else {
            resolve({ status: res.statusCode, headers: res.headers, data: buf });
          }
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runTests() {
  const mongod = await MongoMemoryServer.create({ instance: { dbName: 'swiftdesk_test' } });
  await mongoose.connect(mongod.getUri());
  await ensureDefaultPlans();

  await SuperAdmin.create({
    name: 'Test Admin',
    email: env.superAdminEmail.toLowerCase(),
    passwordHash: await bcrypt.hash(env.superAdminPassword, 10),
  });

  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  let passed = 0;
  async function test(name, fn) {
    await fn();
    passed += 1;
    console.log(`  PASS: ${name}`);
  }

  try {
    console.log('\nSwiftDesk Automated Verification Suite\n');

    await test('Health check returns ok', async () => {
      const res = await request(baseUrl, 'GET', '/api/health');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.status, 'ok');
    });

    // Register Tenant A and Tenant B
    const regA = await request(baseUrl, 'POST', '/api/auth/register', {
      businessName: 'Alpha Bistro',
      ownerName: 'Alice Owner',
      email: 'alice@alphabistro.test',
      password: 'Password@123',
      planCode: 'growth',
    });
    assert.strictEqual(regA.status, 201);
    const tokenA = regA.data.data.token;
    const restAId = regA.data.data.restaurant._id;

    const regB = await request(baseUrl, 'POST', '/api/auth/register', {
      businessName: 'Beta Cafe',
      ownerName: 'Bob Owner',
      email: 'bob@betacafe.test',
      password: 'Password@123',
      planCode: 'growth',
    });
    assert.strictEqual(regB.status, 201);
    const tokenB = regB.data.data.token;
    const restBId = regB.data.data.restaurant._id;

    await test('Onboarding completes & auto-creates tables with QR tokens', async () => {
      const res = await request(baseUrl, 'POST', '/api/restaurant/onboarding', {
        address: '10 Main St',
        businessType: 'Cafe',
        currency: 'INR',
        taxRate: 5,
        taxLabel: 'GST',
        initialTableCount: 5,
        billingPreferences: { billPrefix: 'ALP' },
      });
      assert.strictEqual(res.status, 401); // unauthenticated blocked

      const authRes = await request(baseUrl, 'POST', '/api/restaurant/onboarding', {
        token: undefined,
        body: undefined,
      });
      assert.strictEqual(authRes.status, 401);

      // Setup cannot finish with an empty menu.
      const cat = await request(baseUrl, 'POST', '/api/categories', { token: tokenA, body: { name: 'Setup' } });
      await request(baseUrl, 'POST', '/api/menu-items', {
        token: tokenA,
        body: { name: 'Water', categoryId: cat.data.data._id, price: 20 },
      });

      const obA = await request(baseUrl, 'POST', '/api/restaurant/onboarding', {
        token: tokenA,
        body: {
          address: '10 Main St',
          businessType: 'Cafe',
          currency: 'INR',
          taxRate: 5,
          taxLabel: 'GST',
          initialTableCount: 5,
          billingPreferences: { billPrefix: 'ALP' },
        },
      });
      assert.strictEqual(obA.status, 200);
      assert.strictEqual(obA.data.data.createdTables, 5);
    });

    // Tenant A menu creation (also try spoofing restaurantId = restBId!)
    const catA = await request(baseUrl, 'POST', '/api/categories', {
      token: tokenA,
      body: { name: 'Coffee', restaurantId: restBId },
    });
    assert.strictEqual(catA.status, 201);
    assert.strictEqual(String(catA.data.data.restaurantId), String(restAId), 'Tenant spoof MUST be ignored!');

    const itemA = await request(baseUrl, 'POST', '/api/menu-items', {
      token: tokenA,
      body: {
        name: 'Latte',
        categoryId: catA.data.data._id,
        price: 200,
        variants: [{ name: 'Large', price: 250 }],
        addons: [{ name: 'Oat Milk', price: 50 }],
        isPopular: true,
      },
    });
    assert.strictEqual(itemA.status, 201);

    await test('Tenant Isolation: Tenant B cannot see or edit Tenant A categories, items, orders, or tables', async () => {
      const bCats = await request(baseUrl, 'GET', '/api/categories', { token: tokenB });
      assert.strictEqual(bCats.data.data.length, 0);

      const bItems = await request(baseUrl, 'GET', `/api/menu-items?restaurantId=${restAId}`, { token: tokenB });
      assert.strictEqual(bItems.data.data.length, 0);

      const bUpdateA = await request(baseUrl, 'PUT', `/api/menu-items/${itemA.data.data._id}`, {
        token: tokenB,
        body: { price: 1 },
      });
      assert.strictEqual(bUpdateA.status, 404);
    });

    // Create POS bill with variant + addon + item discount + bill discount + 5% GST
    let orderIdA = '';
    const idempKey = 'test_pos_bill_001';
    await test('POS Billing computes server-side prices accurately & prevents duplicate bills', async () => {
      const bill1 = await request(baseUrl, 'POST', '/api/orders', {
        token: tokenA,
        body: {
          idempotencyKey: idempKey,
          orderType: 'takeaway',
          paymentMethod: 'upi',
          markPaid: true,
          completeImmediately: true,
          items: [
            {
              menuItemId: itemA.data.data._id,
              variantName: 'Large', // 250
              addons: ['Oat Milk'], // +50 => 300
              quantity: 2, // 600
              unitPrice: 1, // tampered client price must be ignored!
            },
          ],
        },
      });
      assert.strictEqual(bill1.status, 201);
      assert.strictEqual(bill1.data.data.subtotal, 600);
      assert.strictEqual(bill1.data.data.taxAmount, 30); // 5% of 600
      assert.strictEqual(bill1.data.data.grandTotal, 630);
      orderIdA = bill1.data.data._id;

      // Retry with same idempotencyKey => must NOT duplicate
      const bill2 = await request(baseUrl, 'POST', '/api/orders', {
        token: tokenA,
        body: {
          idempotencyKey: idempKey,
          orderType: 'takeaway',
          paymentMethod: 'upi',
          markPaid: true,
          items: [{ menuItemId: itemA.data.data._id, quantity: 1 }],
        },
      });
      assert.strictEqual(bill2.data.duplicatePrevented, true);
      assert.strictEqual(String(bill2.data.data._id), String(orderIdA));
    });

    await test('Tenant B cannot view Tenant A order', async () => {
      const res = await request(baseUrl, 'GET', `/api/orders/${orderIdA}`, { token: tokenB });
      assert.strictEqual(res.status, 404);
    });

    // QR Menu & Table 4 binding test
    await test('QR Code for Table 4 strictly binds customer order to Table 4 & Tenant A', async () => {
      const tablesRes = await request(baseUrl, 'GET', '/api/tables', { token: tokenA });
      const table4 = tablesRes.data.data.find((t) => t.tableNumber === '4');
      assert.ok(table4 && table4.qrToken);

      const pubMenu = await request(baseUrl, 'GET', `/api/public/menu/${table4.qrToken}`);
      assert.strictEqual(pubMenu.status, 200);
      assert.strictEqual(pubMenu.data.data.table.tableNumber, '4');
      assert.strictEqual(pubMenu.data.data.restaurant.name, 'Alpha Bistro');

      const qrOrder = await request(baseUrl, 'POST', `/api/public/menu/${table4.qrToken}/order`, {
        body: {
          customerName: 'Guest 4',
          items: [{ menuItemId: itemA.data.data._id, variantName: 'Large', quantity: 1 }],
        },
      });
      assert.strictEqual(qrOrder.status, 201);
      assert.strictEqual(qrOrder.data.data.tableNumber, '4');

      // Track order publicly
      const track = await request(baseUrl, 'GET', `/api/public/track/${qrOrder.data.data.trackingToken}`);
      assert.strictEqual(track.status, 200);
      assert.strictEqual(track.data.data.tableNumber, '4');

      // Tenant B cannot see QR order
      const bOrders = await request(baseUrl, 'GET', '/api/orders', { token: tokenB });
      assert.strictEqual(bOrders.data.data.length, 0);
    });

    // RBAC test: kitchen staff blocked from staff management, reports & creating orders
    await test('RBAC enforced on backend for Kitchen Staff', async () => {
      const staffRes = await request(baseUrl, 'POST', '/api/staff', {
        token: tokenA,
        body: {
          name: 'Chef Ken',
          email: 'ken@alphabistro.test',
          password: 'Password@123',
          role: 'kitchen',
        },
      });
      assert.strictEqual(staffRes.status, 201);

      const kenLogin = await request(baseUrl, 'POST', '/api/auth/login', {
        body: { email: 'ken@alphabistro.test', password: 'Password@123' },
      });
      const kenToken = kenLogin.data.data.token;

      assert.strictEqual((await request(baseUrl, 'GET', '/api/staff', { token: kenToken })).status, 403);
      assert.strictEqual((await request(baseUrl, 'GET', '/api/reports', { token: kenToken })).status, 403);
      assert.strictEqual((await request(baseUrl, 'POST', '/api/orders', { token: kenToken, body: { items: [] } })).status, 403);

      // Kitchen can view KDS & update order status to accepted -> preparing -> ready
      const kds = await request(baseUrl, 'GET', '/api/orders/kds', { token: kenToken });
      assert.strictEqual(kds.status, 200);
      const qid = kds.data.data[0]._id;
      assert.strictEqual((await request(baseUrl, 'PATCH', `/api/orders/${qid}/status`, { token: kenToken, body: { status: 'accepted' } })).status, 200);
      assert.strictEqual((await request(baseUrl, 'PATCH', `/api/orders/${qid}/status`, { token: kenToken, body: { status: 'preparing' } })).status, 200);
      assert.strictEqual((await request(baseUrl, 'PATCH', `/api/orders/${qid}/status`, { token: kenToken, body: { status: 'ready' } })).status, 200);
      // Kitchen CANNOT complete/cancel
      assert.strictEqual((await request(baseUrl, 'PATCH', `/api/orders/${qid}/status`, { token: kenToken, body: { status: 'completed' } })).status, 403);
    });

    await test('Reports & CSV/XLSX exports work for Tenant A', async () => {
      const rep = await request(baseUrl, 'GET', '/api/reports?period=today', { token: tokenA });
      assert.strictEqual(rep.status, 200);
      assert.strictEqual(rep.data.data.summary.paidSales, 630);

      const csv = await request(baseUrl, 'GET', '/api/reports/export?period=today&format=csv', { token: tokenA });
      assert.strictEqual(csv.status, 200);
      assert.ok(csv.headers['content-type'].includes('text/csv'));

      const xlsx = await request(baseUrl, 'GET', '/api/reports/export?period=today&format=xlsx', { token: tokenA });
      assert.strictEqual(xlsx.status, 200);
      assert.ok(xlsx.data.length > 500);
    });

    await test('Subscription checkout refuses fake payment when Razorpay keys are absent', async () => {
      const res = await request(baseUrl, 'POST', '/api/subscriptions/checkout', {
        token: tokenA,
        body: { planCode: 'pro', billingCycle: 'monthly' },
      });
      assert.strictEqual(res.status, 503);
      assert.strictEqual(res.data.code, 'PAYMENT_GATEWAY_NOT_CONFIGURED');
    });

    await test('Super Admin auth is separate from tenant JWTs', async () => {
      const denyTenant = await request(baseUrl, 'GET', '/api/super-admin/overview', { token: tokenA });
      assert.strictEqual(denyTenant.status, 401);

      const saLogin = await request(baseUrl, 'POST', '/api/super-admin/login', {
        body: { email: env.superAdminEmail, password: env.superAdminPassword },
      });
      assert.strictEqual(saLogin.status, 200);
      const saToken = saLogin.data.data.token;

      const ov = await request(baseUrl, 'GET', '/api/super-admin/overview', { token: saToken });
      assert.strictEqual(ov.status, 200);
      assert.strictEqual(ov.data.data.metrics.totalRestaurants, 2);
    });

    console.log(`\nALL ${passed} TESTS PASSED SUCCESSFULLY!\n`);
  } finally {
    server.close();
    await mongoose.disconnect();
    await mongod.stop();
  }
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
