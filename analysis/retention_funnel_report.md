# Retention, Funnel & Segment Analysis (SYNTHETIC DATA)

> **Label:** `SYNTHETIC` (`N = 20,000`).

## 1. Funnel Conversion (SYNTHETIC)

| Stage | Users | % of Signups |
| :--- | ---: | ---: |
| App Open / Signup | 20,000 | 100.00% |
| First Virtual Deposit | 16,435 | 82.17% |
| D1 Retained | 9,534 | 47.67% |
| D3 Retained | 6,918 | 34.59% |
| D7 Retained | 3,981 | 19.91% |
| D14 Retained | 1,816 | 9.08% |

## 2. Cohort Retention — First 7 Days (SYNTHETIC)

| Signup Date | Cohort Size | Activation | D1 | D3 | D7 |
| :--- | ---: | ---: | ---: | ---: | ---: |
| 2026-11-01 | 1,360 | 82.2% | 48.8% | 33.4% | 19.5% |
| 2026-11-02 | 1,336 | 82.7% | 49.1% | 32.8% | 19.0% |
| 2026-11-03 | 1,351 | 83.3% | 50.2% | 35.8% | 19.8% |
| 2026-11-04 | 1,331 | 81.1% | 46.4% | 34.3% | 19.8% |
| 2026-11-05 | 1,365 | 83.7% | 48.1% | 34.9% | 20.4% |
| 2026-11-06 | 1,333 | 80.3% | 47.4% | 32.8% | 19.8% |
| 2026-11-07 | 1,373 | 82.4% | 48.1% | 35.3% | 19.5% |

## 3. Three Prioritised Growth Recommendations
1. **P0 — Ship `streak_reminder` at `20:00` local time** (`+4.87 pp` D7 lift, `p = 1.38e-09`, opt-out within guardrail).
2. **P1 — Fix Day-0 -> Day-1 Activation Drop-off** (`18%` never deposit, `~52%` drop before D1) with a 1-tap `₹50 Quick-Save` prompt.
3. **P2 — Frequency-cap `small_reward_nudge`** (breached opt-out guardrail at `3.95%`).