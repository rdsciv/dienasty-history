#!/usr/bin/env python3
"""Compile harvested Sleeper JSON into one history.json for the site."""

from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "compiled"
PUBLIC = ROOT / "public" / "data"
SRC_DATA = ROOT / "src" / "data"


def load(name: str):
    return json.loads((RAW / name).read_text())


def pts(settings: dict) -> float:
    return float(settings.get("fpts") or 0) + float(settings.get("fpts_decimal") or 0) / 100.0


def pts_against(settings: dict) -> float:
    return float(settings.get("fpts_against") or 0) + float(
        settings.get("fpts_against_decimal") or 0
    ) / 100.0


def potential(settings: dict) -> float:
    return float(settings.get("ppts") or 0) + float(settings.get("ppts_decimal") or 0) / 100.0


def season_files(season: str, lid: str) -> dict[str, Path]:
    prefix = f"{season}_{lid}"
    return {
        "league": RAW / f"{prefix}_league.json",
        "users": RAW / f"{prefix}_users.json",
        "rosters": RAW / f"{prefix}_rosters.json",
        "matchups": RAW / f"{prefix}_matchups.json",
        "winners": RAW / f"{prefix}_winners_bracket.json",
        "losers": RAW / f"{prefix}_losers_bracket.json",
        "transactions": RAW / f"{prefix}_transactions.json",
        "drafts": RAW / f"{prefix}_drafts.json",
        "traded": RAW / f"{prefix}_traded_picks.json",
    }


def parse_bracket_places(winners: list[dict], losers: list[dict]) -> dict[int, int]:
    """Map roster_id -> place from winners + losers brackets."""
    places: dict[int, int] = {}

    def take(games: list[dict], p: int, win_place: int, lose_place: int) -> None:
        for g in games:
            if g.get("p") != p:
                continue
            if g.get("w") is not None:
                places[int(g["w"])] = win_place
            if g.get("l") is not None:
                places[int(g["l"])] = lose_place
            return

    take(winners or [], 1, 1, 2)
    take(winners or [], 3, 3, 4)
    take(winners or [], 5, 5, 6)
    take(losers or [], 1, 7, 8)
    take(losers or [], 3, 9, 10)
    return places


def main() -> None:
    chain = load("chain.json")["seasons"]
    nfl_state = load("nfl_state.json")

    owners: dict[str, dict] = {}
    team_seasons: list[dict] = []
    games: list[dict] = []
    playoff_games: list[dict] = []
    seasons_meta: list[dict] = []
    tx_rows: list[dict] = []
    prev_owner_by_roster: dict[int, str] = {}

    for entry in chain:
        season = entry["season"]
        lid = entry["league_id"]
        files = season_files(season, lid)
        if not files["league"].exists():
            print(f"SKIP missing {season}")
            continue

        league = json.loads(files["league"].read_text())
        users = json.loads(files["users"].read_text())
        rosters = json.loads(files["rosters"].read_text())
        matchups = json.loads(files["matchups"].read_text()) if files["matchups"].exists() else {}
        winners = json.loads(files["winners"].read_text()) if files["winners"].exists() else []
        losers = json.loads(files["losers"].read_text()) if files["losers"].exists() else []
        txs = json.loads(files["transactions"].read_text()) if files["transactions"].exists() else {}

        settings = league.get("settings") or {}
        playoff_start = int(settings.get("playoff_week_start") or 15)
        playoff_teams = int(settings.get("playoff_teams") or 6)
        num_teams = int(settings.get("num_teams") or league.get("total_rosters") or 10)
        league_status = league.get("status")
        scoring = league.get("scoring_settings") or {}
        ppr = float(scoring.get("rec") or 0)
        pass_td = float(scoring.get("pass_td") or 0)

        user_by_id = {u["user_id"]: u for u in users}
        roster_by_id = {int(r["roster_id"]): r for r in rosters}
        owner_of_roster: dict[int, str] = {}
        inferred_owners: set[int] = set()
        for r in rosters:
            rid = int(r["roster_id"])
            oid = r.get("owner_id") or prev_owner_by_roster.get(rid)
            if oid:
                owner_of_roster[rid] = oid
                if not r.get("owner_id") and prev_owner_by_roster.get(rid):
                    inferred_owners.add(rid)
                prev_owner_by_roster[rid] = oid

        for u in users:
            uid = u["user_id"]
            md = u.get("metadata") or {}
            rec = owners.setdefault(
                uid,
                {
                    "owner_id": uid,
                    "display_name": u.get("display_name") or uid,
                    "username": u.get("username") or u.get("display_name"),
                    "avatar": u.get("avatar"),
                    "team_names": [],
                    "seasons": [],
                    "is_commissioner": False,
                },
            )
            rec["display_name"] = u.get("display_name") or rec["display_name"]
            rec["avatar"] = u.get("avatar") or rec["avatar"]
            if md.get("team_name"):
                rec["team_names"].append({"season": season, "name": md["team_name"]})
            rec["seasons"].append(season)
            if u.get("is_owner"):
                rec["is_commissioner"] = True

        # Regular-season games from matchups
        weekly_scores: dict[int, dict[int, float]] = defaultdict(dict)
        weekly_opponents: dict[int, dict[int, int]] = defaultdict(dict)
        for week_s, rows in matchups.items():
            week = int(week_s)
            week_points = [float(r.get("points") or 0) for r in rows]
            week_played = any(p != 0 for p in week_points)
            if not week_played:
                continue
            if week >= playoff_start:
                # playoff scoring still useful
                by_mid: dict[int, list] = defaultdict(list)
                for row in rows:
                    if row.get("matchup_id") is None:
                        continue
                    by_mid[int(row["matchup_id"])].append(row)
                for mid, pair in by_mid.items():
                    if len(pair) != 2:
                        continue
                    a, b = pair
                    playoff_games.append(
                        {
                            "season": int(season),
                            "week": week,
                            "matchup_id": mid,
                            "home_roster": int(a["roster_id"]),
                            "away_roster": int(b["roster_id"]),
                            "home_owner": owner_of_roster.get(int(a["roster_id"])),
                            "away_owner": owner_of_roster.get(int(b["roster_id"])),
                            "home_pts": float(a.get("points") or 0),
                            "away_pts": float(b.get("points") or 0),
                        }
                    )
                continue

            by_mid = defaultdict(list)
            for row in rows:
                rid = int(row["roster_id"])
                points = float(row.get("points") or 0)
                weekly_scores[week][rid] = points
                if row.get("matchup_id") is not None:
                    by_mid[int(row["matchup_id"])].append(row)

            for mid, pair in by_mid.items():
                if len(pair) != 2:
                    continue
                a, b = pair
                ra, rb = int(a["roster_id"]), int(b["roster_id"])
                pa, pb = float(a.get("points") or 0), float(b.get("points") or 0)
                weekly_opponents[week][ra] = rb
                weekly_opponents[week][rb] = ra
                winner = None
                if pa > pb:
                    winner = ra
                elif pb > pa:
                    winner = rb
                games.append(
                    {
                        "season": int(season),
                        "week": week,
                        "matchup_id": mid,
                        "a_roster": ra,
                        "b_roster": rb,
                        "a_owner": owner_of_roster.get(ra),
                        "b_owner": owner_of_roster.get(rb),
                        "a_pts": round(pa, 2),
                        "b_pts": round(pb, 2),
                        "winner_roster": winner,
                    }
                )

        # Per-roster regular-season reconstruction
        roster_reg: dict[int, dict] = {
            rid: {
                "wins": 0,
                "losses": 0,
                "ties": 0,
                "pf": 0.0,
                "pa": 0.0,
                "all_play_wins": 0,
                "all_play_losses": 0,
                "all_play_ties": 0,
                "games": 0,
                "highs": 0,
                "lows": 0,
                "weeks": [],
            }
            for rid in roster_by_id
        }

        for week, scores in weekly_scores.items():
            if not scores:
                continue
            vals = list(scores.values())
            mx, mn = max(vals), min(vals)
            for rid, sc in scores.items():
                rec = roster_reg[rid]
                rec["pf"] += sc
                rec["games"] += 1
                rec["weeks"].append({"week": week, "pts": round(sc, 2)})
                if sc == mx and vals.count(mx) == 1:
                    rec["highs"] += 1
                if sc == mn and vals.count(mn) == 1:
                    rec["lows"] += 1
                opp = weekly_opponents.get(week, {}).get(rid)
                if opp is not None and opp in scores:
                    rec["pa"] += scores[opp]
                    if sc > scores[opp]:
                        rec["wins"] += 1
                    elif sc < scores[opp]:
                        rec["losses"] += 1
                    else:
                        rec["ties"] += 1
                for oid, osc in scores.items():
                    if oid == rid:
                        continue
                    if sc > osc:
                        rec["all_play_wins"] += 1
                    elif sc < osc:
                        rec["all_play_losses"] += 1
                    else:
                        rec["all_play_ties"] += 1

        season_games_so_far = max((r["games"] for r in roster_reg.values()), default=0)
        places = (
            parse_bracket_places(winners or [], losers or [])
            if league_status == "complete" and season_games_so_far
            else {}
        )
        # seed by reconstructed record then PF
        seeded = sorted(
            roster_by_id.keys(),
            key=lambda rid: (
                -roster_reg[rid]["wins"],
                -roster_reg[rid]["ties"],
                -roster_reg[rid]["pf"],
            ),
        )
        seed_of = {rid: i + 1 for i, rid in enumerate(seeded)}

        made_playoffs: set[int] = set()
        if league_status == "complete" and season_games_so_far:
            made_playoffs = set(seeded[:playoff_teams])
            bracket_ids = set()
            for g in winners or []:
                for k in ("t1", "t2", "w", "l"):
                    if g.get(k) is not None:
                        bracket_ids.add(int(g[k]))
            if bracket_ids:
                made_playoffs = bracket_ids
                remaining_place = playoff_teams + 1
                for rid in seeded:
                    if rid not in places:
                        if rid in made_playoffs:
                            continue
                        places[rid] = remaining_place
                        remaining_place += 1
                leftover = [rid for rid in made_playoffs if rid not in places]
                leftover.sort(key=lambda r: seed_of[r])
                used = set(places.values())
                slot = 1
                for rid in leftover:
                    while slot in used:
                        slot += 1
                    places[rid] = slot
                    used.add(slot)

        champ_roster = next((rid for rid, pl in places.items() if pl == 1), None)
        champ_owner = owner_of_roster.get(champ_roster) if champ_roster else None

        # transactions
        trade_n = waiver_n = fa_n = 0
        trades_by_roster: dict[int, int] = defaultdict(int)
        for _week, rows in (txs or {}).items():
            for tx in rows or []:
                ttype = tx.get("type")
                tx_status = tx.get("status")
                if tx_status not in (None, "complete"):
                    continue
                if ttype == "trade":
                    trade_n += 1
                    for cons in tx.get("consenter_ids") or []:
                        trades_by_roster[int(cons)] += 1
                elif ttype == "waiver":
                    waiver_n += 1
                elif ttype == "free_agent":
                    fa_n += 1

        tx_rows.append(
            {
                "season": int(season),
                "trades": trade_n,
                "waivers": waiver_n,
                "free_agents": fa_n,
            }
        )

        season_games = max((r["games"] for r in roster_reg.values()), default=0)
        complete = league_status == "complete" and season_games > 0

        seasons_meta.append(
            {
                "season": int(season),
                "league_id": lid,
                "status": league_status,
                "complete": complete,
                "num_teams": num_teams,
                "playoff_teams": playoff_teams,
                "playoff_week_start": playoff_start,
                "ppr": ppr,
                "pass_td": pass_td,
                "champion_owner_id": champ_owner,
                "champion_roster_id": champ_roster,
                "regular_games": max((r["games"] for r in roster_reg.values()), default=0),
                "trades": trade_n,
            }
        )

        for rid, roster in roster_by_id.items():
            oid = owner_of_roster.get(rid) or roster.get("owner_id")
            user = user_by_id.get(oid or "")
            if oid and oid in owners:
                user = user or {
                    "display_name": owners[oid]["display_name"],
                    "metadata": {},
                }
            md = (user or {}).get("metadata") or {}
            rs = roster.get("settings") or {}
            rec = roster_reg[rid]
            ap_games = rec["all_play_wins"] + rec["all_play_losses"] + rec["all_play_ties"]
            exp_wins = (
                rec["all_play_wins"] / (num_teams - 1) if rec["games"] and num_teams > 1 else 0
            )
            team_seasons.append(
                {
                    "id": f"{season}-{rid}",
                    "season": int(season),
                    "league_id": lid,
                    "roster_id": rid,
                    "owner_id": oid,
                    "owner": (user or {}).get("display_name") or oid or f"Roster {rid}",
                    "team_name": md.get("team_name")
                    or (user or {}).get("display_name")
                    or f"Roster {rid}",
                    "wins": rec["wins"],
                    "losses": rec["losses"],
                    "ties": rec["ties"],
                    "pf": round(rec["pf"], 2),
                    "pa": round(rec["pa"], 2),
                    "pd": round(rec["pf"] - rec["pa"], 2),
                    "ppg": round(rec["pf"] / rec["games"], 2) if rec["games"] else 0,
                    "games": rec["games"],
                    "sleeper_wins": int(rs.get("wins") or 0),
                    "sleeper_pf": round(pts(rs), 2),
                    "sleeper_pa": round(pts_against(rs), 2),
                    "potential_pf": round(potential(rs), 2),
                    "manager_pct": (
                        round(pts(rs) / potential(rs), 4) if potential(rs) else None
                    ),
                    "all_play_wins": rec["all_play_wins"],
                    "all_play_losses": rec["all_play_losses"],
                    "all_play_win_pct": (
                        round(rec["all_play_wins"] / ap_games, 4) if ap_games else 0
                    ),
                    "expected_wins": round(exp_wins, 2),
                    "luck": round(rec["wins"] - exp_wins, 2),
                    "weekly_highs": rec["highs"],
                    "weekly_lows": rec["lows"],
                    "seed": seed_of.get(rid),
                    "place": places.get(rid),
                    "made_playoffs": rid in made_playoffs,
                    "champion": places.get(rid) == 1,
                    "runner_up": places.get(rid) == 2,
                    "trades": trades_by_roster.get(rid, 0),
                    "complete": complete,
                    "inferred_owner": rid in inferred_owners,
                }
            )

    for row in team_seasons:
        oid = row.get("owner_id")
        if oid and oid in owners:
            row["owner"] = owners[oid]["display_name"]

    # H2H
    h2h_map: dict[tuple[str, str], dict] = {}
    for g in games:
        a, b = g["a_owner"], g["b_owner"]
        if not a or not b:
            continue
        pair = tuple(sorted((a, b)))
        rec = h2h_map.setdefault(
            pair,
            {
                "owner_a": pair[0],
                "owner_b": pair[1],
                "games": 0,
                "a_wins": 0,
                "b_wins": 0,
                "ties": 0,
                "a_pf": 0.0,
                "b_pf": 0.0,
            },
        )
        rec["games"] += 1
        if g["a_owner"] == pair[0]:
            rec["a_pf"] += g["a_pts"]
            rec["b_pf"] += g["b_pts"]
            if g["winner_roster"] == g["a_roster"]:
                rec["a_wins"] += 1
            elif g["winner_roster"] == g["b_roster"]:
                rec["b_wins"] += 1
            else:
                rec["ties"] += 1
        else:
            rec["a_pf"] += g["b_pts"]
            rec["b_pf"] += g["a_pts"]
            if g["winner_roster"] == g["b_roster"]:
                rec["a_wins"] += 1
            elif g["winner_roster"] == g["a_roster"]:
                rec["b_wins"] += 1
            else:
                rec["ties"] += 1

    h2h = []
    name_of = {oid: o["display_name"] for oid, o in owners.items()}
    for rec in h2h_map.values():
        rec["owner_a_name"] = name_of.get(rec["owner_a"], rec["owner_a"])
        rec["owner_b_name"] = name_of.get(rec["owner_b"], rec["owner_b"])
        rec["a_pf"] = round(rec["a_pf"], 2)
        rec["b_pf"] = round(rec["b_pf"], 2)
        h2h.append(rec)

    # All-time rollup (complete seasons only)
    all_time: dict[str, dict] = {}
    for row in team_seasons:
        if not row["complete"] or not row["owner_id"]:
            continue
        rec = all_time.setdefault(
            row["owner_id"],
            {
                "owner_id": row["owner_id"],
                "owner": owners[row["owner_id"]]["display_name"],
                "seasons": 0,
                "wins": 0,
                "losses": 0,
                "ties": 0,
                "pf": 0.0,
                "pa": 0.0,
                "playoffs": 0,
                "titles": 0,
                "runner_ups": 0,
                "expected_wins": 0.0,
                "weekly_highs": 0,
                "weekly_lows": 0,
                "best_place": None,
                "worst_place": None,
                "places": [],
            },
        )
        rec["seasons"] += 1
        rec["wins"] += row["wins"]
        rec["losses"] += row["losses"]
        rec["ties"] += row["ties"]
        rec["pf"] += row["pf"]
        rec["pa"] += row["pa"]
        rec["playoffs"] += int(row["made_playoffs"])
        rec["titles"] += int(row["champion"])
        rec["runner_ups"] += int(row["runner_up"])
        rec["expected_wins"] += row["expected_wins"]
        rec["weekly_highs"] += row["weekly_highs"]
        rec["weekly_lows"] += row["weekly_lows"]
        if row["place"] is not None:
            rec["places"].append(row["place"])
            rec["best_place"] = (
                row["place"]
                if rec["best_place"] is None
                else min(rec["best_place"], row["place"])
            )
            rec["worst_place"] = (
                row["place"]
                if rec["worst_place"] is None
                else max(rec["worst_place"], row["place"])
            )

    all_time_rows = []
    for rec in all_time.values():
        gp = rec["wins"] + rec["losses"] + rec["ties"]
        rec["pf"] = round(rec["pf"], 2)
        rec["pa"] = round(rec["pa"], 2)
        rec["ppg"] = round(rec["pf"] / gp, 2) if gp else 0
        rec["win_pct"] = round(
            (rec["wins"] + 0.5 * rec["ties"]) / gp, 4
        ) if gp else 0
        rec["luck"] = round(rec["wins"] - rec["expected_wins"], 2)
        rec["expected_wins"] = round(rec["expected_wins"], 2)
        rec["playoff_rate"] = round(rec["playoffs"] / rec["seasons"], 3) if rec["seasons"] else 0
        rec["avg_place"] = (
            round(sum(rec["places"]) / len(rec["places"]), 2) if rec["places"] else None
        )
        rec["title_rate"] = round(rec["titles"] / rec["seasons"], 3) if rec["seasons"] else 0
        all_time_rows.append(rec)

    all_time_rows.sort(key=lambda r: (-r["titles"], -r["win_pct"], -r["pf"]))
    for i, rec in enumerate(all_time_rows, 1):
        rec["rank"] = i

    # Findings from data (no invented metrics)
    complete_seasons = [s for s in seasons_meta if s["complete"]]
    titles = [
        {
            "season": s["season"],
            "owner_id": s["champion_owner_id"],
            "owner": name_of.get(s["champion_owner_id"], s["champion_owner_id"]),
        }
        for s in complete_seasons
        if s["champion_owner_id"]
    ]
    title_counts = defaultdict(int)
    for t in titles:
        title_counts[t["owner"]] += 1

    pf_by_season = defaultdict(list)
    for row in team_seasons:
        if row["complete"]:
            pf_by_season[row["season"]].append(row["pf"])
    scoring_trend = [
        {
            "season": yr,
            "avg_pf": round(sum(v) / len(v), 1),
            "max_pf": round(max(v), 1),
            "min_pf": round(min(v), 1),
        }
        for yr, v in sorted(pf_by_season.items())
    ]

    luckiest = sorted(all_time_rows, key=lambda r: -r["luck"])
    unluckiest = sorted(all_time_rows, key=lambda r: r["luck"])
    pf_kings = sorted(all_time_rows, key=lambda r: -r["ppg"])
    title_leader = max(all_time_rows, key=lambda r: (r["titles"], r["win_pct"])) if all_time_rows else None

    findings = {
        "complete_seasons": [s["season"] for s in complete_seasons],
        "in_progress_seasons": [s["season"] for s in seasons_meta if not s["complete"]],
        "titles": titles,
        "title_counts": dict(title_counts),
        "scoring_trend": scoring_trend,
        "luckiest": luckiest[0]["owner"] if luckiest else None,
        "luckiest_luck": luckiest[0]["luck"] if luckiest else None,
        "unluckiest": unluckiest[0]["owner"] if unluckiest else None,
        "unluckiest_luck": unluckiest[0]["luck"] if unluckiest else None,
        "highest_ppg": pf_kings[0]["owner"] if pf_kings else None,
        "highest_ppg_value": pf_kings[0]["ppg"] if pf_kings else None,
        "title_leader": title_leader["owner"] if title_leader else None,
        "title_leader_count": title_leader["titles"] if title_leader else None,
        "total_regular_games": len(games),
        "total_team_seasons": sum(1 for r in team_seasons if r["complete"]),
        "owners": len(owners),
    }

    # scoring format note
    findings["scoring"] = {
        "ppr": complete_seasons[0]["ppr"] if complete_seasons else 0,
        "pass_td": complete_seasons[0]["pass_td"] if complete_seasons else 0,
        "teams": 10,
        "playoff_teams": 6,
        "note": "1QB, 10-team dynasty on Sleeper. Receptions are 0-PPR with first-down bonuses.",
    }

    payload = {
        "generated": "2026-08-12",
        "league": "DieNasty",
        "platform": "sleeper",
        "source": "https://api.sleeper.app/v1",
        "nfl_state": {
            "season": nfl_state.get("season"),
            "week": nfl_state.get("week"),
            "season_type": nfl_state.get("season_type"),
        },
        "findings": findings,
        "seasons": seasons_meta,
        "owners": list(owners.values()),
        "teamSeasons": team_seasons,
        "allTime": all_time_rows,
        "games": games,
        "playoffGames": playoff_games,
        "h2h": h2h,
        "transactions": tx_rows,
    }

    OUT.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    SRC_DATA.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, indent=2)
    (OUT / "history.json").write_text(text)
    (PUBLIC / "history.json").write_text(text)
    (SRC_DATA / "history.json").write_text(text)
    print(
        f"compiled {len(team_seasons)} team-seasons, {len(games)} games, "
        f"{len(all_time_rows)} owners → data/compiled/history.json"
    )
    print("titles:", titles)
    print("findings:", json.dumps(findings, indent=2)[:1200])


if __name__ == "__main__":
    main()
