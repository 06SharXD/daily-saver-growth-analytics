const { DatabaseSync } = require('node:sqlite');
const path = require('path');

function initDb(dbPath) {
  const resolvedPath = dbPath || process.env.DB_PATH || path.join(__dirname, 'daily_saver.db');
  const db = new DatabaseSync(resolvedPath);

  db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
      anon_id TEXT PRIMARY KEY,
      created_at_utc TEXT NOT NULL,
      experiment_arm TEXT NOT NULL,
      daily_goal_virtual REAL NOT NULL DEFAULT 100,
      balance_virtual REAL NOT NULL DEFAULT 0,
      current_streak INTEGER NOT NULL DEFAULT 0,
      longest_streak INTEGER NOT NULL DEFAULT 0,
      last_deposit_date TEXT,
      notifications_enabled INTEGER NOT NULL DEFAULT 1,
      consent_given INTEGER NOT NULL DEFAULT 0,
      consent_at_utc TEXT,
      is_test INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id TEXT NOT NULL UNIQUE,
      anon_id TEXT NOT NULL,
      event_name TEXT NOT NULL,
      timestamp_utc TEXT NOT NULL,
      tz_offset_minutes INTEGER NOT NULL,
      platform TEXT NOT NULL DEFAULT 'web',
      app_version TEXT NOT NULL DEFAULT '1.0.0',
      is_offline_queued INTEGER NOT NULL DEFAULT 0,
      is_test INTEGER NOT NULL DEFAULT 0,
      properties_json TEXT NOT NULL,
      received_at_utc TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      anon_id TEXT,
      rating INTEGER,
      message TEXT NOT NULL,
      created_at_utc TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_events_anon_id ON events(anon_id);
    CREATE INDEX IF NOT EXISTS idx_events_name ON events(event_name);
    CREATE INDEX IF NOT EXISTS idx_events_ts ON events(timestamp_utc);
  `);

  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!userCols.includes('consent_given')) {
    db.exec('ALTER TABLE users ADD COLUMN consent_given INTEGER NOT NULL DEFAULT 0');
  }
  if (!userCols.includes('consent_at_utc')) {
    db.exec('ALTER TABLE users ADD COLUMN consent_at_utc TEXT');
  }
  if (!userCols.includes('is_test')) {
    db.exec('ALTER TABLE users ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0');
  }

  const eventCols = db.prepare('PRAGMA table_info(events)').all().map((c) => c.name);
  if (!eventCols.includes('is_test')) {
    db.exec('ALTER TABLE events ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0');
  }

  return db;
}

module.exports = { initDb };
