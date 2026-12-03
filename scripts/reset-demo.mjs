import { DatabaseSync } from 'node:sqlite';
const db = new DatabaseSync('server/data/fitmax.db');
db.exec('BEGIN');
try {
  db.exec('DELETE FROM scheduled_reminders');
  db.exec('DELETE FROM notification_logs');
  db.exec('DELETE FROM notifications');
  db.exec('DELETE FROM people');
  db.exec("DELETE FROM activity_logs WHERE action LIKE 'person.%' OR action LIKE 'reminder%'");
  db.exec('COMMIT');
  console.log('Demo data cleared.');
} catch (e) {
  db.exec('ROLLBACK');
  throw e;
}
