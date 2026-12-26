# Satvik Urja backend

Phase 1: the product catalogue, reels, videos and published page edits are served from PostgreSQL.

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

Read from the environment or from `backend/.env` (see `.env.example`). `npm run dev` uses its own database and only takes `PORT` and `HOST`.

| Name | Default | Meaning |
|---|---|---|
| `DATABASE_URL` | required | PostgreSQL connection string |
| `PORT` | 4000 | Port to listen on |
| `HOST` | 127.0.0.1 | Address to listen on |

## API

- `GET /api/v1/catalog.js`: sets `window.CATALOG`
- `GET /api/v1/health`: `{"ok":true}`, or 503 if the database cannot be reached

## If the API is not there

Every page loads `/api/v1/catalog.js` before `site-content.js`. If that request fails, the site uses the lists written in `products-data.js` and the values in `site-content.js`, as before. So those files can be out of date compared with the database.

**Do not put this API live on its own.** Until phase 2, checkout still takes prices from `products-data.js`, so a price changed only in the database would show one amount and charge another.

When the API answers, the database wins: product, reel and video edits saved in a browser by the admin panel are ignored.
