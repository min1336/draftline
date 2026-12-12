import { describe, expect, it } from "vitest";
import { loadFixture, teamByName } from "./helpers";
import { buildTeamProfile, topChampions } from "../engine/stats";
import { canPlay, currentStep, newDraft, pickRole, spentChampions } from "../engine/draft";
import { suggestions } from "../engine/recommend";

describe("recommendations", () => {
  const { ds, idx } = loadFixture();
  const our = teamByName("Cloud9 Kia");
  const opp = teamByName("FlyQuest");
  const ourProfile = buildTeamProfile(idx, our.id);
  const oppProfile = buildTeamProfile(idx, opp.id);
  const base = newDraft("blue-first", "blue");

  it("returns at most six ranked, playable champions", () => {
    const set = suggestions(idx, base, our.id, opp.id, ourProfile, oppProfile);
    expect(set.step?.kind).toBe("ban");
    expect(set.items.length).toBeLessThanOrEqual(6);
    expect(set.items.length).toBeGreaterThan(0);
    const scores = set.items.map((i) => i.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(scores[0]).toBe(100);
    for (const item of set.items) {
      expect(canPlay(base, item.champ)).toBe(true);
      expect(item.reasons.length).toBeGreaterThan(0);
      expect(item.score).toBeGreaterThanOrEqual(0);
      expect(item.score).toBeLessThanOrEqual(100);
    }
  });

  it("puts one of the opponent's most-picked champions near the top of our ban list", () => {
    const topPicks = topChampions(oppProfile.picks, "picks", 3).map((c) => c.champ);
    const set = suggestions(idx, base, our.id, opp.id, ourProfile, oppProfile);
    const ranked = set.items.map((i) => i.champ);
    expect(ranked.some((c) => topPicks.includes(c))).toBe(true);
  });

  it("only offers champions that fit an open role once picks begin", () => {
    let state = base;
    // play the six bans
    for (let i = 0; i < 6; i += 1) {
      const set = suggestions(idx, state, our.id, opp.id, ourProfile, oppProfile);
      const champ = set.items[0].champ;
      state = { ...state, actions: [...state.actions, { step: i, kind: "ban", side: i % 2 === 0 ? "blue" : "red", champ }] };
    }
    expect(currentStep(state)?.kind).toBe("pick");
    const set = suggestions(idx, state, our.id, opp.id, ourProfile, oppProfile);
    const spent = spentChampions(state);
    for (const item of set.items) {
      expect(spent.has(item.champ)).toBe(false);
      expect(pickRole(state, "blue", ds.champions[item.champ])).toBeDefined();
    }
  });

  it("switches to the opponent's perspective when it is their turn", () => {
    let state = base;
    const first = suggestions(idx, state, our.id, opp.id, ourProfile, oppProfile);
    state = { ...state, actions: [{ step: 0, kind: "ban", side: "blue", champ: first.items[0].champ }] };
    const theirs = suggestions(idx, state, our.id, opp.id, ourProfile, oppProfile);
    expect(theirs.side).toBe("theirs");
    expect(theirs.title).toContain(oppProfile.name);
    for (const item of theirs.items) expect(canPlay(state, item.champ)).toBe(true);
  });

  it("explains picks with the owning player's pool", () => {
    let state = base;
    for (let i = 0; i < 6; i += 1) {
      const set = suggestions(idx, state, our.id, opp.id, ourProfile, oppProfile);
      state = { ...state, actions: [...state.actions, { step: i, kind: "ban", side: i % 2 === 0 ? "blue" : "red", champ: set.items[0].champ }] };
    }
    const set = suggestions(idx, state, our.id, opp.id, ourProfile, oppProfile);
    const withPool = set.items.filter((i) => i.reasons.some((r) => r.kind === "pool"));
    expect(withPool.length).toBeGreaterThan(0);
  });
});
