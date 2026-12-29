const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { initDb } = require('./db');

const ALLOWED_EVENTS = new Set([
  'app_open',
  'signup',
  'first_deposit_virtual',
  'streak_continued',
  'streak_broken',
  'notification_received',
  'notification_clicked',
  'withdraw_virtual',
]);

const EXPERIMENT_ARMS = ['control', 'streak_reminder', 'small_reward_nudge', 'social_proof'];

function assignExperimentArm(anonId) {
  const hash = crypto.createHash('sha256').update(anonId).digest();
  const idx = hash[0] % EXPERIMENT_ARMS.length;
  return EXPERIMENT_ARMS[idx];
}

function validateEventPayload(body) {
  const errors = [];
  if (!body || typeof body !== 'object') {
    return ['Request body must be a JSON object'];
  }

  const { event_id, anon_id, event_name, timestamp_utc, tz_offset_minutes, properties } = body;

  if (typeof event_id !== 'string' || event_id.trim().length < 6) {
    errors.push('event_id must be a non-empty string (min 6 chars)');
  }
  if (typeof anon_id !== 'string' || !/^usr_[a-zA-Z0-9_-]{4,}$/.test(anon_id)) {
    errors.push('anon_id must match ^usr_[a-zA-Z0-9_-]{4,}$');
  }
  if (typeof event_name !== 'string' || !ALLOWED_EVENTS.has(event_name)) {
    errors.push(`event_name must be one of: ${Array.from(ALLOWED_EVENTS).join(', ')}`);
  }
  if (typeof timestamp_utc !== 'string' || Number.isNaN(Date.parse(timestamp_utc)) || !timestamp_utc.endsWith('Z')) {
    errors.push('timestamp_utc must be a valid ISO-8601 UTC string ending in Z');
  }
  if (typeof tz_offset_minutes !== 'number' || !Number.isInteger(tz_offset_minutes) || tz_offset_minutes < -840 || tz_offset_minutes > 840) {
    errors.push('tz_offset_minutes must be an integer between -840 and 840');
  }
  if (properties !== undefined && (typeof properties !== 'object' || properties === null || Array.isArray(properties))) {
    errors.push('properties must be a JSON object');
  }

  const props = properties || {};

  if (event_name === 'first_deposit_virtual' || event_name === 'withdraw_virtual') {
    if (typeof props.amount_virtual !== 'number' || props.amount_virtual <= 0) {
      errors.push(`${event_name} requires properties.amount_virtual as a positive number`);
    }
  }
  if (event_name === 'streak_continued') {
    if (typeof props.streak_count !== 'number' || !Number.isInteger(props.streak_count) || props.streak_count < 1) {
      errors.push('streak_continued requires properties.streak_count as an integer >= 1');
    }
  }
  if (event_name === 'streak_broken') {
    if (typeof props.previous_streak !== 'number' || !Number.isInteger(props.previous_streak) || props.previous_streak < 1) {
      errors.push('streak_broken requires properties.previous_streak as an integer >= 1');
    }
  }
  if (event_name === 'notification_received' || event_name === 'notification_clicked') {
    if (typeof props.variant !== 'string' || !EXPERIMENT_ARMS.includes(props.variant)) {
      errors.push(`${event_name} requires properties.variant in ${EXPERIMENT_ARMS.join(', ')}`);
    }
    if (typeof props.channel !== 'string' || !['in_app', 'web_push'].includes(props.channel)) {
      errors.push(`${event_name} requires properties.channel in in_app, web_push`);
    }
  }

  return errors;
}

function createApp(options = {}) {
  const app = express();
  const db = initDb(options.dbPath);

  app.use(express.json({ limit: '256kb' }));
  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'daily-saver', timestamp_utc: new Date().toISOString() });
  });

  app.get('/api/config', (_req, res) => {
    res.json({
      mixpanelToken: process.env.MIXPANEL_TOKEN || '',
      mixpanelApiHost: process.env.MIXPANEL_API_HOST || 'https://api-eu.mixpanel.com',
      appVersion: '1.1.0',
      experimentArms: EXPERIMENT_ARMS,
    });
  });

  app.post('/api/users/init', (req, res) => {
    const requestedId = req.body && typeof req.body.anon_id === 'string' ? req.body.anon_id : null;
    const anonId = requestedId && /^usr_[a-zA-Z0-9_-]{4,}$/.test(requestedId)
      ? requestedId
      : `usr_${crypto.randomBytes(6).toString('hex')}`;

    const existing = db.prepare('SELECT * FROM users WHERE anon_id = ?').get(anonId);
    if (existing) {
      return res.json({ user: existing, is_new: false });
    }

    const nowUtc = new Date().toISOString();
    const arm = assignExperimentArm(anonId);
    const goal = Number(req.body?.daily_goal_virtual) > 0 ? Number(req.body.daily_goal_virtual) : 100;
    const consentGiven = req.body?.consent_given ? 1 : 0;
    const consentAt = consentGiven ? nowUtc : null;
    const isTest = req.body?.is_test ? 1 : 0;

    db.prepare(`
      INSERT INTO users (anon_id, created_at_utc, experiment_arm, daily_goal_virtual, consent_given, consent_at_utc, is_test)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(anonId, nowUtc, arm, goal, consentGiven, consentAt, isTest);

    const created = db.prepare('SELECT * FROM users WHERE anon_id = ?').get(anonId);
    return res.status(201).json({ user: created, is_new: true });
  });

  app.post('/api/users/:anonId/action', (req, res) => {
    const { anonId } = req.params;
    const user = db.prepare('SELECT * FROM users WHERE anon_id = ?').get(anonId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const { action, amount_virtual, simulated_date, notifications_enabled } = req.body || {};
    const todayStr = typeof simulated_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(simulated_date)
      ? simulated_date
      : new Date().toISOString().slice(0, 10);

    if (action === 'deposit') {
      const amt = Number(amount_virtual);
      if (!Number.isFinite(amt) || amt <= 0) {
        return res.status(400).json({ error: 'amount_virtual must be > 0' });
      }
      const isFirstDeposit = user.balance_virtual === 0 && !user.last_deposit_date;
      let newStreak = user.current_streak;
      let streakEvent = null;
      let brokenPrevious = 0;

      if (!user.last_deposit_date) {
        newStreak = 1;
        streakEvent = 'streak_continued';
      } else if (user.last_deposit_date === todayStr) {
        newStreak = Math.max(1, user.current_streak);
      } else {
        const prev = new Date(`${user.last_deposit_date}T00:00:00Z`);
        const curr = new Date(`${todayStr}T00:00:00Z`);
        const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
        if (diffDays === 1) {
          newStreak = user.current_streak + 1;
          streakEvent = 'streak_continued';
        } else if (diffDays > 1) {
          brokenPrevious = user.current_streak;
          newStreak = 1;
          streakEvent = brokenPrevious > 0 ? 'streak_broken' : 'streak_continued';
        }
      }

      const newBalance = Number((user.balance_virtual + amt).toFixed(2));
      const longest = Math.max(user.longest_streak, newStreak);

      db.prepare(`
        UPDATE users
        SET balance_virtual = ?, current_streak = ?, longest_streak = ?, last_deposit_date = ?
        WHERE anon_id = ?
      `).run(newBalance, newStreak, longest, todayStr, anonId);

      const updated = db.prepare('SELECT * FROM users WHERE anon_id = ?').get(anonId);
      return res.json({
        user: updated,
        is_first_deposit: isFirstDeposit,
        streak_event: streakEvent,
        broken_previous_streak: brokenPrevious,
      });
    }

    if (action === 'withdraw') {
      const amt = Number(amount_virtual);
      if (!Number.isFinite(amt) || amt <= 0 || amt > user.balance_virtual) {
        return res.status(400).json({ error: 'Invalid withdraw amount' });
      }
      const newBalance = Number((user.balance_virtual - amt).toFixed(2));
      db.prepare('UPDATE users SET balance_virtual = ? WHERE anon_id = ?').run(newBalance, anonId);
      const updated = db.prepare('SELECT * FROM users WHERE anon_id = ?').get(anonId);
      return res.json({ user: updated });
    }

    if (action === 'toggle_notifications') {
      const enabled = notifications_enabled ? 1 : 0;
      db.prepare('UPDATE users SET notifications_enabled = ? WHERE anon_id = ?').run(enabled, anonId);
      const updated = db.prepare('SELECT * FROM users WHERE anon_id = ?').get(anonId);
      return res.json({ user: updated });
    }

    return res.status(400).json({ error: 'Unsupported action' });
  });

  app.post('/api/events', (req, res) => {
    const errors = validateEventPayload(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ status: 'validation_failed', errors });
    }

    const {
      event_id,
      anon_id,
      event_name,
      timestamp_utc,
      tz_offset_minutes,
      platform = 'web',
      app_version = '1.0.0',
      is_offline_queued = false,
      is_test = false,
      properties = {},
    } = req.body;

    const existing = db.prepare('SELECT id FROM events WHERE event_id = ?').get(event_id);
    if (existing) {
      return res.status(200).json({ status: 'duplicate_ignored', event_id });
    }

    const userRow = db.prepare('SELECT is_test FROM users WHERE anon_id = ?').get(anon_id);
    const testFlag = is_test || (userRow && userRow.is_test === 1) ? 1 : 0;

    db.prepare(`
      INSERT INTO events (
        event_id, anon_id, event_name, timestamp_utc, tz_offset_minutes,
        platform, app_version, is_offline_queued, is_test, properties_json, received_at_utc
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      event_id,
      anon_id,
      event_name,
      timestamp_utc,
      tz_offset_minutes,
      platform,
      app_version,
      is_offline_queued ? 1 : 0,
      testFlag,
      JSON.stringify(properties),
      new Date().toISOString()
    );

    return res.status(201).json({ status: 'recorded', event_id, event_name });
  });

  app.get('/api/events', (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 500);
    const excludeTest = req.query.exclude_test === '1';
    const whereClause = excludeTest ? 'WHERE is_test = 0' : '';
    const rows = db.prepare(`SELECT * FROM events ${whereClause} ORDER BY id DESC LIMIT ?`).all(limit);
    const counts = db.prepare(`SELECT event_name, COUNT(*) as count FROM events ${whereClause} GROUP BY event_name ORDER BY count DESC`).all();
    res.json({ events: rows, counts });
  });

  app.get('/api/export/events', (req, res) => {
    const excludeTest = req.query.exclude_test === '1';
    const whereClause = excludeTest ? 'WHERE is_test = 0' : '';
    const rows = db.prepare(`SELECT * FROM events ${whereClause} ORDER BY id ASC`).all();
    const users = db.prepare(`SELECT anon_id, created_at_utc, experiment_arm, daily_goal_virtual, balance_virtual, current_streak, longest_streak, last_deposit_date, notifications_enabled, consent_given, is_test FROM users ${excludeTest ? 'WHERE is_test = 0' : ''} ORDER BY created_at_utc ASC`).all();
    res.json({ exported_at_utc: new Date().toISOString(), exclude_test: excludeTest, user_count: users.length, count: rows.length, users, events: rows });
  });

  app.post('/api/feedback', (req, res) => {
    const { anon_id = null, rating = null, message } = req.body || {};
    if (typeof message !== 'string' || message.trim().length < 2) {
      return res.status(400).json({ error: 'Feedback message is required' });
    }
    const cleanRating = Number.isInteger(Number(rating)) && Number(rating) >= 1 && Number(rating) <= 5 ? Number(rating) : null;
    const createdAt = new Date().toISOString();
    db.prepare('INSERT INTO feedback (anon_id, rating, message, created_at_utc) VALUES (?, ?, ?, ?)').run(
      anon_id,
      cleanRating,
      message.trim().slice(0, 1000),
      createdAt
    );
    return res.status(201).json({ status: 'saved', created_at_utc: createdAt });
  });

  app.get('/api/feedback', (_req, res) => {
    const rows = db.prepare('SELECT id, anon_id, rating, message, created_at_utc FROM feedback ORDER BY id DESC LIMIT 100').all();
    res.json({ count: rows.length, feedback: rows });
  });

  return { app, db };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const { app } = createApp();
  app.listen(port, () => {
    console.log(`Daily Saver running at http://localhost:${port}`);
  });
}

module.exports = { createApp, validateEventPayload, ALLOWED_EVENTS, EXPERIMENT_ARMS };
