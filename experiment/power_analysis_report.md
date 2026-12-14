# Power Analysis & Sample Size Calculation

## 1. Closed-Form Formula
$$n = \frac{\left(z_{1-\alpha/2}\sqrt{2\bar{p}(1-\bar{p})} + z_{1-\beta}\sqrt{p_0(1-p_0)+p_1(1-p_1)}\right)^2}{(p_1 - p_0)^2}$$

## 2. Inputs & Results
- **Baseline ($p_0$):** `22.0%` | **MDE:** `+2.5%` ($p_1 = 24.5%$) | **Bonferroni $\alpha_{\text{adj}}$:** `0.0167` | **Power:** `80%`
- **Required Sample Size per Arm:** `5,975` users (Closed-form: `5,977`) -> **`23,900` total** across 4 arms.
- **Expected Duration:** `48` days at 500 signups/day (+7d maturity).
- **Real Pilot (`N = 20`, 5/arm):** Power = **`1.71%`** (severely underpowered; used for QA & Mixpanel verification only).
