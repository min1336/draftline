# JetBrains Junie guidelines — Draftline

These rules describe how the project is built and what an AI coding agent may change.

## What this is

Draftline is a Fearless Draft command centre for professional League of Legends coaching
staffs. It is a static Vite + React + TypeScript app that ships one aggregate dataset
(`public/data/dataset.json`) built from the official GRID match feeds.

## Commands

| Task | Command |
| --- | --- |
| dev server | `npm run dev` (http://127.0.0.1:5173) |
| typecheck + unit tests + build | `npm run verify` |
| unit tests | `npm test` |
| browser tests | `npm run e2e` (builds first) |
| rebuild the dataset | `python3 tools/build_dataset.py --games work/games.jsonl --meta ../stl-hackathon-2026-grid-starter/meta --out public/data/dataset.json` |

## Hard rules

1. **Never commit GRID data.** The feeds (`*.jsonl.zst`), `work/games.jsonl`, and the
   hackathon data repository must stay outside the repository. `public/data/dataset.json`
   contains aggregates only and is the one data file that is committed.
2. **Engine code is pure.** Everything under `src/engine/` and `src/data/` must stay free of
   DOM, React and network access so it can be unit tested and reasoned about in isolation.
3. **Every number needs a sample.** Any UI that shows a rate or a tendency must show the
   count it rests on (for example `39/109`) and mark thin samples.
4. **Roles are inferred, not official.** Flex champions are marked; never assume a champion
   has a single role when `flex >= 0.25`.
5. **No Riot artwork.** Champion names are text only. Do not add portraits, splashes or any
   other Riot asset.

## Code style

- TypeScript strict; no `any`, no non-null assertions unless the invariant is proven locally.
- Two-space indent, double quotes, trailing commas, semicolons.
- Components are presentational: data flows in through props, decisions live in `src/engine`.
- CSS lives in `src/styles.css`; use the existing tokens (`--cyan`, `--line`, `--panel`, …)
  rather than new colours.

## Testing expectations

- A new engine rule needs a unit test in `src/test/`.
- A new interaction needs a Playwright case in `e2e/draftline.spec.ts` with a `data-testid`.
- `npm run verify` must pass before a change is considered done.
