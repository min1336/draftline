import { readFileSync } from "node:fs";
import type { Dataset } from "../data/types";
import { indexDataset, type DatasetIndex } from "../data/dataset";
import { applyAction, canPlay, currentStep, pickRole, type DraftState } from "../engine/draft";

let cached: { ds: Dataset; idx: DatasetIndex } | null = null;

export function loadFixture() {
  if (!cached) {
    const ds = JSON.parse(readFileSync("public/data/dataset.json", "utf8")) as Dataset;
    cached = { ds, idx: indexDataset(ds) };
  }
  return cached;
}

export function teamByName(name: string) {
  const { ds } = loadFixture();
  const team = ds.teams.find((t) => t.name === name);
  if (!team) throw new Error(`no team ${name}`);
  return team;
}

export function champ(name: string) {
  const { ds } = loadFixture();
  const index = ds.champions.findIndex((c) => c.name === name);
  if (index < 0) throw new Error(`no champion ${name}`);
  return index;
}

/** Lowest-index champion that can legally fill the current step. */
export function firstLegal(idx: DatasetIndex, state: DraftState): number {
  const step = currentStep(state);
  if (!step) return -1;
  for (let i = 0; i < idx.ds.champions.length; i += 1) {
    if (!canPlay(state, i)) continue;
    if (step.kind === "ban") return i;
    if (pickRole(state, step.side, idx.ds.champions[i])) return i;
  }
  return -1;
}

/** Fill the whole draft with the first legal champion at every step. */
export function autoplay(idx: DatasetIndex, start: DraftState, maxSteps = 20): DraftState {
  let state = start;
  for (let i = 0; i < maxSteps; i += 1) {
    const step = currentStep(state);
    if (!step) break;
    const c = firstLegal(idx, state);
    if (c < 0) break;
    const next = applyAction(state, c, idx.ds.champions[c]);
    if (next === state) break;
    state = next;
  }
  return state;
}
