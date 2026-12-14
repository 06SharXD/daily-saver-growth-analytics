import math
from pathlib import Path
import pandas as pd
from statsmodels.stats.proportion import proportions_ztest, proportion_confint

ROOT = Path(__file__).resolve().parent.parent
USERS_CSV = ROOT / "data" / "synthetic" / "synthetic_users.csv"
OUT_MD = Path(__file__).parent / "ab_test_results.md"


def diff_ci(p1, n1, p0, n0, z=1.96):
    se = math.sqrt(p1 * (1 - p1) / n1 + p0 * (1 - p0) / n0)
    diff = p1 - p0
    return diff, diff - z * se, diff + z * se


def main():
    df = pd.read_csv(USERS_CSV)
    ctrl = df[df["experiment_arm"] == "control"]
    n0, k0_d7, p0_d7, p0_opt = len(ctrl), int(ctrl["d7_retained"].sum()), ctrl["d7_retained"].mean(), ctrl["opted_out"].mean()
    alpha_adj = 0.05 / 3

    rows = []
    for arm in ["control", "streak_reminder", "small_reward_nudge", "social_proof"]:
        sub = df[df["experiment_arm"] == arm]
        n, k_d7, p_d7, p_opt, p_wd = len(sub), int(sub["d7_retained"].sum()), sub["d7_retained"].mean(), sub["opted_out"].mean(), sub["withdrew"].mean()
        ci_low, ci_high = proportion_confint(k_d7, n, method="wilson")
        rx, clk = int(sub["notif_received"].sum()), int(sub["notif_clicked"].sum())
        ctr = clk / rx if rx > 0 else 0.0
        if arm == "control":
            lift, d_lo, d_hi, pval, decision = 0.0, 0.0, 0.0, 1.0, "Baseline"
        else:
            _, pval = proportions_ztest([k_d7, k0_d7], [n, n0])
            lift, d_lo, d_hi = diff_ci(p_d7, n, p0_d7, n0)
            if pval < alpha_adj and lift > 0 and (p_opt - p0_opt) <= 0.015:
                decision = "SHIP"
            elif pval < alpha_adj and (p_opt - p0_opt) > 0.015:
                decision = "HOLD (Guardrail Breach: Opt-out)"
            else:
                decision = "DO NOT SHIP (Null / Under MDE)"
        rows.append({"arm": arm, "n": n, "d7_rate": p_d7, "ci_low": ci_low, "ci_high": ci_high, "lift_pp": lift * 100, "d_lo_pp": d_lo * 100, "d_hi_pp": d_hi * 100, "pval": pval, "ctr": ctr, "opt_out": p_opt, "withdraw": p_wd, "decision": decision})

    lines = [
        "# Notification Experiment Results (SYNTHETIC DATA)", "",
        "> **Label:** `SYNTHETIC` — Simulated dataset (`N = 20,000` users).", "",
        "| Arm | N | D7 Retention (95% CI) | Lift vs Control (95% CI) | p-value | CTR | Opt-Out | Withdraw | Recommendation |",
        "| :--- | ---: | :---: | :---: | ---: | ---: | ---: | ---: | :--- |",
    ]
    for r in rows:
        d7_str = f"{r['d7_rate']:.2%} ({r['ci_low']:.2%}–{r['ci_high']:.2%})"
        lift_str = "—" if r["arm"] == "control" else f"{r['lift_pp']:+.2f} pp ({r['d_lo_pp']:+.2f} to {r['d_hi_pp']:+.2f})"
        p_str = "—" if r["arm"] == "control" else f"{r['pval']:.4g}"
        lines.append(f"| `{r['arm']}` | {r['n']:,} | {d7_str} | {lift_str} | {p_str} | {r['ctr']:.2%} | {r['opt_out']:.2%} | {r['withdraw']:.2%} | **{r['decision']}** |")

    OUT_MD.write_text("\n".join(lines), encoding="utf-8")
    print(f"Saved A/B test results to {OUT_MD}")


if __name__ == "__main__":
    main()
