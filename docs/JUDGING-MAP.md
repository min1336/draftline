# Judge's map

One page, in the order a judge should spend time on it. Every item names where it lives in the
live app or in the repository, so nothing here has to be taken on trust.

- **Live app:** <https://draftline-six-jet.vercel.app/> — no login, no API key, no network calls
  after the first load.
- **Demo video:** 2:34, on YouTube, linked on the Devpost submission form.
- **Repository:** this one — MIT, `npm ci && npm run verify` reproduces the build.

## If you have 90 seconds

1. Open the live app. It starts on **Cloud9 Kia vs Team Liquid**, game 1, empty board.
2. **Scout** → the opponent's dossier: ban priority, first pick, player pools, an attack plan.
3. **Draft Room** → **Replay → Real game… → 2026-09-27 · Team Liquid · G1**. Twenty decisions
   from the GRID feed replay exactly, and the win-probability line moves with them.
4. **Series Plan** → the Bo5 budget: which champion goes in which game, and which role runs dry.
5. **Method** → data provenance, role solver, model card with out-of-fold calibration.

## Stage One (pass/fail): theme and the required JetBrains tool

| Requirement | Evidence |
| --- | --- |
| Category 2 (LoL): macro scouting / draft management for a coaching staff | Draft Room + Scout + Series Plan are the three pre-match surfaces; `docs/CATEGORY-DECISION.md` explains why this category |
| Built with at least one JetBrains tool | WebStorm project committed: `.idea/` (module, code style, inspection profile, champion spell-check dictionary), **five run configurations**. Junie rules committed: `.junie/guidelines.md`. `docs/TOOLING.md` lists each file and what it does |
| GRID data used | 745 feeds → 1,705 validated drafts (`docs/METHODOLOGY.md` §2) |

## Category 2 — the two questions the category page asks

**"What pick/ban tendencies repeat most often for this opponent?"** → **Scout.**

With Team Liquid selected (the default opponent): *Ban priority: Yone — they ban it in 41% of
their games (46/112), their most-banned champion by a margin of 19 games*; *First-pick
dependency: Varus — 11 first picks in 112 games*; *Comfort pick: Rumble — 19 picks, 11-8 on it*;
*their mid's pool is three champions wide*. Every card carries its denominator and a confidence
marker (strong / medium / thin sample). Switch the opponent to **T1** to see a different dossier
(Taliyah banned in 34% of 114 games, Rumble first-picked 12% of the time, Xin Zhao their comfort
pick).

**"How does the opponent's draft strategy shift in a Fearless Draft Game 3, 4 or 5?"** → **Scout
ban priority by game number** and **Series Plan.**

The ban-priority and pick-priority tables have a column per game (G1–G5), so a drop from 19 bans
in game 1 to 7 in game 2 is visible rather than asserted. Scout also generates a Fearless opener
insight (*"Xin Zhao is their game-1 champion — 16 picks in game 1, 2 in game 3. Fearless removes
it from game 2 onwards"*), and **Series Plan** projects what is left per role in games 1–5 after
both sides spend their pools.

## "How can you take it to the next level" — both suggestions are implemented

| Suggestion on the category page | Where it is in Draftline |
| --- | --- |
| Data-backed "how to win" counter-strategies instead of listing data | **Scout → Attack plan**: six insight rules over the opponent profile (top ban, first pick, side skew, narrowest pool, Fearless drain, what opponents ban against them), each with the evidence string it rests on. **Draft Room** turns them into ranked ban/pick suggestions with up to four reasons each |
| Live draft win-rate impact as the draft progresses | **Draft Room → Match win probability**: the probability, the neutral probability of the same match-up, and the difference — the draft edge in percentage points. Each pick's swing is listed in the final read, and the suggestion rail shows the model's swing per candidate |

## The five equally weighted criteria

| Criterion | Where to look |
| --- | --- |
| **Technological implementation** | `tools/extract_grid.py` (streaming extraction from 745 compressed feeds, validation with a printed rejection tally), `tools/build_dataset.py` (EM role solver over 3,410 line-ups, Elo, fold-internal model fit), `src/engine/*` (draft rules, Fearless pool, scouting, suggestions, series projection as pure TypeScript), 36 unit tests including a 40-draft replay, 9 Playwright journeys. JetBrains side: `.idea/` + `.junie/guidelines.md` + `docs/TOOLING.md` |
| **Design** | One surface, four views, keyboard-first board (type a champion, press Enter), evidence under every claim, print-ready two-page A4 dossier (`screenshots/dossier.pdf`), mobile at 390 px with no horizontal overflow (asserted in E2E) |
| **Potential impact** | The three pre-match questions a staff actually asks, answered from their own opponent data in under two minutes; a Bo5 budget no spreadsheet produces; every number keeps its denominator so a coach can decide how much to trust it. `docs/METHODOLOGY.md` §4 and §7 |
| **Quality of the idea** | Fearless pool as a first-class object carried between games; roles inferred from line-up structure because the feed has no role column (86.7% perfect five-role assignments); win probability decomposed into team rating vs draft edge instead of one opaque number |
| **Presentation** | `demo/draftline-demo.mp4` (2:34, real capture of the deployed build, narration + burned-in captions), `demo/VO_SCRIPT.md` for beat-by-beat narration, `screenshots/` and `screenshots/gallery/` for the gallery |

## What this entry deliberately does not claim

- No VALORANT category, because GRID does not provide landing coordinates and inventing them
  would be fiction.
- No Riot artwork: champion names as text only, Riot trademark notice in the footer, README and
  submission.
- A draft-only model: 62.7% out of fold against a 52.5% baseline, reported with its calibration
  table and its residual risks in `docs/MODEL_CARD.md`; the app shows the neutral baseline next
  to every probability so the draft's share of the number is explicit.
- `REVIEW-redteam.md` lists the fifteen defects an adversarial pass found before submission, each
  with how it was reproduced and fixed.

## Reproduce it

```bash
npm ci
npm run verify      # tsc -b + 36 unit tests + production build
npm run e2e         # 9 Playwright tests against the production build
```

Rebuilding `public/data/dataset.json` needs your own copy of the hackathon GRID data
(`docs/DATA-NOTES.md`); the raw feeds are licensed for hackathon use and are not redistributed
here.
