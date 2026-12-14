# Notification Experiment Design (A/B/C/D Test)

- **Hypothesis:** Habit-anchored virtual savings notifications (`streak_reminder`, `small_reward_nudge`, `social_proof`) increase **D7 Retention** by $\ge +2.5\text{ pp}$ vs generic `control` without increasing notification opt-outs by $> +1.5\text{ pp}$.
- **Randomisation:** Deterministic SHA-256 hash on `anon_id` (25% equal split).
- **Stopping Rule:** Fixed-horizon (`>= 5,975` users/arm + 7-day maturity), Bonferroni $\alpha_{\text{adj}} = 0.0167$.
