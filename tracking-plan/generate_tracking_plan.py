import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from pathlib import Path

OUT_PATH = Path(__file__).parent / "Daily_Saver_Tracking_Plan.xlsx"

HEADER_FILL = PatternFill("solid", fgColor="0F172A")
HEADER_FONT = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
ZEBRA_FILL = PatternFill("solid", fgColor="F8FAFC")
THIN_BORDER = Border(
    left=Side(style="thin", color="CBD5E1"),
    right=Side(style="thin", color="CBD5E1"),
    top=Side(style="thin", color="CBD5E1"),
    bottom=Side(style="thin", color="CBD5E1"),
)

EVENTS = [
    ("app_open", "Lifecycle", "App loads for a returning or newly signed-up anonymous user",
     "returning_user (boolean), experiment_arm (string)", "Product Analytics", "P0", "Pass"),
    ("signup", "Acquisition", "User clicks 'Start Virtual Streak' and creates anonymous profile",
     "daily_goal_virtual (number > 0), experiment_arm (string)", "Growth PM", "P0", "Pass"),
    ("first_deposit_virtual", "Activation", "User completes their very first virtual deposit (balance was 0)",
     "amount_virtual (number > 0), experiment_arm (string)", "Growth PM", "P0", "Pass"),
    ("streak_continued", "Engagement", "User deposits on a new day (diff = 1 day) or starts day-1 streak",
     "streak_count (int >= 1), amount_virtual (number > 0), experiment_arm (string)", "Growth PM", "P0", "Pass"),
    ("streak_broken", "Retention Risk", "User deposits after missing >= 1 full calendar day (diff > 1 day)",
     "previous_streak (int >= 1), reset_to (int = 1), experiment_arm (string)", "Growth PM", "P0", "Pass"),
    ("notification_received", "Messaging", "In-app or web-push experiment nudge is displayed to user",
     "variant (enum), channel (in_app|web_push), notification_id (string)", "Lifecycle Eng", "P0", "Pass"),
    ("notification_clicked", "Messaging", "User clicks primary CTA ('Save Now') on notification banner",
     "variant (enum), channel (in_app|web_push), notification_id (string)", "Lifecycle Eng", "P0", "Pass"),
    ("withdraw_virtual", "Monetization/Liquidity", "User withdraws virtual balance from vault",
     "amount_virtual (number > 0), remaining_balance (number >= 0)", "Product Analytics", "P1", "Pass"),
]

CONVENTIONS = [
    ("Event Naming", "snake_case, lowercase only, max 40 chars (e.g., first_deposit_virtual)", "Enforced in server ALLOWED_EVENTS set"),
    ("Property Naming", "snake_case, lowercase, units in suffix (_virtual, _utc, _minutes)", "Enforced in validateEventPayload()"),
    ("Identity", "Anonymous UUID prefixed with usr_ (no PII, no email/phone)", "Regex ^usr_[a-zA-Z0-9_-]{4,}$"),
    ("Deduplication", "Every event carries a client-generated UUID event_id", "SQLite UNIQUE index on event_id"),
    ("Timestamps", "ISO-8601 UTC ending in 'Z' + integer tz_offset_minutes", "Rejected if missing 'Z' or invalid date"),
    ("Offline Replay", "Queued in localStorage when offline; replayed with is_offline_queued=true", "Preserves original event_id & timestamp_utc"),
]

DICTIONARY = [
    ("event_id", "string", "Required", "Unique client-generated event ID (evt_<uuid>) for idempotency"),
    ("anon_id", "string", "Required", "Anonymous user identifier (usr_<hex>)"),
    ("event_name", "string", "Required", "One of the 8 approved tracking plan event names"),
    ("timestamp_utc", "string (ISO-8601)", "Required", "UTC timestamp ending in 'Z' when the action occurred"),
    ("tz_offset_minutes", "integer", "Required", "Client timezone offset from UTC in minutes (-840 to +840)"),
    ("platform", "string", "Required", "Client platform ('web')"),
    ("app_version", "string", "Required", "Semantic version of the web app ('1.0.0')"),
    ("is_offline_queued", "boolean", "Required", "True if event was buffered offline and replayed later"),
    ("experiment_arm", "string", "Required", "Assigned arm: control | streak_reminder | small_reward_nudge | social_proof"),
    ("amount_virtual", "number", "Conditional", "Virtual currency amount (> 0); required for deposit/withdraw events"),
    ("streak_count", "integer", "Conditional", "Current consecutive saving days (>= 1); required for streak_continued"),
    ("previous_streak", "integer", "Conditional", "Broken streak length (>= 1); required for streak_broken"),
    ("variant", "string", "Conditional", "Notification copy variant; required for notification_* events"),
    ("channel", "string", "Conditional", "Delivery channel (in_app | web_push); required for notification_* events"),
]


def style_sheet(ws, headers, rows):
    ws.append(headers)
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
        cell.border = THIN_BORDER

    for r_idx, row in enumerate(rows, start=2):
        ws.append(list(row))
        for c_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=r_idx, column=c_idx)
            if r_idx % 2 == 0:
                cell.fill = ZEBRA_FILL
            cell.alignment = Alignment(horizontal="left", vertical="top", wrap_text=True)
            cell.border = THIN_BORDER

    for col_idx in range(1, len(headers) + 1):
        max_len = max(
            len(str(ws.cell(row=r, column=col_idx).value or ""))
            for r in range(1, len(rows) + 2)
        )
        ws.column_dimensions[get_column_letter(col_idx)].width = min(max(max_len + 4, 14), 48)
    ws.freeze_panes = "A2"


def main():
    wb = openpyxl.Workbook()
    ws1 = wb.active
    ws1.title = "Tracking_Plan"
    style_sheet(
        ws1,
        ["Event Name", "Category", "Trigger", "Event Properties & Types", "Owner", "Priority", "QA Status"],
        EVENTS,
    )

    ws2 = wb.create_sheet("Naming_Conventions")
    style_sheet(ws2, ["Area", "Standard", "Enforcement"], CONVENTIONS)

    ws3 = wb.create_sheet("Data_Dictionary")
    style_sheet(ws3, ["Field", "Type", "Requirement", "Description"], DICTIONARY)

    wb.save(OUT_PATH)
    print(f"Saved tracking plan to {OUT_PATH}")


if __name__ == "__main__":
    main()
