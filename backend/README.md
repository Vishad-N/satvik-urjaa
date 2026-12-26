# Satvik Urja backend

The product catalogue, reels, videos and published page edits are served from PostgreSQL (phase 1). Orders, Razorpay payments, leads and the emails about them are handled here too (phase 2).

## Setup

Needs Node 22.9 or newer.

    cd backend
    npm install
    npm run dev

Open http://127.0.0.1:4000/. The first run creates a local PostgreSQL in `backend/.pgdata` (port 5544), imports the catalogue and serves the website from `vercel-site/`. Later runs reuse that data. Ctrl+C stops both. To start over, stop it and delete `.pgdata`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Local database, API and website |
| `npm test` | Tests, against a temporary database |
| `npm start` | API only, for the server. Does not serve files or change the database |
| `npm run migrate` | Creates or updates the tables |
| `npm run import` | Copies the catalogue from `vercel-site/` into an empty database |
| `npm run import -- --replace` | Deletes the catalogue and imports it again |

**`--replace` overwrites every product, reel and video edit made in the database.** Published page edits already in the database are kept.

On a server: set the environment variables, then `npm run migrate`, `npm run import` (first time only) and `npm start`.

## Environment variables

Read from the environment or from `backend/.env` (see `.env.example`). `npm run dev` always uses its own database; from `.env` it takes only the payment and email settings.

| Name | Default | Meaning |
|---|---|---|
| `DATABASE_URL` | required | PostgreSQL connection string |
| `PORT` | 4000 | Port to listen on |
| `HOST` | 127.0.0.1 | Address to listen on |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | none | Without them, orders and payment checks answer 503 |
| `RAZORPAY_WEBHOOK_SECRET` | none | Without it, the webhook answers 503 |
| `RESEND_API_KEY`, `NOTIFY_EMAIL` | none | Without them, emails stay queued |
| `NOTIFY_FROM` | Resend's test sender | Needs a domain verified in Resend |

The server starts without the payment and email settings and logs which are missing.

## API

- `GET /api/v1/catalog.js`: sets `window.CATALOG`
- `GET /api/v1/health`: `{"ok":true}`, or 503 if the database cannot be reached
- `POST /api/v1/orders`: prices the bag from the database, saves the order, creates the Razorpay order
- `POST /api/v1/orders/verify`: checks the payment signature after checkout
- `POST /api/v1/webhooks/razorpay`: payment and refund status from Razorpay
- `POST /api/v1/leads`: the consultation, newsletter and Kundli forms

Orders, verify and leads are rate limited per client.

## Razorpay dashboard

- Add a webhook to `/api/v1/webhooks/razorpay` with the events `order.paid` and `refund.processed`, and its own secret (`RAZORPAY_WEBHOOK_SECRET`).
- Switch automatic payment capture on. An order only counts as paid once the payment is captured.

## If the API is not there

Every page loads `/api/v1/catalog.js` before `site-content.js`. If that request fails, the site uses the lists written in `products-data.js` and the values in `site-content.js`, as before. So those files can be out of date compared with the database.

**Set the Razorpay keys and webhook before putting this API live.** Pages that load the catalogue from the API also send their orders to it, and without the keys they cannot take payment.

When the API answers, the database wins: product, reel and video edits saved in a browser by the admin panel are ignored.
