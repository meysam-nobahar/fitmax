# ARCHITECTURE — FITMAX HUB

## 1. Environment audit and technology decision

The target machine provided only **Node.js 24, npm 11 and git**. There is **no
PHP, Composer, MySQL or Redis**, so the reference stack from the brief
(Laravel + Vue 3 + Inertia + MySQL) could not run. The chosen stack is the one
that actually runs here:

| Concern                  | Decision                                                            |
| ------------------------ | ------------------------------------------------------------------- |
| Backend                  | Node.js + Express 4, modular monolith                               |
| Database                 | SQLite through the built-in `node:sqlite` (`DatabaseSync`)          |
| Frontend                 | React 19 + Vite 6 (SPA)                                             |
| Calendar                 | `jalaali-js` (no hand-rolled conversion)                            |
| Export                   | `exceljs` for `.xlsx`, UTF-8-BOM CSV for `.csv`                     |
| Scheduling               | Database-backed queue (`scheduled_reminders`) + in-process ticker; `reminders:run` for cron |

This keeps the project lightweight, zero-external-service, reliable on one node,
and easy to migrate to MySQL/PostgreSQL later (the schema is portable SQL).

## 2. Module layout (modular monolith)

```
server/
  config.js            environment + paths + constants
  db.js                node:sqlite connection, PRAGMAs, migration runner
  migrations.js        versioned schema (users, people, categories, occasions,
                       scheduled_reminders, notifications, notification_logs,
                       settings, activity_logs, sessions)
  seed.js              idempotent bootstrap (admin, 9 sample categories, 10 holidays)
  scheduler.js         in-process ticker
  cli.js               migrate / seed / admin:create / reminders:run
  lib/                 crypto (scrypt + AES-GCM), jalaali, time (Tehran), settings,
                       upload, audit, cookies, http helpers
  middleware/          auth (session), rateLimit
  routes/              auth, people, categories, occasions, calendar, dashboard,
                       notifications, reminders, telegram, settings, reports, activity
  services/            birthdayEngine (recurrence + generation), reminderDelivery,
                       telegramService, notificationService, exportService
src/                   React SPA (pages, components, lib)
```

Business logic lives in `server/services/*` and `server/lib/*`; route handlers
stay thin (parse → validate → call service → respond). UI components contain no
business logic.

## 3. Data model

- `people` stores both the **canonical Gregorian birth date** and the **original
  Jalali year/month/day** (`birth_calendar = 'jalali'`), so recurrence always uses
  the Jalali basis and the Gregorian date is only a canonical key.
- `scheduled_reminders` is the persistent queue. Each row carries
  `person_id, birthday_year, reminder_type (10_day|48_hour), channel
  (telegram|in_app), scheduled_at, delivered_at, status, retry_count, error` and a
  **unique idempotency key** `person_id:birthday_year:type:channel`.
- `settings` holds runtime config; `telegram_bot_token` is AES-256-GCM sealed with
  `APP_SECRET`.
- Soft deletes (`deleted_at`) on people, categories and occasions; `activity_logs`
  records every important mutation.

## 4. Calendar and birthday recurrence policy

- Conversion is delegated to `jalaali-js` (tested round-trips across years).
- A birthday recurs every Jalali year on the **original Jalali month/day** — the
  Gregorian month/day is never replayed.
- **Leap-day policy**: the only date that can overflow is Esfand 30 (اسفند ۳۰),
  which exists only in leap years. In a non-leap year it is celebrated on
  **Esfand 29** (the last day of the month).
- Age is computed from the full birth date against the current Tehran date.

## 5. Reminder schedule

Both reminders fire at the configured notification time (default `09:00`,
Asia/Tehran):

- **REMINDER 1** — 10 days before the birthday.
- **REMINDER 2** — exactly 48 hours before the birthday's notification time.

Tehran is modeled as a fixed `+03:30` offset (Iran abolished DST in 2022); times
are stored in UTC ISO-8601 and converted at the boundary.

## 6. Reliability & idempotency

- Reminder **generation** is idempotent: a unique key makes duplicate inserts a no-op.
- Reminder **delivery** claims each row atomically (`pending → processing`) so two
  processes cannot double-send; a stuck `processing` row is recovered after 10 min.
- The two channels are delivered **independently** — a Telegram failure never
  blocks the in-app notification, and vice versa. Failures increment `retry_count`
  (max 3) and are recorded in `notification_logs`.

## 7. Security

- Passwords: `scrypt` (32-byte salt, 64-byte key), constant-time compare.
- Sessions: HMAC-SHA256 signed cookie (12 h, HttpOnly + `SameSite=Strict`,
  `Secure` in production). It is stateless — verified without a session table —
  so it keeps working on serverless hosts with per-instance storage.
- Login rate limiting (10/min per IP); general API rate limiting (120/min).
- SQLite prepared statements for all queries (no string-built SQL except
  white-listed sort column).
- JSON-only API, no CORS, no `x-powered-by`; internal errors return a generic
  message (no stack traces).
- File uploads limited to PNG/JPEG/WebP ≤ 2 MB, written to `server/data/uploads`.
- Telegram token encrypted at rest and masked in every response.

## 8. Frontend

Hash-based SPA router (no server config needed). RTL Persian layout with the
`Vazirmatn` font (system fallback), the specified dark palette (`#0B0B0D`,
`#151518`, `#1C1C20`, `#E31B32`, `#A1A1AA`, `#303036`), a fixed sidebar, and a
mobile drawer. All numbers render in Persian digits.
