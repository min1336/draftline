# Red-team review — Draftline

An adversarial pass before submission: judge hat on, looking for reasons to reject, distrust or
misread the entry. Every finding below was reproduced, fixed where it was ours to fix, and
re-tested. Severity is about the damage at judging time.

## Summary

| # | Severity | Finding | Status |
| --- | --- | --- | --- |
| 1 | Critical | Presence rate computed from the wrong tuple element → "Presence 509%" in the UI | Fixed, covered by tests |
| 2 | Critical | Win-probability model leaked the label and then outcome data → fake 100% / 60% accuracy | Fixed, refitted, documented |
| 3 | High | Flex champion could be suggested, then rejected on apply → draft stalled at step 19 | Fixed, covered by E2E |
| 4 | High | Games with a remake carried several drafts; 50 games were dropped, and a mixed draft could pass validation | Fixed: keep the last complete draft; 38 games recovered; independent verifier added |
| 5 | High | A saved draft could be restored against a different dataset build and show wrong champions | Fixed with a dataset stamp + shape check |
| 6 | Medium | Role rows were clickable `<div>`s — unusable by keyboard, invisible to a11y tree | Fixed: real buttons with labels |
| 7 | Medium | Any runtime error blanked the page | Fixed: error boundary with a reload path |
| 8 | Medium | Filters could empty the sample and leave silent blank tables | Fixed: explicit empty states |
| 9 | Medium | Our-team select could be set equal to the opponent, leaving an invalid select state | Fixed: selects can no longer collide, draft resets on team change |
| 10 | Low | Final-read deltas were printed in probability units (−0.1) instead of points | Fixed |
| 11 | Low | "Fearless exposure" insight summed champions across the sample ("215 champions in game 1") | Replaced with a per-champion opener insight that is literally true |
| 12 | Low | Print view had cyan labels on white paper — unreadable dossier | Fixed print stylesheet; dossier re-rendered to 2-page A4 PDF |
| 13 | Low | Mobile header overflowed and the tab bar was clipped | Fixed; E2E asserts zero horizontal overflow at 390 px |
| 14 | Low | Low-contrast dim text (3.7:1) | Raised to 4.8:1 |
| 15 | Info | Ban phase order is not always recoverable from the feed | Documented in-product; replay uses one queue per side |

---

## 1. Presence 509% (critical)

**Reproduce (old build):** open the Draft Room; the second reason on a ban suggestion read
"Presence 509% across 1,668 games".

**Cause:** `indexDataset` iterated `for (const [, ci] of g.bn)` over `[champion, side]` tuples,
so the *side* (0/1) was used as the champion index. Every ban was credited to champion 0 or 1.

**Why it nearly escaped:** the suggestion list still looked plausible — a wrong rate on the right
kind of champion. A screenshot review would not have caught it.

**Fix:** destructure the champion index (`const [ci]`), and assert the invariant in tests
(`presenceRate ≤ 1`). Presence is now computed per champion and shown with its denominator.

## 2. A model that lied twice (critical)

**First version** scored 100% cross-validated accuracy: the "side" feature was encoded from the
label itself. **Second version** scored 60% by computing champion strength over the whole sample,
including the fold being evaluated — leakage dressed as skill.

**Fix:** champion strength is team-adjusted (win surplus relative to the picking team's win rate)
and refitted inside every fold; probability is `σ(a + b·Δelo/400 + c·Δstrength)` with
`a=0.17604, b=2.74184, c=4.52198`. Honest numbers: 62.7% accuracy, log loss 0.644, Brier 0.226
against a 52.5% / 0.692 / 0.249 baseline. The model card reports the calibration table, including
the over-confident tails.

**Residual risk:** the model is still a draft-only signal; a judge who expects player form to
dominate will find it does. The gauge shows the neutral baseline next to the probability so the
draft's share is explicit.

## 3. Flex picks stalled the board (high)

**Reproduce (old build):** autoplay a draft until the last red pick. A flex champion (Sett, Poppy)
was ranked first because it fits an open role, but `applyAction` placed it by its *primary* role,
which was taken, and returned the state unchanged. Result: the draft froze one step from the end.

**Fix:** a champion now carries `{role, flex}`; placement prefers the requested role, then the
champion's own role, then any open slot only for flex champions, and otherwise refuses the action
with a visible notice. The suggestion ranking and the engine share the same rule. E2E completes a
full draft and asserts five distinct roles per side.

## 4. Remade games and mixed drafts (high)

**Reproduce:** series `2911107` and `2825077` in the raw feeds carry two or three complete drafts
for one game (a remake). The first extractor rejected 50 such games outright and could, in
principle, concatenate the bans of one draft with the picks of another if the champions did not
collide.

**Fix:** `last_draft()` keeps the trailing ten bans and ten picks — the draft that was played.
1,668 → 1,705 games; rejected-for-size dropped from 50 to 12. `tools/verify_against_feed.py`
re-parses 24 random series with an independent implementation (draft events attributed by the
start boundary, remakes resolved the same way) and compares bans, picks and sides: **0
mismatches**.

## 5. Stale saved draft (high)

The draft persists to `localStorage`. After a dataset rebuild, champion indices shift and a saved
draft could show the wrong champions — a silent, embarrassing failure for a judge who reloads
mid-draft.

**Fix:** the save carries a version and the dataset's build date; anything else is discarded. A
corrupt/shape-invalid save is rejected too. Verified by injecting a save with `dataset: 1999-01-01`
and a champion index of 9999 — the board loads empty, no crash.

## 6–9. Interaction and robustness (medium)

- Role rows are `<button>` elements with `aria-label` (`"top slot: Jax"` / `"mid slot: open"`), so
  the board is reachable by keyboard and readable by a screen reader. The champion modal has
  `role="dialog" aria-modal="true"` and closes on Escape.
- `ErrorBoundary` catches a render crash and offers a reload instead of a white page.
- Empty filters (for example LEC Winter 2025 while scouting Cloud9) now say so in Scout and in
  Series Plan instead of showing empty tables; the Draft Room keeps working and the projected
  opponent pick is labelled as a meta-only fallback.
- The team selects cannot point at the same team; changing our team resets the board rather than
  mixing two team contexts.

## 10–14. Presentation (low)

- Final-read deltas are percentage points (`+6.3 pts`), not probability fractions.
- The Fearless insight is now literally true: "Rumble: 12 game-1 picks, 1 in game 3 — Fearless
  removes it from game 2 onwards" instead of summing champions across the whole sample.
- The print stylesheet forces dark ink for kickers, section titles and table heads; the dossier is
  a readable two-page A4 PDF (`screenshots/dossier.pdf`).
- Mobile at 390 px: zero horizontal overflow (asserted), tab bar scrolls, filters collapse into a
  two-column grid.
- `--dim` was 3.7:1 against the panel colour; raised to 4.8:1.

## 15. What we deliberately did not claim

- **No VALORANT category.** Category 1 requires map coordinates that GRID does not provide for
  landing spots; inventing them would have looked impressive and been fiction.
- **No Riot artwork.** Champion names only, no portraits or icons; the Riot disclaimer is in the
  footer, the README and the submission.
- **No "one-page dossier" claim.** It prints to two A4 pages; the docs say "print-ready".
- **No claim of a JetBrains feature that is not in the repo.** The `.idea` project, run
  configurations and `.junie/guidelines.md` exist; the submission text is checked against
  `RUNBOOK.ko.md` step 2 so the tooling paragraph describes the entrant's real session.

## Data-licence audit

| Check | Result |
| --- | --- |
| `git ls-files` for `*.zst`, `*.jsonl`, parquet/sqlite/duckdb, data repo | none |
| Raw feeds inside the repository | none; scripts read `../stl-hackathon-2026-grid-starter` |
| Deployed site payload | `index.html`, JS, CSS, `data/dataset.json` (aggregates only) |
| Third-party notices | GRID licence, Riot trademark notice, dependency licences |

## Residual risks a judge may still raise

1. **Cross-region ratings.** LCK and LEC never meet in the sample, so Elo cannot compare them.
   Stated in the app and the model card; the gauge keeps team rating and draft edge separate.
2. **Ban phase.** Not recoverable in every feed; the product does not use phase in any claim.
3. **Roster churn.** Player pools merge 2025 and 2026 rosters; the player cards show every player
   in the filtered sample, which is honest but can read as "two mid laners".
4. **Data coverage.** No LPL, no scrims, no minor leagues. The sample is named in the header and
   in the docs.
5. **Equal-rating baseline.** With identical ratings and a neutral draft the model says 54.4% for
   blue against a 52.5% observed blue win rate; the intercept absorbs the sample's residual
   imbalances. Documented in the model card; it shifts no ranking and does not affect the
   out-of-fold calibration.
