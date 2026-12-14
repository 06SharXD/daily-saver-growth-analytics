# 2-Week Execution Plan (Daily Tasks)

| Day | Focus | Deliverable / Action |
| :--- | :--- | :--- |
| **Day 1** | Tracking Plan | Finalize `Daily_Saver_Tracking_Plan.xlsx` (8 events, `snake_case`, UTC timestamps, `event_id`). |
| **Day 2** | App Backend | Build Express + SQLite `/api/users` and `/api/events` with schema validation & idempotency. |
| **Day 3** | App Frontend & SDK | Build Daily Saver UI + Mixpanel JS SDK + `localStorage` offline queue. |
| **Day 4** | Event QA | Run `qa_suite.js` (12/12 cases) + `sql_reconciliation.py`; log defects & retests in `Event_QA_Report.md`. |
| **Day 5** | Pilot Launch | Deploy app with Mixpanel free-tier token; onboard 10–20 consenting friends (anonymous IDs). |
| **Day 6–10** | Pilot Observation | Monitor Mixpanel Live View, build Funnels & Retention reports, check SQL reconciliation daily. |
| **Day 11** | Power & Design | Run `power_analysis.py` (`5,975`/arm) and document `experiment_design.md`. |
| **Day 12** | Synthetic Pipeline | Run `generate_synthetic_data.py` (`20,000` users, `SYNTHETIC`) + `ab_test_analysis.py`. |
| **Day 13** | Retention & Dashboard | Run `retention_funnel_analysis.py`, generate charts, and update `Experiment_Insight_Tracker.xlsx`. |
| **Day 14** | Reporting & Polish | Export real pilot numbers (exact counts), add Mixpanel screenshots, finalize `One_Page_PM_Insights_Summary.md` & `README.md`. |
