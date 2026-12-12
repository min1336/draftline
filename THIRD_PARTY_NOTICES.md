# Third-party notices

## GRID match data — not included

Draftline is built on the official GRID League of Legends feeds published for the
Cloud9 × JetBrains "Sky's The Limit Hackathon 2026":

- Repository: https://github.com/cloud9esports/stl-hackathon-2026-grid-starter
- Licence: proprietary, licensed **only** for building a hackathon project during the
  hackathon. No redistribution, no commercial use.

The feeds themselves are **not** part of this repository. `public/data/dataset.json`
contains aggregates only — counts, win rates, Elo ratings, inferred role labels and
model coefficients — which the data licence permits us to publish ("your code, charts,
screenshots and aggregate results are fine to commit"). The scripts under `tools/`
read the feeds from a directory outside the repository.

To rebuild the dataset you need your own copy of the data, obtained the same way every
entrant does (the starter repository above).

## Riot Games

Draftline is a coaching aid for professional League of Legends staffs. It is not
endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone
officially involved in producing or managing Riot Games properties. Riot Games and all
associated properties are trademarks or registered trademarks of Riot Games, Inc.

The app uses champion **names** as text to identify draft picks, which is necessary for a
draft tool, and no Riot artwork, splash art, icons, audio or other assets. Champion icons
are rendered as typographic tiles.

## Open-source dependencies

| Package | Licence |
| --- | --- |
| React, React DOM | MIT |
| Vite, @vitejs/plugin-react | MIT |
| TypeScript | Apache-2.0 |
| Vitest | MIT |
| Playwright | Apache-2.0 |

No dependency is bundled in a modified form. Run `npm ls --all` for the full tree.

## Fonts

The UI uses the operating system UI stack and a monospace stack; no web font is embedded.
