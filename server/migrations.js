export const migrations = [
  {
    name: '001_initial',
    sql: `
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  ip TEXT,
  user_agent TEXT
);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

CREATE TABLE categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#E31B32',
  icon TEXT NOT NULL DEFAULT 'users',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX idx_categories_active ON categories(is_active);

CREATE TABLE people (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('male','female')),
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  birth_date_gregorian TEXT NOT NULL,
  birth_year_jalali INTEGER NOT NULL,
  birth_month_jalali INTEGER NOT NULL,
  birth_day_jalali INTEGER NOT NULL,
  birth_calendar TEXT NOT NULL DEFAULT 'jalali',
  phone TEXT,
  profile_image TEXT,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX idx_people_name ON people(full_name);
CREATE INDEX idx_people_phone ON people(phone);
CREATE INDEX idx_people_category ON people(category_id);
CREATE INDEX idx_people_gender ON people(gender);
CREATE INDEX idx_people_status ON people(status);
CREATE INDEX idx_people_birthday ON people(birth_month_jalali, birth_day_jalali);

CREATE TABLE occasions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'custom' CHECK (type IN ('official','custom')),
  jalali_year INTEGER,
  jalali_month INTEGER NOT NULL,
  jalali_day INTEGER NOT NULL,
  is_holiday INTEGER NOT NULL DEFAULT 0,
  description TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX idx_occasions_md ON occasions(jalali_month, jalali_day);

CREATE TABLE scheduled_reminders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  birthday_year INTEGER NOT NULL,
  birthday_date_gregorian TEXT NOT NULL,
  reminder_type TEXT NOT NULL CHECK (reminder_type IN ('10_day','48_hour')),
  channel TEXT NOT NULL CHECK (channel IN ('telegram','in_app')),
  scheduled_at TEXT NOT NULL,
  delivered_at TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','sent','failed')),
  retry_count INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_reminders_status ON scheduled_reminders(status, scheduled_at);
CREATE INDEX idx_reminders_person ON scheduled_reminders(person_id);

CREATE TABLE notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER REFERENCES people(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'birthday',
  link TEXT,
  read_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_notifications_read ON notifications(read_at, created_at);
CREATE INDEX idx_notifications_person ON notifications(person_id);

CREATE TABLE notification_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reminder_id INTEGER REFERENCES scheduled_reminders(id) ON DELETE SET NULL,
  person_id INTEGER REFERENCES people(id) ON DELETE SET NULL,
  channel TEXT NOT NULL,
  status TEXT NOT NULL,
  error TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_notification_logs_created ON notification_logs(created_at);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  is_encrypted INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE activity_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id INTEGER,
  details TEXT,
  ip TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_activity_created ON activity_logs(created_at);
CREATE INDEX idx_activity_entity ON activity_logs(entity_type, entity_id);
`,
  },
  {
    name: '002_story_cards',
    sql: `
CREATE TABLE story_cards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  template_id TEXT NOT NULL,
  discount_percent TEXT,
  discount_code TEXT,
  image_path TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_story_cards_person ON story_cards(person_id, created_at);
`,
  },
  {
    name: '003_relationship_workspace',
    sql: `
CREATE TABLE person_relationships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL UNIQUE REFERENCES people(id) ON DELETE CASCADE,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  stage TEXT NOT NULL DEFAULT 'member' CHECK (stage IN ('lead','member','client','partner','athlete')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high')),
  next_followup_at TEXT,
  last_contact_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_relationships_followup ON person_relationships(next_followup_at);

CREATE TABLE person_interactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('note','call','meeting','message')),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_interactions_person ON person_interactions(person_id, created_at DESC);

CREATE TABLE followups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  due_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','done')),
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_followups_open_due ON followups(status, due_at);
CREATE INDEX idx_followups_person ON followups(person_id, due_at);
`,
  },
];
