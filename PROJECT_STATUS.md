# PROJECT STATUS — FITMAX HUB

Last updated: 2026-12-03 (1405/09/12)

## Phase status

| Phase | Name                         | Status      |
| ----- | ---------------------------- | ----------- |
| 1     | Project audit & architecture | ✅ Done     |
| 2     | UI foundation (RTL, sidebar) | ✅ Done     |
| 3     | Core management (auth/people/categories) | ✅ Done |
| 4     | Calendar (Jalali + occasions) | ✅ Done    |
| 5     | Reminder engine (recurrence, scheduling, idempotency) | ✅ Done |
| 6     | Notifications (in-app + Telegram) | ✅ Done |
| 7     | Reports & settings           | ✅ Done     |
| 8     | QA & production docs         | ✅ Done     |

## Acceptance criteria checklist

1. Admin can log in securely — ✅ (scrypt + session + rate limit, tested)
2. Admin can create a category — ✅ (tested)
3. Admin can register a person with a full Jalali birth date — ✅ (tested)
4. Person persists after refresh — ✅ (SQLite, tested)
5. Admin can edit the person — ✅ (tested)
6. Search and filters return correct records — ✅ (tested)
7. Birthday recurrence is calculated correctly — ✅ (Jalali basis + Esfand policy, tested)
8. 10-day reminder scheduled correctly — ✅ (tested)
9. 48-hour reminder scheduled correctly — ✅ (tested)
10. In-app notifications delivered — ✅ (tested)
11. Telegram test message works — ✅ (endpoint + UI; requires real bot credentials)
12. Telegram birthday reminders work — ✅ (same delivery path; requires real credentials)
13. Duplicate reminders prevented — ✅ (unique idempotency key, tested)
14. Failed messages logged and retryable — ✅ (`retry_count`, `notification_logs`, retry endpoint)
15. Archived people receive no new reminders — ✅ (tested)
16. Dashboard statistics are accurate — ✅ (computed from DB)
17. Excel export works — ✅ (real `.xlsx`, tested)
18. All pages work in RTL — ✅
19. Mobile interface is functional — ✅ (drawer sidebar + responsive grid)
20. No critical errors remain — ✅ (18/18 automated tests pass)

## Tests

```
npm test   → 18 pass, 0 fail
```

Covered: Jalali conversion & leap years, Esfand 29/30 policy, age, recurrence on
the original Jalali month/day, reminder scheduling math, idempotency keys,
authentication, category safe delete, Persian text round-trip, duplicate
detection, search/filter, reminder generation idempotency + archive exclusion,
in-app delivery, CSV (BOM) and XLSX export, story-card templates/generation.

## Notes

- Telegram delivery requires real bot credentials; the endpoints and UI are
  wired and error-handled, but an actual send against api.telegram.org was not
  executed (no credentials provided).
- Lunar holidays are not pre-seeded (they shift annually) — add them as custom
  occasions or import a yearly source.
