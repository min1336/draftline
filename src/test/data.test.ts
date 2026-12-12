import { describe, expect, it } from "vitest";
import { loadFixture } from "./helpers";
import { ROLE_ORDER } from "../data/dataset";

describe("dataset integrity", () => {
  const { ds, idx } = loadFixture();

  it("has the advertised number of games and series", () => {
    expect(ds.games.length).toBe(ds.counts.games);
    expect(ds.counts.games).toBeGreaterThan(1500);
    expect(new Set(ds.games.map((g) => g.sid)).size).toBe(ds.counts.series);
  });

  it("gives every game ten unique bans and ten unique picks", () => {
    for (const g of ds.games) {
      expect(g.bn).toHaveLength(10);
      expect(g.pk).toHaveLength(10);
      expect(new Set(g.bn.map(([c]) => c)).size).toBe(10);
      expect(new Set(g.pk.map(([c]) => c)).size).toBe(10);
      expect(g.bn.filter(([, s]) => s === 0)).toHaveLength(5);
      expect(g.bn.filter(([, s]) => s === 1)).toHaveLength(5);
      expect(g.pk.filter(([, s]) => s === 0)).toHaveLength(5);
      expect(g.pk.filter(([, s]) => s === 1)).toHaveLength(5);
    }
  });

  it("keeps every champion, team, event and player reference inside the data", () => {
    const champCount = ds.champions.length;
    const teamIds = new Set(ds.teams.map((t) => t.id));
    const playerIds = new Set(ds.players.map((p) => p.id));
    const eventCount = ds.events.length;
    const patchCount = ds.patches.length;
    for (const g of ds.games) {
      expect(teamIds.has(g.b)).toBe(true);
      expect(teamIds.has(g.r)).toBe(true);
      expect(g.e).toBeGreaterThanOrEqual(0);
      expect(g.e).toBeLessThan(eventCount);
      expect(g.p).toBeGreaterThanOrEqual(0);
      expect(g.p).toBeLessThan(patchCount);
      for (const [c, side] of [...g.bn, ...g.pk.map(([c, s]) => [c, s] as const)]) {
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThan(champCount);
        expect(side === 0 || side === 1).toBe(true);
      }
      for (const [, , player] of g.pk) {
        if (player !== null) expect(playerIds.has(player)).toBe(true);
      }
    }
  });

  it("assigns exactly one role per champion and marks flex picks", () => {
    for (const c of ds.champions) {
      expect(c.role === "flex" || ROLE_ORDER.includes(c.role)).toBe(true);
      expect(c.flex).toBeGreaterThanOrEqual(0);
      expect(c.flex).toBeLessThanOrEqual(1);
    }
    expect(ds.champions.filter((c) => c.flex >= 0.25).length).toBeGreaterThan(5);
  });

  it("reports role coverage and model calibration that match the data size", () => {
    expect(ds.validation.teamsChecked).toBeGreaterThan(ds.counts.games);
    expect(ds.validation.roleCoverage).toBeGreaterThan(0.7);
    expect(ds.validation.roleCoverage).toBeLessThanOrEqual(1);
    expect(ds.model.n).toBe(ds.counts.games);
    expect(ds.model.cv).toHaveLength(5);
    expect(ds.model.cvMean.accuracy).toBeGreaterThan(ds.model.baseline.accuracy);
    expect(ds.model.cvMean.logLoss).toBeLessThan(ds.model.baseline.logLoss);
    const calibrationTotal = ds.model.calibration.reduce((s, c) => s + c.n, 0);
    expect(calibrationTotal).toBe(ds.counts.games);
  });

  it("covers Cloud9 and other major-league teams", () => {
    const c9 = ds.teams.find((t) => t.name === "Cloud9 Kia");
    expect(c9).toBeTruthy();
    expect(c9!.games).toBeGreaterThan(100);
    expect(ds.teams.some((t) => t.name === "T1")).toBe(true);
    expect(ds.teams.some((t) => t.name === "G2 Esports")).toBe(true);
    const regions = new Set(ds.teams.map((t) => t.region));
    expect(regions.has("NA")).toBe(true);
    expect(regions.has("KR")).toBe(true);
    expect(idx.gamesByTeam.get(c9!.id)?.length).toBe(c9!.games);
  });
});
