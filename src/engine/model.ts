import type { Role, Side } from "../data/types";
import type { DatasetIndex } from "../data/dataset";
import { ROLE_ORDER } from "../data/dataset";
import type { DraftAction, DraftState } from "./draft";
import { rolesTaken } from "./draft";

export interface EdgeSnapshot {
  /** probability that our side wins, 0..1 */
  probability: number;
  /** percentage points gained or lost by the draft so far */
  draftEdge: number;
  /** probability with both drafts held equal */
  neutral: number;
  /** per pick, in pick order */
  steps: { action: DraftAction; probability: number; delta: number }[];
}

export function sigmoid(x: number): number {
  if (x >= 0) {
    const z = Math.exp(-x);
    return 1 / (1 + z);
  }
  const z = Math.exp(x);
  return z / (1 + z);
}

function draftStrength(idx: DatasetIndex, actions: DraftAction[], side: Side): number {
  let total = 0;
  for (const a of actions) {
    if (a.kind !== "pick" || a.side !== side) continue;
    total += idx.ds.champions[a.champ]?.strength ?? 0;
  }
  return total;
}

function probabilityOfBlueWin(idx: DatasetIndex, teamDiff: number, draftDiff: number): number {
  const { intercept, team, draft } = idx.ds.model.coefficients;
  return sigmoid(intercept + team * teamDiff + draft * draftDiff);
}

export function ourProbability(
  idx: DatasetIndex,
  state: DraftState,
  ourTeamId: string,
  oppTeamId: string,
  actions = state.actions,
): number {
  const ours = idx.teamById.get(ourTeamId)?.rating ?? 1500;
  const theirs = idx.teamById.get(oppTeamId)?.rating ?? 1500;
  const teamDiff = (ours - theirs) / 400;
  const sBlue = draftStrength(idx, actions, "blue");
  const sRed = draftStrength(idx, actions, "red");
  const pBlue = probabilityOfBlueWin(idx, state.ourSide === "blue" ? teamDiff : -teamDiff, sBlue - sRed);
  return state.ourSide === "blue" ? pBlue : 1 - pBlue;
}

export function edgeSnapshot(idx: DatasetIndex, state: DraftState, ourTeamId: string, oppTeamId: string): EdgeSnapshot {
  const ours = idx.teamById.get(ourTeamId)?.rating ?? 1500;
  const theirs = idx.teamById.get(oppTeamId)?.rating ?? 1500;
  const teamDiff = (ours - theirs) / 400;
  const pNeutralBlue = probabilityOfBlueWin(idx, state.ourSide === "blue" ? teamDiff : -teamDiff, 0);
  const neutral = state.ourSide === "blue" ? pNeutralBlue : 1 - pNeutralBlue;
  const steps: { action: DraftAction; probability: number; delta: number }[] = [];
  let previous = neutral;
  const played: DraftAction[] = [];
  for (const action of state.actions) {
    played.push(action);
    const p = ourProbability(idx, state, ourTeamId, oppTeamId, played);
    steps.push({ action, probability: p, delta: p - previous });
    previous = p;
  }
  const probability = ourProbability(idx, state, ourTeamId, oppTeamId);
  return { probability, neutral, draftEdge: (probability - neutral) * 100, steps };
}

/** Which role slots a side still needs filled. */
export function openRoles(state: DraftState, side: Side): Role[] {
  const taken = rolesTaken(state, side);
  return ROLE_ORDER.filter((r) => !taken.has(r));
}

/** Does this champion fit a role that is still open on that side? */
export function fitsOpenRole(idx: DatasetIndex, state: DraftState, side: Side, champ: number): boolean {
  const open = openRoles(state, side);
  if (open.length === 0) return false;
  const c = idx.ds.champions[champ];
  if (!c) return false;
  if (c.flex >= 0.25) return true;
  return open.includes(c.role as Role);
}

export function bestOpenRole(idx: DatasetIndex, state: DraftState, side: Side, champ: number): Role | null {
  const open = openRoles(state, side);
  if (!open.length) return null;
  const c = idx.ds.champions[champ];
  if (c && c.role !== "flex" && open.includes(c.role as Role)) return c.role as Role;
  return open[0];
}
