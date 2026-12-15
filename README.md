# Draftline — a Fearless Draft command center

**Scout smarter. Draft sharper.** Draftline turns the official GRID League of Legends match
feeds into a single decision surface for a professional coaching staff: opponent tendencies
with the sample they rest on, a live Fearless Draft board, and a Bo3/Bo5 champion budget that
tells you which role runs out first.

![Draft room](screenshots/02-draft-mid.png)

Built for **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026 — Category 2 (LoL: Macro
Scouting & Draft Management System)**.

**Live demo:** https://draftline-six-jet.vercel.app/ — no login, no API key.

**Judges:** [docs/JUDGING-MAP.md](docs/JUDGING-MAP.md) is a one-page path through the app and the
repository — the 90-second tour, the two questions the category page asks, both of its "next
level" suggestions, and which file or screen backs each judging criterion.

---

## The problem

A pro draft is 20 decisions in about five minutes, and since 2025 it is played under
**Fearless**: every champion either team has picked in an earlier game of the series is gone.
That changes the job. A coach no longer needs a spreadsheet of picks and bans — they need to
know, before game 3:

- which of their opponent's champions are already spent, and which they will protect,
- which of their own players' pools is one ban away from empty,
- and what the draft has actually done to their chance of winning.

Draftline answers those three questions from 1,705 real drafts, not from a chat window.

| View | What it answers |
| --- | --- |
| **Draft Room** | Live 20-step board, Fearless pool, ranked pick/ban suggestions with the opponent's own rates, and a win-probability line that moves with every pick |
| **Scout** | The opponent's ban priority, first-pick dependency, player pools, side splits and a generated attack plan — every line carries its sample |
| **Series Plan** | A Bo3/Bo5 budget per role: which champion goes in which game, what the opponent will ban, and when a pool runs dry |
| **Method** | Data provenance, the role solver, the model card and its out-of-fold calibration |

![Scout dossier](screenshots/04-scout.png)

---

## What is in the data

| | |
| --- | --- |
| Series parsed | 745 GRID event feeds |
| Complete drafts | **1,705 games** from **735 series** |
| Events | 47 (LCK, LEC, LCS, LTA North/South and cross-conference) |
| Teams / players / champions | 45 / 285 / 156 |
| Window | 2025-01-15 → 2026-10-13, 28 patches (15.2 → 16.17) |
| Fearless verification | **560 of 560** multi-game series contain zero repeated picks |
| Draft orders observed | 1,471 blue-first (2025) and 234 red-first (2026 LCS/LEC) |
| Blue-side win rate | 52.5% |

Every game is accepted only with ten bans, ten picks, ten distinct champions per side and a
pick sequence that matches one of the two professional orders. Feeds that are truncated are
counted and reported, never silently dropped (`tools/extract_grid.py` prints the rejection
tally).

The feeds are licensed for hackathon use and may not be redistributed. This repository
therefore ships **aggregates only** (`public/data/dataset.json`, ~640 KB): counts, ratings,
inferred roles and model coefficients. The raw `.jsonl.zst` files stay outside the repository
and are read by the build scripts from `../stl-hackathon-2026-grid-starter`.

---

## How it works

```
GRID feeds (745 × .jsonl.zst)
   │  tools/extract_grid.py      stream events → drafts, sides, patch, winner
   ▼
work/games.jsonl                 1,705 validated games (never committed)
   │  tools/build_dataset.py     normalise teams → attach players → infer roles → fit model
   ▼
public/data/dataset.json          ~640 KB of aggregates
   │  src/engine/*               pure TypeScript: draft rules, scouting, model, series plan
   ▼
React UI                          static build, deployable anywhere
```

**Role inference without a role column.** The feed never says who played which role, but every
professional line-up has exactly one champion per role. `build_dataset.py` runs an EM-style
solver over all 3,410 line-ups: each line-up takes the permutation of roles that best matches
the current table, the table is re-estimated from those assignments, twelve rounds. 86.7% of
line-ups then admit a perfect five-role assignment with the resulting table; the rest are
genuine flex drafts, which the UI marks as `FLEX` and lets take any open slot.

**Draft edge, not a magic number.** Win probability is a three-parameter logistic model:
team strength (chronological Elo, K = 24) plus the sum of **team-adjusted** champion strengths
(a champion's win surplus relative to the team that picked it, shrunk toward zero). The gauge
shows the probability, the neutral probability for the same match-up, and the difference —
the part the draft actually controls. Each pick's contribution is listed in the final read.

| Out-of-fold (5-fold) | Draftline | Baseline (always the common side) |
| --- | --- | --- |
| Accuracy | **62.7%** | 52.5% |
| Log loss | **0.644** | 0.692 |
| Brier | **0.226** | 0.249 |

![Series plan](screenshots/05-series.png)

More stills for the gallery: `screenshots/gallery/` (1200 × 800, 3:2) and the print-ready dossier
`screenshots/dossier.pdf`.

---

## Run it

```bash
npm ci
npm run dev            # http://127.0.0.1:5173
npm run verify         # typecheck + 36 unit tests + production build
npm run e2e            # 9 Playwright tests against the production build
```

Rebuilding the dataset needs your own copy of the hackathon data:

```bash
git clone https://github.com/cloud9esports/stl-hackathon-2026-grid-starter ../stl-data
python3 tools/extract_grid.py --data-dir ../stl-data --out work/games.jsonl
python3 tools/build_dataset.py --games work/games.jsonl \
    --meta ../stl-data/meta --out public/data/dataset.json
```

Requires Node 20.19+ and Python 3.9+ with `zstandard`.

---

## Built with JetBrains

The repository is set up as a WebStorm project, not just source files:

- `.idea/` — module, code style, inspection profile, JSON/CSS handling and a champion
  dictionary, plus **five run configurations** (dev server, unit tests, browser tests,
  `npm run verify`, and the Python dataset rebuild).
- `.junie/guidelines.md` — the rules an AI coding agent (Junie) works under in this repository:
  never commit GRID data, keep the engine pure, never invent a rate without its sample, never
  add Riot artwork, test an engine rule and an interaction.

Open the folder in WebStorm, pick a run configuration and press ▶. See
[docs/TOOLING.md](docs/TOOLING.md) for the exact workflow and what each JetBrains feature is
used for; [docs/JUDGING-MAP.md](docs/JUDGING-MAP.md) maps the tooling claim to files.

---

## Verification

```
npm run typecheck   tsc, strict, no unused locals
npm test            36 tests: draft order, Fearless carry, role assignment, replay of 40 real
                    drafts, team profiles, insights, model bounds and decomposition, series plan
npm run e2e         9 browser tests: keyboard drafting, role guard, complete draft + Fearless
                    carry, real-game replay, opponent switch, Bo3/Bo5, model card, mobile
```

The unit suite replays 40 recorded drafts and asserts that every ban, pick and side is
reproduced exactly — the strongest guarantee that the board is a faithful instrument and not a
mock-up.

---

## Limitations

- The sample covers LCK, LEC, LCS and LTA. Elo is comparable inside that pool; a cross-region
  match-up inherits the model's uncertainty.
- Bans are attributed to team and game, but the feed timestamps bans in pairs, so the phase
  of a ban is not always recoverable. Pick order is exact and validated.
- Champion roles are inferred, not official; flex champions are marked.
- Draft explains only part of a result. The gauge separates team rating from draft edge for
  exactly that reason.

## Licence

MIT for the code (see [LICENSE](LICENSE)). The GRID data is not included and is not covered by
that licence; Riot Games properties belong to Riot Games, Inc. See
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
