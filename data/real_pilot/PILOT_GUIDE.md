# Real Pilot Protocol (10–20 Consenting Friends, 7–10 Days)

> **Honesty Rule:** Do NOT fabricate or extrapolate real pilot numbers. Until the live 7–10 day pilot is completed with consenting participants, this folder contains only the protocol, export template, and SQL analysis queries.

## 1. Setup & Consent
1. Deploy or host `/app` with your `MIXPANEL_TOKEN` set in `.env`.
2. Invite **10–20 friends** with explicit consent to test a virtual savings habit prototype (no real money, no personal data, anonymous `usr_*` IDs only).
3. Ask participants to use it naturally for **7–10 days**.

## 2. Export & Reconciliation
1. Export SQLite events via `GET /api/export/events` -> save as `data/real_pilot/pilot_events.json`.
2. Export Mixpanel raw events for the same date window -> run `python event-qa/sql_reconciliation.py`.
3. Run `reconcile_pilot.sql` against `daily_saver.db` to compute exact counts.
