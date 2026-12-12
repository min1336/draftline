import type { Role, TeamProfile } from "../data/types";
import { ROLE_ORDER, ROLE_LABEL } from "../data/dataset";

export interface SeriesCell {
  game: number;
  available: number;
  pick: number | null;
  banned: number | null;
}

export interface SeriesRolePlan {
  role: Role;
  player: string;
  pool: { champ: number; games: number }[];
  depth: number;
  cells: SeriesCell[];
  runsDryAt: number | null;
}

export interface SeriesPlan {
  games: number;
  roles: SeriesRolePlan[];
  warnings: string[];
}

/**
 * Fearless series planner. Each game removes every champion both teams picked in
 * earlier games, and the opponent's historical ban targets are applied first, so
 * a role that looks deep in game 1 can be empty by game 5.
 */
export function planSeries(
  ours: TeamProfile,
  opp: TeamProfile,
  games = 5,
): SeriesPlan {
  const roles: SeriesRolePlan[] = [];
  const warnings: string[] = [];

  for (const role of ROLE_ORDER) {
    const player = ours.players.find((p) => p.role === role && p.games > 0);
    if (!player) continue;
    const pool = player.champs
      .filter((c) => c.games > 0)
      .map((c) => ({ champ: c.champ, games: c.games }));
    const spent = new Set<number>();
    const cells: SeriesCell[] = [];
    let runsDryAt: number | null = null;

    for (let game = 1; game <= games; game += 1) {
      // the opponent spends its most frequent ban inside our player's pool
      const banTarget = pool
        .filter((c) => !spent.has(c.champ))
        .map((c) => ({
          champ: c.champ,
          pressure: (opp.bans.get(c.champ)?.bans ?? 0) / Math.max(opp.games, 1),
        }))
        .sort((a, b) => b.pressure - a.pressure)
        .find((c) => c.pressure > 0.03);
      let banned: number | null = null;
      if (banTarget) {
        banned = banTarget.champ;
        spent.add(banned);
      }
      const choice = pool.find((c) => !spent.has(c.champ)) ?? null;
      if (choice) spent.add(choice.champ);
      else if (runsDryAt === null) runsDryAt = game;
      const available = pool.filter((c) => !spent.has(c.champ)).length;
      cells.push({ game, available, pick: choice?.champ ?? null, banned });
    }

    const depth = pool.filter((c) => c.games >= 2).length;
    roles.push({ role, player: player.name, pool, depth, cells, runsDryAt });
    if (runsDryAt !== null) {
      warnings.push(`${ROLE_LABEL[role]} pool runs dry in game ${runsDryAt} (${player.name})`);
    } else if (depth < games) {
      warnings.push(`${ROLE_LABEL[role]} has only ${depth} champions with 2+ games — thin for a Bo${games}`);
    }
  }

  return { games, roles, warnings };
}
