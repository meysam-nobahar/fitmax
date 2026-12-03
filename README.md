# FITMAX HUB

سامانه مدیریت مشتریان و یادآوری تولد — پلتفرم فارسی (راست‌به‌چپ) تک‌مدیره برای FITMAX.

FITMAX HUB is a lightweight CRM / people-management / birthday-reminder platform:
Persian (Farsi) interface, Jalali calendar, full birth-date handling, automatic
birthday reminders (in-app + Telegram), reports and a premium dark dashboard.

---

## Tech stack

| Layer      | Choice                                                              |
| ---------- | ------------------------------------------------------------------- |
| Runtime    | Node.js 24                                                          |
| Backend    | Express 4 (modular monolith)                                        |
| Database   | SQLite (`node:sqlite`) locally, PostgreSQL in production             |
| Frontend   | React 19 + Vite 6 (SPA)                                             |
| Calendar   | `jalaali-js` (tested Jalali ↔ Gregorian)                            |
| Icons      | `@tabler/icons-react`                                                |
| Export     | `exceljs` (real `.xlsx`) + hand-rolled UTF-8 CSV                     |

The preferred reference stack in the original brief was Laravel + Vue 3 + Inertia
+ MySQL. It could not run in this environment (no PHP, no Composer, no MySQL, no
Redis — only Node.js). The chosen stack is documented in [`ARCHITECTURE.md`](ARCHITECTURE.md).

---

## Quick start (development)

```bash
# 1. install dependencies
npm install

# 2. configure environment
cp .env.example .env   # then edit APP_SECRET, ADMIN_USERNAME, ADMIN_PASSWORD

# 3. run (Vite dev server + the Express API mounted in the same process)
npm run dev
```

Open the printed URL (default `http://localhost:5173`) and log in with the
`ADMIN_USERNAME` / `ADMIN_PASSWORD` you set in `.env`.

### Production build + run

```bash
npm run build     # builds the SPA into dist/client
npm start         # Express serves dist/client + the API (default port 4000)
```

`npm start` runs `node server/index.js` on `PORT` (default `4000`).

### Deploy on Vercel (with PostgreSQL)

The repo ships a Vercel entry point (`api/index.js`) and `vercel.json`, so the
SPA is served from `dist/client` and every `/api/*` and `/uploads/*` request is
routed to the Express function.

Vercel Functions have no persistent disk, so on Vercel the app does **not** use
SQLite — it stores everything in PostgreSQL when `DATABASE_URL` is set. With that
variable the same code runs unchanged: `server/db.js` picks the PostgreSQL
backend automatically, and all data (people, categories, reminders, settings,
activity logs) survives cold starts and is shared by every instance.

1. Import the repository at [vercel.com/new](https://vercel.com/new). The build
   command and output directory come from `vercel.json`.
2. In **Settings → Environment Variables** add `APP_SECRET`,
   `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `BIRTHDAY_NOTIFY_TIME` and
   `DATABASE_URL` (the `postgresql://…` connection string of your database).
   The first boot refuses to create the admin without `APP_SECRET` and
   `ADMIN_PASSWORD` in production.
3. Deploy. Migrations run automatically on the first request.

> **Note:** the PostgreSQL host must be reachable from the public internet
> (Vercel cannot reach a database that only listens on a private network).
> Add `?sslmode=disable` to the connection string when the server does not
> terminate TLS, or `?sslmode=require` when it does.
>
> Profile images and generated story cards are still written to `/tmp` on
> Vercel (they are per-instance and disappear); the database records themselves
> are permanent. The in-process reminder scheduler is disabled in the
> serverless entry — run `npm run reminders:run` from an external cron, or open
> the reminders screen, to generate/deliver reminders.

Without `DATABASE_URL` (local development, tests, any host with a real disk) the
app keeps using the single-file SQLite database at `server/data/fitmax.db`.

---

## CLI

```bash
node server/cli.js migrate                      # apply pending migrations (no-op when up to date)
node server/cli.js seed                         # seed admin + sample categories + holidays
node server/cli.js admin:create <username>      # create/reset the super admin (prints temp password)
node server/cli.js reminders:run                # one reminder generation + delivery pass (for cron)
```

---

## Features

- **Authentication** — single super admin, scrypt password hashing, signed
  stateless HttpOnly `SameSite=Strict` session cookie (12 h), login rate
  limiting, password change.
- **People management** — quick add, full Jalali birth date, search (name/phone),
  filter (category/gender/status/birth month), sort, bulk operations,
  archive/restore (soft delete), duplicate detection by mobile number.
- **Dynamic categories** — full CRUD, color + icon, people count, safe delete
  (reassignment required when non-empty).
- **Jalali calendar** — month/year navigation, Persian numerals, leap years,
  Esfand 29/30 policy, official holidays + custom occasions.
- **Birthday reminder engine** — recurrence on the original Jalali month/day,
  10-day and 48-hour reminders at a configurable time (default 09:00 Tehran),
  idempotent scheduling, retry, failed-delivery tracking, archived exclusion.
- **Notifications** — in-app notification center (read/unread, filters) and a
  live unread indicator.
- **Telegram** — Bot API integration, encrypted token at rest, connection test,
  test message, delivery logs. Tokens are never exposed to the frontend.
- **Dashboard** — live stats, today/upcoming/48h birthdays, latest people,
  recent notifications, category distribution chart, quick-add.
- **Reports & export** — CSV and Excel (`.xlsx`, RTL worksheet) exports with
  Persian/Unicode preserved (UTF-8 BOM), people/birthdays/notifications reports.
- **Story cards (کارت استوری)** — in each person's profile the admin picks one
  of 8 Instagram-style templates (1086×1448). The discount template asks for
  the discount percent + code; the other seven only take the person's name
  (auto-filled from the profile). The server composites the text with the
  bundled Vazirmatn font and saves the PNG; it can then be downloaded or sent
  to Telegram. Text positions are measured per template and live in
  [`src/data/storyTemplates.js`](src/data/storyTemplates.js).

---

## Telegram setup

1. Create a bot with [@BotFather](https://t.me/BotFather) and copy the token.
2. Get your chat id (e.g. send a message to the bot and read the update, or use
   `@userinfobot`).
3. In the admin UI open **تنظیمات → تلگرام**, paste the token and chat id, enable
   it, then use **تست اتصال** and **پیام تست**.

The bot token is stored AES-256-GCM encrypted with `APP_SECRET` and is never
returned by the API (only a masked form is shown).

---

## Scheduling, cron and "queue"

The reminder pipeline is **database-backed** (the `scheduled_reminders` table is
the queue). A scheduler inside the server process runs every 60 seconds and, on
each tick:

1. recovers reminders stuck in `processing` from a previous crash,
2. generates upcoming reminders for every active, non-archived person
   (idempotent — a unique `person_id:birthday_year:type:channel` key prevents duplicates),
3. delivers every due reminder (in-app insert + Telegram send, independent per channel).

For a hardened single-node deployment you can additionally drive the same pass
from the system cron instead of (or in addition to) the in-process timer:

```cron
# every minute — generate + deliver birthday reminders
* * * * * cd /srv/fitmax-hub && /usr/bin/node server/cli.js reminders:run >> /var/log/fitmax-cron.log 2>&1
```

Because delivery is idempotent (atomic claim `pending → processing`) and keys are
unique, the in-process scheduler and cron can both be active without double-sending.

---

## Backup

With SQLite everything lives in one file. Back it up while the server is running
(WAL mode makes a consistent copy safe) or stop the server first:

```bash
cp server/data/fitmax.db  server/data/fitmax.db.$(date +%F)
cp -r server/data/uploads server/data/uploads.$(date +%F)
```

With PostgreSQL use the provider's snapshots, or dump the database:

```bash
pg_dump "$DATABASE_URL" --no-owner --format=custom -f fitmax-$(date +%F).dump
```

Also keep `.env` (it holds `APP_SECRET`, which is required to decrypt the
Telegram token and verify password hashes).

---

## Tests

```bash
npm test
# or: node --test tests/calendar.test.mjs tests/smoke.test.mjs
```

18 automated tests cover: Jalali↔Gregorian conversion and leap years, the
Esfand 29/30 policy, age calculation, birthday recurrence on the original Jalali
month/day, reminder scheduling math, idempotency, authentication, category safe
delete, Persian text round-trip, duplicate detection, search/filter, reminder
generation idempotency + archive exclusion, in-app delivery, and CSV/XLSX export.

The smoke tests run against an isolated temporary SQLite database and an
ephemeral port, so they never touch your data.

---

## Known limitations

- **Single super admin** by design (role-based access is prepared but not built).
- **Storage:** SQLite (single file) for local/single-node use, PostgreSQL when
  `DATABASE_URL` is set (required for Vercel and for multiple app instances).
- **Rate limiting** is in-memory (per-process); put it behind a reverse proxy for
  multi-instance limits.
- **Asia/Tehran offset is a fixed +03:30** (Iran abolished DST in 2022).
- **Lunar holidays** (Ramadan, Eid, …) are not pre-seeded because they shift
  annually; add them as custom occasions or import a yearly source.
- **SMS / WhatsApp** and other future channels are not implemented in v1.

See [`PROJECT_STATUS.md`](PROJECT_STATUS.md) for phase status and the acceptance
checklist, and [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for deployment details.
