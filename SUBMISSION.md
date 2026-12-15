# Devpost submission — copy deck

Everything below is written to be pasted into the Cloud9 × JetBrains submission form. The two
remaining placeholders are `<VIDEO_URL>` (the public YouTube link) and `<BONUS_URL>` (the bonus
prize document). Nothing here claims a JetBrains feature the repository does not contain.

---

## Project name

**Draftline**

## Elevator pitch (tagline, ≤ 140 chars)

> A Fearless Draft command center for pro League of Legends staffs: opponent tendencies, live
> board, and a Bo3/Bo5 champion budget.

## Category

**Category 2 (LoL): Macro Scouting & Draft Management System**

Both questions the category page names are answered in the product: pick/ban tendencies that
repeat for an opponent (**Scout** — ban priority, first-pick dependency, player pools, each with
its denominator), and how a staff's plan shifts in a Fearless game 3–5 (**ban/pick priority by
game number** plus the Bo5 **Series Plan**). Both "next level" suggestions on that page are also
built, not promised: the generated **attack plan** (data-backed counter-strategies) and the live
**win-probability and draft-edge gauge**. `docs/JUDGING-MAP.md` maps every claim to a screen or a
file.

## Inspiration

Professional drafts got harder in 2025. Fearless removed the safety net: every champion a team
has already picked in a series is gone, so a Bo5 is not five drafts, it is one long draft with a
shrinking pool. Coaches still plan it in spreadsheets and VOD notes, and the numbers that matter
("they ban Yone in 36% of their games", "their toplaner has three champions in 60% of his picks")
live in someone's head rather than in the tool in front of them.

We wanted a single surface that a coach can open thirty minutes before a match and read in
ninety seconds — and that keeps showing the evidence behind every claim.

## What it does

**Draft Room.** A 20-step professional draft board (10 bans, 10 picks) in both the 2025
blue-first order and the 2026 red-first order, with the Fearless pool carried between games.
Every step is keyboard-playable: type a champion, press Enter. Picks drop into their role slot,
flex champions can be moved, and the opponent's turn can be simulated from their own recorded
behaviour. A live gauge shows the win probability, the neutral probability of the same
match-up, and how much of the gap the draft created; the final read lists each pick's swing.

**Scout.** The opponent's dossier: ban priority by game number, first-pick dependency, pick
priority with records, per-player champion pools, side splits, what opposing staffs ban against
them, and a generated attack plan. Every sentence carries its sample — "39/109 games",
"11 first picks in 109 games", "34 bans against" — and a confidence marker for thin samples.

**Series Plan.** A Bo3/Bo5 champion budget per role. It spends the opponent's historical ban
targets first, then our most-used champion in each role, game by game, and warns when a role
runs dry.

**Method.** The full data pipeline, the role solver, the model card with out-of-fold
calibration, and the limitations — in the product, not only in the repo.

## How we built it

- **Data.** 745 GRID event feeds are streamed with a Python extractor that keeps only draft
  events, sides, patch and result, and validates every game (ten bans, ten picks, ten distinct
  champions, a legal professional pick order). 1,705 games from 735 series survive; rejected
  feeds are counted by reason.
- **Roles.** The feed has no role column, so roles are inferred by an EM-style solver over all
  3,410 line-ups: each line-up picks the role permutation that best matches the current table,
  the table is re-estimated from the assignments. 86.7% of line-ups admit a perfect five-role
  assignment; the rest are flex drafts.
- **Engine.** All analysis lives in pure TypeScript (`src/engine`): draft rules, Fearless pool,
  team profiles, insight generation, suggestion ranking, series projection and the model.
- **Model.** Three-parameter logistic: chronological Elo for team strength plus team-adjusted
  champion strength, fitted with 5-fold cross validation inside each fold. Out-of-fold accuracy
  62.7% against a 52.5% baseline; log loss 0.644 against 0.692.
- **UI.** React + TypeScript + Vite, a single static build with no backend, so it runs from any
  CDN and from a laptop in a practice room.

## JetBrains tools used

- **WebStorm** — the project is a WebStorm project, not a folder of files: `.idea/` carries the
  module with `node_modules`, `dist` and `work` excluded from indexing, the code style the source
  is written in, an inspection profile that makes TypeScript unresolved references errors, and a
  spelling dictionary of champion and player names. Five run configurations are committed:
  **Draftline · dev server**, **· unit tests**, **· browser tests**, **· typecheck + build**
  (`npm run verify`) and **Dataset · rebuild**.
- **Junie** — `.junie/guidelines.md` is the contract an AI coding agent works under in this
  repository: the commands, the hard rules (never commit GRID data, keep `src/engine` pure, every
  rate carries its sample, no Riot artwork), the style, and the testing expectations. The agent
  that built the pipeline, engine and UI worked under that file, which is why the repository has
  a fixed shape rather than one assistant's habits.

`docs/TOOLING.md` lists each `.idea/` file, each run configuration and what it is for, so the
tooling claim can be checked against the repository.

## Challenges

- **No landing coordinates, no role column.** The obvious coordinates for a draft tool — who
  played what, where — are not in the feed. The role solver turns a missing column into an
  optimisation problem instead of a hand-written table.
- **Fearless makes ban order ambiguous.** The feed timestamps bans in pairs, so a ban's phase
  cannot always be recovered. Replay therefore consumes one queue per side, and the app says so
  in the model card rather than inventing a phase.
- **A probability that does not lie.** Champion win rates are contaminated by roster quality,
  and a draft-only model looked far better in-sample than it is. Champion strength is measured
  against the picking team's own win rate and refitted inside every fold, which is why the
  honest number (62.7%) is lower than the first one we measured (60% draft-only, which was
  leakage).

## Accomplishments

- 1,705 drafts, 735 series and 560 Fearless series verified with zero repeated picks.
- A 20-step board that can replay any recorded draft exactly — the unit suite asserts it on 40
  games.
- Every rate in the UI carries its denominator, and thin samples are marked instead of hidden.
- One static build, no backend, 87 KB of gzipped JavaScript plus a 640 KB aggregate data file.

## What we learned

Fearless is a resource-management game dressed as a draft. The interesting number is not "who
wins this draft" but "how much of our pool is left in game 4". Scouting tools earn trust by
showing what they do not know.

## What's next

- Win-probability conditioned on the series score and on side selection.
- Importing scrim blocks so a staff can measure their own pools against the same model.
- Live GRID webhook mode for the draft room during a broadcast.
- A shared series workspace, so the analyst and the head coach see the same board.

## Methodology write-up (short — paste-ready)

> Draftline asks three questions before a match: what will this opponent ban and take first,
> what should we do on the clock now, and does our pool survive game five. All three are answered
> from 1,705 complete drafts extracted from 745 official GRID feeds (735 series, 45 teams, 285
> players, 156 champions, 28 patches, 2025-01 to 2026-10), and every number on screen keeps its
> denominator.
>
> The feed has no role column, so roles are inferred by an EM-style solver over all 3,410
> line-ups: each line-up takes the five-role permutation that best matches the current champion→
> role table, and the table is re-estimated from those assignments (86.7% of line-ups admit a
> perfect assignment; the rest are genuine flex drafts, marked as such). Draft edges come from the
> Fearless rule itself: a 20-step board with the 2025 blue-first and 2026 red-first orders, and a
> pool that carries between games (560 of 560 multi-game series contain no repeated pick).
>
> The win-probability line is a three-parameter logistic model — chronological Elo for team
> strength plus **team-adjusted** champion strength (a champion's win surplus relative to the team
> that picked it, shrunk toward zero). Champion strength is refitted inside every cross-validation
> fold, so the reported accuracy is out of fold: 62.7% against a 52.5% baseline, log loss 0.644
> against 0.692. The app shows the probability, the neutral probability of the same match-up and
> the difference, so a staff sees what the draft did separately from who the teams are. The full
> version, including the role solver, the suggestion weights, the calibration table and the
> failure modes, is in `docs/METHODOLOGY.md`, `docs/MODEL_CARD.md` and in the app under **Method**.

## Tooling explanation (paste-ready)

> **WebStorm** is the project's IDE: the committed `.idea/` carries the module and index
> exclusions, the code style the source follows, an inspection profile that treats TypeScript
> unresolved references as errors, a champion/player spell-check dictionary, and five run
> configurations (dev server, unit tests, Playwright browser tests, `npm run verify`, and the
> Python dataset rebuild) so the whole loop runs from the Run widget without a terminal.
> **Junie** works under `.junie/guidelines.md`, which encodes the rules the repository is built
> to: never commit GRID data, keep `src/engine` pure and side-effect free, never print a rate
> without its sample, never add Riot artwork, and add a unit test for an engine rule and a
> Playwright case for an interaction. `docs/TOOLING.md` lists every file above with what it does.

## Built with

`TypeScript`, `React`, `Vite`, `Node.js`, `Python`, `Vitest`, `Playwright`, `WebStorm`,
`Junie`, `GRID esports data`

---

## Submission form fields

| Field | Value |
| --- | --- |
| Project name | Draftline |
| Elevator pitch | A Fearless Draft command center for pro League of Legends staffs: opponent tendencies, live board, and a Bo3/Bo5 champion budget. |
| Thumbnail (3:2) | `demo/draftline-thumbnail.png` (1200 × 800) |
| Gallery images (3:2) | `screenshots/gallery/01-draft-room.png`, `02-scout.png`, `03-series-plan.png`, `04-method.png` |
| Working project (website) | https://draftline-six-jet.vercel.app/ |
| Code repository | https://github.com/min1336/draftline (public, MIT, `LICENSE` at root) |
| Demo video (≤ 3 min, YouTube **public**) | `<VIDEO_URL>` — upload `demo/draftline-demo.mp4` (2:34) as **Public**; the rules require the video to be publicly visible, so unlisted is not enough |
| Category | Category 2 (LoL): Macro Scouting & Draft Management System |
| Text description | "What it does" + "How we built it" + "JetBrains tools used" above |
| Methodology write-up | "Methodology write-up" above, long version `docs/METHODOLOGY.md` (also in-app under **Method**) |
| Tooling explanation | "Tooling explanation" above + `docs/TOOLING.md` |
| Bonus prize: Best AI-Powered Workflow Story | `<BONUS_URL>` → public link to `docs/AI_SHOWCASE.md` (or the same text published on Dev.to / LinkedIn) |

## Judge testing notes

- The app opens on **Cloud9 Kia vs Team Liquid**. Change the opponent in the top bar to any
  of the 45 teams in the sample (T1, Gen.G, G2, Karmine Corp, …). For the widest dossier open
  **T1**; the Event / Patch / Window filters in the top bar recompute every rate on that smaller
  sample, and the confidence dots then show thin evidence instead of hiding it.
- Press **Browse** or type in the search field to draft. **Simulate their turn** plays the
  opponent's most likely move from their own data.
- **Replay → Real game…** loads a recorded draft from the feed; pick any entry.
- **Method** shows the model card and the rebuild commands.
- No login, no API key, no network calls after the first page load.
