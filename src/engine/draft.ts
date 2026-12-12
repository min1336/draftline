import type { Game, Role, Side, StepKind, Template } from "../data/types";

export interface ChampionRoleInfo {
  role: Role | "flex";
  flex?: number;
}
import { ROLE_ORDER } from "../data/dataset";

export interface DraftStep {
  index: number;
  kind: StepKind;
  side: Side;
  phase: 1 | 2;
}

export interface DraftAction {
  step: number;
  kind: StepKind;
  side: Side;
  champ: number;
  /** role slot for picks */
  role?: Role;
}

export interface DraftState {
  template: Template;
  ourSide: Side;
  gameNumber: number;
  actions: DraftAction[];
  /** champions spent in earlier games of the series (Fearless) */
  fearless: number[];
}

const BAN_PHASE_1: Side[] = ["blue", "red", "blue", "red", "blue", "red"];
const PICK_PHASE_1: Side[] = ["blue", "red", "red", "blue", "blue", "red"];
const BAN_PHASE_2: Side[] = ["red", "blue", "red", "blue"];
const PICK_PHASE_2: Side[] = ["red", "blue", "blue", "red"];

function mirror(sides: Side[]): Side[] {
  return sides.map((s) => (s === "blue" ? "red" : "blue"));
}

const CACHE = new Map<Template, DraftStep[]>();

/**
 * Professional draft order. 2025 events run blue-first (data: 1,271/1,271 games);
 * 2026 events can run red-first because the side that wins the side-selection gets
 * the first pick (data: 239/433 games). Both orders are mirrored copies.
 */
export function draftSteps(template: Template): DraftStep[] {
  const cached = CACHE.get(template);
  if (cached) return cached;
  const bans1 = template === "blue-first" ? BAN_PHASE_1 : mirror(BAN_PHASE_1);
  const picks1 = template === "blue-first" ? PICK_PHASE_1 : mirror(PICK_PHASE_1);
  const bans2 = template === "blue-first" ? BAN_PHASE_2 : mirror(BAN_PHASE_2);
  const picks2 = template === "blue-first" ? PICK_PHASE_2 : mirror(PICK_PHASE_2);
  let index = 0;
  const steps: DraftStep[] = [];
  for (const side of bans1) steps.push({ index: index++, kind: "ban", side, phase: 1 });
  for (const side of picks1) steps.push({ index: index++, kind: "pick", side, phase: 1 });
  for (const side of bans2) steps.push({ index: index++, kind: "ban", side, phase: 2 });
  for (const side of picks2) steps.push({ index: index++, kind: "pick", side, phase: 2 });
  CACHE.set(template, steps);
  return steps;
}

export function newDraft(template: Template = "blue-first", ourSide: Side = "blue"): DraftState {
  return { template, ourSide, gameNumber: 1, actions: [], fearless: [] };
}

export function currentStep(state: DraftState): DraftStep | null {
  const steps = draftSteps(state.template);
  return steps[state.actions.length] ?? null;
}

export function isComplete(state: DraftState): boolean {
  return state.actions.length >= draftSteps(state.template).length;
}

export function spentChampions(state: DraftState): Set<number> {
  const spent = new Set<number>(state.fearless);
  for (const a of state.actions) spent.add(a.champ);
  return spent;
}

export function canPlay(state: DraftState, champ: number): boolean {
  if (isComplete(state)) return false;
  return !spentChampions(state).has(champ);
}

export function rolesTaken(state: DraftState, side: Side): Map<Role, number> {
  const taken = new Map<Role, number>();
  for (const a of state.actions) {
    if (a.kind === "pick" && a.side === side && a.role) taken.set(a.role, a.champ);
  }
  return taken;
}

function freeRoles(state: DraftState, side: Side): Role[] {
  const taken = rolesTaken(state, side);
  return ROLE_ORDER.filter((r) => !taken.has(r));
}

/**
 * The open role a champion should occupy. A champion with a single role may only
 * take that role; a flex champion may take any open slot.
 */
export function pickRole(
  state: DraftState,
  side: Side,
  champion?: ChampionRoleInfo,
  preferred?: Role,
): Role | undefined {
  const taken = rolesTaken(state, side);
  const open = freeRoles(state, side);
  if (preferred && !taken.has(preferred)) return preferred;
  if (!champion) return open[0];
  const flexible = champion.role === "flex" || (champion.flex ?? 0) >= 0.25;
  if (champion.role !== "flex" && open.includes(champion.role)) return champion.role;
  if (flexible) return open[0];
  return undefined;
}

export function applyAction(
  state: DraftState,
  champ: number,
  champion?: ChampionRoleInfo,
  preferredRole?: Role,
): DraftState {
  const step = currentStep(state);
  if (!step) return state;
  if (!canPlay(state, champ)) return state;
  const action: DraftAction = { step: step.index, kind: step.kind, side: step.side, champ };
  if (step.kind === "pick") {
    const role = pickRole(state, step.side, champion, preferredRole);
    if (!role) return state;
    action.role = role;
  }
  return { ...state, actions: [...state.actions, action] };
}

export function undo(state: DraftState): DraftState {
  if (state.actions.length === 0) return state;
  return { ...state, actions: state.actions.slice(0, -1) };
}

export function resetDraft(state: DraftState): DraftState {
  return { ...state, actions: [] };
}

/** Move a picked champion to another role slot, swapping with whoever is there. */
export function reassignRole(state: DraftState, actionIndex: number, role: Role): DraftState {
  const actions = state.actions.slice();
  const target = actions[actionIndex];
  if (!target || target.kind !== "pick" || !target.role) return state;
  const otherIndex = actions.findIndex(
    (a) => a.kind === "pick" && a.side === target.side && a.role === role,
  );
  if (otherIndex === actionIndex) return state;
  const previous = target.role;
  actions[actionIndex] = { ...target, role };
  if (otherIndex >= 0) actions[otherIndex] = { ...actions[otherIndex], role: previous };
  return { ...state, actions };
}

/** Advance to the next game of the series, banking this game's picks as Fearless exclusions. */
export function nextGame(state: DraftState): DraftState {
  if (state.gameNumber >= 5) return state;
  const picked = state.actions.filter((a) => a.kind === "pick").map((a) => a.champ);
  return {
    ...state,
    gameNumber: state.gameNumber + 1,
    fearless: Array.from(new Set([...state.fearless, ...picked])),
    actions: [],
  };
}

export function picksFor(state: DraftState, side: Side): (DraftAction | undefined)[] {
  const picks = state.actions.filter((a) => a.kind === "pick" && a.side === side);
  return ROLE_ORDER.map((role) => picks.find((p) => p.role === role));
}

export function bansFor(state: DraftState, side: Side): number[] {
  return state.actions.filter((a) => a.kind === "ban" && a.side === side).map((a) => a.champ);
}

export function pickOrderIndex(state: DraftState, side: Side, champ: number): number {
  const picks = state.actions.filter((a) => a.kind === "pick" && a.side === side);
  return picks.findIndex((p) => p.champ === champ) + 1;
}

/**
 * Rebuild a real draft from the GRID feed, so any historical game can be replayed.
 *
 * The feed's ban timestamps are emitted in pairs, so the ten bans are ordered by
 * side and game, not strictly by phase. Replay therefore keeps one queue per side
 * and gives each side its next champion when that side is on the clock; the pick
 * order itself is exact (validated against all 1,705 games).
 */
export function replayGame(
  game: Game,
  ourTeamId: string,
  championOf?: (champ: number) => ChampionRoleInfo | undefined,
): DraftState {
  const template: Template = game.fp === "blue" ? "blue-first" : "red-first";
  const ourSide: Side = game.b === ourTeamId ? "blue" : "red";
  let state: DraftState = {
    template,
    ourSide,
    gameNumber: game.g ?? 1,
    actions: [],
    fearless: [],
  };
  const queues: Record<"ban" | "pick", Record<Side, number[]>> = {
    ban: { blue: [], red: [] },
    pick: { blue: [], red: [] },
  };
  for (const [champ, side] of game.bn) queues.ban[side === 0 ? "blue" : "red"].push(champ);
  for (const [champ, side] of game.pk) queues.pick[side === 0 ? "blue" : "red"].push(champ);

  for (const step of draftSteps(template)) {
    const queue = queues[step.kind][step.side];
    const next = queue.shift();
    if (next === undefined) break;
    const applied = applyAction(state, next, championOf?.(next));
    if (applied === state) {
      if (step.kind === "ban") break;
      // a recorded pick whose single role is taken (flex draft order): force the
      // next open slot so the replay still reproduces the real line-up
      const role = ROLE_ORDER.filter((r) => !rolesTaken(state, step.side).has(r))[0];
      if (!role) break;
      state = {
        ...state,
        actions: [...state.actions, { step: step.index, kind: "pick", side: step.side, champ: next, role }],
      };
    } else {
      state = applied;
    }
  }
  return state;
}
