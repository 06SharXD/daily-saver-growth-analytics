# Daily Saver: Growth Analytics, Event QA & Notification Experiment

A full-stack product analytics portfolio project built for a **Growth / Product Analytics Intern** role in consumer fintech savings.

> **Honesty & Data Labeling Rules:**
> - **Zero real money / zero PII:** Uses virtual currency (`₹`) and anonymous `usr_*` IDs only.
> - **All simulated data is labelled `SYNTHETIC`:** The 20,000-user, 30-day dataset (`data/synthetic/`) is used strictly to practise retention/funnel analysis at scale and validate the A/B testing pipeline.
> - **Real Pilot (`data/real_pilot/`):** Designed for a 7–10 day pilot with 10–20 consenting friends (underpowered at `1.71%` for A/B testing, used strictly for live Mixpanel funnel/retention QA).

## Repository Structure
- `app/` — Node.js + Express + SQLite virtual savings app + Mixpanel JS SDK
- `showcase/` — UI screenshots of every core user flow & telemetry state
- `tracking-plan/` — `Daily_Saver_Tracking_Plan.xlsx` (8 events, naming rules, data dictionary)
- `event-qa/` — `qa_suite.js` (12/12 tests), `sql_reconciliation.py`, `Event_QA_Report.md` & `.xlsx`
- `data/real_pilot/` — Pilot protocol, export template, and SQLite reconciliation queries
- `data/synthetic/` — `generate_synthetic_data.py` (20k users, 30d, `SYNTHETIC`) + assumptions
- `analysis/` — `retention_funnel_analysis.py`, `sql_checks.sql`, watermarked `SYNTHETIC` charts
- `experiment/` — `power_analysis.py`, `experiment_design.md`, `ab_test_analysis.py`, results
- `dashboard/` — `Experiment_Insight_Tracker.xlsx` + standalone Chart.js dashboard
- `docs/` — `2_Week_Execution_Plan.md`, `One_Page_PM_Insights_Summary.md`, `Gaps_Assessment.md`

## Real-User Pilot (Ready for 7-Day Run)
- **Live App Readiness:** Includes an explicit privacy & tracking consent gate (`usr_*` anonymous IDs, virtual `₹` only), an in-app feedback modal (`POST /api/feedback`), `is_test` tagging to separate QA/test sessions from real users (`GET /api/export/events?exclude_test=1`), and a `render.yaml` blueprint for free-tier Node hosting.
- **Pilot Kit (`data/real_pilot/`):** `invite_log.csv`, `user_conversations.md`, `one_page_spec.md`, and `decision_memo.md` are ready to record real observations once live users are invited.
- **Status:** Engineering & QA complete (`12/12` automated event checks passing). Real-user numbers will be added here only after the 7-day pilot is run.

## Quick Start (Clean Machine)
```bash
cd app
npm install
npm start
# Open http://localhost:3000
```

## Free-Tier Deployment (Render)
1. Push this repo to GitHub and create a **Web Service** on Render using `render.yaml` (Node 22, root directory `app`).
2. Add your Mixpanel Free Tier project token as `MIXPANEL_TOKEN` in Render environment variables.
3. Verify `/api/health` returns `{"ok":true}` and confirm events arrive in Mixpanel Live View.
