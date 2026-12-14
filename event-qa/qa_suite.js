const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createApp } = require('../app/server');

async function runQA() {
  const tmpDb = path.join(os.tmpdir(), `daily_saver_qa_${Date.now()}.db`);
  const { app, db } = createApp({ dbPath: tmpDb });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const results = [];
  async function test(id, name, fn) {
    try {
      await fn();
      results.push({ id, name, status: 'PASS', detail: 'Verified against live Express + SQLite' });
      console.log(`PASS [${id}] ${name}`);
    } catch (err) {
      results.push({ id, name, status: 'FAIL', detail: err.message });
      console.error(`FAIL [${id}] ${name}:`, err.message);
      process.exitCode = 1;
    }
  }

  async function postEvent(payload) {
    const res = await fetch(`${baseUrl}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return { status: res.status, body: await res.json() };
  }

  const anonId = 'usr_qa_test_001';

  await test('QA-01', 'User init assigns anonymous ID and experiment arm', async () => {
    const res = await fetch(`${baseUrl}/api/users/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ anon_id: anonId, daily_goal_virtual: 100 }),
    });
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.user.anon_id, anonId);
    assert.ok(['control', 'streak_reminder', 'small_reward_nudge', 'social_proof'].includes(data.user.experiment_arm));
  });

  await test('QA-02', 'app_open fires with valid schema', async () => {
    const { status, body } = await postEvent({
      event_id: 'evt_qa_app_open_1',
      anon_id: anonId,
      event_name: 'app_open',
      timestamp_utc: '2026-12-15T08:00:00.000Z',
      tz_offset_minutes: 330,
      properties: { returning_user: false, experiment_arm: 'control' },
    });
    assert.equal(status, 201);
    assert.equal(body.status, 'recorded');
  });

  await test('QA-03', 'signup fires with daily_goal_virtual', async () => {
    const { status } = await postEvent({
      event_id: 'evt_qa_signup_1',
      anon_id: anonId,
      event_name: 'signup',
      timestamp_utc: '2026-12-15T08:00:05.000Z',
      tz_offset_minutes: 330,
      properties: { daily_goal_virtual: 100, experiment_arm: 'control' },
    });
    assert.equal(status, 201);
  });

  await test('QA-04', 'first_deposit_virtual & streak_continued fire on Day 1 deposit', async () => {
    const actRes = await fetch(`${baseUrl}/api/users/${anonId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'deposit', amount_virtual: 100, simulated_date: '2026-12-15' }),
    });
    const actData = await actRes.json();
    assert.equal(actData.is_first_deposit, true);
    assert.equal(actData.streak_event, 'streak_continued');

    const r1 = await postEvent({
      event_id: 'evt_qa_first_dep_1',
      anon_id: anonId,
      event_name: 'first_deposit_virtual',
      timestamp_utc: '2026-12-15T08:01:00.000Z',
      tz_offset_minutes: 330,
      properties: { amount_virtual: 100 },
    });
    assert.equal(r1.status, 201);

    const r2 = await postEvent({
      event_id: 'evt_qa_streak_cont_1',
      anon_id: anonId,
      event_name: 'streak_continued',
      timestamp_utc: '2026-12-15T08:01:01.000Z',
      tz_offset_minutes: 330,
      properties: { streak_count: 1, amount_virtual: 100 },
    });
    assert.equal(r2.status, 201);
  });

  await test('QA-05', 'streak_broken fires when skipping >= 2 days before next deposit', async () => {
    const actRes = await fetch(`${baseUrl}/api/users/${anonId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'deposit', amount_virtual: 50, simulated_date: '2026-12-18' }),
    });
    const actData = await actRes.json();
    assert.equal(actData.streak_event, 'streak_broken');
    assert.equal(actData.broken_previous_streak, 1);

    const r = await postEvent({
      event_id: 'evt_qa_streak_broken_1',
      anon_id: anonId,
      event_name: 'streak_broken',
      timestamp_utc: '2026-12-18T09:00:00.000Z',
      tz_offset_minutes: 330,
      properties: { previous_streak: 1, reset_to: 1 },
    });
    assert.equal(r.status, 201);
  });

  await test('QA-06', 'notification_received and notification_clicked fire with variant & channel', async () => {
    const r1 = await postEvent({
      event_id: 'evt_qa_notif_rx_1',
      anon_id: anonId,
      event_name: 'notification_received',
      timestamp_utc: '2026-12-18T18:00:00.000Z',
      tz_offset_minutes: 330,
      properties: { variant: 'streak_reminder', channel: 'in_app', notification_id: 'n_1' },
    });
    assert.equal(r1.status, 201);

    const r2 = await postEvent({
      event_id: 'evt_qa_notif_clk_1',
      anon_id: anonId,
      event_name: 'notification_clicked',
      timestamp_utc: '2026-12-18T18:00:12.000Z',
      tz_offset_minutes: 330,
      properties: { variant: 'streak_reminder', channel: 'in_app', notification_id: 'n_1' },
    });
    assert.equal(r2.status, 201);
  });

  await test('QA-07', 'withdraw_virtual fires with positive amount_virtual', async () => {
    const actRes = await fetch(`${baseUrl}/api/users/${anonId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'withdraw', amount_virtual: 50 }),
    });
    assert.equal(actRes.status, 200);

    const r = await postEvent({
      event_id: 'evt_qa_withdraw_1',
      anon_id: anonId,
      event_name: 'withdraw_virtual',
      timestamp_utc: '2026-12-18T18:05:00.000Z',
      tz_offset_minutes: 330,
      properties: { amount_virtual: 50, remaining_balance: 100 },
    });
    assert.equal(r.status, 201);
  });

  await test('QA-08', 'Duplicate event_id is ignored (idempotency check)', async () => {
    const dupPayload = {
      event_id: 'evt_qa_app_open_1',
      anon_id: anonId,
      event_name: 'app_open',
      timestamp_utc: '2026-12-15T08:00:00.000Z',
      tz_offset_minutes: 330,
      properties: { returning_user: false },
    };
    const { status, body } = await postEvent(dupPayload);
    assert.equal(status, 200);
    assert.equal(body.status, 'duplicate_ignored');

    const countRow = db.prepare("SELECT COUNT(*) as cnt FROM events WHERE event_id = 'evt_qa_app_open_1'").get();
    assert.equal(countRow.cnt, 1);
  });

  await test('QA-09', 'Missing required property (amount_virtual) is rejected with 400', async () => {
    const { status, body } = await postEvent({
      event_id: 'evt_qa_missing_prop_1',
      anon_id: anonId,
      event_name: 'first_deposit_virtual',
      timestamp_utc: '2026-12-15T08:00:00.000Z',
      tz_offset_minutes: 330,
      properties: {},
    });
    assert.equal(status, 400);
    assert.equal(body.status, 'validation_failed');
  });

  await test('QA-10', 'Wrong property type (string instead of number) is rejected with 400', async () => {
    const { status, body } = await postEvent({
      event_id: 'evt_qa_wrong_type_1',
      anon_id: anonId,
      event_name: 'withdraw_virtual',
      timestamp_utc: '2026-12-15T08:00:00.000Z',
      tz_offset_minutes: 330,
      properties: { amount_virtual: '100' },
    });
    assert.equal(status, 400);
    assert.equal(body.status, 'validation_failed');
  });

  await test('QA-11', 'Offline queued event replays with original timestamp and flag=1', async () => {
    const { status } = await postEvent({
      event_id: 'evt_qa_offline_1',
      anon_id: anonId,
      event_name: 'app_open',
      timestamp_utc: '2026-12-16T07:30:00.000Z',
      tz_offset_minutes: 330,
      is_offline_queued: true,
      properties: { returning_user: true },
    });
    assert.equal(status, 201);
    const row = db.prepare("SELECT is_offline_queued, timestamp_utc FROM events WHERE event_id = 'evt_qa_offline_1'").get();
    assert.equal(row.is_offline_queued, 1);
    assert.equal(row.timestamp_utc, '2026-12-16T07:30:00.000Z');
  });

  await test('QA-12', 'Non-UTC timestamp (missing Z) and out-of-range timezone are rejected', async () => {
    const r1 = await postEvent({
      event_id: 'evt_qa_bad_ts_1',
      anon_id: anonId,
      event_name: 'app_open',
      timestamp_utc: '2026-12-15T08:00:00+05:30',
      tz_offset_minutes: 330,
    });
    assert.equal(r1.status, 400);

    const r2 = await postEvent({
      event_id: 'evt_qa_bad_tz_1',
      anon_id: anonId,
      event_name: 'app_open',
      timestamp_utc: '2026-12-15T08:00:00.000Z',
      tz_offset_minutes: 1500,
    });
    assert.equal(r2.status, 400);
  });

  const exported = db.prepare('SELECT * FROM events ORDER BY id ASC').all();
  const outPath = path.join(__dirname, 'qa_run_snapshot.json');
  fs.writeFileSync(outPath, JSON.stringify({ results, exported_events: exported }, null, 2));

  server.close();
  db.close();
  if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);

  console.log(`\nQA Suite complete: ${results.filter((r) => r.status === 'PASS').length}/${results.length} passed.`);
}

runQA();
