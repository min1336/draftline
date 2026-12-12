import type { ChampTally, Filters, Game, PlayerPool, Side, TeamProfile } from "../data/types";
import type { DatasetIndex } from "../data/dataset";
import { ROLE_ORDER, pct, ratio } from "../data/dataset";

export function filterGames(games: Game[], f: Filters): Game[] {
  return games.filter((g) => {
    if (f.eventId !== undefined && g.e !== f.eventId) return false;
    if (f.patch !== undefined && g.p !== f.patch) return false;
    if (f.since && g.d < f.since) return false;
    if (f.gameNumber !== undefined && (g.g ?? 0) !== f.gameNumber) return false;
    return true;
  });
}

function tally(map: Map<number, ChampTally>, champ: number, updates: Partial<ChampTally>): void {
  let entry = map.get(champ);
  if (!entry) {
    entry = { champ, picks: 0, bans: 0, wins: 0, firstPicks: 0, byGame: [0, 0, 0, 0, 0] };
    map.set(champ, entry);
  }
  entry.picks += updates.picks ?? 0;
  entry.bans += updates.bans ?? 0;
  entry.wins += updates.wins ?? 0;
  entry.firstPicks += updates.firstPicks ?? 0;
  const gi = (updates.byGame?.[0] ?? 0) - 1;
  if (gi >= 0 && gi < 5) entry.byGame[gi] += 1;
}

export function buildTeamProfile(
  idx: DatasetIndex,
  teamId: string,
  filters: Filters = {},
  opponentId?: string,
): TeamProfile {
  const team = idx.teamById.get(teamId);
  const games = filterGames(idx.gamesByTeam.get(teamId) ?? [], filters).filter(
    (g) => !opponentId || g.b === opponentId || g.r === opponentId,
  );
  const picks = new Map<number, ChampTally>();
  const bans = new Map<number, ChampTally>();
  const bannedAgainst = new Map<number, ChampTally>();
  const firstPicks = new Map<number, number>();
  const byGame = new Map<number, number[]>();
  const playerGames = new Map<string, { games: number; wins: number; champs: Map<number, { games: number; wins: number }> }>();
  const sideRecord: Record<Side, { games: number; wins: number }> = {
    blue: { games: 0, wins: 0 },
    red: { games: 0, wins: 0 },
  };

  let wins = 0;
  for (const g of games) {
    const isBlue = g.b === teamId;
    const side: Side = isBlue ? "blue" : "red";
    const won = (g.w === 0) === isBlue;
    if (won) wins += 1;
    sideRecord[side].games += 1;
    if (won) sideRecord[side].wins += 1;
    const gameIndex = (g.g ?? 1) - 1;
    const ours = (p: [number, 0 | 1, string | null]) => (p[1] === 0) === isBlue;

    for (const [champ, sideBit] of g.bn) {
      if ((sideBit === 0) === isBlue) {
        tally(bans, champ, { bans: 1, byGame: [g.g ?? 1, 0, 0, 0, 0] });
      } else {
        tally(bannedAgainst, champ, { bans: 1 });
      }
    }
    let firstPickSeen = false;
    for (const p of g.pk) {
      const mine = ours(p);
      const [champ, , playerId] = p;
      if (!mine) continue;
      tally(picks, champ, { picks: 1, wins: won ? 1 : 0, byGame: [g.g ?? 1, 0, 0, 0, 0] });
      const list = byGame.get(champ) ?? [0, 0, 0, 0, 0];
      if (gameIndex >= 0 && gameIndex < 5) list[gameIndex] += 1;
      byGame.set(champ, list);
      if (!firstPickSeen) {
        firstPickSeen = true;
        firstPicks.set(champ, (firstPicks.get(champ) ?? 0) + 1);
        const t = picks.get(champ);
        if (t) t.firstPicks += 1;
      }
      if (playerId) {
        const entry =
          playerGames.get(playerId) ?? { games: 0, wins: 0, champs: new Map<number, { games: number; wins: number }>() };
        entry.games += 1;
        if (won) entry.wins += 1;
        const c = entry.champs.get(champ) ?? { games: 0, wins: 0 };
        c.games += 1;
        if (won) c.wins += 1;
        entry.champs.set(champ, c);
        playerGames.set(playerId, entry);
      }
    }
  }

  const players: PlayerPool[] = [];
  for (const [playerId, entry] of playerGames) {
    const info = idx.playerById.get(playerId);
    const champs = Array.from(entry.champs.entries())
      .map(([champ, s]) => ({ champ, games: s.games, wins: s.wins, share: s.games / Math.max(entry.games, 1) }))
      .sort((a, b) => b.games - a.games);
    players.push({
      id: playerId,
      name: info?.name ?? playerId,
      role: info?.role ?? null,
      games: entry.games,
      wins: entry.wins,
      champs,
    });
  }
  players.sort((a, b) => ROLE_ORDER.indexOf(a.role ?? "mid") - ROLE_ORDER.indexOf(b.role ?? "mid") || b.games - a.games);

  return {
    teamId,
    name: team?.name ?? teamId,
    games: games.length,
    wins,
    blue: sideRecord.blue,
    red: sideRecord.red,
    picks,
    bans,
    bannedAgainst,
    firstPicks,
    byGame,
    players,
    patchCount: new Set(games.map((g) => g.p)).size,
    events: Array.from(new Set(games.map((g) => g.e))),
    lastPlayed: games.reduce((acc, g) => (g.d > acc ? g.d : acc), ""),
  };
}

export function presenceRate(profile: TeamProfile, champ: number): number {
  if (!profile.games) return 0;
  const p = profile.picks.get(champ)?.picks ?? 0;
  const b = profile.bans.get(champ)?.bans ?? 0;
  return (p + b) / profile.games;
}

export function pickRate(profile: TeamProfile, champ: number): number {
  if (!profile.games) return 0;
  return (profile.picks.get(champ)?.picks ?? 0) / profile.games;
}

export function banRate(profile: TeamProfile, champ: number): number {
  if (!profile.games) return 0;
  return (profile.bans.get(champ)?.bans ?? 0) / profile.games;
}

export function topChampions(
  map: Map<number, ChampTally>,
  key: "picks" | "bans" | "firstPicks",
  n = 8,
): ChampTally[] {
  return Array.from(map.values())
    .filter((t) => t[key] > 0)
    .sort((a, b) => b[key] - a[key] || b.wins - a.wins)
    .slice(0, n);
}

export interface Insight {
  id: string;
  title: string;
  detail: string;
  evidence: string;
  strength: "strong" | "medium" | "thin";
}

function confidence(n: number): "strong" | "medium" | "thin" {
  if (n >= 12) return "strong";
  if (n >= 5) return "medium";
  return "thin";
}

/** Coach-facing findings with the sample they rest on. */
export function buildInsights(idx: DatasetIndex, opp: TeamProfile, ours: TeamProfile): Insight[] {
  const out: Insight[] = [];
  if (opp.games === 0) return out;
  const name = (c: number) => idx.ds.champions[c]?.name ?? `#${c}`;

  const ban = topChampions(opp.bans, "bans", 1)[0];
  if (ban && ban.bans >= 3) {
    out.push({
      id: "ban-priority",
      title: `Ban priority: ${name(ban.champ)}`,
      detail: `${opp.name} bans ${name(ban.champ)} in ${pct(ban.bans / opp.games)} of their games. It is their most-banned champion by a margin of ${
        (ban.bans - (topChampions(opp.bans, "bans", 2)[1]?.bans ?? 0)) || 0
      } games.`,
      evidence: `${ratio(ban.bans, opp.games)} games${opp.patchCount ? ` · ${opp.patchCount} patches` : ""}`,
      strength: confidence(opp.games),
    });
  }

  const fp = topChampions(opp.picks, "firstPicks", 1)[0];
  if (fp && fp.firstPicks >= 3) {
    out.push({
      id: "first-pick",
      title: `First-pick dependency: ${name(fp.champ)}`,
      detail: `When ${opp.name} has the first pick they take ${name(fp.champ)} ${pct(
        fp.firstPicks / Math.max(opp.games, 1),
      )} of the time (${fp.firstPicks} of ${opp.games} games).`,
      evidence: `${fp.firstPicks} first picks in ${opp.games} games`,
      strength: confidence(fp.firstPicks),
    });
  }

  const pick = topChampions(opp.picks, "picks", 1)[0];
  if (pick && pick.picks >= 5) {
    out.push({
      id: "pick-priority",
      title: `Comfort pick: ${name(pick.champ)}`,
      detail: `${name(pick.champ)} is their most-picked champion (${pick.picks} games, ${pct(
        pick.picks / opp.games,
      )}). They are ${pick.wins}-${pick.picks - pick.wins} with it.`,
      evidence: `${ratio(pick.wins, pick.picks)} record on the pick`,
      strength: confidence(pick.picks),
    });
  }

  const bothSides = opp.blue.games >= 6 && opp.red.games >= 6;
  if (bothSides) {
    const blueRate = opp.blue.wins / opp.blue.games;
    const redRate = opp.red.wins / opp.red.games;
    if (Math.abs(blueRate - redRate) >= 0.15) {
      out.push({
        id: "side-skew",
        title: `Side skew: ${blueRate > redRate ? "blue" : "red"} side`,
        detail: `${opp.name} wins ${pct(blueRate)} on blue (${ratio(opp.blue.wins, opp.blue.games)}) and ${pct(
          redRate,
        )} on red (${ratio(opp.red.wins, opp.red.games)}).`,
        evidence: `${opp.blue.games + opp.red.games} side games`,
        strength: confidence(opp.blue.games + opp.red.games),
      });
    }
  }

  // narrow player pool: the role where the opponent is most champion-dependent
  let narrow: { pool: PlayerPool; top3Share: number } | null = null;
  for (const p of opp.players) {
    if (p.games < 6) continue;
    const top3 = p.champs.slice(0, 3).reduce((s, c) => s + c.games, 0);
    const share = top3 / p.games;
    if (!narrow || share > narrow.top3Share) narrow = { pool: p, top3Share: share };
  }
  if (narrow) {
    const p = narrow.pool;
    out.push({
      id: "player-pool",
      title: `Narrowest pool: ${p.name}`,
      detail: `${p.name} (${p.role ?? "flex"}) plays three champions in ${pct(narrow.top3Share)} of their picks: ${p.champs
        .slice(0, 3)
        .map((c) => `${name(c.champ)} (${c.games})`)
        .join(", ")}.`,
      evidence: `${p.games} games on record`,
      strength: confidence(p.games),
    });
  }

  // Fearless: which champions they open with, and therefore lose for later games
  const openers = Array.from(opp.byGame.entries())
    .map(([champ, counts]) => ({ champ, g1: counts[0] ?? 0, g3: counts[2] ?? 0, g5: counts[4] ?? 0 }))
    .filter((x) => x.g1 >= 3)
    .sort((a, b) => b.g1 - a.g1);
  if (openers.length > 0) {
    const top = openers[0];
    out.push({
      id: "fearless-openers",
      title: `Fearless opener: ${name(top.champ)}`,
      detail: `${name(top.champ)} is their game-1 champion (${top.g1} picks in game 1, ${top.g3} in game 3, ${
        top.g5
      } in game 5). Fearless removes it from game 2 onwards, so the value of banning it is mostly a game-1 ban.`,
      evidence: `${top.g1} G1 picks · ${top.g3} G3 · ${top.g5} G5 across ${opp.games} games`,
      strength: confidence(top.g1),
    });
  }

  const feared = topChampions(opp.bannedAgainst, "bans", 1)[0];
  if (feared && feared.bans >= 3) {
    out.push({
      id: "opponents-fear",
      title: `Opponents' ban against them: ${name(feared.champ)}`,
      detail: `${name(feared.champ)} is banned against ${opp.name} in ${pct(feared.bans / opp.games)} of their games — the champion opposing staffs refuse to hand over.`,
      evidence: `${ratio(feared.bans, opp.games)} banned against`,
      strength: confidence(feared.bans),
    });
  }

  const theirPoolTop = topChampions(opp.picks, "picks", 3);
  const clash = theirPoolTop.find((t) => (ours.bans.get(t.champ)?.bans ?? 0) === 0);
  if (clash) {
    out.push({
      id: "uncovered",
      title: `Uncovered threat: ${name(clash.champ)}`,
      detail: `${opp.name} pick ${name(clash.champ)} ${clash.picks} times but we have never banned it in this sample — decide whether to spend a ban or plan the answer.`,
      evidence: `${clash.picks} picks, 0 bans from us`,
      strength: confidence(clash.picks),
    });
  }

  return out;
}
