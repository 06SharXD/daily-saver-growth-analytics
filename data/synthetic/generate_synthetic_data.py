"""
SYNTHETIC Event Stream Generator (20,000 users, 30 days).
Used ONLY to practise analysis at scale and validate the A/B testing pipeline.
"""
import argparse
from pathlib import Path
import numpy as np
import pandas as pd

OUT_DIR = Path(__file__).parent
ARMS = ["control", "streak_reminder", "small_reward_nudge", "social_proof"]
TIMINGS = ["morning_09:00", "evening_20:00"]

ARM_D7_MULTIPLIER = {"control": 1.00, "streak_reminder": 1.15, "small_reward_nudge": 1.09, "social_proof": 1.02}
ARM_OPTOUT_PROB = {"control": 0.015, "streak_reminder": 0.022, "small_reward_nudge": 0.038, "social_proof": 0.018}
TIMING_CTR_MULT = {"morning_09:00": 0.92, "evening_20:00": 1.12}


def generate(n_users: int = 20000, n_days: int = 30, seed: int = 42):
    rng = np.random.default_rng(seed)
    base_date = pd.Timestamp("2026-11-01T00:00:00Z")
    signup_day_offsets = rng.integers(0, 15, size=n_users)
    arms = rng.choice(ARMS, size=n_users, p=[0.25, 0.25, 0.25, 0.25])
    timings = rng.choice(TIMINGS, size=n_users, p=[0.50, 0.50])
    daily_goals = rng.choice([50, 100, 200, 500], size=n_users, p=[0.30, 0.45, 0.15, 0.10])
    activated = rng.random(n_users) < 0.82

    user_rows, event_rows = [], []
    evt_counter = 1

    for i in range(n_users):
        anon_id = f"usr_syn_{i+1:06d}"
        arm, timing, s_day, goal = str(arms[i]), str(timings[i]), int(signup_day_offsets[i]), int(daily_goals[i])
        s_ts = base_date + pd.Timedelta(days=s_day, hours=int(rng.integers(8, 22)))
        arm_mult = ARM_D7_MULTIPLIER[arm]
        time_mult = 1.04 if timing == "evening_20:00" and arm != "control" else 1.0
        opted_out = bool(rng.random() < ARM_OPTOUT_PROB[arm])
        withdrew = False

        event_rows.append((f"evt_syn_{evt_counter:08d}", anon_id, "app_open", s_ts.isoformat().replace("+00:00", "Z"), arm, timing, goal, 0.0, 0, "SYNTHETIC"))
        evt_counter += 1
        event_rows.append((f"evt_syn_{evt_counter:08d}", anon_id, "signup", (s_ts + pd.Timedelta(seconds=12)).isoformat().replace("+00:00", "Z"), arm, timing, goal, 0.0, 0, "SYNTHETIC"))
        evt_counter += 1

        d1_active = d3_active = d7_active = d14_active = False
        streak = max_streak = notif_received_cnt = notif_clicked_cnt = 0

        if activated[i]:
            event_rows.append((f"evt_syn_{evt_counter:08d}", anon_id, "first_deposit_virtual", (s_ts + pd.Timedelta(minutes=2)).isoformat().replace("+00:00", "Z"), arm, timing, goal, float(goal), 1, "SYNTHETIC"))
            evt_counter += 1
            streak = max_streak = 1
            prev_active = True
            for d in range(1, 16):
                if s_day + d >= n_days:
                    break
                p_retain = min(0.85, (0.58 * np.exp(-0.18 * d) + 0.055) * arm_mult * time_mult)
                if opted_out and d >= 3:
                    p_retain *= 0.80
                if not opted_out and d in (1, 2, 3, 5, 7, 10, 14):
                    notif_received_cnt += 1
                    n_ts = base_date + pd.Timedelta(days=s_day + d, hours=9 if timing == "morning_09:00" else 20)
                    event_rows.append((f"evt_syn_{evt_counter:08d}", anon_id, "notification_received", n_ts.isoformat().replace("+00:00", "Z"), arm, timing, goal, 0.0, streak, "SYNTHETIC"))
                    evt_counter += 1
                    base_ctr = 0.14 if arm == "control" else (0.21 if arm == "streak_reminder" else 0.18)
                    if rng.random() < base_ctr * TIMING_CTR_MULT[timing]:
                        notif_clicked_cnt += 1
                        event_rows.append((f"evt_syn_{evt_counter:08d}", anon_id, "notification_clicked", (n_ts + pd.Timedelta(minutes=4)).isoformat().replace("+00:00", "Z"), arm, timing, goal, 0.0, streak, "SYNTHETIC"))
                        evt_counter += 1
                if rng.random() < p_retain:
                    if d == 1: d1_active = True
                    elif d == 3: d3_active = True
                    elif d == 7: d7_active = True
                    elif d == 14: d14_active = True
                    d_ts = base_date + pd.Timedelta(days=s_day + d, hours=int(rng.integers(9, 22)))
                    if prev_active:
                        streak += 1
                    else:
                        event_rows.append((f"evt_syn_{evt_counter:08d}", anon_id, "streak_broken", d_ts.isoformat().replace("+00:00", "Z"), arm, timing, goal, 0.0, streak, "SYNTHETIC"))
                        evt_counter += 1
                        streak = 1
                    max_streak = max(max_streak, streak)
                    event_rows.append((f"evt_syn_{evt_counter:08d}", anon_id, "streak_continued", (d_ts + pd.Timedelta(seconds=5)).isoformat().replace("+00:00", "Z"), arm, timing, goal, float(goal), streak, "SYNTHETIC"))
                    evt_counter += 1
                    prev_active = True
                else:
                    prev_active = False
            if rng.random() < 0.08:
                withdrew = True
                w_ts = s_ts + pd.Timedelta(days=int(rng.integers(3, 12)))
                event_rows.append((f"evt_syn_{evt_counter:08d}", anon_id, "withdraw_virtual", w_ts.isoformat().replace("+00:00", "Z"), arm, timing, goal, float(goal), streak, "SYNTHETIC"))
                evt_counter += 1

        user_rows.append((anon_id, s_ts.date().isoformat(), arm, timing, goal, int(activated[i]), int(d1_active), int(d3_active), int(d7_active), int(d14_active), max_streak, notif_received_cnt, notif_clicked_cnt, int(opted_out), int(withdrew), "SYNTHETIC"))

    pd.DataFrame(user_rows, columns=["anon_id", "signup_date", "experiment_arm", "notification_timing", "daily_goal_virtual", "activated", "d1_retained", "d3_retained", "d7_retained", "d14_retained", "max_streak", "notif_received", "notif_clicked", "opted_out", "withdrew", "data_source"]).to_csv(OUT_DIR / "synthetic_users.csv", index=False)
    pd.DataFrame(event_rows, columns=["event_id", "anon_id", "event_name", "timestamp_utc", "experiment_arm", "notification_timing", "daily_goal_virtual", "amount_virtual", "streak_count", "data_source"]).to_csv(OUT_DIR / "synthetic_events.csv", index=False)
    print(f"[SYNTHETIC] Generated {len(user_rows):,} users and {len(event_rows):,} events")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--users", type=int, default=20000)
    parser.add_argument("--days", type=int, default=30)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    generate(args.users, args.days, args.seed)
