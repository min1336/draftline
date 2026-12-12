# Methodology

This is the long version of the write-up that appears in the app under **Method**. It explains
what Draftline measures, how each number is produced, and where it stops being trustworthy.

## 1. The question

A professional League of Legends draft is a 20-step decision process under a rule that changed
in 2025: **Fearless**. In a best-of series, any champion a team has already picked in an earlier
game is unavailable in later games. A staff therefore manages a finite pool per role across up
to five games, against an opponent whose ban priorities are themselves a resource.

Three decisions follow, and Draftline is built around them:

1. **What will they ban, and what will they take first?** → *Scout*
2. **What should we do on the clock, right now?** → *Draft Room*
3. **Does our pool survive game five?** → *Series Plan*

Everything else — the model, the role solver, the UI — exists to answer those three without
asking the coach to trust a black box.

## 2. Data

**Source.** The official GRID feeds published for the Cloud9 × JetBrains hackathon: 745 LoL
series as JSON Lines event streams (`.jsonl.zst`), each containing every draft event, the game
clock, structures, kills and objectives. Plus the `meta/` tables (characters, teams, players,
rosters, tournaments, games).

**Extraction.** `tools/extract_grid.py` streams each feed and keeps only what a draft tool
needs: series metadata, teams and players, patch, game number, the ten bans and ten picks in
feed order, the winning side and the game length.

**Acceptance rules.** A game is kept only if

- the series carries a tournament and a format,
- both teams have names,
- there are exactly ten bans and ten picks, each with ten distinct champions,
- the pick sequence matches the professional order `B R R B B R | R B B R` (blue-first) or its
  mirror `R B B R R B | B R R B` (red-first), and
- a winner is present.

The extractor prints the rejection tally rather than silently dropping rows. The shipped build
parsed 745 feeds; 1,705 games passed. Rejections were 50 incomplete drafts (feed starts mid
series) and 17 series without tournament metadata.

**Normalisation.** Sponsor and rebrand aliases collapse to one identity: *Team Liquid Honda /
Alienware → Team Liquid*, *KIWOOM DRX → DRX*, *HANJIN BRION → BRION*, *MAD Lions KOI → Movistar
KOI*, *Isurus Estral → Isurus*, *Fluxo W7M → Fluxo*. 55 raw names become 45 teams.

**What survives to the browser.** Aggregates only: per game the champion indices, sides,
winner, patch and date; per player the champion pool; per team the Elo rating. No raw feed,
no timestamped event stream, no GRID file is committed.

**Fearless verification.** For all 560 series with more than one game, no champion picked in an
earlier game of the series reappears later: 560/560. This is a property of the data, not an
assumption, and it is what lets the board carry a Fearless pool between games.

## 3. Roles without a role column

The feed identifies the player who picked a champion (via the roster table) but never states
their role. Two facts make the column recoverable:

1. Every professional line-up contains exactly one champion per role.
2. A player's role is stable across the sample; their champion pool gives it away.

**Step 1 — anchor players.** A curated list of champions that pro play only uses in one role
(Ornn, Sejuani, Azir, Jinx, Nautilus, …) labels each player by a majority vote of their picks.
265 of 285 players get a label.

**Step 2 — solve the table.** With labelled players as the starting point, the champion→role
table and the per-line-up assignments are estimated jointly by alternating:

- **E-step:** for each of the 3,410 line-ups, choose the permutation of the five roles that
  maximises the sum of the current champion-role scores (5! = 120 permutations per line-up),
- **M-step:** re-estimate the champion-role scores from those assignments, with the anchor and
  fallback tables as a prior.

After twelve rounds the table is stable. 2,955 of 3,410 line-ups (86.7%) admit a perfect
five-role assignment using the resulting table; the remaining 13.6% are genuine flex drafts,
where a champion legitimately occupies two roles in different games. Champions whose assignment
share is below 75% are marked `flex` (33 of 156) and may take any open slot in the UI.

The solver is deliberately not a hand-written table: a new patch with a new champion is handled
by re-running it, and the UI can show how confident the assignment is (`flex` percentage).

## 4. Scouting metrics

All scouting numbers are computed in the browser from the filtered game set (event, patch,
date window), so a coach can narrow to "this split, these three patches" and every rate moves
with the filter.

| Metric | Definition | Shown as |
| --- | --- | --- |
| Pick rate | picks of champion ÷ team games | `13/109 · 12%` |
| Ban rate | bans by team ÷ team games | `39/109 · 36%` |
| Presence | (picks + bans) ÷ games in the sample | `68% across 1,705 games` |
| First-pick share | first picks of champion ÷ team games | `11 first picks in 109 games` |
| Record on champion | wins − losses when picked | `12-6` |
| Pool share | player games on champion ÷ player games | `Zven plays it in 5% of his picks (5 games)` |
| Fearless drain | distinct champions used per game number | `spent before G3` |

**Insight generation.** The attack plan is not a language model. Each insight is a rule over the
profile — top ban, top first pick, side skew, narrowest player pool, Fearless drain, most-feared
champion, and an "uncovered threat" check against our own ban history. Each rule emits a
sentence, the evidence string and a confidence level by sample size (12+ strong, 5–11 medium,
under 5 thin). A rule with nothing to say stays silent instead of padding the report.

## 5. Suggestions

Each candidate champion is scored for the side on the clock. Weights shift between the first
pick phase and the second, because an early pick is about denying the opponent's plan and a late
pick is about what our players actually play.

**Our pick (phase 1 / phase 2)**

```
0.38 / 0.22 · contest      opponent's pick rate, plus half their ban rate on it
0.24 / 0.40 · pool         the role player's share of picks on that champion
0.16        · meta         presence across the whole sample
0.22        · strength     team-adjusted champion strength (signed)
+0.04 if flex
```

**Our ban**

```
0.50 · their pick rate       what they actually take
0.20 · presence              meta cost of leaving it up
0.14 · their first-pick use  how much it distorts their opening
−0.22 · our own pool share   do not ban what we want
0.10 · champion strength     signed
```

Every suggestion carries up to four reasons with denominators, plus the model's swing if it is
material. The same function produces the **projected opponent pick** when it is their turn, using
their profile instead of ours, which is what powers "Simulate their turn".

## 6. The model

Win probability is a three-parameter logistic model:

```
P(blue wins) = σ( a + b · (eloBlue − eloRed)/400 + c · (S_blue − S_red) )

a = 0.17604     b = 2.74184     c = 4.52198
```

- **Elo** is chronological over the sample (K = 24, start 1500), updated after every game.
- **Champion strength** for champion *i*:

  ```
  S_i = Σ (won − teamWinRate) / (games_i + 50)
  ```

  i.e. a champion's win surplus *relative to the team that picked it*. This is the important
  detail: raw champion win rates mostly measure which team picked the champion. Subtracting the
  picking team's own win rate removes roster quality, and the shrinkage constant (50) keeps a
  3-game champion from dominating.
- Strength is refitted **inside each cross-validation fold**; the shipped coefficients are
  fitted on all games.

**What the gauge shows.** `probability` is the model's probability for our side;
`neutral` is the same match-up with the draft difference set to zero; the difference is the
**draft edge** in percentage points. This decomposition is the point: a staff can see that a
draft gained +4 points even if the roster is the underdog, or that a good draft only halved a
bad match-up.

**Validation.** Five-fold cross validation, out of fold:

| | Draftline | Baseline (most common side) |
| --- | --- | --- |
| Accuracy | 0.6270 | 0.5249 |
| Log loss | 0.6444 | 0.6919 |
| Brier | 0.2257 | 0.2494 |

Calibration by predicted bucket (out of fold) is monotone, with mild over-confidence at the
extremes (70–80% bucket observed 70.2%; 80–90% observed 72.7%). The full table is in the app
and in `docs/MODEL_CARD.md`.

## 7. Series plan

For each role the planner takes the player's pool ordered by games played. Game by game it:

1. spends the opponent's most frequent ban inside that pool (if their ban rate on it exceeds
   3% of their games),
2. picks our most-played champion still available,
3. removes both from the pool for the rest of the series (Fearless).

It reports remaining depth per game and warns when a role runs dry before the final game. The
simulation is deliberately pessimistic: it assumes the opponent bans optimally inside our pool,
which is the case a staff should prepare for.

## 8. Known failure modes

- **Cross-region match-ups.** Elo is only comparable inside the sampled pool; LCK and LEC never
  play each other in this data set. The model card says so in the app.
- **Ban phase ambiguity.** The feed emits bans in pairs; the phase of a ban cannot always be
  recovered. Replay consumes one queue per side instead of pretending to know the phase.
- **Roster churn.** A team's 2025 and 2026 rosters are different teams for scouting purposes;
  the player pool cards show every player in the filtered sample, including departed ones.
- **Patch drift.** Filtering by patch is available, but subsets get thin quickly; the UI marks
  confidence rather than hiding it.
- **Draft is not destiny.** The model is a coaching signal with 62.7% accuracy, not a
  prediction engine. Champion-level matchups, player form and execution are outside it.

## 9. Map to the judging criteria

| Criterion | Where to look |
| --- | --- |
| Technological implementation | `tools/extract_grid.py` (streaming extraction + validation), `tools/build_dataset.py` (EM role solver, model fit with fold-internal strength), `src/engine/*` (pure rules), 36 unit tests, 9 Playwright tests |
| Design | One surface, four views, keyboard-first board, evidence on every claim, print-ready dossier |
| Potential impact | The three pre-match questions answered from the staff's own data, with sample sizes; a Bo5 budget that no spreadsheet does |
| Quality of the idea | Fearless pool as a first-class object; role inference from line-ups; draft-vs-team decomposition of win probability |
| Presentation | In-app Method tab, 3-minute demo script, screenshots, this document |
