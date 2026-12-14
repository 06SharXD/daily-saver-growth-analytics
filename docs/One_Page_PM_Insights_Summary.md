# One-Page PM Insights Summary: Daily Saver

**Author:** Sharath C | **Scope:** Instrumented Prototype + Event QA + **SYNTHETIC** 20,000-User Experiment Pipeline

## 1. Executive Summary
We built and instrumented **Daily Saver** (a zero-real-money virtual daily savings habit web app) with 8 validated Mixpanel + SQLite events. After passing **12/12 Event QA checks** and **SQL reconciliation**, we validated our experimentation pipeline on a **SYNTHETIC** 20,000-user, 30-day simulation (`seed=42`).

## 2. Key Findings (SYNTHETIC, N = 20,000)
1. **Biggest Funnel Drop-Off:** `18%` of signups never make a `first_deposit_virtual`, and `~52%` of activated users drop before Day 1.
2. **Notification Experiment Winner (`streak_reminder`):** `22.50%` D7 retention vs `17.63%` control (**`+4.87 pp`**, `p = 1.38e-09`, opt-out `2.39%` within `+1.5 pp` guardrail).
3. **Guardrail Failure (`small_reward_nudge`):** `+2.46 pp` lift (`p = 0.00167`), but breached opt-out guardrail (`3.95%` vs `1.21%`).
4. **Null Result (`social_proof`):** `+1.79 pp` lift (`p = 0.0207 > 0.0167` Bonferroni threshold).
5. **Timing Cut:** `evening_20:00` nudges outperformed `morning_09:00` on CTR (`19.87%` vs `16.57%`).
