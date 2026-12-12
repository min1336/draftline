import { describe, expect, it } from "vitest";
import { loadFixture, teamByName } from "./helpers";
import { buildTeamProfile } from "../engine/stats";
import { planSeries } from "../engine/series";

describe("series plan", () => {
  const { idx } = loadFixture();
  const ours = buildTeamProfile(idx, teamByName("Cloud9 Kia").id);
  const opp = buildTeamProfile(idx, teamByName("FlyQuest").id);

  it("plans one row per role and one cell per game", () => {
    for (const games of [3, 5]) {
      const plan = planSeries(ours, opp, games);
      expect(plan.games).toBe(games);
      expect(plan.roles).toHaveLength(5);
      for (const role of plan.roles) {
        expect(role.cells).toHaveLength(games);
        expect(role.player.length).toBeGreaterThan(0);
        expect(role.pool.length).toBeGreaterThan(0);
      }
    }
  });

  it("never reuses a champion in a Fearless series", () => {
    const plan = planSeries(ours, opp, 5);
    for (const role of plan.roles) {
      const used = role.cells.flatMap((c) => [c.pick, c.banned]).filter((c): c is number => c !== null);
      expect(new Set(used).size).toBe(used.length);
    }
  });

  it("warns when a role pool cannot cover the series", () => {
    const thin = {
      ...ours,
      players: ours.players.map((p) =>
        p.role === "top" ? { ...p, champs: p.champs.slice(0, 2) } : p,
      ),
    };
    const plan = planSeries(thin, opp, 5);
    expect(plan.warnings.some((w) => w.startsWith("TOP"))).toBe(true);
  });

  it("counts only champions with two or more games as depth", () => {
    const plan = planSeries(ours, opp, 5);
    for (const role of plan.roles) {
      const expected = role.pool.filter((c) => c.games >= 2).length;
      expect(role.depth).toBe(expected);
    }
  });
});
