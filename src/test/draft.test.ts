import { describe, expect, it } from "vitest";
import { autoplay, champ, loadFixture } from "./helpers";
import {
  applyAction,
  canPlay,
  currentStep,
  draftSteps,
  isComplete,
  newDraft,
  nextGame,
  pickRole,
  picksFor,
  replayGame,
  reassignRole,
  resetDraft,
  spentChampions,
  undo,
  type DraftState,
} from "../engine/draft";
import { ROLE_ORDER } from "../data/dataset";

describe("draft order", () => {
  it("is a 20-step professional draft in both orders", () => {
    for (const template of ["blue-first", "red-first"] as const) {
      const steps = draftSteps(template);
      expect(steps).toHaveLength(20);
      expect(steps.filter((s) => s.kind === "ban")).toHaveLength(10);
      expect(steps.filter((s) => s.kind === "pick")).toHaveLength(10);
      expect(steps.filter((s) => s.kind === "pick" && s.side === "blue")).toHaveLength(5);
      expect(steps.filter((s) => s.kind === "pick" && s.side === "red")).toHaveLength(5);
      expect(steps[0].kind).toBe("ban");
      expect(steps[0].side).toBe(template === "blue-first" ? "blue" : "red");
      expect(steps[steps.length - 1].kind).toBe("pick");
    }
  });

  it("mirrors the two orders exactly", () => {
    const a = draftSteps("blue-first");
    const b = draftSteps("red-first");
    expect(a.map((s) => s.side)).toEqual(b.map((s) => (s.side === "blue" ? "red" : "blue")));
  });

  it("starts the second ban phase with the side that did not start the draft", () => {
    const steps = draftSteps("blue-first");
    const phaseTwoBan = steps.find((s) => s.kind === "ban" && s.phase === 2);
    expect(phaseTwoBan?.side).toBe("red");
  });
});

describe("draft state", () => {
  const { idx } = loadFixture();

  it("rejects a champion that is already spent", () => {
    let state: DraftState = newDraft();
    const rell = champ("Rell");
    state = applyAction(state, rell, idx.ds.champions[rell]);
    const again = applyAction(state, rell, idx.ds.champions[rell]);
    expect(again).toBe(state);
    expect(state.actions).toHaveLength(1);
  });

  it("places a pick in its own role and refuses a second champion in that role", () => {
    let state: DraftState = newDraft();
    for (const name of ["Aatrox", "Ahri", "Akali", "Alistar", "Ambessa", "Amumu"]) {
      const c = champ(name);
      state = applyAction(state, c, idx.ds.champions[c]);
    }
    expect(currentStep(state)?.kind).toBe("pick");

    const orianna = champ("Orianna");
    state = applyAction(state, orianna, idx.ds.champions[orianna]);
    expect(state.actions.at(-1)?.role).toBe("mid");

    // blue's mid slot is now taken, so a second mid champion cannot be placed
    expect(pickRole(state, "blue", idx.ds.champions[champ("Syndra")])).toBeUndefined();
    const flexRole = pickRole(state, "blue", idx.ds.champions[champ("Poppy")]);
    expect(flexRole).toBeDefined();
    expect(flexRole).not.toBe("mid");
  });

  it("completes a full role-aware draft with five distinct roles per side", () => {
    const state = autoplay(idx, newDraft());
    expect(isComplete(state)).toBe(true);
    for (const side of ["blue", "red"] as const) {
      const roles = picksFor(state, side).filter(Boolean).map((a) => a!.role);
      expect(roles).toHaveLength(5);
      expect(new Set(roles).size).toBe(5);
      expect(roles.every((r) => ROLE_ORDER.includes(r!))).toBe(true);
    }
  });

  it("undo and reset walk back cleanly", () => {
    const c = champ("Rell");
    let state = applyAction(newDraft(), c, idx.ds.champions[c]);
    expect(spentChampions(state).has(c)).toBe(true);
    state = undo(state);
    expect(state.actions).toHaveLength(0);
    state = applyAction(state, c, idx.ds.champions[c]);
    state = resetDraft(state);
    expect(state.actions).toHaveLength(0);
  });

  it("carries picks into the Fearless pool between games", () => {
    const state = autoplay(idx, newDraft());
    const spentThisGame = state.actions.filter((a) => a.kind === "pick").map((a) => a.champ);
    const next = nextGame(state);
    expect(next.gameNumber).toBe(2);
    expect(next.actions).toHaveLength(0);
    expect(next.fearless).toHaveLength(10);
    for (const c of spentThisGame) {
      expect(next.fearless).toContain(c);
      expect(canPlay(next, c)).toBe(false);
    }
  });

  it("swaps two champions between role rows", () => {
    const state = autoplay(idx, newDraft());
    const top = state.actions.find((a) => a.role === "top" && a.side === "blue");
    const jungle = state.actions.find((a) => a.role === "jungle" && a.side === "blue");
    expect(top && jungle).toBeTruthy();
    const swapped = reassignRole(state, state.actions.indexOf(top!), "jungle");
    const blueRole = (s: DraftState, role: string) =>
      s.actions.find((a) => a.side === "blue" && a.role === role)?.champ;
    expect(blueRole(swapped, "jungle")).toBe(top!.champ);
    expect(blueRole(swapped, "top")).toBe(jungle!.champ);
  });
});

describe("replay of real drafts", () => {
  const { ds, idx } = loadFixture();

  it("reproduces every champion and side of a recorded game", () => {
    const games = ds.games.filter((g) => g.pk.length === 10 && g.bn.length === 10).slice(0, 40);
    expect(games.length).toBeGreaterThan(10);
    for (const game of games) {
      const state = replayGame(game, game.b, (c) => idx.ds.champions[c]);
      expect(state.actions.filter((a) => a.kind === "ban").map((a) => a.champ)).toEqual(game.bn.map(([c]) => c));
      expect(state.actions.filter((a) => a.kind === "pick").map((a) => a.champ)).toEqual(game.pk.map(([c]) => c));
      expect(state.actions.filter((a) => a.kind === "pick").map((a) => a.side)).toEqual(
        game.pk.map(([, side]) => (side === 0 ? "blue" : "red")),
      );
      const roles = picksFor(state, "blue").filter(Boolean).map((a) => a!.role as string);
      expect(roles.every((r) => ROLE_ORDER.includes(r as never))).toBe(true);
    }
  });

  it("replays a game where our team is on red", () => {
    const game = ds.games.find((g) => g.r === ds.teams[0].id && g.pk.length === 10);
    expect(game).toBeTruthy();
    const state = replayGame(game!, game!.r, (c) => idx.ds.champions[c]);
    expect(state.ourSide).toBe("red");
    expect(state.actions).toHaveLength(20);
  });
});
