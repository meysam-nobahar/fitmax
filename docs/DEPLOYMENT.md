# Deployment — FITMAX HUB

## 1. Production build

```bash
npm install --omit=dev        # or npm install
npm run build                 # → dist/client
```

Copy the project (including `dist/client`, `server/`, `package.json`,
`node_modules`) to the host, or build on the host.

## 2. Environment

Create `.env` from `.env.example` and set real values:

```ini
PORT=4000
PUBLIC_BASE_URL=https://crm.example.com
APP_SECRET=<64 hex chars from: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))">
ADMIN_USERNAME=owner
ADMIN_PASSWORD=<strong password>      # used only to create the first admin
BIRTHDAY_NOTIFY_TIME=09:00
```

`APP_SECRET` must never change after data is created — it derives the password
hash salt and the Telegram-token encryption key.

## 3. Run

```bash
NODE_ENV=production node server/index.js
```

Use a process manager, e.g. systemd:

```ini
[Unit]
Description=FITMAX HUB
After=network.target

[Service]
WorkingDirectory=/srv/fitmax-hub
Environment=NODE_ENV=production
ExecStart=/usr/bin/node server/index.js
Restart=always

[Install]
WantedBy=multi-user.target
```

Put it behind a reverse proxy (nginx/Caddy) that terminates TLS; the app sets
`Secure` cookies when `NODE_ENV=production`.

## 4. Cron configuration

The in-process scheduler runs every 60 s (generation + delivery). For a
belt-and-suspenders setup, add the same pass to cron — it is idempotent:

```cron
# generate + deliver birthday reminders every minute
* * * * * cd /srv/fitmax-hub && /usr/bin/node server/cli.js reminders:run >> /var/log/fitmax-cron.log 2>&1
```

## 5. Queue / worker instructions

There is no separate queue daemon: `scheduled_reminders` is the persistent queue,
and delivery is claimed atomically, so it is safe for the in-process scheduler and
cron to overlap. If you move to Redis/MySQL, keep the same idempotency contract.

## 6. Telegram setup

1. `@BotFather` → create bot → copy token.
2. Get your chat id (`@userinfobot` or read an update).
3. Admin UI → تنظیمات → تلگرام → paste token + chat id → enable → تست اتصال → پیام تست.

## 7. Backup

```bash
cp server/data/fitmax.db  server/data/fitmax.db.$(date +%F)
cp -r server/data/uploads server/data/uploads.$(date +%F)
cp .env .env.bak
```

## 8. Known limitations

- Single super admin (RBAC prepared, not built).
- SQLite (single-instance; migrate to MySQL/PostgreSQL for multi-node writes).
- In-memory rate limiting (per process).
- Fixed `+03:30` Tehran offset.
- Lunar holidays not pre-seeded.
- SMS / WhatsApp not yet implemented.

## 9. Vercel

`api/index.js` + `vercel.json` deploy the SPA as static output and the Express
API as one function. Required environment variables: `APP_SECRET`,
`ADMIN_USERNAME`, `ADMIN_PASSWORD`, and `DATABASE_URL`.

Vercel has no persistent filesystem, so the app switches to PostgreSQL as soon
as `DATABASE_URL` is set (`server/db.js` → `server/db/pgBackend.js`). Migrations
run automatically on the first request, guarded by a PostgreSQL advisory lock so
concurrent cold starts cannot race. Without `DATABASE_URL` the app falls back to
the local SQLite file, which on Vercel only lives in `/tmp` and would be lost.

The database must be reachable from the public internet; a `NodePort`/public
endpoint is required because Vercel cannot join a private network.

Uploads (profile images, generated story cards) still go to `/tmp` on Vercel and
are therefore ephemeral. The reminder scheduler is off in the serverless entry;
run `node server/cli.js reminders:run` from an external cron against the same
`DATABASE_URL`.
