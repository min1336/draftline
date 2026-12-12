import type { Role, TeamProfile } from "../data/types";
import type { DatasetIndex } from "../data/dataset";
import { ROLE_LABEL, num, pct, signed } from "../data/dataset";
import type { DraftAction, DraftState, DraftStep } from "./draft";
import { canPlay, currentStep } from "./draft";
import { bestOpenRole, openRoles, ourProbability } from "./model";

export interface Reason {
  kind: "contest" | "pool" | "meta" | "impact" | "flex" | "role";
  text: string;
}

export interface Suggestion {
  champ: number;
  score: number;
  likelihood: number;
  reasons: Reason[];
  edge: number;
  samples: number;
}

export interface SuggestionSet {
  step: DraftStep | null;
  side: "ours" | "theirs" | null;
  kind: "ban" | "pick" | null;
  title: string;
  note: string;
  items: Suggestion[];
}

function presence(idx: DatasetIndex, champ: number): number {
  const games = idx.ds.games.length || 1;
  return (idx.presence.get(champ) ?? 0) / games;
}

function playerForRole(profile: TeamProfile, role: Role) {
  const exact = profile.players.find((p) => p.role === role && p.games > 0);
  if (exact) return exact;
  return profile.players.filter((p) => p.games > 0).sort((a, b) => b.games - a.games)[0];
}

function poolShare(profile: TeamProfile, role: Role, champ: number): { share: number; games: number; player: string } {
  const player = playerForRole(profile, role);
  if (!player) return { share: 0, games: 0, player: "—" };
  const entry = player.champs.find((c) => c.champ === champ);
  return { share: entry?.share ?? 0, games: entry?.games ?? 0, player: player.name };
}

/**
 * Ranked suggestions for whichever side is on the clock. The weight of each
 * signal shifts with the draft phase: early picks are about denying what the
 * opponent wants, late picks are about what our players actually play.
 */
export function suggestions(
  idx: DatasetIndex,
  state: DraftState,
  ourTeamId: string,
  oppTeamId: string,
  ourProfile: TeamProfile,
  oppProfile: TeamProfile,
): SuggestionSet {
  const step = currentStep(state);
  if (!step) {
    return { step: null, side: null, kind: null, title: "Draft complete", note: "", items: [] };
  }
  const ours = step.side === state.ourSide;
  const side: "ours" | "theirs" = ours ? "ours" : "theirs";
  const actingSide = step.side;
  const actingProfile = ours ? ourProfile : oppProfile;
  const enemyProfile = ours ? oppProfile : ourProfile;
  const open = openRoles(state, actingSide);

  const rows: { champ: number; raw: number; reasons: Reason[]; edge: number; samples: number; likelihood: number }[] = [];

  for (let champ = 0; champ < idx.ds.champions.length; champ += 1) {
    if (!canPlay(state, champ)) continue;
    const info = idx.ds.champions[champ];
    const meta = presence(idx, champ);
    const contestPick = enemyProfile.games ? (enemyProfile.picks.get(champ)?.picks ?? 0) / enemyProfile.games : 0;
    const theirBan = enemyProfile.games ? (enemyProfile.bans.get(champ)?.bans ?? 0) / enemyProfile.games : 0;
    const reasons: Reason[] = [];
    let raw = 0;
    let edge = 0;
    let samples = 0;

    if (step.kind === "pick") {
      const role = bestOpenRole(idx, state, actingSide, champ);
      if (!role) continue;
      if (info.flex < 0.25 && !open.includes(info.role as Role)) continue;
      const mine = poolShare(actingProfile, role, champ);
      const weightContest = step.phase === 1 ? 0.38 : 0.22;
      const weightPool = step.phase === 1 ? 0.24 : 0.4;
      raw += weightContest * Math.min(1, contestPick * 1.6 + theirBan * 0.6);
      raw += weightPool * Math.min(1, mine.share * 1.5);
      raw += 0.16 * meta;
      raw += 0.22 * Math.min(1, Math.abs(info.strength) * 14) * (info.strength >= 0 ? 1 : -1);
      if (info.flex >= 0.25) raw += 0.04;
      samples = Math.max(actingProfile.games, Math.round(meta * idx.ds.games.length));

      const extra: DraftAction = { step: step.index, kind: "pick", side: actingSide, champ, role };
      const before = ourProbability(idx, state, ourTeamId, oppTeamId);
      const after = ourProbability(idx, state, ourTeamId, oppTeamId, [...state.actions, extra]);
      edge = (after - before) * 100;

      if (contestPick > 0.05) {
        const n = enemyProfile.picks.get(champ)?.picks ?? 0;
        reasons.push({ kind: "contest", text: `They pick it in ${pct(contestPick)} of games (${n}/${enemyProfile.games})` });
      }
      if (mine.share > 0.04) {
        reasons.push({
          kind: "pool",
          text: `${mine.player} plays it in ${pct(mine.share)} of his picks (${mine.games} games)`,
        });
      }
      if (meta > 0.05) reasons.push({ kind: "meta", text: `Presence ${pct(meta)} across ${num(idx.ds.games.length)} games` });
      if (Math.abs(edge) >= 0.1) reasons.push({ kind: "impact", text: `Model draft impact ${signed(edge)} pts` });
      if (info.flex >= 0.25) reasons.push({ kind: "flex", text: `Flex pick · ${pct(info.flex)} played off-role` });
      if (reasons.length < 2) reasons.push({ kind: "role", text: `Fills ${ROLE_LABEL[role]} without spending depth` });
    } else {
      // ban phase: deny what they use, prefer their first-pick and comfort picks
      const theirFirst = enemyProfile.firstPicks.get(champ) ?? 0;
      const theirPicks = enemyProfile.picks.get(champ)?.picks ?? 0;
      raw += 0.5 * Math.min(1, contestPick * 1.6);
      raw += 0.2 * meta;
      raw += 0.14 * Math.min(1, theirFirst / Math.max(1, enemyProfile.games * 0.25));
      // don't ban champions our own players want
      const ourInterest = ourProfile.players.reduce((best, p) => {
        const entry = p.champs.find((c) => c.champ === champ);
        return Math.max(best, entry?.share ?? 0);
      }, 0);
      raw -= 0.22 * Math.min(1, ourInterest * 1.4);
      raw += 0.1 * Math.min(1, Math.abs(info.strength) * 10) * (info.strength >= 0 ? 1 : -1);
      samples = enemyProfile.games;
      if (theirPicks > 0) {
        reasons.push({
          kind: "contest",
          text: `They pick it in ${pct(theirPicks / enemyProfile.games)} of games (${theirPicks}/${enemyProfile.games})`,
        });
      }
      if (theirFirst > 0) reasons.push({ kind: "contest", text: `Their first pick ${theirFirst} times` });
      if (meta > 0.08) reasons.push({ kind: "meta", text: `Presence ${pct(meta)} across ${num(idx.ds.games.length)} games` });
      if (ourInterest > 0.08) reasons.push({ kind: "pool", text: `Careful: our ${pct(ourInterest)} usage on it` });
      if (reasons.length === 0) reasons.push({ kind: "meta", text: "Low sample — meta prior only" });
    }

    rows.push({ champ, raw, reasons: reasons.slice(0, 4), edge, samples, likelihood: contestPick });
  }

  rows.sort((a, b) => b.raw - a.raw);
  const max = rows[0]?.raw || 1;
  const items: Suggestion[] = rows.slice(0, 6).map((r) => ({
    champ: r.champ,
    score: Math.max(0, Math.min(100, Math.round((r.raw / max) * 100))),
    likelihood: r.likelihood,
    reasons: r.reasons,
    edge: r.edge,
    samples: r.samples,
  }));

  const title = ours
    ? step.kind === "pick"
      ? `Our pick ${open.length ? `· ${open.map((r) => ROLE_LABEL[r]).join(" / ")} open` : ""}`
      : "Our ban"
    : step.kind === "pick"
      ? `Projected ${oppProfile.name} pick`
      : `Projected ${oppProfile.name} ban`;

  const note = ours
    ? step.kind === "pick"
      ? "Ranked on their contested picks, our player pools, meta presence and model impact."
      : "Ranked on what they actually use, weighted against our own pool."
    : `Ranked on ${oppProfile.name}'s ${enemyProfile.games} recorded games in this filter.`;

  return { step, side, kind: step.kind, title, note, items };
}
