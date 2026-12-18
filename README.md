# Fixora

Fixora is a mini full-stack home-services marketplace demo. Customers discover and book home services, providers manage jobs and payouts, and admins approve providers, services, payments, and withdrawals.

The project is a functional demo built with React, Express, and SQLite. It is not a production marketplace: payments, KYC documents, and notifications are simulated or text-only.

## Quick facts

| Item | Value |
| --- | --- |
| Frontend | React 19, Vite 6, React Router 7, lucide-react |
| Backend | Node.js 24, Express 4, `node:sqlite` |
| Database | SQLite (`server/data/fixora.db`, WAL mode) |
| Auth | JWT Bearer tokens, bcrypt password hashes |
| Currency | Indian Rupees (INR), stored as integers |
| API port | 5000 |
| Dev frontend port | 5173 (proxies `/api` to port 5000) |
| Smoke test port | 5123 with an isolated `smoke.db` |
| Root scripts | `dev`, `build`, `start`, `db:reset`, `smoke`, `install:all` |

## Features

### Customer

- Browse services by category, search by name/slug, and view featured listings.
- Open service details with price, duration, provider, ratings, and reviews.
- Book with a future date, time slot, address, city, pincode, and optional notes.
- Pay online with:
  - UPI: server-generated QR code (simulated payment).
  - Card: simulated card validation and payment.
  - Cash on service: no online payment; settled when the provider completes the job.
- Track booking status and payment status in the customer dashboard and booking detail page.
- Pay for a pending booking, cancel before work starts, and review a completed booking once.
- Receive in-app notifications for bookings, payments, job updates, reviews, and wallet events.

### Provider

- Register a provider profile; profiles start pending admin approval.
- Submit bank, PAN, and UPI details for separate KYC verification.
- View assigned jobs and accept, start, and complete them with a work note.
- See job earnings, customer details, address, and payment status.
- Submit services for admin approval and delete own listings.
- Monitor earnings, pending/available balances, completed jobs, and rating.
- Request withdrawals and view withdrawal history, commissions, and status.

### Admin

- Dashboard with stats, pending items, revenue, growth, and company earnings.
- Manage users: view customers/providers and block or unblock accounts.
- Approve or reject provider profiles and verify KYC document types individually (bank, PAN, UPI).
- Moderate services: approve, reject, or delete listings; filter by approval status.
- Review bookings, change status, and reassign providers.
- Verify or reject payments.
- Approve or reject withdrawal requests; approval records the 30% commission, rejection returns the full amount to the provider wallet.
- View company earnings and commission ledger.

### Platform

- Role-based access for customers, providers, and admins.
- JWT authentication with 7-day expiry by default.
- Auto-assignment of an approved provider: the service's preferred provider if valid, otherwise the first approved provider in the service category.
- 30% platform commission / 70% provider share on booking value.
- Provider earnings move from pending to available when a job is completed.
- Withdrawals hold the full request from available balance, deduct 30% commission on approval, and return the full amount on rejection.
- Transactional booking, payment, job, and withdrawal operations with SQLite transactions.
- Seed data and one-command database reset.
- Responsive UI with a custom design system, icons, toasts, modals, and notifications.

## Tech stack

- **Frontend:** React 19 with functional components and hooks, React Router 7, Vite 6, plain CSS design system, lucide-react icons.
- **Backend:** Node.js 24, Express 4, `jsonwebtoken`, `bcryptjs`, `qrcode`, `dotenv`.
- **Database:** SQLite through Node's built-in `node:sqlite` (`DatabaseSync`), with WAL journaling and foreign keys enabled.
- **Testing:** Node smoke test using the built-in `assert` module and a spawned API server.
- **Build:** Vite production build; the Express server serves `client/dist` and provides SPA fallback.

## Project structure

```text
Fixora-Model/
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   └── ui.jsx            # shared UI: Shell, Sidebar, cards, badges, modals, toasts, notifications
│   │   ├── context/
│   │   │   └── AuthContext.jsx   # token/session state, login/logout, current user and provider
│   │   ├── lib/
│   │   │   └── api.js            # fetch helper, money/date/status formatting
│   │   ├── pages/
│   │   │   ├── outer.jsx         # landing, login, register
│   │   │   ├── customer.jsx      # services, service detail, checkout, dashboard, booking detail
│   │   │   ├── provider.jsx      # provider dashboard, jobs, KYC, wallet, services
│   │   │   └── admin.jsx         # admin dashboard and all management pages
│   │   ├── App.jsx               # route table and role guards
│   │   ├── main.jsx              # providers and app bootstrap
│   │   └── styles.css            # global design system and responsive layouts
│   ├── vite.config.js            # dev server on 5173, /api proxy to localhost:5000
│   └── package.json
├── server/
│   ├── middleware/
│   │   └── auth.js               # JWT verification, role/provider/admin guards
│   ├── routes/
│   │   ├── auth.js               # register, login, session, password change
│   │   ├── users.js              # current user profile
│   │   ├── services.js           # public catalogue and provider service creation/deletion
│   │   ├── categories.js         # public category list
│   │   ├── bookings.js           # customer bookings, payment, cancellation
│   │   ├── provider.js           # provider profile, KYC, jobs, services
│   │   ├── wallet.js             # provider wallet and withdrawals
│   │   ├── reviews.js            # booking reviews and service reviews
│   │   ├── notifications.js      # notifications, read state, deletion
│   │   └── admin.js              # admin dashboards, approvals, moderation, payments, withdrawals
│   ├── db.js                     # schema, connection, WAL/foreign keys, DB path
│   ├── utils.js                  # JWT, serialization, commission, wallet, QR, notifications
│   ├── seed.js                   # demo categories, users, providers, services, bookings, wallets
│   ├── reset.js                  # deletes the database and sidecar files
│   ├── server.js                 # Express app, API routes, static/SPA serving, bootstrap/seed
│   └── data/
│       └── fixora.db             # generated database (plus -wal/-shm sidecars)
├── scripts/
│   └── smoke.js                  # isolated API smoke suite
├── vercel.json                   # Vercel Services routing for client and server
├── .gitignore
├── package.json
└── README.md
```

### Backend module notes

- `server/db.js` defines the schema, opens the database, enables WAL and foreign keys, and exports `db`, `init`, `all`, `get`, `run`, and `DB_PATH`.
- `server/utils.js` contains shared logic: token signing, public serializers, provider stats, 70/30 commission helpers, wallet initialization, UPI QR generation, notifications, and transactional wrappers.
- `server/middleware/auth.js` verifies JWTs, loads users/providers/admins, enforces roles, and blocks suspended users.
- `server/seed.js` resets demo data when the users table is empty and is also used by the reset flow on next start.
- `server/reset.js` deletes the database and its WAL/SHM files; the server reseeds on the next start.

## Getting started

### Requirements

- Node.js 24 (the project uses the built-in `node:sqlite` module)
- npm 11 or newer
- A Windows, macOS, or Linux shell. On Windows PowerShell, avoid `mkdir -p`; use `New-Item -ItemType Directory -Force`.

### Install and run in development

From the project root:

```bash
npm run install:all
npm run dev
```

`npm run dev` starts:

- API on `http://localhost:5000`
- Vite frontend on `http://localhost:5173`, with `/api` proxied to the API

Open `http://localhost:5173`.

If only the root install was run, install the server and client dependencies separately with `npm --prefix server install` and `npm --prefix client install`.

### Run the production build

```bash
npm run build
npm start
```

`npm start` runs the API server, which serves the built client from `client/dist` and the API on port 5000. Open `http://localhost:5000`.

Individual scripts:

```bash
npm run dev:api     # API with node --watch
npm run dev:web     # Vite dev server
npm run build       # client production build
npm run db:reset    # delete and reseed the demo database on next start
npm run smoke       # run the isolated API smoke suite
```

### Vercel deployment (services)

The project uses Vercel Services with two services:

- `client`: root `client`, Vite framework, public at `/`.
- `server`: root `server`, Express framework with `server.js` entrypoint, public at `/api` through a rewrite.

`vercel.json` routes `/api/(.*)` to `server` and everything else to `client`. The client calls `/api` relative to its own origin, so no API URL environment variable is required. There are no service bindings: the client is a static browser application, and Vercel bindings only resolve inside server-side functions. The server also does not call the client. If you want the API fully private, add a server-side frontend/BFF function that binds `server` and has the client call that function instead; that is a different architecture.

Install and build each service from its own root. Do not add top-level `buildCommand`, `installCommand`, `outputDirectory`, or `functions` keys in services mode. Run `vercel dev --local` from the repository root to run both services locally with routing.

1. Push a branch to GitHub.
2. Import the repository in Vercel as a single project.
3. Add `JWT_SECRET` and optionally `JWT_EXPIRE` in Vercel environment variables. Do not use the demo default secret for a public deployment.
4. Use Node.js 24, which provides the built-in `node:sqlite` module used by the API.

The API service writes SQLite to `/tmp/fixora.db` on Vercel. `/tmp` is temporary per function instance, so demo data can be reseeded on cold starts and is not durable across instances or deployments. This is suitable for a demo only; for persistent bookings, payments, and wallets, use a managed Postgres/MySQL database and update the data layer. The API seeds the demo data when the `users` table is empty.

### Database reset

```bash
npm run db:reset
```

This deletes `server/data/fixora.db`, `-wal`, and `-shm`. Restart the server to reseed demo data automatically when the users table is empty.

## Demo accounts

The seed data includes one customer, seven providers, one admin, eight categories, fifteen services, four bookings, and three withdrawal requests.

| Role | Name | Email | Password |
| --- | --- | --- | --- |
| Customer | Rohit Sharma | `demo@fixora.com` | `demo123` |
| Provider | Priya Sharma | `priya@fixora.com` | `provider123` |
| Provider | Ananya Iyer | `ananya@fixora.com` | `provider123` |
| Provider | Meera Nair | `meera@fixora.com` | `provider123` |
| Provider | Rohan Verma | `rohan@fixora.com` | `provider123` |
| Provider | Arjun Mehta | `arjun@fixora.com` | `provider123` |
| Provider | Karan Pest Control | `karan@fixora.com` | `provider123` |
| Provider | Simran Singh | `simran@fixora.com` | `provider123` |
| Admin | Fixora Admin | `admin@fixora.com` | `admin123` |

Karan's provider profile and the Pest Control Treatment service are pending approval, useful for testing admin moderation. Most seed providers have verified bank, PAN, and UPI details.

Seed data includes bookings in completed/reviewed, in-progress, pending-payment, and accepted states, plus provider wallets, pending/approved withdrawals, notifications, and company earnings.

## How it works

### Authentication and roles

- Customers and providers share the `users` table; admins live in the separate `admins` table and use `/api/admin/login`.
- Registration creates a customer immediately or a provider with `is_approved = 0` and pending verification.
- JWTs contain the user id and role and are sent as `Authorization: Bearer <token>`.
- Server middleware enforces roles for every mutation. Frontend route guards improve UX but are not the authorization boundary.
- Tokens last 7 days by default. Logging out clears the client token; there is no server-side session revocation.

### Booking lifecycle

1. Customer books an approved service. The server assigns a provider (preferred provider on the service, else the first approved provider in the category) and creates a pending booking plus a pending payment record.
2. For UPI/card, the customer pays. Payment success moves the booking to `confirmed` and moves the provider's 70% share from nothing into the wallet pending balance.
3. Provider accepts (`accepted`), starts (`in_progress`), and completes (`completed`). Completion requires payment to be paid, except cash on service, which is marked paid at completion.
4. On completion, the provider's pending share moves to available, and the customer can review once.
5. Cancellation is allowed while the booking is pending, confirmed, or accepted. A paid booking is refunded and its pending provider hold is released; an unpaid payment is marked failed.

Status values: `pending`, `confirmed`, `accepted`, `in_progress`, `completed`, `cancelled`. Payment values: `pending`, `paid`, `failed`, `refunded`.

### Wallet and commissions

- Provider earnings are 70% of the service price at booking time.
- On payment, that amount is added to the provider wallet's pending balance.
- On completion, pending decreases by the share and available increases by the same amount.
- A withdrawal request must be a whole number of at least 100 and cannot exceed available balance. The full request is deducted from available immediately.
- On approval, the platform records a 30% commission and the net amount is considered paid. The withdrawal row stores amount, commission, and net amount.
- On rejection, the full request amount is returned to available and a rejection reason is stored.
- Company earnings are recorded per approved withdrawal commission.

### KYC and moderation

- Provider KYC has three independently verified parts: bank account, PAN, and UPI.
- Providers submit or update details; admins verify each part separately.
- Provider profiles start pending and are activated by an admin; withdrawals explicitly require an approved profile, and the provider UI treats approval as required before active use.
- Provider-submitted services start pending and must be approved before they are bookable.
- Admins can block users/providers; blocked users cannot authenticate.

### Notifications

Notifications are stored in SQLite per user and shown in the app header. The API supports listing, marking one or all as read, and deleting.

## API overview

Base URL: `http://localhost:5000/api`

All request bodies are JSON. Authenticated routes require:

```http
Authorization: Bearer <token>
```

### Auth and users

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Register a customer or provider |
| POST | `/auth/login` | Public | Login and receive a JWT |
| GET | `/auth/me` | Authenticated | Current user and optional provider profile |
| PUT | `/auth/password` | Authenticated | Change password |
| GET | `/users/me` | Authenticated | Current user |
| PUT | `/users/me` | Authenticated | Update profile details |

### Catalogue

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/services` | Public | List services (`search`, `category`, `limit`, `offset` filters) |
| GET | `/services/slug/:slug` | Public | Service detail by slug |
| GET | `/services/:id` | Public | Service detail by id |
| POST | `/services` | Provider | Submit a service for approval |
| DELETE | `/services/:id` | Provider/Admin | Delete own service or any service as admin |
| GET | `/categories` | Public | List categories |

### Bookings and payments

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/bookings` | Customer | Create a booking and pending payment |
| GET | `/bookings/me` | Customer | Current customer's bookings |
| GET | `/bookings/:id` | Customer/Provider | Booking detail for owner or assigned provider |
| POST | `/bookings/:id/pay` | Customer | Pay an UPI/card booking (COD is completed with the job) |
| POST | `/bookings/:id/cancel` | Customer | Cancel before work starts, with refund/failed handling |

### Provider workflow

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/providers/me` | Provider | Profile, KYC, stats, wallet summary |
| PUT | `/providers/me/kyc` | Provider | Submit/update bank, PAN, and UPI details |
| GET | `/providers/me/jobs` | Provider | Jobs assigned to the provider |
| PUT | `/providers/me/jobs/:id/status` | Provider | Accept, start, or complete a job |
| GET | `/providers/me/services` | Provider | Own service listings |
| POST | `/providers/me/services` | Provider | Submit a service for approval |
| DELETE | `/providers/me/services/:id` | Provider | Delete own service |

### Wallet, reviews, notifications

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/wallet/me` | Provider | Wallet balances, earnings summary, withdrawal history |
| POST | `/wallet/me/withdraw` | Provider | Request a withdrawal |
| POST | `/reviews` | Customer | Review a completed booking |
| GET | `/reviews/service/:serviceId` | Authenticated | Reviews for a service |
| GET | `/notifications/me` | Authenticated | Current user's notifications |
| PUT | `/notifications/:id/read` | Authenticated | Mark one notification read |
| PUT | `/notifications/read-all` | Authenticated | Mark all notifications read |
| DELETE | `/notifications/:id` | Authenticated | Delete a notification |

### Admin

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/admin/login` | Public | Admin login |
| GET | `/admin/stats` | Admin | Dashboard metrics |
| GET | `/admin/users` | Admin | List users |
| PUT | `/admin/users/:id/block` | Admin | Block/unblock a user |
| GET | `/admin/providers` | Admin | List providers with KYC/status |
| PUT | `/admin/providers/:id/approve` | Admin | Approve/reject a provider |
| PUT | `/admin/providers/:id/kyc/:type` | Admin | Verify bank, pan, or upi |
| PUT | `/admin/providers/:id/block` | Admin | Block/unblock a provider |
| GET | `/admin/services` | Admin | List services (`status` filter) |
| PUT | `/admin/services/:id/approve` | Admin | Approve/reject a service |
| DELETE | `/admin/services/:id` | Admin | Delete a service |
| GET | `/admin/bookings` | Admin | List bookings |
| PUT | `/admin/bookings/:id/status` | Admin | Update booking status |
| PUT | `/admin/bookings/:id/assign` | Admin | Assign/reassign a provider |
| GET | `/admin/payments` | Admin | List payments |
| PUT | `/admin/payments/:id/verify` | Admin | Verify a payment |
| PUT | `/admin/payments/:id/reject` | Admin | Reject a payment |
| GET | `/admin/withdrawals` | Admin | List withdrawals (`status` filter) |
| PUT | `/admin/withdrawals/:id/approve` | Admin | Approve a withdrawal and record commission |
| PUT | `/admin/withdrawals/:id/reject` | Admin | Reject and return funds |
| GET | `/admin/earnings` | Admin | Company earnings and commission ledger |

Example login:

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@fixora.com","password":"demo123"}'
```

The response includes `token`, `user`, and (for providers) `provider`. Use the token as a Bearer header for protected routes.

## Data model

Main tables in `server/db.js`:

- `categories`: id, name, slug, description, icon, color, sort order, active flag.
- `admins`: id, name, email, password hash, creation time.
- `users`: id, name, email, phone, password hash, role (`customer`/`provider`), address, city, pincode, blocked flag, creation time.
- `providers`: 1:1 with a user; business name, category, experience, location, bio, service area, approval status, verification status, bank/PAN/UPI details, individual KYC verified flags.
- `services`: category, optional preferred provider, title, slug, description, price, duration, icon, approval status, rejection reason, featured flag, rating, review count.
- `bookings`: customer, service, optional assigned provider, address/city/pincode, date, time slot, notes, status, payment method, payment status, provider earnings, work proof.
- `payments`: one per booking, amount, method, QR data, status, transaction id, paid time.
- `wallets`: one per provider, available/pending/total earnings.
- `withdrawals`: provider, amount, commission, net amount, status, payout snapshot, rejection reason, processing time.
- `company_earnings`: withdrawal id, provider, commission amount, percentage, type.
- `reviews`: one per completed booking, rating, title, comment, provider/service references.
- `notifications`: user, title, message, type, read flag, creation time.

Key relationships: categories contain services; users own provider profiles, bookings, and notifications; providers own services, jobs, wallets, and withdrawals; bookings have one payment and one review; withdrawals record company commission earnings.

Amounts are stored as integer INR values. Dates are ISO strings; booking dates are `YYYY-MM-DD`.

## Environment variables

The server loads `.env` through `dotenv` if present. Defaults are shown:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `5000` | API/listening port |
| `DB_PATH` | `server/data/fixora.db` | SQLite file path |
| `JWT_SECRET` | `fixora-demo-secret-change-me` | JWT signing secret |
| `JWT_EXPIRE` | `7d` | Token lifetime |

Set a strong `JWT_SECRET` and `JWT_EXPIRE` before any non-demo deployment. The smoke test overrides the secret, port, and database path with isolated values.

## Development approach

The project was built incrementally as a demo, moving from data and API foundations to the role-based UI, then verified end to end:

1. **Data first:** defined the SQLite schema with foreign keys, WAL mode, and status enums; added seed data and a reset path.
2. **API foundations:** implemented JWT auth, role middleware, serialization helpers, commission/wallet logic, UPI QR generation, and notifications.
3. **Feature routes:** added customer booking/payment/cancellation, provider jobs/KYC/services/wallet, reviews, notifications, and full admin management.
4. **UI foundation:** built the React app shell, routing/role guards, auth context, API client, shared components, and a responsive CSS design system.
5. **Role pages:** implemented customer browsing/checkout/reviews, provider job/KYC/wallet/services management, and admin dashboards/moderation.
6. **Verification:** ran the smoke suite, production build, a route sweep, and a headless browser flow covering customer booking/payment, provider accept/start/complete, customer review, and admin access.
7. **Fixes from verification:** corrected missing icon/imports and the admin session lookup, fixed wallet payout details to use current KYC, replaced an incorrect map-pin icon, removed temporary debug code, and reseeded a clean demo database.
8. **Cleanup:** removed temporary scripts/debug output, kept the automated smoke suite, and documented the final structure and flows.

### Automated smoke suite

`npm run smoke` starts a separate API on port 5123 with an isolated `smoke.db` and checks:

1. Demo accounts can log in.
2. Public catalogue loads services and categories.
3. Customer creates a UPI booking and gets a QR code.
4. Customer pays and the provider job is released on completion.
5. Customer can review a completed booking once.
6. Provider can request a withdrawal and admin can approve it.
7. Admin can approve a pending provider service and KYC updates work.
8. Admin sees stats, users, providers, bookings, payments, and earnings.
9. Customer/provider registration works and admin approval activates providers.

Expected result: all 9 checks pass.

During development, additional browser testing covered every main route and the complete customer-provider-review-admin flow. The committed automated suite is the smoke test.

## Limitations and next steps

- Payments are simulated. There is no real payment gateway, UPI mandate, refund rail, or webhook.
- KYC is text-based; there are no uploaded document images or OCR.
- There is no map, location validation, or service-area distance calculation.
- Notifications are in-app only; no email, SMS, or push.
- SQLite is suitable for demo/local use, not high-concurrency production.
- JWTs are stateless with no refresh tokens or logout-everywhere flow.
- There is no rate limiting, audit log, or email verification.
- Admin actions are manual; no automated fraud or duplicate-payment detection.
- Frontend end-to-end tests were run during development but are not committed as a script.

Suggested next steps: integrate a payment gateway, add document uploads, add refresh tokens and rate limiting, add automated Playwright/Cypress coverage, and containerize/deploy with a managed database.

## Security notes

- Passwords are hashed with bcrypt; passwords are never returned by API serializers.
- JWTs are verified on protected routes and roles are enforced server-side.
- Database access uses parameterized queries; foreign keys and transactions protect booking/wallet operations.
- CORS is open for demo convenience and the JWT default secret is not production-safe.
- The demo stores no real user documents or payment credentials; card data is validated only in simulation.

## Demo use

Use the seeded accounts above. A good first pass:

1. Log in as the customer and book Kitchen Cleaning with UPI, then simulate payment.
2. Log in as Meera and accept/start/complete the job.
3. Log in as the customer and review the completed booking.
4. Log in as admin and review the booking, payment, and provider/service moderation queues.
5. Request a provider withdrawal and approve/reject it as admin to inspect commission and wallet behavior.