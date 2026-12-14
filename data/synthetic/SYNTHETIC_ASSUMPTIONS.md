# Synthetic Data Assumptions & Limitations (SYNTHETIC)

> **Important:** All data in `data/synthetic/` is **SYNTHETIC** (`data_source = "SYNTHETIC"`), generated with `generate_synthetic_data.py` (`seed = 42`, `N = 20,000` users over 30 days).

## Generative Assumptions
1. **Onboarding & Activation:** 82% of signed-up users complete `first_deposit_virtual` on Day 0.
2. **Baseline Retention (Control):** Exponential decay calibrated to ~22% D7 retention (`0.58 * exp(-0.18 * d) + 0.055`).
3. **Notification Experiment Effects (Simulated):**
   - `control`: `1.00x` retention multiplier, `1.5%` opt-out rate.
   - `streak_reminder`: `1.15x` retention multiplier, `2.2%` opt-out rate.
   - `small_reward_nudge`: `1.09x` retention multiplier, `3.8%` opt-out rate.
   - `social_proof`: `1.02x` retention multiplier, `1.8%` opt-out rate.
4. **Timing Effect:** Evening (`20:00`) nudges receive a `1.12x` CTR multiplier vs `0.92x` for morning (`09:00`).
