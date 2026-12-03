import { initDb, getDb, nowIso } from './db.js';
import { seedAll } from './seed.js';
import { hashPassword, randomToken } from './lib/crypto.js';
import { config } from './config.js';
import { runScheduler } from './services/birthdayEngine.js';

async function main() {
  const [, , command, ...args] = process.argv;
  initDb();

  switch (command) {
    case 'migrate': {
      console.log('Database is up to date.');
      break;
    }
    case 'seed': {
      const r = seedAll();
      console.log('Seeded:', JSON.stringify(r));
      break;
    }
    case 'admin:create': {
      const username = args[0];
      if (!username) {
        console.error('Usage: node server/cli.js admin:create <username> [password]');
        process.exit(1);
      }
      seedAll();
      const password = args[1] || randomToken(12);
      const db = getDb();
      const hash = hashPassword(password, config.appSecret);
      const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
      if (existing) {
        db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(hash, nowIso(), existing.id);
        console.log(`Admin "${username}" password updated.`);
      } else {
        db.prepare('INSERT INTO users (username, password_hash, created_at, updated_at) VALUES (?,?,?,?)')
          .run(username, hash, nowIso(), nowIso());
        console.log(`Admin "${username}" created.`);
      }
      if (!args[1]) console.log('Temporary password:', password);
      break;
    }
    case 'reminders:run': {
      const result = await runScheduler();
      console.log(JSON.stringify(result, null, 2));
      break;
    }
    default:
      console.log('FITMAX HUB CLI');
      console.log('Commands:');
      console.log('  migrate                    Apply pending migrations');
      console.log('  seed                       Seed admin, sample categories and holidays');
      console.log('  admin:create <user> [pass] Create/reset the super admin');
      console.log('  reminders:run              Run one reminder generation+delivery pass');
      process.exit(0);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
