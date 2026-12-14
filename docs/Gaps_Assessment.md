# Honest Assessment of Target Growth Intern Gaps

| # | Original Gap | Status | Explanation |
| :---: | :--- | :---: | :--- |
| 1 | No hands-on product-analytics tool (Mixpanel/CleverTap/Plotline) | **Partly Closed** | App is instrumented with Mixpanel JS SDK; full closure requires adding a free-tier `MIXPANEL_TOKEN` and capturing live Mixpanel screenshots during the pilot. |
| 2 | No event-tracking plan or event testing experience | **Closed** | Built `Daily_Saver_Tracking_Plan.xlsx`, `qa_suite.js` (12/12 passing tests), `Event_QA_Report.md`, and `sql_reconciliation.py`. |
| 3 | No engagement/notification strategy work | **Closed** | Designed 3 notification copy variants + 2 timing windows, hypothesis, guardrails, and ship/hold/don't-ship framework. |
| 4 | Only static datasets, no live event stream | **Closed** | Built live Express + SQLite event ingestion (`/api/events`), real-time telemetry inspector UI, and Mixpanel JS SDK streaming. |
| 5 | No power analysis / sample-size reasoning for A/B tests | **Closed** | Implemented closed-form + `statsmodels` power analysis (`5,975`/arm) and proved why a 20-user pilot (`1.71%` power) cannot run hypothesis testing. |
| 6 | No savings/fintech domain modelling | **Closed** | Modeled virtual daily savings goals, streak continuation/breakage, liquidity withdrawals, and habit-loop retention. |
