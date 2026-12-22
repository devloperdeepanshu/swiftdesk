# SwiftDesk — Multi-Tenant Restaurant & Café Management SaaS

**One Platform. Every Order.**  
*Run Smart. Serve Better.*

SwiftDesk is a production-ready, multi-tenant Restaurant & Café Management SaaS platform built with:
- **Frontend:** React (Create React App, JavaScript), Tailwind CSS v3, React Router, Context API, Axios, Lucide React, Framer Motion, Socket.IO Client, QRCode.react. Ready for Android packaging with Capacitor (`frontend/capacitor.config.json`).
- **Backend:** Node.js, Express.js, MongoDB + Mongoose, JWT authentication, bcrypt password hashing, Socket.IO real-time sync, Multer image uploads, XLSX/CSV exports, Helmet, CORS, and rate limiting.

> **Product Focus Note:** Per product specification, SwiftDesk intentionally excludes inventory/stock tracking modules and focuses purely on POS billing, orders, tables, QR menus, kitchen display (KDS), staff/RBAC, subscriptions, and sales reporting.

---

## Quick Start

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment Variables
Copy the example env files:
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
- **Production:** Set `MONGODB_URI`, strong random `JWT_SECRET` and `SUPER_ADMIN_JWT_SECRET`, `USE_IN_MEMORY_DB=false`, and your `CORS_ORIGINS`.
- **Local Development:** When `USE_IN_MEMORY_DB=true`, if local MongoDB is not running on port 27017, SwiftDesk automatically launches `mongodb-memory-server` and seeds starter plans, Super Admin, and a demo café workspace (`Blue Flame Café & Bistro`).
- **Razorpay Billing:** Add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in `backend/.env` when ready for live subscription billing. Without credentials, the backend safely refuses fake payments with HTTP `503`.

### 3. Run the Platform
Terminal 1 (Backend API + Socket.IO on port `5000`):
```bash
npm run dev:backend
```

Terminal 2 (Frontend CRA on port `3000`):
```bash
npm run dev:frontend
```

### 4. Seed Demo Data (when using persistent MongoDB)
```bash
npm run seed
```

Demo accounts created by `seed.js`:
- **Super Admin:** `admin@swiftdesk.in` / `SwiftDeskAdmin@2026!` (route: `/super-admin/login`)
- **Demo Owner:** `owner@blueflamecafe.in` / `Demo@1234`
- **Demo Cashier:** `cashier@blueflamecafe.in` / `Demo@1234`
- **Demo Kitchen:** `kitchen@blueflamecafe.in` / `Demo@1234`

---

## Automated Verification Suite

Run the end-to-end API, multi-tenant isolation, RBAC, POS math, QR binding, export, and Super Admin test suite:
```bash
npm run test:backend
```

## Production Build
```bash
npm run build:frontend
```

## Backup & Recovery Strategy
- Schedule automated daily `mongodump --uri="$MONGODB_URI" --archive=swiftdesk-$(date +%F).gz --gzip` snapshots to encrypted off-site storage.
- Back up `backend/uploads/` alongside database snapshots (or migrate uploads to S3-compatible object storage in multi-instance deployments).
- Maintain point-in-time recovery on MongoDB Atlas (M10+) and periodically test `mongorestore` on staging.
