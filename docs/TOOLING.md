# JetBrains tooling

Draftline is a WebStorm project, not a folder of files. This document lists exactly what is
configured, how to run it, and what to say in the submission.

## Opening the project

1. **WebStorm → Open** → the repository root (`contests/cloud9-jetbrains-2026`).
2. Let WebStorm index `node_modules`; the TypeScript service picks up `tsconfig.json` with
   `strict: true`.
3. Use the **Run** widget — five configurations are pre-registered (see below).

## What is committed in `.idea/`

| File | Purpose |
| --- | --- |
| `draftline.iml`, `modules.xml` | module with `dist/`, `node_modules/`, `work/`, `test-results/` excluded from search and indexing |
| `misc.xml` | project root / language level |
| `jsLibraryMappings.xml` | `node_modules` as the JavaScript library root |
| `vcs.xml` | Git root mapping |
| `codeStyles/Project.xml` + `codeStyleConfig.xml` | two-space indent, double quotes, semicolons, sorted imports — the style the code is written in |
| `inspectionProfiles/Project_Default.xml` | TypeScript unresolved-symbol and type checks as errors, ESLint and CSS/JSON checks as warnings |
| `dictionaries/draftline.xml` | champion and player names, so the spell checker does not flag `K'Sante`, `Sejuani`, `Blaber` |
| `runConfigurations/*.xml` | five run configurations, below |
| `.gitignore` | keeps `workspace.xml` and other per-user state out of git |

## Run configurations

| Name | Runs | Use |
| --- | --- | --- |
| **Draftline · dev server** | `npm run dev` | live editing at `http://127.0.0.1:5173` |
| **Draftline · unit tests** | `npm test` | 36 Vitest tests over the engine and the data set |
| **Draftline · browser tests** | `npm run e2e` | builds, then 9 Playwright tests against the production build |
| **Draftline · typecheck + build** | `npm run verify` | the gate: `tsc -b`, tests, `vite build` |
| **Dataset · rebuild** | `python3 tools/build_dataset.py …` | regenerate `public/data/dataset.json` from the GRID feeds |

The dev server configuration binds to `127.0.0.1` (see `vite.config.ts`), which keeps the
WebStorm built-in browser preview and the Playwright runner on the same origin.

## Junie

`.junie/guidelines.md` is written for an AI coding agent working in this repository. It states
the project commands, the hard rules (never commit GRID data, keep `src/engine` pure, every rate
needs its sample, no Riot artwork), the code style, and the testing expectations (an engine rule
needs a unit test; an interaction needs a Playwright case with a `data-testid`).

A typical Junie task that the guidelines are designed to make safe:

> "Add a champion-pool filter to the Scout view, keep the engine pure, add a unit test for the
> filter and a Playwright case for the control."

Junie can read the guidelines, follow the same architecture rules a human contributor would, and
run `npm run verify` before proposing the change.

## Inspections worth keeping on

- **TypeScript → Unresolved reference / Validate types** as errors: the project builds with
  `tsc -b` in CI, so the IDE should agree.
- **CSS → Unknown property** as a warning, with custom properties enabled: the design system is
  built on `--cyan`, `--line`, `--panel` tokens.
- **Spelling** with the project dictionary: champion names are the main source of false
  positives.

## Honest note for the submission

This repository is fully configured for WebStorm and Junie, and every claim in
`SUBMISSION.md` corresponds to a file in the repository. Before submitting, open the project in
WebStorm, run **Draftline · dev server** and **Draftline · verify** once, and — if you want the
Junie sentence to describe your own work — give Junie one small task (for example: "review
`src/engine/recommend.ts` against `.junie/guidelines.md` and propose one improvement"). Then the
tooling paragraph describes your session, not just the setup.
