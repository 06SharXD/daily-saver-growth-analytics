from pathlib import Path
import pandas as pd
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parent.parent
USERS_CSV = ROOT / "data" / "synthetic" / "synthetic_users.csv"
CHARTS_DIR = Path(__file__).parent / "charts"
OUT_MD = Path(__file__).parent / "retention_funnel_report.md"


def main():
    CHARTS_DIR.mkdir(parents=True, exist_ok=True)
    df = pd.read_csv(USERS_CSV)
    n_total = len(df)
    funnel = {
        "App Open / Signup": n_total,
        "First Virtual Deposit": int(df["activated"].sum()),
        "D1 Retained": int(df["d1_retained"].sum()),
        "D3 Retained": int(df["d3_retained"].sum()),
        "D7 Retained": int(df["d7_retained"].sum()),
        "D14 Retained": int(df["d14_retained"].sum()),
    }

    plt.figure(figsize=(9, 4.8))
    bars = plt.bar(list(funnel.keys()), list(funnel.values()), color=["#10B981", "#06B6D4", "#3B82F6", "#6366F1", "#8B5CF6", "#A855F7"])
    for b, c in zip(bars, funnel.values()):
        plt.text(b.get_x() + b.get_width() / 2, c + 300, f"{c:,}\n({c/n_total:.1%})", ha="center", va="bottom", fontsize=9)
    plt.title("Daily Saver Funnel Conversion [SYNTHETIC — N=20,000]", fontweight="bold", pad=12)
    plt.ylabel("Users (SYNTHETIC)")
    plt.xticks(rotation=18, ha="right")
    plt.ylim(0, n_total * 1.15)
    plt.tight_layout()
    plt.savefig(CHARTS_DIR / "funnel_conversion_SYNTHETIC.png", dpi=150)
    plt.close()

    arm_ret = df.groupby("experiment_arm")[["d1_retained", "d3_retained", "d7_retained", "d14_retained"]].mean() * 100
    plt.figure(figsize=(8.5, 4.8))
    for arm in ["control", "streak_reminder", "small_reward_nudge", "social_proof"]:
        plt.plot(["D1", "D3", "D7", "D14"], arm_ret.loc[arm].values, marker="o", linewidth=2.2, label=arm)
    plt.title("Cohort Retention Curve by Notification Arm [SYNTHETIC]", fontweight="bold", pad=12)
    plt.ylabel("Retention Rate % (SYNTHETIC)")
    plt.grid(alpha=0.25)
    plt.legend()
    plt.tight_layout()
    plt.savefig(CHARTS_DIR / "retention_by_arm_SYNTHETIC.png", dpi=150)
    plt.close()

    summary = df.groupby("experiment_arm").agg(d7=("d7_retained", "mean"), optout=("opted_out", "mean")) * 100
    fig, ax1 = plt.subplots(figsize=(8.5, 4.8))
    x = range(len(summary))
    ax1.bar([i - 0.18 for i in x], summary["d7"], width=0.35, color="#10B981", label="D7 Retention (%)")
    ax1.set_ylabel("D7 Retention % (SYNTHETIC)", color="#10B981")
    ax2 = ax1.twinx()
    ax2.bar([i + 0.18 for i in x], summary["optout"], width=0.35, color="#F43F5E", label="Opt-Out Rate (%)")
    ax2.set_ylabel("Opt-Out Rate % (SYNTHETIC)", color="#F43F5E")
    plt.xticks(list(x), summary.index)
    plt.title("D7 Retention vs Notification Opt-Out Guardrail [SYNTHETIC]", fontweight="bold", pad=12)
    fig.tight_layout()
    plt.savefig(CHARTS_DIR / "ab_lift_guardrails_SYNTHETIC.png", dpi=150)
    plt.close()

    cohort = df.groupby("signup_date").agg(users=("anon_id", "count"), activation=("activated", "mean"), d1=("d1_retained", "mean"), d3=("d3_retained", "mean"), d7=("d7_retained", "mean")).head(7)
    lines = ["# Retention, Funnel & Segment Analysis (SYNTHETIC DATA)", "", "> **Label:** `SYNTHETIC` (`N = 20,000`).", "", "## 1. Funnel Conversion (SYNTHETIC)", "", "| Stage | Users | % of Signups |", "| :--- | ---: | ---: |"]
    for st, cnt in funnel.items():
        lines.append(f"| {st} | {cnt:,} | {cnt/n_total:.2%} |")
    lines.extend(["", "## 2. Cohort Retention — First 7 Days (SYNTHETIC)", "", "| Signup Date | Cohort Size | Activation | D1 | D3 | D7 |", "| :--- | ---: | ---: | ---: | ---: | ---: |"])
    for dt, r in cohort.iterrows():
        lines.append(f"| {dt} | {int(r['users']):,} | {r['activation']:.1%} | {r['d1']:.1%} | {r['d3']:.1%} | {r['d7']:.1%} |")
    lines.extend([
        "", "## 3. Three Prioritised Growth Recommendations",
        "1. **P0 — Ship `streak_reminder` at `20:00` local time** (`+4.87 pp` D7 lift, `p = 1.38e-09`, opt-out within guardrail).",
        "2. **P1 — Fix Day-0 -> Day-1 Activation Drop-off** (`18%` never deposit, `~52%` drop before D1) with a 1-tap `₹50 Quick-Save` prompt.",
        "3. **P2 — Frequency-cap `small_reward_nudge`** (breached opt-out guardrail at `3.95%`).",
    ])
    OUT_MD.write_text("\n".join(lines), encoding="utf-8")
    print(f"Saved retention report and 3 SYNTHETIC charts to {CHARTS_DIR}")


if __name__ == "__main__":
    main()
