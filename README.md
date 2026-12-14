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

## Quick Start (Clean Machine)
```bash
cd app
npm install
npm start
# Open http://localhost:3000
```
