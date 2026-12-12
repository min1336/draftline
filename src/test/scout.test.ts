import { describe, expect, it } from "vitest";
import { loadFixture, teamByName } from "./helpers";
import { buildInsights, buildTeamProfile, pickRate, presenceRate, topChampions } from "../engine/stats";

describe("team profile", () => {
  const { ds, idx } = loadFixture();
  const c9 = teamByName("Cloud9 Kia");
  const fly = teamByName("FlyQuest");

  it("counts exactly the games the team played", () => {
    const profile = buildTeamProfile(idx, c9.id);
    const manual = ds.games.filter((g) => g.b === c9.id || g.r === c9.id);
    expect(profile.games).toBe(manual.length);
    expect(profile.games).toBe(c9.games);
    expect(profile.wins).toBe(c9.wins);
    expect(profile.blue.games + profile.red.games).toBe(profile.games);
  });

  it("attributes every ban and pick to the right side", () => {
    const profile = buildTeamProfile(idx, c9.id);
    const bans = Array.from(profile.bans.values()).reduce((s, t) => s + t.bans, 0);
    expect(bans).toBe(profile.games * 5);
    const picks = Array.from(profile.picks.values()).reduce((s, t) => s + t.picks, 0);
    expect(picks).toBe(profile.games * 5);
    const bannedAgainst = Array.from(profile.bannedAgainst.values()).reduce((s, t) => s + t.bans, 0);
    expect(bannedAgainst).toBe(profile.games * 5);
  });

  it("keeps rates inside 0..1 and sorts top lists", () => {
    const profile = buildTeamProfile(idx, fly.id);
    const top = topChampions(profile.picks, "picks", 6);
    for (let i = 1; i < top.length; i += 1) expect(top[i - 1].picks).toBeGreaterThanOrEqual(top[i].picks);
    for (const c of top) {
      expect(pickRate(profile, c.champ)).toBeGreaterThan(0);
      expect(pickRate(profile, c.champ)).toBeLessThanOrEqual(1);
      expect(presenceRate(profile, c.champ)).toBeLessThanOrEqual(1.0001);
    }
  });

  it("honours event and patch filters", () => {
    const eventId = c9.events[0];
    const filtered = buildTeamProfile(idx, c9.id, { eventId });
    const expected = ds.games.filter((g) => (g.b === c9.id || g.r === c9.id) && g.e === eventId);
    expect(filtered.games).toBe(expected.length);
    expect(filtered.events).toEqual([eventId]);
  });

  it("builds player pools that sum to the team's picks", () => {
    const profile = buildTeamProfile(idx, c9.id);
    const perPlayer = profile.players.reduce((s, p) => s + p.games, 0);
    expect(perPlayer).toBe(profile.games * 5);
    for (const p of profile.players) {
      const share = p.champs.reduce((s, c) => s + c.games, 0);
      expect(share).toBe(p.games);
    }
  });

  it("produces insights with evidence for a real opponent", () => {
    const ours = buildTeamProfile(idx, c9.id);
    const opp = buildTeamProfile(idx, fly.id);
    const insights = buildInsights(idx, opp, ours);
    expect(insights.length).toBeGreaterThanOrEqual(4);
    for (const insight of insights) {
      expect(insight.title.length).toBeGreaterThan(3);
      expect(insight.detail).toMatch(/\d/);
      expect(insight.evidence.length).toBeGreaterThan(3);
      expect(["strong", "medium", "thin"]).toContain(insight.strength);
    }
  });
});
