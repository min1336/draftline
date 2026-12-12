#!/usr/bin/env python3
"""Independent re-parse of a few feeds: verifies the dataset against the raw GRID source.

Deliberately a second, simpler implementation: no attribution logic, just "collect every
draft event in the file and compare the multiset of champions per side".
"""
import json
import pathlib
import random
import sys

import zstandard

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA = pathlib.Path("/workspace/.tmp/stl/lol")
DS = json.load(open(ROOT / "public/data/dataset.json"))
BY_SID = {}
for g in DS["games"]:
    BY_SID.setdefault(g["sid"], []).append(g)
NAMES = [c["name"] for c in DS["champions"]]


def feed_draft(sid):
    """Draft events grouped the way the feed is written: a draft precedes its game start,
    so the events between two starts belong to the game that starts at the end of the gap."""
    path = DATA / f"events_{sid}_grid.jsonl.zst"
    if not path.exists():
        return None
    events = []
    starts = 0
    with zstandard.open(path, "rt", encoding="utf-8") as f:
        for line in f:
            env = json.loads(line)
            for ev in env.get("events", []):
                if ev.get("type") == "series-started-game":
                    starts += 1
                    events.append(("start", None, None))
                elif ev.get("type") in ("team-banned-character", "team-picked-character"):
                    events.append((
                        "ban" if ev.get("action") == "banned" else "pick",
                        ev["actor"]["state"].get("side"),
                        ev["target"]["state"].get("name"),
                    ))
    games = []
    current = {"bans": [], "picks": []}
    for kind, side, champ in events:
        if kind == "start":
            games.append(current)
            current = {"bans": [], "picks": []}
        else:
            current["bans" if kind == "ban" else "picks"].append((side, champ))
    if current["bans"] or current["picks"]:
        games.append(current)
    out = []
    for g in games:
        # a remade game carries several drafts; the dataset keeps the last complete one
        bans, picks = g["bans"][-10:], g["picks"][-10:]
        if len(bans) == 10 and len(picks) == 10 and len(set(bans)) == 10 and len(set(picks)) == 10:
            out.append({"bans": set(bans), "picks": set(picks)})
    return out


def main():
    random.seed(11)
    sids = [sid for sid in BY_SID if (DATA / f"events_{sid}_grid.jsonl.zst").exists()]
    sample = random.sample(sids, 24)
    problems = 0
    for sid in sample:
        feed = feed_draft(sid)
        if not feed:
            print("no feed", sid)
            continue
        dataset_games = sorted(BY_SID[sid], key=lambda g: g["g"] or 0)
        if len(feed) != len(dataset_games):
            print(f"{sid}: game count feed={len(feed)} dataset={len(dataset_games)}")
            problems += 1
            continue
        for g, fg in zip(dataset_games, feed):
            ds_bans = {(("blue" if s == 0 else "red"), NAMES[c]) for c, s in g["bn"]}
            ds_picks = {(("blue" if s == 0 else "red"), NAMES[c]) for c, s, _ in g["pk"]}
            ok_b = ds_bans == fg["bans"]
            ok_p = ds_picks == fg["picks"]
            if not (ok_b and ok_p):
                problems += 1
                print(f"  MISMATCH {sid} G{g['g']} bans={ok_b} picks={ok_p}")
                print("   only in dataset:", list(ds_bans - fg["bans"])[:4], list(ds_picks - fg["picks"])[:4])
                print("   only in feed   :", list(fg["bans"] - ds_bans)[:4], list(fg["picks"] - ds_picks)[:4])
        print(f"{sid}: {len(dataset_games)} games checked")
    print("mismatches:", problems)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
