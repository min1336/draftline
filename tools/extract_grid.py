#!/usr/bin/env python3
"""Extract draft, side and result data from the official GRID LoL feeds.

The hackathon data set (cloud9esports/stl-hackathon-2026-grid-starter) ships one
compressed JSON Lines event feed per series. This script streams every LoL feed
and keeps only what a draft tool needs: the teams, the format, the patch, the
ten bans and ten picks in feed order, the winning side and the game length.

The proprietary feeds are read from a directory *outside* the repository and are
never written to it. Only the small aggregate file produced by
build_dataset.py is committed.

Usage:
    python3 tools/extract_grid.py --data-dir ../stl-hackathon-2026-grid-starter \\
        --out work/games.jsonl
"""
from __future__ import annotations

import argparse
import collections
import json
import pathlib
import sys

try:
    import zstandard
except ImportError:  # pragma: no cover - python 3.14 has compression.zstd
    zstandard = None
    from compression import zstd  # type: ignore

TEAM_EVENTS = {"team-banned-character", "team-picked-character"}

# Standard professional draft order. The feed orders events reliably, so a game
# is only accepted when its pick sequence matches one of these two orders.
ORDER_BLUE_FIRST = "BRRBBRRBBR"
ORDER_RED_FIRST = "RBBRRBBRRB"


def open_stream(path: pathlib.Path):
    if zstandard is not None:
        return zstandard.open(path, "rt", encoding="utf-8")
    return zstd.open(path, "rt", encoding="utf-8")  # type: ignore[attr-defined]


def last_draft(events: list[dict], action: str) -> list[dict]:
    """A game can carry more than one draft in its feed when the first attempt was
    remade. The draft that was actually played is the last complete one, so take the
    trailing ten events of each kind instead of the concatenation."""
    picked = [e for e in events if e["action"] == action]
    return picked[-10:] if len(picked) > 10 else picked


def blank_game(game_id: str) -> dict:
    return {"gameId": game_id, "bans": [], "picks": []}


def parse_file(path: pathlib.Path) -> dict:
    series = {
        "seriesId": path.name.split("_")[1],
        "tournament": None,
        "format": None,
        "startedAt": None,
        "teams": {},
        "games": [],
    }
    draft: list[dict] = []
    games: dict[str, dict] = {}
    order: list[str] = []
    current: dict | None = None

    with open_stream(path) as feed:
        for line in feed:
            envelope = json.loads(line)
            for event in envelope.get("events", []):
                kind = event.get("type")
                if kind == "tournament-started-series":
                    state = event["target"]["state"]
                    series["format"] = state.get("format")
                    series["startedAt"] = state.get("startedAt")
                    series["tournament"] = event["actor"]["state"].get("name")
                    for team in state.get("teams", []):
                        series["teams"][team["id"]] = {
                            "id": team["id"],
                            "name": team.get("name"),
                            "players": [
                                {"id": p["id"], "name": p.get("name")}
                                for p in team.get("players", [])
                            ],
                        }
                elif kind == "series-started-game":
                    game_id = event["actor"]["stateDelta"]["games"][0]["id"]
                    record = games.setdefault(game_id, blank_game(game_id))
                    if record["gameId"] not in order:
                        order.append(record["gameId"])
                    if draft:
                        record["bans"] = last_draft(draft, "banned")
                        record["picks"] = last_draft(draft, "picked")
                        draft = []
                    current = record
                elif kind in TEAM_EVENTS:
                    actor = event["actor"]["state"]
                    target = event["target"]["state"]
                    item = {
                        "side": actor.get("side"),
                        "teamId": actor.get("id"),
                        "team": actor.get("name"),
                        "champ": target.get("name"),
                        "champId": target.get("id"),
                        "action": "banned" if event.get("action") == "banned" else "picked",
                    }
                    if current is not None and len(current["picks"]) < 10:
                        current["bans" if item["action"] == "banned" else "picks"].append(item)
                    else:
                        draft.append(item)
                elif kind == "game-started-gameClock":
                    state = event["actor"]["state"]
                    record = games.setdefault(state["id"], blank_game(state["id"]))
                    if record["gameId"] not in order:
                        order.append(record["gameId"])
                    record["patch"] = (state.get("titleVersion") or {}).get("name")
                    record["startedAt"] = state.get("startedAt")
                    if record.get("sequenceNumber") is None:
                        record["sequenceNumber"] = state.get("sequenceNumber")
                    current = record
                elif kind == "team-won-game":
                    record = games.setdefault(event["target"]["id"], blank_game(event["target"]["id"]))
                    state = event["target"]["state"]
                    record["clockSeconds"] = (state.get("clock") or {}).get("currentSeconds")
                    for team in state.get("teams", []):
                        if team.get("won"):
                            record["winnerTeamId"] = team["id"]

    if draft and order:
        record = games[order[-1]]
        if len(record["picks"]) < 10:
            record["bans"] += [d for d in draft if d["action"] == "banned"]
            record["picks"] += [d for d in draft if d["action"] == "picked"]

    for game_id in order:
        record = games[game_id]
        sides = {d["teamId"]: d["side"] for d in record["picks"] if d.get("side")}
        if len(sides) != 2:
            continue
        record["teams"] = [{"id": tid, "side": side} for tid, side in sides.items()]
        series["games"].append(record)
    return series


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", default="../stl-hackathon-2026-grid-starter")
    parser.add_argument("--out", default="work/games.jsonl")
    args = parser.parse_args()

    data_dir = pathlib.Path(args.data_dir)
    feeds = sorted((data_dir / "lol").glob("events_*_grid.jsonl.zst"))
    if not feeds:
        print(f"no feeds under {data_dir / 'lol'}", file=sys.stderr)
        return 2

    out_path = pathlib.Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    kept = 0
    rejected: collections.Counter[str] = collections.Counter()
    with out_path.open("w") as out:
        for index, path in enumerate(feeds, 1):
            series = parse_file(path)
            for game in series["games"]:
                picks = game["picks"]
                bans = game["bans"]
                if not series["tournament"] or not series["format"]:
                    rejected["series_meta"] += 1
                    continue
                if len(picks) != 10 or len(bans) != 10:
                    rejected["draft_size"] += 1
                    continue
                if len({p["champ"] for p in picks}) != 10 or len({b["champ"] for b in bans}) != 10:
                    rejected["draft_duplicate"] += 1
                    continue
                sequence = "".join("B" if p["side"] == "blue" else "R" for p in picks)
                if sequence not in (ORDER_BLUE_FIRST, ORDER_RED_FIRST):
                    rejected["draft_order"] += 1
                    continue
                blue_id = next((p["teamId"] for p in picks if p["side"] == "blue"), None)
                red_id = next((p["teamId"] for p in picks if p["side"] == "red"), None)
                blue = series["teams"].get(blue_id or "", {})
                red = series["teams"].get(red_id or "", {})
                if not blue.get("name") or not red.get("name") or blue.get("name") == "TBD-1":
                    rejected["team_name"] += 1
                    continue
                winner = "blue" if game.get("winnerTeamId") == blue_id else "red"
                if game.get("winnerTeamId") is None:
                    rejected["no_winner"] += 1
                    continue
                out.write(json.dumps({
                    "sid": series["seriesId"],
                    "event": series["tournament"],
                    "format": series["format"],
                    "date": (game.get("startedAt") or series["startedAt"] or "")[:10],
                    "game": game.get("sequenceNumber"),
                    "patch": game.get("patch"),
                    "blue": blue["name"],
                    "red": red["name"],
                    "blueId": blue_id,
                    "redId": red_id,
                    "winnerSide": winner,
                    "duration": game.get("clockSeconds"),
                    "firstPickSide": "blue" if sequence == ORDER_BLUE_FIRST else "red",
                    "bans": [[b["side"], b["champ"]] for b in bans],
                    "picks": [[p["side"], p["champ"]] for p in picks],
                }, ensure_ascii=False) + "\n")
                kept += 1
            if index % 100 == 0:
                print(f"  {index}/{len(feeds)} feeds, {kept} games", flush=True)

    print(f"feeds: {len(feeds)}  games kept: {kept}  rejected: {dict(rejected)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
