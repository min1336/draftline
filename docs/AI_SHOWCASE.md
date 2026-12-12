# AI-powered workflow story (bonus prize)

*Best AI-Powered Workflow Story — a short case study. This is the text to publish as a Dev.to
post, a LinkedIn post or a `docs/AI_SHOWCASE.md` link in the submission.*

## The short version

Draftline was built in an AI-first loop: a human set the scope and the quality bar, an AI coding
agent implemented the pipeline, the engine, the tests and the UI, and every claim the product
makes was checked against the real data set before it reached the screen. The agent did not
produce a demo; it produced a repository with 36 unit tests, 9 browser tests and a model card
that reports its own failures.

## What made the loop fast

**1. Data before design.** The first hour went into the official GRID feeds: streaming 745
compressed event files, extracting 1,705 complete drafts, and printing an acceptance tally.
Having a validated data set before writing a line of UI meant every later decision ("does a
champion have a role?", "did this game really use the blue-first order?") could be answered by a
query instead of an assumption.

**2. Tests as the specification.** The draft rules were written as pure functions and tested
before the board existed: 20 steps, ten bans, ten picks, five per side, Fearless carry between
games, role assignment that refuses a second champion in a filled slot. The strongest test in
the suite replays 40 recorded drafts and asserts that every ban, pick and side is reproduced
exactly. When the UI was added, the question was never "does it look right" but "does it match
the data".

**3. The agent as a red team.** The most valuable moments were the argumentative ones. Three
examples that changed the product:

- **A silent bug in a rate.** Presence was computed by destructuring the wrong element of a
  `[champion, side]` pair, so the app showed "Presence 509%". The first insight card looked
  plausible, which is exactly why a numeric invariant in a unit test (`0 ≤ presence ≤ 1`) matters
  more than a screenshot.
- **Flex picks broke the board.** A champion with two roles could be suggested for an open slot
  and then rejected when applied, stalling a draft at step 19. The fix was a rule, not a patch:
  a champion carries a role *and* a flex share, and the engine decides placement from both.
- **A model that lied.** The first win-probability model reached 60% accuracy by encoding the
  label in a feature; the second reached 60% by leaking outcome data through champion strength.
  Refitting strength inside each fold brought the honest number to 62.7% with Elo — and that is
  the number in the app and the model card.

**4. Boring, repeatable checks.** `npm run verify` (typecheck → unit tests → build) and
`npm run e2e` (production build in a real Chromium against a real server) ran after every
meaningful change. The agent wrote the browser tests as user journeys: type a champion, press
Enter, undo, simulate the opponent, finish a draft, start game 2, replay a real game, switch the
opponent, switch Bo3/Bo5, check a phone screen for horizontal overflow.

## Where the human stayed in the loop

- Scope: which category, which three questions, what "done" means.
- Judgement: what the product should never claim (no betting, no player ranking, no fake
  coordinates), and where the honesty line sits for an inferred role or a 62.7% model.
- The final blocking: the submission is a person's act — the repo goes public, the video is
  recorded, the form is submitted under their name.

## The JetBrains side

The repository ships the WebStorm project (`.idea/` with run configurations, inspections, code
style, a champion dictionary) and `.junie/guidelines.md`. The guideline file is the same
contract the agent worked under, written for Junie: the commands, the purity rule for
`src/engine`, "every rate needs its sample", "never commit GRID data", "no Riot artwork".
Pointing Junie at this repository reproduces the loop inside the IDE — it can read the rules,
follow the architecture, run the tests, and propose changes that fit.

## What I would tell another builder

1. Get the data validated first; a demo built on an unchecked sample collapses in review.
2. Write the rules as pure functions and test them against the data, not against your memory.
3. Make the model card part of the product; judges and coaches both calibrate on honesty.
4. Let the agent argue with you. The best fixes came from an adversarial pass, not a happy path.
