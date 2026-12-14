import math
from pathlib import Path
from statsmodels.stats.power import NormalIndPower
from statsmodels.stats.proportion import proportion_effectsize

OUT_MD = Path(__file__).parent / "power_analysis_report.md"


def closed_form_sample_size(p0: float, p1: float, alpha: float, power: float) -> int:
    from scipy.stats import norm
    z_alpha = norm.ppf(1 - alpha / 2)
    z_beta = norm.ppf(power)
    p_bar = (p0 + p1) / 2
    num = (z_alpha * math.sqrt(2 * p_bar * (1 - p_bar)) + z_beta * math.sqrt(p0 * (1 - p0) + p1 * (1 - p1))) ** 2
    return math.ceil(num / ((p1 - p0) ** 2))


def main():
    p0, mde, family_alpha, n_comparisons, power_target = 0.220, 0.025, 0.05, 3, 0.80
    p1 = p0 + mde
    adj_alpha = family_alpha / n_comparisons
    n_formula = closed_form_sample_size(p0, p1, adj_alpha, power_target)
    effect_size = proportion_effectsize(p0, p1)
    n_statsmodels = math.ceil(NormalIndPower().solve_power(effect_size=effect_size, power=power_target, alpha=adj_alpha, ratio=1.0))
    total_n = n_statsmodels * 4
    pilot_power = NormalIndPower().power(effect_size=effect_size, nobs1=5, alpha=adj_alpha, ratio=1.0)

    report = f"""# Power Analysis & Sample Size Calculation

## 1. Closed-Form Formula
$$n = \\frac{{\\left(z_{{1-\\alpha/2}}\\sqrt{{2\\bar{{p}}(1-\\bar{{p}})}} + z_{{1-\\beta}}\\sqrt{{p_0(1-p_0)+p_1(1-p_1)}}\\right)^2}}{{(p_1 - p_0)^2}}$$

## 2. Inputs & Results
- **Baseline ($p_0$):** `{p0:.1%}` | **MDE:** `+{mde:.1%}` ($p_1 = {p1:.1%}$) | **Bonferroni $\\alpha_{{\\text{{adj}}}}$:** `{adj_alpha:.4f}` | **Power:** `{power_target:.0%}`
- **Required Sample Size per Arm:** `{n_statsmodels:,}` users (Closed-form: `{n_formula:,}`) -> **`{total_n:,}` total** across 4 arms.
- **Expected Duration:** `{math.ceil(total_n / 500)}` days at 500 signups/day (+7d maturity).
- **Real Pilot (`N = 20`, 5/arm):** Power = **`{pilot_power:.2%}`** (severely underpowered; used for QA & Mixpanel verification only).
"""
    OUT_MD.write_text(report, encoding="utf-8")
    print(f"Power Analysis: {n_statsmodels:,}/arm ({total_n:,} total), pilot power={pilot_power:.2%}")


if __name__ == "__main__":
    main()
