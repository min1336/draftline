# Data notes — provenance, licence compliance and validation

## Where the data comes from

Official GRID League of Legends feeds, published for the Cloud9 × JetBrains "Sky's The Limit
Hackathon 2026":

- https://github.com/cloud9esports/stl-hackathon-2026-grid-starter
- 745 LoL series as `lol/events_<seriesId>_grid.jsonl.zst`
- `meta/characters.csv`, `teams.csv`, `players.csv`, `rosters.csv`, `tournaments.csv`,
  `games.csv`

## What the licence allows, and what this repository does

The starter repository's licence allows the data **only** for building a hackathon project
during the hackathon, forbids redistribution, and explicitly asks entrants not to commit the
feeds — "your code, charts, screenshots and aggregate results are fine to commit".

Compliance in this repository:

| Rule | How it is met |
| --- | --- |
| No raw feeds in git | `.gitignore` excludes `*.jsonl`, `*.zst`, `work/`, `stl-hackathon-2026-grid-starter/` |
| No derived raw extracts in git | Only `public/data/dataset.json` (aggregates) is committed |
| Data read from outside the repo | `tools/extract_grid.py --data-dir ../stl-hackathon-2026-grid-starter` |
| No redistribution in the app | The deployed app serves aggregates, never event feeds |
| Attribution | Footer and `THIRD_PARTY_NOTICES.md` name GRID and the starter repository |

Verify before any push:

```bash
git ls-files | grep -Ei '\.(zst|jsonl|parquet|sqlite|duckdb)$|stl-hackathon-2026-grid-starter'
# must print nothing
```

## Extraction rules

`tools/extract_grid.py`

- Streams each `.jsonl.zst` with `zstandard` (no full decompression to disk).
- Keeps: tournament, format, teams and players, game number, patch, startedAt, winner side,
  game length, ten bans, ten picks (feed order).
- Attributes draft events to a game by the `series-started-game` boundary and, as a fallback,
  to the currently open game record.
- Accepts a game only with 10 bans, 10 picks, 10 distinct champions per list, a legal
  professional pick order, a winner and team names.
- When a game carries more than one draft (a remake), the **last** complete draft is kept —
  that is the one that was played. 38 extra games are recovered this way.
- Prints an acceptance/rejection tally per reason.

Current run:

```
feeds: 745   games kept: 1,705
rejected: draft_size 12, series_meta 17, draft_duplicate 1, team_name 1, no_winner 1
```

## Normalisation

| Raw name | Canonical | Reason |
| --- | --- | --- |
| Team Liquid Honda / Alienware / Team Liquid | Team Liquid | sponsor changes |
| KIWOOM DRX / DRX | DRX | rebrand |
| HANJIN BRION / OKSavingsBank BRION | BRION | rebrand |
| MAD Lions KOI / Movistar KOI | Movistar KOI | rebrand |
| Isurus / Isurus Estral | Isurus | rebrand |
| Fluxo / Fluxo W7M | Fluxo | partnership name |
| Pain Gaming | paiN Gaming | capitalisation |

Teams keep their region (KR, EMEA, NA, LTA South) from the league of their events.

Players are keyed by the roster table: for every game, the champion each player played. This is
what makes per-player champion pools possible without a role column.

## Role inference and its limits

Roles are not in the feed. The builder solves them from the line-up structure (see
`docs/METHODOLOGY.md` §3). Reported quality:

- 265 of 285 players labelled from a curated anchor list of single-role champions,
- 2,955 of 3,410 line-ups (86.7%) admit a perfect five-role assignment,
- 33 of 156 champions are marked `flex` (assignment share < 75%).

Known failure modes: a brand-new champion with a handful of games can inherit a neighbour's
role until it has enough picks; a player who switched roles mid-season contributes noise to
their old role's pool.

## Ban order caveat

The feed tiles bans in pairs with minute-granular timestamps. The ten bans per game are exact,
and they are correctly attributed to the team that made them, but whether a specific ban
belongs to the first or the second ban phase cannot always be recovered. Consequences in the
product:

- Scouting tables count bans per team and per game number, not per phase.
- Replay consumes one ban queue per side instead of assigning phases.
- Pick order is exact (validated on every game) and is used for first-pick analysis.

## Fearless verification

For every series with more than one game, no champion picked in an earlier game appears again:
**560/560**. Pick counts per team per game are exactly five, so the pool arithmetic in the
series planner is sound.

## Aggregates that ship

`public/data/dataset.json` (~600 KB):

- `games[]`: champion indices for bans and picks, side, winner, patch, event, date, duration,
  player id per pick.
- `teams[]`: name, short, region, games, wins, rating.
- `players[]`: name, team, role, games, wins, champion counts.
- `champions[]`: role, flex share, games, team-adjusted strength.
- `events[]`, `patches[]`.
- `model`, `validation`, `counts`: the numbers quoted in the README and model card.

No timestamps of individual kills, no positions, no raw events.

## Reproducing

```bash
git clone https://github.com/cloud9esports/stl-hackathon-2026-grid-starter ../stl-data
python3 tools/extract_grid.py --data-dir ../stl-data --out work/games.jsonl
python3 tools/build_dataset.py --games work/games.jsonl \
    --meta ../stl-data/meta --out public/data/dataset.json
```

Determinism: extraction is deterministic; role solving iterates a fixed number of rounds;
cross-validation uses a fixed seed (`random.Random(7)`). Re-running on the same feed produces
the same aggregates byte-for-byte.
