# Satvik Urja: backend plan (AWS EC2)

## 1. Goal

Replace browser-only storage with a real backend, without rewriting the website.

| Data | Today | After |
|---|---|---|
| Products, reels, videos (14 / 6 / 3) | `products-data.js`, edits in the admin's browser | Database |
| Text, photo, menu and banner edits | Admin's browser, then a manual `site-content.js` upload | Database, live on Publish |
| Orders | Razorpay notes and an email; admin list is sample data | Database, with status history |
| Leads (consultation, newsletter, Kundli) | Email only | Database and email |
| Reviews | The reviewer's own browser | Database, shown after approval |
| Admin access | No login | Login with roles |

Not in version 1: customer accounts, wallet or cashback, coupons, cash on delivery, courier integration, multiple servers.

## 2. Architecture

```
Browser -> Vercel (HTML, CSS, JS)
             |  /api/* forwarded
             v
        EC2 instance
          Caddy (HTTPS) -> Node.js API -> PostgreSQL
             |
             +-> Razorpay (payments, refunds)
             +-> Resend (email)
             +-> S3 (product photos, database backups)
Razorpay webhook -> https://api.<domain>/api/v1/webhooks/razorpay
```

- **One Node.js service (Fastify, current LTS).** The existing checkout code is Node.js and can be moved over.
- **PostgreSQL on the same instance.** Cheapest option that suits a new shop. Moving to Amazon RDS later is a dump, a restore and a new connection string.
- **Website stays where it is.** `/api/*` is forwarded, so the browser sees one site and login cookies work without cross-site setup.
- **Photos in S3**, not on the server disk.

## 3. AWS setup

| Item | Choice |
|---|---|
| Region | The project's assigned Region. The local AWS config says `ap-southeast-2` (Sydney); confirm it in AWS Settings > View all projects > Overview > Additional Info |
| Instance | `t4g.small` (2 vCPU, 2 GB, Arm), CPU credits set to `standard` so bursts cannot add cost |
| Disk | 20 GB gp3, encrypted |
| Address | Elastic IP, `api.<domain>` pointing to it |
| Open ports | 80 and 443 only. PostgreSQL listens on localhost |
| Server access | Session Manager. No SSH port, no key files |
| Permissions | Instance role limited to the two S3 buckets, its own secrets, Session Manager and logs |
| Secrets | SSM Parameter Store (SecureString), not files in the repo |
| Metadata | IMDSv2 required |

**Distance:** Sydney is far from Indian buyers, and projects cannot create resources in other Regions. Pages still load from a nearby CDN; only API calls travel. The catalogue is therefore cached at the CDN and the pages make few API calls.

## 4. Database

| Table | Main fields |
|---|---|
| `products` | id (keeps today's ids), name, category, price, mrp, stock (empty = not tracked), active, position, details (JSON: mantra, vidhi, benefits, gallery...) |
| `product_variants` | product_id, name, price (empty = product price), stock, active |
| `media_items` | reels and videos: type, title, product_id, details |
| `site_content` | version, content (JSON), published_by, published_at. Old versions are kept for undo |
| `orders` | receipt, razorpay_order_id (unique), status, amount, customer and address fields, gotra, tracking number |
| `order_items` | order_id, product_id, name, variant, unit price, qty (copied at purchase, so later price edits do not change old orders) |
| `payments` | razorpay_payment_id (unique), order_id, amount, method, status |
| `order_events` | order_id, old status, new status, who, when |
| `webhook_events` | Razorpay event id (unique), so a repeated webhook is handled once |
| `leads` | type, name, phone, email, birth details, focus, status, notes |
| `reviews` | product_id, author, city, rating, text, status, order_id (set = verified buyer) |
| `admin_users`, `admin_sessions` | email, password hash, role; hashed session token, expiry |
| `email_queue` | recipient, content, attempts, sent_at. A failed email is retried, never lost |

Money is stored in paise as whole numbers.

Each phase adds only the tables it uses. Phase 1 has `products`, `product_variants`, `media_items` and `site_content`. Option prices and stock are added once decided (section 11).

**Order status:** `created -> paid -> energizing -> dispatched -> delivered`, plus `cancelled` and `refunded`. The admin panel's "Pending Sankalp" is `paid`. Only a verified payment can set `paid`.

## 5. API

**Public**

| Endpoint | Purpose |
|---|---|
| `GET /api/v1/catalog.js` | Products, reels, videos and published edits in the format the pages already read (`window.CATALOG`) |
| `POST /api/v1/orders` | Checks products, options and stock; prices on the server; saves; creates the Razorpay order |
| `POST /api/v1/orders/verify` | Checks the payment signature after checkout |
| `POST /api/v1/orders/track` | Order tracking by a private link; the token goes in the body so it is never logged |
| `POST /api/v1/webhooks/razorpay` | Signature-checked. The final word on payment and refund status |
| `POST /api/v1/leads` | All three lead forms |
| `GET, POST /api/v1/products/:id/reviews` | Approved reviews; submit one for approval |
| `GET /health` | Monitoring |

**Admin (login required)**

- Login, logout, change password
- Products, options, reels and videos: list, add, edit, hide
- Photo upload to S3
- Site content: save draft, publish, restore an older version
- Orders: search, change status, add tracking number, refund, CSV export
- Leads: list, mark contacted, delete
- Reviews: approve, reject
- Dashboard figures from real orders

Roles: **owner** (everything, including refunds and users) and **staff** (orders, leads, reviews).

## 6. Website changes

1. Load the catalogue from the API, keeping `products-data.js` as a fallback if the API is down.
2. Point `checkout.js` and `lead.js` at the new endpoints, then remove the Vercel functions.
3. Admin panel: add a login page and replace each `localStorage` save with an API call. The layout stays the same.
4. Reviews: load and submit through the API. **Escape review text when showing it**; today it goes into the page as raw HTML, which becomes a security hole once reviews are shared.
5. Bring the root working copy and `vercel-site/` together in one git repository. They have drifted apart, and the admin panel exists only in the root copy.

## 7. Security

- Prices, stock and totals decided only on the server
- Passwords hashed with scrypt (built into Node 22; Argon2id is not); secure, HTTP-only, SameSite cookies; login attempts limited
- Rate limits and a honeypot field on leads, reviews and orders
- Every input validated against a schema; parameterised SQL only
- Admin changes to orders and content logged with who and when
- Birth details and phone numbers are personal data: visible to admins only, never written to logs, deleted after an agreed period
- A privacy policy page before launch

## 8. Operations

- **Backups:** nightly database dump to a private, versioned S3 bucket, kept 30 days, plus weekly disk snapshots. Worst case is losing up to a day of database changes; paid orders can be rebuilt from Razorpay.
- **Restore test:** once before launch, then every few months.
- **Monitoring:** uptime check on `/health`; alarms for disk, memory and CPU; email if a backup or webhook fails.
- **Updates:** automatic security patches; restarts by systemd.
- **Deploys:** one script that pulls the release, runs database migrations, restarts, checks `/health`, and goes back if it fails.
- **Limit of this design:** one server means a short outage if it fails.

## 9. Phases

| Phase | Work | Done when |
|---|---|---|
| 1. Foundation (done) | Git repo, API skeleton, database schema, import of the current catalogue, tests, local setup | Site runs locally from the database |
| 2. Orders and leads (done) | Orders, payment check, webhook, email queue, leads | Razorpay test payment appears as `paid` once, even when the webhook repeats or the browser is closed |
| 3. Admin (done) | Login, orders, leads, products, content publishing, photo upload | An edit on one computer appears on another after Publish |
| 4. Reviews and tracking (done) | Reviews with approval, order tracking link | Submitted script code shows as plain text |
| 5. AWS | Instance, domain, HTTPS, S3, secrets, backups, alarms | A backup has been restored successfully |
| 6. Launch | Test-mode run on the live setup, switch keys, one small real order and refund | Order, email and refund all recorded correctly |

Phases 1 to 4 need no AWS resources, so nothing is billed until phase 5.

**Rollback at launch:** the current Vercel functions stay in git. Repointing `/api` restores them.

## 10. Rough monthly cost

| Item | Estimate (USD) |
|---|---|
| `t4g.small` | about 15 |
| Disk, snapshots, S3 | about 3 to 5 |
| Public IPv4 address | about 4 |
| **AWS total** | **about 22 to 25** |

Approximate, before tax; check the AWS Pricing Calculator for the assigned Region. Razorpay fees, the domain, email above the free allowance and Vercel are extra. Vercel's free Hobby plan is for non-commercial use, so a live shop needs a paid plan or another host.

## 11. Decisions needed

1. Is there already an EC2 instance, or should a new one be created?
2. Which domain will the shop use?
3. Do silver caps and chains cost extra? If so, the price for each option.
4. Is stock limited? One-of-a-kind gemstones should not sell twice.
5. Are GST invoices needed from day one? If yes: GSTIN, HSN codes and rates.
6. Who needs admin access, and with which role?
7. How long should leads and birth details be kept?
