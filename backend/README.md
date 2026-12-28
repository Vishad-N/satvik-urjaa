# Satvik Urja backend

The product catalogue, reels, videos and published page edits are served from PostgreSQL (phase 1). Orders, Razorpay payments, leads and the emails about them are handled here too (phase 2), and so is the admin API (phase 3). Phase 4 adds customer reviews with approval and an order tracking link.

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
| `npm run create-admin -- <email> "<name>"` | Creates an admin user |
| `npm test` | Tests, against a temporary database |
| `npm start` | API only, for the server. Does not serve files or change the database |
| `npm run migrate` | Creates or updates the tables |
| `npm run import` | Copies the catalogue from `vercel-site/` into an empty database |
| `npm run import -- --replace` | Deletes the catalogue and imports it again |

**`--replace` overwrites every product, reel and video edit made in the database.** Published page edits already in the database are kept.

On a server: set the environment variables, then `npm run migrate`, `npm run import` (first time only) and `npm start`.

## Admin accounts

    npm run create-admin -- you@example.com "Your Name"

This creates an owner and prints a temporary password once. It must be changed at the first login. Add `--role staff` for someone who handles orders and leads only, `--reset` to give an existing user a new temporary password (which also unlocks the account and logs it out), and `--dev` to use the database of a running `npm run dev` instead of `DATABASE_URL`.

Ten wrong passwords in a row lock the account for 15 minutes. A login ends after 12 hours without use, or after 7 days.

## Uploaded pictures

Pictures uploaded in the admin (JPEG, PNG or WebP, up to 5 MB) are saved in `MEDIA_DIR` and served from `/api/v1/media/`. **Back this folder up with the database.**

## Environment variables

Read from the environment or from `backend/.env` (see `.env.example`). `npm run dev` always uses its own database; from `.env` it takes only the payment and email settings.

| Name | Default | Meaning |
|---|---|---|
| `DATABASE_URL` | required | PostgreSQL connection string |
| `PORT` | 4000 | Port to listen on |
| `HOST` | 127.0.0.1 | Address to listen on |
| `COOKIE_SECURE` | true | `false` lets the admin cookie travel over plain HTTP. `npm run dev` sets this itself |
| `MEDIA_DIR` | `backend/media` | Folder for uploaded pictures |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | none | Without them, orders and payment checks answer 503 |
| `RAZORPAY_WEBHOOK_SECRET` | none | Without it, the webhook answers 503 |
| `RESEND_API_KEY`, `NOTIFY_EMAIL` | none | Without them, emails stay queued |
| `NOTIFY_FROM` | Resend's test sender | Needs a domain verified in Resend |
| `SITE_URL` | none | The website's `https://` address, with nothing after the domain. Used in the links emailed to buyers |
| `SETTINGS_KEY` | none | 32 random bytes in base64. Encrypts the keys saved in the admin. Without it they cannot be saved there. `npm run dev` and the AWS server make their own |

The server starts without the payment and email settings and logs which are missing.

## Keys set in the admin

An owner can set the Razorpay keys, the webhook secret, the Resend API key, the address for order emails and the sender under **Keys & Emails**. They take effect at once, without a restart. A value saved there wins over the environment variable; removing it goes back to the variable. `SITE_URL` comes from the environment only.

They are stored in the `app_settings` table, encrypted with `SETTINGS_KEY`. Keep that key apart from the database and its backups. With a different key the saved values show as "Cannot be read" and the environment's values are used until they are entered again.

## Emails to buyers

Buyers are emailed only when `SITE_URL` is set, `NOTIFY_FROM` is set (Resend's test sender cannot write to customers) and the order has a valid email address. Like the owner's emails, they are sent only when `RESEND_API_KEY` and `NOTIFY_EMAIL` are set too. Replies go to `NOTIFY_EMAIL`.

- After payment: the items, the amount and the tracking link.
- When an order first moves to "dispatched": the courier and tracking number, if given, and the link. Moving the order back recalls nothing.

The link is `SITE_URL/track.html#<token>`. Anyone who has it can see the order's receipt, items, amount and progress, but no name, contact details or address. In the admin, "Copy tracking link" on an order gives the same link to send on WhatsApp.

## API

- `GET /api/v1/catalog.js`: sets `window.CATALOG`
- `GET /api/v1/health`: `{"ok":true}`, or 503 if the database cannot be reached
- `POST /api/v1/orders`: prices the bag from the database, saves the order, creates the Razorpay order
- `POST /api/v1/orders/verify`: checks the payment signature after checkout; returns the order's `track_token` when it is in the database
- `POST /api/v1/orders/track` `{token}`: status, items, courier and history of one order. A POST, so the token is never in an address or a log
- `GET /api/v1/products/:id/reviews?before=`: approved reviews, 10 per page, with `next`, `count` and `average`
- `GET /api/v1/reviews`: the 3 newest approved reviews of products on sale
- `POST /api/v1/products/:id/reviews` `{author, city, rating, title, body, order_token?}`: submits a review for approval. `order_token` of a delivered order with that product marks it "Verified buyer", once per order and product. `website` is a honeypot and must stay empty
- `POST /api/v1/webhooks/razorpay`: payment and refund status from Razorpay
- `POST /api/v1/leads`: the consultation, newsletter and Kundli forms

Orders, verify, tracking, leads and new reviews are rate limited per client.

- `GET /api/v1/media/:file`: an uploaded picture

## Admin API

Paths are under `/api/v1/admin`. Every request except `GET` needs the header `x-su-admin: 1`. The session is an HttpOnly cookie. Errors are `{error, code?}`; the codes are `login`, `change_password`, `forbidden`, `csrf` and `conflict`. Amounts are in rupees. Routes marked (S) are open to staff; the rest are for owners.

| Route | Sends | Returns |
|---|---|---|
| `POST /login` | `{email, password}` | `{user}` |
| `POST /logout` (S), `GET /me` (S) | | `{ok}`, `{user: {id, email, name, role, mustChangePassword}}` |
| `POST /password` (S) | `{current, next}` | `{ok}` |
| `GET /users`, `POST /users` | `{email, name, role}` | `{users}`, `{user, temporaryPassword}` |
| `PATCH /users/:id` | `{name?, role?, active?}` | `{user}` |
| `POST /users/:id/reset-password` | | `{temporaryPassword}` |
| `GET /settings` | | `{available, settings: [{name, state, hint, updated_at}], razorpayMode, siteUrlSet, buyerEmails}`; secrets are never returned |
| `PUT /settings` | `{password, values: {NAME: value or null}}` | as `GET /settings` |
| `POST /settings/test-email` | | `{ok}` |
| `GET /summary` (S) | | `{orders: {status: n}, paid_orders_30d, revenue_30d, new_leads, pending_reviews, products, reels, videos, unsent_emails, failed_emails}` |
| `GET /orders?status=&q=&before=` (S) | | `{orders, next}`; pass `next` as `before` for the next page |
| `GET /orders/:id` (S) | | `{order}` with `items`, `payments`, `events`, `track_token` |
| `PATCH /orders/:id` (S) | `{from, status, tracking_number?, courier?}` | `{order}` |
| `POST /orders/:id/refund` | `{amount}` | `{ok}`, or 202 `{pending, error}` |
| `GET /orders.csv?from=&to=` (S) | | CSV of paid orders, dates in India time |
| `GET /leads?status=&type=&before=` (S) | | `{leads, next}` |
| `PATCH /leads/:id` (S), `DELETE /leads/:id` | `{status?, notes?}` | `{lead}`, `{ok}` |
| `GET /reviews?status=&before=` (S) | | `{reviews, next}` |
| `PATCH /reviews/:id` (S), `DELETE /reviews/:id` | `{status}`: `approved`, `rejected` or `pending` | `{review}`, `{ok}` |
| `GET /products`, `POST /products` | `{name, category, price, mrp, active, details, variants: [{name, active}]}` | `{products}`, `{product}` |
| `PUT /products/:id` | the whole product with its `updated_at` | `{product}` |
| `PUT /products/order` | `{ids}` (all of them) | `{ok}` |
| `GET /media`, `POST /media` | `{type, title, productId, active, details}` | `{media}`, `{item}` |
| `PUT /media/:id` | the whole item with its `updated_at` | `{item}` |
| `PUT /media/order` | `{type, ids}` | `{ok}` |
| `GET /content` | | `{draft: {store, revision, updated_at}, versions}` |
| `PUT /content/draft` | `{store, revision}` | `{revision}` |
| `POST /content/publish` | `{revision}` | `{version}` |
| `POST /content/restore` | `{version, revision}` | `{revision}` |
| `POST /uploads` | the picture itself as the body | `{url}` |

A request without a body (logout, reset-password) must not send `content-type: application/json`.

## Razorpay dashboard

- Add a webhook to `/api/v1/webhooks/razorpay` with the events `order.paid`, `refund.processed` and `refund.failed`, and its own secret (`RAZORPAY_WEBHOOK_SECRET`).
- Switch automatic payment capture on. An order only counts as paid once the payment is captured.

## If the API is not there

Every page loads `/api/v1/catalog.js` before `site-content.js`. If that request fails, the site uses the lists written in `products-data.js` and the values in `site-content.js`, as before. So those files can be out of date compared with the database.

**Set the Razorpay keys and webhook before putting this API live.** Pages that load the catalogue from the API also send their orders to it, and without the keys they cannot take payment.

When the API answers, the database wins: product, reel and video edits saved in a browser by the admin panel are ignored.
