# Model card — Draftline draft edge

## Overview

| | |
| --- | --- |
| Model | Logistic regression, three parameters |
| Output | Probability that the blue side wins a game, given team ratings and the draft |
| Derived output | "Draft edge": the probability difference between the current draft and a neutral draft for the same match-up |
| Version | dataset build `2026-12-12`, coefficients `a=0.17604`, `b=2.74184`, `c=4.52198` |
| Owner | Draftline (Cloud9 × JetBrains hackathon submission) |
| Licence | MIT (code); model coefficients are aggregates derived from GRID data, published with permission to commit aggregate results |

## Intended use

- Pre-match preparation for a professional League of Legends coaching staff.
- Comparing two draft directions ("what if we take the Rell here?") inside the Draft Room.
- Communicating to players why a draft is strong or weak, separated from roster strength.

## Out of scope

- Betting, fantasy or any financial decision.
- Predicting a specific game's result. Accuracy is 62.7%, not 90%.
- Cross-region strength comparison. Elo is computed inside the sampled pool only.
- Judging players. The model has no player-level features.

## Inputs

| Feature | Definition | Source |
| --- | --- | --- |
| Team rating difference | `(eloBlue − eloRed) / 400`; chronological Elo, K = 24, start 1500 | 1,705 games in date order |
| Draft strength difference | `Σ S(champion) for blue − Σ S(champion) for red` | champion strengths from the same sample |
| Champion strength | `Σ(won − teamWinRate) / (games + 50)` per champion | team-adjusted, shrunk |

Champion strength deliberately excludes the picking team's own strength: a champion is credited
only for winning more than the team that picked it usually wins. Without this adjustment the
model reproduces "good teams pick good champions".

## Training and validation

- Data: 1,705 complete drafts, 2025-01-15 → 2026-10-13, 735 series, 47 events.
- Target: blue-side win (52.5% base rate).
- Validation: 5-fold cross validation, champion strengths refitted inside every fold.
- Fitting: gradient descent on log loss, light L2 (1e-3) on both slopes.

| Metric | Draftline | Baseline |
| --- | --- | --- |
| Accuracy | 0.6270 | 0.5249 |
| Log loss | 0.6444 | 0.6919 |
| Brier | 0.2257 | 0.2494 |
| N | 1,705 | 1,705 |

### Calibration (out of fold)

| Predicted | N | Observed blue win rate |
| --- | --- | --- |
| 0–10% | 18 | 16.7% |
| 10–20% | 86 | 23.3% |
| 20–30% | 143 | 28.0% |
| 30–40% | 235 | 41.3% |
| 40–50% | 282 | 47.9% |
| 50–60% | 310 | 51.3% |
| 60–70% | 274 | 64.2% |
| 70–80% | 195 | 69.7% |
| 80–90% | 137 | 78.1% |
| 90–100% | 25 | 88.0% |

Reading: the middle of the distribution is well calibrated; the tails are over-confident
(predictions above 80% win 78.1% of the time). The UI never shows more than one decimal and
pairs every probability with its neutral baseline, which is the number a coach should act on.

With both teams at the same rating and a neutral draft the model returns 54.4% for the blue
side, while the sample's observed blue win rate is 52.5%. The fitted intercept absorbs the
sample's residual imbalances (average rating gap −0.018 in Elo/400 units, average draft gap, side
selection), so the equal-team baseline is about two points above the raw frequency. It does not
change any ranking or the calibration above; it is noted here so the number is not over-read.

## Known limitations

1. **League coverage.** LCK, LEC, LCS, LTA North/South. No LPL, no minor leagues, no scrims.
2. **No player form.** A team that changed roster mid-split keeps one Elo rating.
3. **No champion interaction terms.** Synergy and lane matchups are not modelled; the additive
   form is intentional for interpretability and sample size.
4. **Ban phase not modelled.** Only picks enter the draft strength term.
5. **Small-sample tails.** A champion with 3 games has a strength shrunk by `1/(3+50)`; it can
   move the gauge by a few tenths of a point at most.
6. **Cross-region comparisons** inherit uncertainty because Elo never connects the pools.

## Ethical and fairness considerations

- The model does not rank players and has no demographic inputs.
- Champion names are Riot Games property; no artwork is used. The app carries the Riot
  disclaimer.
- The data licence forbids redistribution; only aggregates ship. The repository includes the
  extraction and build scripts so judges can reproduce the aggregates from the official source.

## Reproduction

```bash
python3 tools/extract_grid.py --data-dir ../stl-hackathon-2026-grid-starter --out work/games.jsonl
python3 tools/build_dataset.py --games work/games.jsonl \
    --meta ../stl-hackathon-2026-grid-starter/meta --out public/data/dataset.json
```

The build prints the coefficients, the five fold scores, the baseline and the calibration table.
The cross-validation shuffle is seeded (`random.Random(7)`) so the numbers above are stable.
