#!/usr/bin/env python3
"""Harvest DieNasty Sleeper history into data/raw/."""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
RAW.mkdir(parents=True, exist_ok=True)

CHAIN = [
    ("2021", "735324790000373760"),
    ("2022", "784551515133165568"),
    ("2023", "971886079643103232"),
    ("2024", "1103127196794810368"),
    ("2025", "1240792189223587840"),
    ("2026", "1347079141551247360"),
]

UA = "DieNastyHistory/1.0 (+https://github.com/rdsciv/dienasty-history)"


def get(url: str, retries: int = 5):
    last = None
    for i in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=45) as r:
                return json.loads(r.read().decode())
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(0.6 * (i + 1))
    raise RuntimeError(f"GET failed {url}: {last}")


def write(name: str, obj) -> None:
    path = RAW / name
    path.write_text(json.dumps(obj, indent=2, sort_keys=True))
    print(f"wrote {path.relative_to(ROOT)} ({path.stat().st_size:,} bytes)")


def main() -> None:
    write(
        "chain.json",
        {
            "league": "DieNasty",
            "platform": "sleeper",
            "seasons": [{"season": s, "league_id": lid} for s, lid in CHAIN],
            "source": "https://api.sleeper.app/v1",
        },
    )
    write("nfl_state.json", get("https://api.sleeper.app/v1/state/nfl"))

    for season, lid in CHAIN:
        prefix = f"{season}_{lid}"
        print(f"\n=== {season} {lid} ===")
        league = get(f"https://api.sleeper.app/v1/league/{lid}")
        write(f"{prefix}_league.json", league)
        write(f"{prefix}_users.json", get(f"https://api.sleeper.app/v1/league/{lid}/users"))
        write(f"{prefix}_rosters.json", get(f"https://api.sleeper.app/v1/league/{lid}/rosters"))
        write(
            f"{prefix}_winners_bracket.json",
            get(f"https://api.sleeper.app/v1/league/{lid}/winners_bracket"),
        )
        write(
            f"{prefix}_losers_bracket.json",
            get(f"https://api.sleeper.app/v1/league/{lid}/losers_bracket"),
        )
        write(
            f"{prefix}_traded_picks.json",
            get(f"https://api.sleeper.app/v1/league/{lid}/traded_picks"),
        )
        write(
            f"{prefix}_drafts.json",
            get(f"https://api.sleeper.app/v1/league/{lid}/drafts"),
        )

        settings = league.get("settings") or {}
        last_week = max(
            int(settings.get("playoff_week_start") or 15) + 4,
            int(settings.get("last_scored_leg") or 18),
            18,
        )
        matchups = {}
        for week in range(1, last_week + 1):
            rows = get(f"https://api.sleeper.app/v1/league/{lid}/matchups/{week}")
            matchups[str(week)] = rows
            time.sleep(0.05)
        write(f"{prefix}_matchups.json", matchups)

        txs = {}
        for week in range(1, last_week + 1):
            rows = get(f"https://api.sleeper.app/v1/league/{lid}/transactions/{week}")
            txs[str(week)] = rows
            time.sleep(0.05)
        write(f"{prefix}_transactions.json", txs)

        drafts = get(f"https://api.sleeper.app/v1/league/{lid}/drafts")
        for draft in drafts or []:
            did = draft["draft_id"]
            write(
                f"{prefix}_draft_{did}_picks.json",
                get(f"https://api.sleeper.app/v1/draft/{did}/picks"),
            )
            write(
                f"{prefix}_draft_{did}_traded.json",
                get(f"https://api.sleeper.app/v1/draft/{did}/traded_picks"),
            )

    print("\nDONE")


if __name__ == "__main__":
    main()
