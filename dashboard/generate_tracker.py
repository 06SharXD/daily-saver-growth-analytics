from pathlib import Path
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

OUT_PATH = Path(__file__).parent / "Experiment_Insight_Tracker.xlsx"
HEADER_FILL = PatternFill("solid", fgColor="0F172A")
HEADER_FONT = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
THIN_BORDER = Border(left=Side(style="thin", color="CBD5E1"), right=Side(style="thin", color="CBD5E1"), top=Side(style="thin", color="CBD5E1"), bottom=Side(style="thin", color="CBD5E1"))

ROWS = [
    ("EXP-01", "SYNTHETIC (N=20,000)", "Streak Reminder nudge increases D7 retention >= +2.5 pp vs generic reminder", "Completed (Simulated)", "+4.87 pp lift (22.50% vs 17.63%), p=1.38e-09; Opt-out 2.39% (PASS)", "SHIP streak_reminder; default to 20:00 local time", "Sharath C"),
    ("EXP-02", "SYNTHETIC (N=20,000)", "Small-Reward Nudge increases D7 retention >= +2.5 pp without opt-out spike", "Completed (Simulated)", "+2.46 pp lift (20.09% vs 17.63%), p=0.00167; Opt-out 3.95% (+2.74 pp BREACH)", "HOLD — Add frequency cap & restrict to >=3-day streak-at-risk users", "Sharath C"),
    ("EXP-03", "SYNTHETIC (N=20,000)", "Social Proof nudge increases D7 retention >= +2.5 pp vs generic reminder", "Completed (Simulated)", "+1.79 pp lift (19.42% vs 17.63%), p=0.0207 (> Bonferroni alpha 0.0167)", "DO NOT SHIP — Null / under MDE; archive copy", "Sharath C"),
    ("EXP-04", "SYNTHETIC (N=20,000)", "Evening (20:00) nudges outperform Morning (09:00) on notification CTR", "Completed (Simulated)", "19.87% CTR (20:00) vs 16.57% CTR (09:00); D7 20.16% vs 19.64%", "Set 20:00 local time as default delivery window", "Sharath C"),
    ("PILOT-01", "REAL PILOT (Pending 10-20 users)", "Verify all 8 Mixpanel events, funnel drop-off, and D1/D3/D7 retention in live pilot", "Ready to Launch", "QA Suite 12/12 PASS; SQL reconciliation PASS; underpowered for A/B testing (1.71% power)", "Run 7-10 day pilot with 10-20 consenting friends & capture Mixpanel screenshots", "Sharath C"),
]


def main():
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Experiment_Tracker"
    headers = ["ID", "Data Source", "Hypothesis", "Status", "Result & Guardrail Check", "Next Step", "Owner"]
    ws.append(headers)
    for c in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=c)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.border = THIN_BORDER
    for r_idx, row in enumerate(ROWS, start=2):
        ws.append(list(row))
        for c in range(1, len(headers) + 1):
            cell = ws.cell(row=r_idx, column=c)
            cell.alignment = Alignment(vertical="top", wrap_text=True)
            cell.border = THIN_BORDER
    for c in range(1, len(headers) + 1):
        max_len = max(len(str(ws.cell(row=r, column=c).value or "")) for r in range(1, len(ROWS) + 2))
        ws.column_dimensions[get_column_letter(c)].width = min(max(max_len + 4, 14), 48)
    ws.freeze_panes = "A2"
    wb.save(OUT_PATH)
    print(f"Saved tracker to {OUT_PATH}")


if __name__ == "__main__":
    main()
