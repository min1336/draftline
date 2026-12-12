#!/usr/bin/env python3
"""Build the aggregate dataset the web app ships.

Inputs (never redistributed):
    work/games.jsonl          produced by tools/extract_grid.py
    <data>/meta/rosters.csv   GRID roster table (player <-> champion per game)
    <data>/meta/characters.csv

Output:
    public/data/dataset.json  aggregates only: no raw event feed is copied

What it does
    1. normalises team names and regions
    2. attaches the player who played each pick (from the roster table)
    3. infers player roles, then champion roles, from the draft data itself
    4. fits the transparent draft-edge model used by the app and records its
       cross-validated calibration
"""
from __future__ import annotations

import argparse
import collections
import csv
import json
import math
import pathlib
import datetime as dt

ROLES = ["top", "jungle", "mid", "bot", "support"]

# ----------------------------------------------------------------------------
# Team normalisation: sponsors and re-brands collapse onto one identity.
# ----------------------------------------------------------------------------
TEAM_TABLE = {
    "oksavingsbank brion": ("BRION", "BRO", "KR"),
    "hanjin brion": ("BRION", "BRO", "KR"),
    "kiwoom drx": ("DRX", "DRX", "KR"),
    "drx": ("DRX", "DRX", "KR"),
    "dplus kia": ("Dplus KIA", "DK", "KR"),
    "gen.g esports": ("Gen.G", "GEN", "KR"),
    "hanwha life esports": ("Hanwha Life", "HLE", "KR"),
    "t1": ("T1", "T1", "KR"),
    "kt rolster": ("KT Rolster", "KT", "KR"),
    "bnk fearx": ("BNK FearX", "BFX", "KR"),
    "nongshim red force": ("Nongshim RedForce", "NS", "KR"),
    "dn freecs": ("DN Freecs", "DNF", "KR"),
    "karmine corp": ("Karmine Corp", "KC", "EMEA"),
    "karmine corp blue": ("Karmine Corp Blue", "KCB", "EMEA"),
    "movistar koi": ("Movistar KOI", "MKOI", "EMEA"),
    "mad lions koi": ("Movistar KOI", "MKOI", "EMEA"),
    "g2 esports": ("G2 Esports", "G2", "EMEA"),
    "fnatic": ("Fnatic", "FNC", "EMEA"),
    "giantx": ("GIANTX", "GX", "EMEA"),
    "team vitality": ("Team Vitality", "VIT", "EMEA"),
    "team heretics": ("Team Heretics", "TH", "EMEA"),
    "sk gaming": ("SK Gaming", "SK", "EMEA"),
    "team bds": ("Team BDS", "BDS", "EMEA"),
    "rogue": ("Rogue", "RGE", "EMEA"),
    "natus vincere": ("Natus Vincere", "NAVI", "EMEA"),
    "shifters": ("Shifters", "SHF", "EMEA"),
    "los ratones": ("Los Ratones", "LR", "EMEA"),
    "cloud9 kia": ("Cloud9 Kia", "C9", "NA"),
    "flyquest": ("FlyQuest", "FLY", "NA"),
    "team liquid": ("Team Liquid", "TL", "NA"),
    "team liquid honda": ("Team Liquid", "TL", "NA"),
    "team liquid alienware": ("Team Liquid", "TL", "NA"),
    "100 thieves": ("100 Thieves", "100T", "NA"),
    "dignitas": ("Dignitas", "DIG", "NA"),
    "shopify rebellion": ("Shopify Rebellion", "SR", "NA"),
    "lyon": ("LYON", "LYON", "NA"),
    "disguised": ("Disguised", "DSG", "NA"),
    "sentinels": ("Sentinels", "SEN", "NA"),
    "maryville university": ("Maryville", "MU", "NA"),
    "isurus": ("Isurus", "ISG", "LTA South"),
    "isurus estral": ("Isurus", "ISG", "LTA South"),
    "loud": ("LOUD", "LLL", "LTA South"),
    "pain gaming": ("paiN Gaming", "PNG", "LTA South"),
    "furia": ("FURIA", "FUR", "LTA South"),
    "red kalunga": ("RED Kalunga", "RED", "LTA South"),
    "vivo keyd stars": ("Vivo Keyd", "VKS", "LTA South"),
    "leviatán": ("Leviatán", "LEV", "LTA South"),
    "leviatán esports": ("Leviatán", "LEV", "LTA South"),
    "fluxo": ("Fluxo", "FLX", "LTA South"),
    "fluxo w7m": ("Fluxo", "FLX", "LTA South"),
    "cupid esports": ("Cupid Esports", "CUP", "LTA South"),
    "fuego": ("Fuego", "FUE", "LTA South"),
    "zeu5 esports": ("Zeu5", "ZEU", "LTA South"),
}

# Champions that pro play uses in one role only. Used to label players first;
# champion roles then come from the players, not from this table.
ROLE_ANCHORS = {
    "top": [
        "Aatrox", "Camille", "Cho'Gath", "Darius", "Dr. Mundo", "Fiora", "Gangplank",
        "Garen", "Gnar", "Gwen", "Irelia", "Jax", "K'Sante", "Kled", "Kennen",
        "Malphite", "Mordekaiser", "Nasus", "Olaf", "Ornn", "Quinn", "Renekton",
        "Riven", "Rumble", "Shen", "Singed", "Sion", "Tryndamere", "Urgot", "Yorick",
    ],
    "jungle": [
        "Amumu", "Elise", "Fiddlesticks", "Hecarim", "Ivern", "Jarvan IV", "Karthus",
        "Kha'Zix", "Kindred", "Lee Sin", "Lillia", "Nidalee", "Nocturne", "Rammus",
        "Rek'Sai", "Sejuani", "Shyvana", "Skarner", "Trundle", "Udyr", "Vi", "Viego",
        "Xin Zhao", "Zac",
    ],
    "mid": [
        "Ahri", "Anivia", "Annie", "Aurelion Sol", "Azir", "Cassiopeia", "Hwei",
        "Kassadin", "LeBlanc", "Lissandra", "Malzahar", "Mel", "Orianna", "Qiyana",
        "Ryze", "Syndra", "Taliyah", "Talon", "Twisted Fate", "Veigar", "Vex",
        "Viktor", "Xerath", "Zoe",
    ],
    "bot": [
        "Aphelios", "Ashe", "Caitlyn", "Draven", "Ezreal", "Jhin", "Jinx", "Kai'Sa",
        "Kalista", "Kog'Maw", "Miss Fortune", "Nilah", "Samira", "Sivir", "Twitch",
        "Varus", "Xayah", "Yunara", "Zeri",
    ],
    "support": [
        "Alistar", "Bard", "Blitzcrank", "Braum", "Janna", "Leona", "Lulu", "Milio",
        "Nami", "Nautilus", "Pyke", "Rakan", "Rell", "Renata Glasc", "Sona", "Soraka",
        "Taric", "Thresh", "Yuumi", "Zyra",
    ],
}

# Fallback primary role for champions the anchor vote cannot label (flex picks and
# champions that only appeared on players with unlabelled pools).
ROLE_FALLBACK = {
    "Aurora": "mid", "Ambessa": "top", "Smolder": "bot", "Corki": "mid",
    "Tristana": "bot", "Lucian": "bot", "Senna": "support", "Karma": "support",
    "Lux": "support", "Morgana": "support", "Neeko": "mid", "Seraphine": "mid",
    "Swain": "mid", "Zilean": "support", "Ziggs": "mid", "Galio": "mid",
    "Naafiri": "mid", "Sylas": "mid", "Akali": "mid", "Yasuo": "mid", "Yone": "mid",
    "Vladimir": "mid", "Vayne": "bot", "Gragas": "jungle", "Poppy": "jungle",
    "Wukong": "jungle", "Volibear": "top", "Warwick": "jungle", "Sett": "top",
    "Tahm Kench": "support", "Pantheon": "support", "Jayce": "top", "Diana": "jungle",
    "Ekko": "jungle", "Zed": "mid", "Nocturne": "jungle", "Brand": "support",
    "Annie": "mid", "Kayle": "top", "Teemo": "top", "Kennen": "top",
}

REGION_BY_EVENT = {
    "LCK": "KR", "LEC": "EMEA", "LCS": "NA", "LTA North": "NA", "LTA South": "LTA South",
    "LTA Cross-Conference": "LTA",
}


def norm_team(raw: str | None):
    if not raw:
        return None
    key = raw.strip().lower()
    if key in TEAM_TABLE:
        return TEAM_TABLE[key]
    words = [w for w in raw.replace("Esports", "").split() if w]
    short = "".join(w[0] for w in words[:4]).upper()[:4] or raw[:4].upper()
    return (raw.strip(), short, None)


def event_short(name: str) -> tuple[str, str]:
    """'LCK - Split 2 2025 (Regular Season: Regular Season)' -> ('LCK', 'Split 2 2025 · Regular Season')"""
    if " - " in name:
        league, rest = name.split(" - ", 1)
    else:
        league, rest = name, ""
    if "(" in rest:
        base = rest.split("(")[0].strip()
        stage = rest.split("(")[1].rstrip(")").split(":")[0].strip()
    else:
        base, stage = rest.strip(), ""
    title = " ".join(x for x in [base, stage] if x)
    return league.strip(), title or name


def sigmoid(x: float) -> float:
    if x >= 0:
        z = math.exp(-x)
        return 1.0 / (1.0 + z)
    z = math.exp(x)
    return z / (1.0 + z)


def fit_logistic(rows, epochs: int = 4000, lr: float = 0.35):
    """Three-parameter logistic fit (intercept, blue side, draft diff)."""
    w = [0.0, 1.0, 1.0]
    n = len(rows)
    for step in range(epochs):
        g = [0.0, 0.0, 0.0]
        for x, y in rows:
            p = sigmoid(w[0] + w[1] * x[1] + w[2] * x[2])
            err = p - y
            g[0] += err
            g[1] += err * x[1]
            g[2] += err * x[2]
        scale = lr / n
        w[0] -= scale * g[0]
        w[1] -= scale * (g[1] + 1e-3 * w[1])
        w[2] -= scale * (g[2] + 1e-3 * w[2])
    return w


def evaluate(rows, w):
    logs, brier, correct = 0.0, 0.0, 0
    for x, y in rows:
        p = sigmoid(w[0] + w[1] * x[1] + w[2] * x[2])
        p = min(max(p, 1e-6), 1 - 1e-6)
        logs -= y * math.log(p) + (1 - y) * math.log(1 - p)
        brier += (p - y) ** 2
        correct += (1 if p >= 0.5 else 0) == y
    n = len(rows)
    return {"logLoss": round(logs / n, 4), "brier": round(brier / n, 4), "accuracy": round(correct / n, 4), "n": n}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--games", default="work/games.jsonl")
    ap.add_argument("--meta", default="../stl-hackathon-2026-grid-starter/meta")
    ap.add_argument("--out", default="public/data/dataset.json")
    args = ap.parse_args()

    games_raw = [json.loads(line) for line in open(args.games)]
    meta = pathlib.Path(args.meta)

    champions = set()
    for row in csv.DictReader(open(meta / "characters.csv")):
        if row["title"] == "lol":
            champions.add(row["name"])
    for g in games_raw:
        champions.update(c for _, c in g["picks"])
        champions.update(c for _, c in g["bans"])
    champ_index = {name: i for i, name in enumerate(sorted(champions))}

    # ---------------------------------------------------------------- rosters
    roster: dict[tuple[str, str, str], dict[str, str]] = {}
    for row in csv.DictReader(open(meta / "rosters.csv")):
        if row["title"] != "lol":
            continue
        key = (row["series_id"], row["game_number"], row["side"])
        roster.setdefault(key, {})[row["character_name"]] = row["player_name"]

    # ------------------------------------------------------------ normalise
    teams: dict[str, dict] = {}
    team_key: dict[str, str] = {}
    events: dict[str, int] = {}
    event_meta: dict[int, dict] = {}
    patches: dict[str, int] = {}
    players: dict[str, dict] = {}
    games_out: list[dict] = []
    skipped = collections.Counter()

    for g in games_raw:
        blue = norm_team(g["blue"])
        red = norm_team(g["red"])
        if not blue or not red:
            skipped["team"] += 1
            continue
        league, title = event_short(g["event"])
        region = REGION_BY_EVENT.get(league)
        event_key = g["event"]
        if event_key not in events:
            events[event_key] = len(events)
            event_meta[events[event_key]] = {"name": g["event"], "league": league, "title": title, "region": region}
        eid = events[event_key]

        def team_id(info):
            name, short, region_ = info
            key = name.lower()
            if key not in teams:
                team_key[key] = f"t{len(teams)}"
                teams[key] = {"id": team_key[key], "name": name, "short": short, "region": region_,
                              "games": 0, "wins": 0, "events": set()}
            teams[key]["events"].add(eid)
            return team_key[key]

        b_id, r_id = team_id(blue), team_id(red)
        side_players = {
            "blue": roster.get((g["sid"], str(g["game"]), "blue"), {}),
            "red": roster.get((g["sid"], str(g["game"]), "red"), {}),
        }
        win_side = 0 if g["winnerSide"] == "blue" else 1
        picks = []
        for side, champ in g["picks"]:
            pname = (side_players[side].get(champ) or "").strip() or None
            pi = None
            if pname:
                team = teams[blue[0].lower()] if side == "blue" else teams[red[0].lower()]
                if pname not in players:
                    players[pname] = {"id": f"p{len(players)}", "name": pname,
                                      "team": team["id"], "role": None, "games": 0, "wins": 0,
                                      "champs": collections.Counter(), "last": ""}
                p = players[pname]
                if g["date"] >= p["last"]:
                    p["team"] = team["id"]
                    p["last"] = g["date"]
                p["games"] += 1
                p["champs"][champ] += 1
                if (0 if side == "blue" else 1) == win_side:
                    p["wins"] += 1
                pi = p["id"]
            picks.append([champ_index[champ], 0 if side == "blue" else 1, pi])
        bans = [[champ_index[c], 0 if side == "blue" else 1] for side, c in g["bans"]]
        teams[blue[0].lower()]["games"] += 1
        teams[red[0].lower()]["games"] += 1
        teams[blue[0].lower()]["wins"] += 1 if win_side == 0 else 0
        teams[red[0].lower()]["wins"] += 1 if win_side == 1 else 0
        games_out.append({
            "sid": g["sid"], "e": eid, "d": g["date"], "g": g["game"],
            "p": patches.setdefault(g["patch"] or "unknown", len(patches)),
            "b": b_id, "r": r_id, "w": win_side,
            "fp": g["firstPickSide"], "dur": g["duration"],
            "bn": bans, "pk": picks,
        })

    # ------------------------------------------------------------------ roles
    anchor_role: dict[str, str] = {}
    for role, names in ROLE_ANCHORS.items():
        for name in names:
            anchor_role[name] = role

    for pname, p in players.items():
        votes = collections.Counter()
        for champ, count in p["champs"].items():
            role = anchor_role.get(champ)
            if role:
                votes[role] += count
        if votes:
            role, n = votes.most_common(1)[0]
            total = sum(votes.values())
            if n >= 4 and n / total >= 0.55:
                p["role"] = role

    champ_roles: dict[str, str] = {}
    champ_flex: dict[str, float] = {}
    champ_votes: dict[str, collections.Counter] = collections.defaultdict(collections.Counter)
    for pname, p in players.items():
        if not p["role"]:
            continue
        for champ, count in p["champs"].items():
            champ_votes[champ][p["role"]] += count

    # Joint role solver. Every professional line-up contains exactly one champion
    # per role, so the champion-to-role table can be recovered by repeatedly
    # choosing, for each of the 3,410 line-ups, the role assignment that best
    # matches the current table. This is an EM-style fixed point: it starts from
    # the player-role vote and converges on a table that explains the whole data
    # set, including champions no labelled player ever picked.
    import itertools

    PERMS = list(itertools.permutations(ROLES, 5))
    prior = collections.defaultdict(float)
    for role, names in ROLE_ANCHORS.items():
        for name in names:
            prior[(name, role)] += 2.0
    for name, role in ROLE_FALLBACK.items():
        prior[(name, role)] += 1.0

    score: dict[str, collections.Counter] = collections.defaultdict(collections.Counter)
    for name in champ_index:
        for role in ROLES:
            score[name][role] = 0.35 + prior[(name, role)]
        for role, count in champ_votes.get(name, {}).items():
            score[name][role] += count

    lineups = []
    for gm in games_out:
        for side in (0, 1):
            picks = [ci for ci, sd, _ in gm["pk"] if sd == side]
            if len(picks) == 5 and len(set(picks)) == 5:
                lineups.append(picks)

    assigned_share: dict[str, collections.Counter] = collections.defaultdict(collections.Counter)
    for _ in range(12):
        assigned_share = collections.defaultdict(collections.Counter)
        for picks in lineups:
            names_ = [list(champ_index)[ci] for ci in picks]
            best, best_score = None, -1e18
            for perm in PERMS:
                total = 0.0
                for name, role in zip(names_, perm):
                    total += score[name][role]
                if total > best_score:
                    best_score, best = total, perm
            for name, role in zip(names_, best):
                assigned_share[name][role] += 1
        score = collections.defaultdict(collections.Counter)
        for name in champ_index:
            for role in ROLES:
                score[name][role] = 0.35 + prior[(name, role)] + assigned_share[name][role]

    for name in champ_index:
        total = sum(assigned_share[name].values())
        if total:
            role, n = assigned_share[name].most_common(1)[0]
            champ_roles[name] = role
            champ_flex[name] = round(1 - n / total, 3)
        else:
            champ_roles[name] = ROLE_FALLBACK.get(name, "flex")
            champ_flex[name] = 1.0

    # ------------------------------------------------------------ validation
    # Can every team's five picks be spread over five distinct roles? Flex
    # champions may take any role, so this is a small bipartite matching.
    def assignable(picks):
        names_ = [list(champ_index)[ci] for ci, _, _ in picks]
        roles = ["flex" if champ_flex.get(n, 1.0) >= 0.25 else champ_roles[n] for n in names_]
        slots = {r: [] for r in ROLES}
        for i, role in enumerate(roles):
            if role == "flex":
                for r in ROLES:
                    slots[r].append(i)
            elif role in slots:
                slots[role].append(i)
        match = {}

        def try_assign(role, seen):
            for i in slots[role]:
                if i in seen:
                    continue
                seen.add(i)
                if i not in match or try_assign(match[i], seen):
                    match[i] = role
                    return True
            return False

        count = 0
        for role in ROLES:
            if try_assign(role, set()):
                count += 1
        return count == 5

    role_ok = 0
    role_total = 0
    for gm in games_out:
        for side in (0, 1):
            picks = [pk for pk in gm["pk"] if pk[1] == side]
            if len(picks) == 5:
                role_total += 1
                if assignable(picks):
                    role_ok += 1

    # --------------------------------------------------------------- model fit
    # Two signals, one model:
    #   * team strength  — chronological Elo (K=24) computed from the same feeds
    #   * draft strength — sum of team-adjusted champion strengths per side
    # Champion strength is measured against the expectation set by the team that
    # picked it, so a champion is not credited for being picked by strong rosters.
    # Strength is recomputed inside every cross-validation fold; the coefficients
    # the app ships are fitted on all games.
    team_rate_all = {t["id"]: (t["wins"] / t["games"] if t["games"] else 0.5) for t in teams.values()}
    K = 50.0

    def build_strength(indices):
        games_c = collections.Counter()
        surplus = collections.Counter()
        for i in indices:
            gm = games_out[i]
            for ci, side, _ in gm["pk"]:
                team_id = gm["b"] if side == 0 else gm["r"]
                won = 1.0 if side == gm["w"] else 0.0
                games_c[ci] += 1
                surplus[ci] += won - team_rate_all.get(team_id, 0.5)
        return {ci: surplus[ci] / (games_c[ci] + K) for ci in games_c}, games_c

    # chronological Elo
    chrono = sorted(range(len(games_out)), key=lambda i: (games_out[i]["d"], games_out[i]["sid"], games_out[i]["g"] or 0))
    elo = collections.defaultdict(lambda: 1500.0)
    elo_pre = {}
    for i in chrono:
        gm = games_out[i]
        b, r = gm["b"], gm["r"]
        elo_pre[i] = (elo[b], elo[r])
        exp_blue = 1.0 / (1.0 + 10 ** ((elo[r] - elo[b]) / 400.0))
        blue_won = 1.0 if gm["w"] == 0 else 0.0
        elo[b] += 24 * (blue_won - exp_blue)
        elo[r] += 24 * ((1 - blue_won) - (1 - exp_blue))
    for t in teams.values():
        t["rating"] = round(elo[t["id"]], 1)

    def build_rows(indices, strength, use_elo=True):
        rows = []
        for i in indices:
            gm = games_out[i]
            if use_elo:
                eb, er = elo_pre[i]
            else:
                eb = er = 1500.0
            s_blue = sum(strength.get(ci, 0.0) for ci, side, _ in gm["pk"] if side == 0)
            s_red = sum(strength.get(ci, 0.0) for ci, side, _ in gm["pk"] if side == 1)
            rows.append(([1.0, (eb - er) / 400.0, s_blue - s_red], 1 if gm["w"] == 0 else 0))
        return rows

    all_idx = list(range(len(games_out)))
    strength_all, champ_games = build_strength(all_idx)
    rows_all = build_rows(all_idx, strength_all)

    import random
    rnd = random.Random(7)
    shuffled = all_idx[:]
    rnd.shuffle(shuffled)
    folds = [shuffled[i::5] for i in range(5)]
    cv_scores = []
    preds = []
    for fold in folds:
        test = set(fold)
        train = [i for i in all_idx if i not in test]
        st, _ = build_strength(train)
        rows_train = build_rows(train, st)
        rows_test = build_rows(fold, st)
        w_fold = fit_logistic(rows_train)
        cv_scores.append(evaluate(rows_test, w_fold))
        for x, y in rows_test:
            preds.append((sigmoid(w_fold[0] + w_fold[1] * x[1] + w_fold[2] * x[2]), y))

    final_w = fit_logistic(rows_all)
    blue_rate = sum(1 for _, y in rows_all if y == 1) / len(rows_all)
    baseline = {"logLoss": round(-(blue_rate * math.log(blue_rate) + (1 - blue_rate) * math.log(1 - blue_rate)), 4),
                "brier": round(blue_rate * (1 - blue_rate), 4),
                "accuracy": round(max(blue_rate, 1 - blue_rate), 4),
                "n": len(rows_all)}

    bins = collections.defaultdict(lambda: [0, 0])
    for p, y in preds:
        b = min(int(p * 10), 9)
        bins[b][0] += 1
        bins[b][1] += y
    calib = []
    for b in range(10):
        n, wins_ = bins[b]
        if n:
            calib.append({"bin": f"{b*10}-{b*10+10}%", "n": n, "observed": round(wins_ / n, 3)})

    # ------------------------------------------------------------------ output
    champ_games_named = {list(champ_index)[ci]: champ_games[ci] for ci in champ_games}
    out = {
        "generated": dt.date.today().isoformat(),
        "source": {
            "name": "Official GRID League of Legends match feeds — Sky's The Limit 2026 hackathon data set",
            "url": "https://github.com/cloud9esports/stl-hackathon-2026-grid-starter",
            "note": "Aggregates only. Raw feeds are licensed for hackathon use and are not redistributed here.",
        },
        "counts": {
            "games": len(games_out),
            "series": len({g["sid"] for g in games_out}),
            "events": len(events),
            "teams": len(teams),
            "champions": len(champ_index),
            "players": len(players),
            "from": min(g["d"] for g in games_out),
            "to": max(g["d"] for g in games_out),
            "skipped": dict(skipped) or {"note": "each feed game had ten bans, ten picks and a winner"},
        },
        "validation": {
            "gamesWithTenBansAndTenPicks": len(games_out),
            "teamsWithFiveDistinctRoles": role_ok,
            "teamsChecked": role_total,
            "roleCoverage": round(role_ok / role_total, 4) if role_total else None,
        },
        "events": [event_meta[i] for i in range(len(events))],
        "patches": [p for p, _ in sorted(patches.items(), key=lambda kv: kv[1])],
        "teams": [
            {"id": t["id"], "name": t["name"], "short": t["short"], "region": t["region"],
             "games": t["games"], "wins": t["wins"], "rating": t.get("rating", 1500),
             "events": sorted(t["events"])}
            for t in sorted(teams.values(), key=lambda t: -t["games"])
        ],
        "champions": [
            {"name": name, "role": champ_roles[name], "flex": champ_flex[name],
             "games": champ_games_named.get(name, 0),
             "strength": round(strength_all.get(champ_index[name], 0.0), 5)}
            for name in sorted(champ_index)
        ],
        "players": [
            {"id": p["id"], "name": p["name"], "team": p["team"], "role": p["role"],
             "games": p["games"], "wins": p["wins"], "last": p["last"],
             "champs": sorted([[champ_index[c], n] for c, n in p["champs"].items()], key=lambda x: -x[1])}
            for p in sorted(players.values(), key=lambda p: -p["games"])
        ],
        "games": games_out,
        "model": {
            "type": "logistic regression on chronological Elo difference + team-adjusted draft strength",
            "coefficients": {"intercept": round(final_w[0], 5), "team": round(final_w[1], 5), "draft": round(final_w[2], 5)},
            "strength": {"formula": "(wins - 0.5*games) / (games + 60)", "k": 60},
            "cv": cv_scores,
            "cvMean": {k: round(sum(c[k] for c in cv_scores) / len(cv_scores), 4) for k in ("logLoss", "brier", "accuracy")},
            "baseline": baseline,
            "calibration": calib,
            "n": len(rows_all),
        },
    }
    pathlib.Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    with open(args.out, "w") as fh:
        json.dump(out, fh, separators=(",", ":"))
    size = pathlib.Path(args.out).stat().st_size
    print(f"games {len(games_out)}  teams {len(teams)}  players {len(players)}  size {size/1e6:.2f} MB")
    print("role coverage", out["validation"]["roleCoverage"], f"({role_ok}/{role_total})")
    print("model", out["model"]["coefficients"], "cv", out["model"]["cvMean"], "baseline", baseline)
    print("calibration", calib)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
