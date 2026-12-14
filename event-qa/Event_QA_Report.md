# Event QA & Data Validation Report

**Execution Summary:** 12/12 endpoint & schema checks passed against live Express + SQLite (`qa_suite.js`), plus SQL reconciliation (`sql_reconciliation.py`) = **PASS** (9 local events vs 9 exported events, 0 duplicates, 0 mismatches).

## 1. Test Case Results

| Test ID | Test Case | Status | Verification |
| :--- | :--- | :---: | :--- |
| QA-01 | User init assigns anonymous ID and experiment arm | **PASS** | Verified against live Express + SQLite |
| QA-02 | app_open fires with valid schema | **PASS** | Verified against live Express + SQLite |
| QA-03 | signup fires with daily_goal_virtual | **PASS** | Verified against live Express + SQLite |
| QA-04 | first_deposit_virtual & streak_continued fire on Day 1 deposit | **PASS** | Verified against live Express + SQLite |
| QA-05 | streak_broken fires when skipping >= 2 days before next deposit | **PASS** | Verified against live Express + SQLite |
| QA-06 | notification_received and notification_clicked fire with variant & channel | **PASS** | Verified against live Express + SQLite |
| QA-07 | withdraw_virtual fires with positive amount_virtual | **PASS** | Verified against live Express + SQLite |
| QA-08 | Duplicate event_id is ignored (idempotency check) | **PASS** | Verified against live Express + SQLite |
| QA-09 | Missing required property (amount_virtual) is rejected with 400 | **PASS** | Verified against live Express + SQLite |
| QA-10 | Wrong property type (string instead of number) is rejected with 400 | **PASS** | Verified against live Express + SQLite |
| QA-11 | Offline queued event replays with original timestamp and flag=1 | **PASS** | Verified against live Express + SQLite |
| QA-12 | Non-UTC timestamp (missing Z) and out-of-range timezone are rejected | **PASS** | Verified against live Express + SQLite |

## 2. Defect Log & Retest Verification

| Bug ID | Severity | Summary | Steps to Reproduce | Expected vs Actual (Pre-Fix) | Retest |
| :--- | :---: | :--- | :--- | :--- | :---: |
| BUG-001 | High | Duplicate events on network retry | 1. Send POST /api/events with event_id='evt_qa_app_open_1'. 2. Replay identical payload simulating client retry. | **Expected:** Second request returns 200 duplicate_ignored; SQLite retains 1 row. **Actual:** Without UNIQUE index, SQLite inserted 2 rows inflating DAU. | **PASS (Retested via QA-08)** |
| BUG-002 | High | Non-UTC timestamps accepted without 'Z' suffix | 1. Send POST /api/events with timestamp_utc='2026-12-15T08:00:00+05:30'. | **Expected:** Rejected with HTTP 400 validation_failed. **Actual:** Date.parse() accepted offset strings, causing cohort day-boundary drift. | **PASS (Retested via QA-12)** |
| BUG-003 | Medium | String amount_virtual coerced silently in JS | 1. Send withdraw_virtual with properties.amount_virtual='100'. | **Expected:** Rejected with HTTP 400 validation_failed. **Actual:** Type coercion allowed string values into JSON properties. | **PASS (Retested via QA-10)** |

## 3. SQL Reconciliation Checks

Run `python event-qa/sql_reconciliation.py` after any pilot export or QA run.