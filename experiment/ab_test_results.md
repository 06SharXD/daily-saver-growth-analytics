# Notification Experiment Results (SYNTHETIC DATA)

> **Label:** `SYNTHETIC` — Simulated dataset (`N = 20,000` users).

| Arm | N | D7 Retention (95% CI) | Lift vs Control (95% CI) | p-value | CTR | Opt-Out | Withdraw | Recommendation |
| :--- | ---: | :---: | :---: | ---: | ---: | ---: | ---: | :--- |
| `control` | 4,969 | 17.63% (16.59%–18.71%) | — | — | 14.42% | 1.21% | 6.84% | **Baseline** |
| `streak_reminder` | 4,937 | 22.50% (21.36%–23.69%) | +4.87 pp (+3.30 to +6.45) | 1.383e-09 | 21.66% | 2.39% | 6.79% | **SHIP** |
| `small_reward_nudge` | 5,007 | 20.09% (19.01%–21.22%) | +2.46 pp (+0.93 to +4.00) | 0.00167 | 18.51% | 3.95% | 6.15% | **HOLD (Guardrail Breach: Opt-out)** |
| `social_proof` | 5,087 | 19.42% (18.36%–20.53%) | +1.79 pp (+0.27 to +3.31) | 0.02072 | 18.42% | 1.79% | 6.09% | **DO NOT SHIP (Null / Under MDE)** |