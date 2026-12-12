import { describe, expect, it } from "vitest";
import { loadFixture, teamByName, autoplay } from "./helpers";
import { newDraft, type DraftState } from "../engine/draft";
import { edgeSnapshot, ourProbability } from "../engine/model";

describe("draft edge model", () => {
  const { ds, idx } = loadFixture();
  const c9 = teamByName("Cloud9 Kia");
  const fly = teamByName("FlyQuest");

  it("starts neutral with an empty draft", () => {
    const state = newDraft("blue-first", "blue");
    const edge = edgeSnapshot(idx, state, c9.id, fly.id);
    expect(edge.draftEdge).toBeCloseTo(0, 6);
    expect(edge.probability).toBeCloseTo(edge.neutral, 6);
    expect(edge.probability).toBeGreaterThan(0);
    expect(edge.probability).toBeLessThan(1);
  });

  it("gives a higher probability to the stronger team", () => {
    const state = newDraft("blue-first", "blue");
    const strong = ds.teams.reduce((a, b) => (a.rating > b.rating ? a : b));
    const weak = ds.teams.reduce((a, b) => (a.rating < b.rating ? a : b));
    const pStrong = ourProbability(idx, state, strong.id, weak.id);
    const pWeak = ourProbability(idx, state, weak.id, strong.id);
    expect(pStrong).toBeGreaterThan(0.6);
    expect(pStrong + pWeak).toBeGreaterThan(0.95);
    expect(pStrong + pWeak).toBeLessThan(1.05);
  });

  it("explains the final edge as the sum of its picks", () => {
    const final = autoplay(idx, newDraft("blue-first", "blue"));
    const edge = edgeSnapshot(idx, final, c9.id, fly.id);
    const summed = edge.steps.reduce((s, step) => s + step.delta, 0) * 100;
    expect(summed).toBeCloseTo(edge.draftEdge, 6);
    expect(Math.abs(edge.draftEdge)).toBeGreaterThan(0.1);
    expect(edge.steps).toHaveLength(20);
  });

  it("rates a line-up of strong champions above a line-up of weak champions", () => {
    const byStrength = [...ds.champions].sort((a, b) => b.strength - a.strength);
    const best = byStrength.slice(0, 5).map((c) => ds.champions.indexOf(c));
    const worst = byStrength.slice(-5).map((c) => ds.champions.indexOf(c));
    const roles = ["top", "jungle", "mid", "bot", "support"] as const;
    const make = (champs: number[]): DraftState => ({
      template: "blue-first",
      ourSide: "blue",
      gameNumber: 1,
      fearless: [],
      actions: champs.map((champ, i) => ({ step: i, kind: "pick" as const, side: "blue" as const, champ, role: roles[i] })),
    });
    const pBest = ourProbability(idx, make(best), c9.id, fly.id);
    const pWorst = ourProbability(idx, make(worst), c9.id, fly.id);
    expect(pBest).toBeGreaterThan(pWorst);
  });
});
