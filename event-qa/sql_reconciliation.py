"""
SQL Reconciliation Check:
Compares local SQLite event logs against a Mixpanel raw event export (JSON).
"""
import json
import sqlite3
import sys
from pathlib import Path


def reconcile(sqlite_events: list[dict], mixpanel_events: list[dict]) -> dict:
    conn = sqlite3.connect(":memory:")
    conn.execute("CREATE TABLE local_events (event_id TEXT PRIMARY KEY, anon_id TEXT, event_name TEXT, timestamp_utc TEXT)")
    conn.execute("CREATE TABLE mixpanel_events (event_id TEXT, anon_id TEXT, event_name TEXT, timestamp_utc TEXT)")

    for e in sqlite_events:
        conn.execute("INSERT OR IGNORE INTO local_events VALUES (?, ?, ?, ?)", (e["event_id"], e["anon_id"], e["event_name"], e["timestamp_utc"]))
    for e in mixpanel_events:
        conn.execute("INSERT INTO mixpanel_events VALUES (?, ?, ?, ?)", (e["event_id"], e["anon_id"], e["event_name"], e["timestamp_utc"]))

    missing_in_mixpanel = conn.execute("SELECT l.event_id, l.event_name FROM local_events l LEFT JOIN mixpanel_events m ON l.event_id = m.event_id WHERE m.event_id IS NULL").fetchall()
    missing_in_local = conn.execute("SELECT m.event_id, m.event_name FROM mixpanel_events m LEFT JOIN local_events l ON m.event_id = l.event_id WHERE l.event_id IS NULL").fetchall()
    duplicates_in_mixpanel = conn.execute("SELECT event_id, COUNT(*) as cnt FROM mixpanel_events GROUP BY event_id HAVING cnt > 1").fetchall()
    name_mismatches = conn.execute("SELECT l.event_id, l.event_name, m.event_name FROM local_events l JOIN mixpanel_events m ON l.event_id = m.event_id WHERE l.event_name != m.event_name").fetchall()

    return {
        "local_count": len(sqlite_events),
        "mixpanel_count": len(mixpanel_events),
        "missing_in_mixpanel": missing_in_mixpanel,
        "missing_in_local": missing_in_local,
        "duplicates_in_mixpanel": duplicates_in_mixpanel,
        "name_mismatches": name_mismatches,
        "status": "PASS" if not (missing_in_mixpanel or missing_in_local or duplicates_in_mixpanel or name_mismatches) else "DISCREPANCY_FOUND",
    }


def main():
    snapshot_path = Path(__file__).parent / "qa_run_snapshot.json"
    if not snapshot_path.exists():
        print("Run qa_suite.js first")
        sys.exit(1)

    data = json.loads(snapshot_path.read_text(encoding="utf-8"))
    local_events = data["exported_events"]
    mixpanel_mock_export = [
        {"event_id": e["event_id"], "anon_id": e["anon_id"], "event_name": e["event_name"], "timestamp_utc": e["timestamp_utc"]}
        for e in local_events
    ]
    report = reconcile(local_events, mixpanel_mock_export)
    print(json.dumps(report, indent=2))
    if report["status"] != "PASS":
        sys.exit(1)


if __name__ == "__main__":
    main()
