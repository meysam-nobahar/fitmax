import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');

const envPath = path.join(ROOT, '.env');
if (typeof process.loadEnvFile === 'function') {
  try { process.loadEnvFile(envPath); } catch { /* no .env */ }
}

// Serverless platforms (Vercel, AWS Lambda) mount the project read-only and
// only /tmp is writable. Keep the SQLite file and generated uploads there.
const isServerless = Boolean(process.env.VERCEL || process.env.LAMBDA_TASK_ROOT);

const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : isServerless
    ? path.join(os.tmpdir(), 'fitmax-data')
    : path.join(ROOT, 'server', 'data');

const dbFile = process.env.DB_FILE ? path.resolve(process.env.DB_FILE) : path.join(dataDir, 'fitmax.db');
const uploadsDir = path.join(dataDir, 'uploads');
const fontCacheDir = path.join(dataDir, 'fonts');

// When a PostgreSQL connection string is configured the app stores everything
// there instead of the local SQLite file (required on hosts without a disk,
// e.g. Vercel). `POSTGRES_URL` is accepted too because some dashboards use it.
const databaseUrl = (process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim();

// Point fontconfig (used by libvips/sharp for text rendering) at the bundled
// Vazirmatn fonts plus the system font directories. The generated fonts.conf
// goes in the writable data directory, never into the (read-only) project.
try {
  fs.mkdirSync(fontCacheDir, { recursive: true });
  const fontDirs = [path.join(ROOT, 'fonts'), fontCacheDir];
  if (process.platform === 'win32') fontDirs.unshift('C:/Windows/Fonts');
  else fontDirs.push('/usr/share/fonts', '/usr/local/share/fonts');
  const conf = `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
${fontDirs.map((d) => `  <dir>${d}</dir>`).join('\n')}
</fontconfig>
`;
  fs.writeFileSync(path.join(fontCacheDir, 'fonts.conf'), conf);
  process.env.FONTCONFIG_FILE = path.join(fontCacheDir, 'fonts.conf');
} catch { /* fontconfig setup is best-effort */ }

export const config = {
  root: ROOT,
  port: parseInt(process.env.PORT || '4000', 10),
  publicBaseUrl: process.env.PUBLIC_BASE_URL || `http://localhost:${process.env.PORT || '4000'}`,
  appSecret: process.env.APP_SECRET || 'fitmax-dev-secret-fallback-do-not-use-in-prod',
  adminUsername: process.env.ADMIN_USERNAME || 'owner',
  adminPassword: process.env.ADMIN_PASSWORD || 'change-me',
  dataDir,
  dbFile,
  databaseUrl,
  usesPostgres: Boolean(databaseUrl),
  uploadsDir,
  birthdayNotifyTime: process.env.BIRTHDAY_NOTIFY_TIME || '09:00',
  timezone: 'Asia/Tehran',
  // Iran abolished daylight-saving in 2022; Asia/Tehran is a fixed UTC+03:30 offset.
  tehranOffsetMinutes: 210,
  sessionTtlMs: 12 * 60 * 60 * 1000, // 12 hours
  sessionCookieName: 'fitmax_session',
  isProd: process.env.NODE_ENV === 'production',
  isServerless,
};

fs.mkdirSync(config.dataDir, { recursive: true });
fs.mkdirSync(config.uploadsDir, { recursive: true });

export default config;
