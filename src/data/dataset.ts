import type { Dataset, Game, Role } from "./types";

export const ROLE_ORDER: Role[] = ["top", "jungle", "mid", "bot", "support"];
export const ROLE_LABEL: Record<Role, string> = {
  top: "TOP",
  jungle: "JNG",
  mid: "MID",
  bot: "BOT",
  support: "SUP",
};

export interface DatasetIndex {
  ds: Dataset;
  championByName: Map<string, number>;
  teamById: Map<string, Dataset["teams"][number]>;
  playerById: Map<string, Dataset["players"][number]>;
  /** champion -> number of games it appears in (picks or bans) */
  presence: Map<number, number>;
  gamesByTeam: Map<string, Game[]>;
  teamByIdByShort: Map<string, Dataset["teams"][number]>;
}

export function indexDataset(ds: Dataset): DatasetIndex {
  const championByName = new Map<string, number>();
  ds.champions.forEach((c, i) => championByName.set(c.name, i));
  const teamById = new Map(ds.teams.map((t) => [t.id, t]));
  const teamByIdByShort = new Map(ds.teams.map((t) => [t.short, t]));
  const playerById = new Map(ds.players.map((p) => [p.id, p]));
  const presence = new Map<number, number>();
  const gamesByTeam = new Map<string, Game[]>();
  for (const g of ds.games) {
    for (const [ci] of g.bn) presence.set(ci, (presence.get(ci) ?? 0) + 1);
    for (const [ci] of g.pk) presence.set(ci, (presence.get(ci) ?? 0) + 1);
    for (const id of [g.b, g.r]) {
      const list = gamesByTeam.get(id);
      if (list) list.push(g);
      else gamesByTeam.set(id, [g]);
    }
  }
  for (const list of gamesByTeam.values()) list.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
  return { ds, championByName, teamById, playerById, presence, gamesByTeam, teamByIdByShort };
}

export function championName(idx: DatasetIndex, champ: number): string {
  return idx.ds.champions[champ]?.name ?? `#${champ}`;
}

export function championRole(idx: DatasetIndex, champ: number): Role | "flex" {
  return idx.ds.champions[champ]?.role ?? "flex";
}

export function isFlex(idx: DatasetIndex, champ: number): boolean {
  return idx.ds.champions[champ]?.flex !== undefined && idx.ds.champions[champ].flex >= 0.25;
}

export function teamName(idx: DatasetIndex, id: string | null | undefined): string {
  if (!id) return "—";
  return idx.teamById.get(id)?.name ?? id;
}

export function teamShort(idx: DatasetIndex, id: string | null | undefined): string {
  if (!id) return "—";
  return idx.teamById.get(id)?.short ?? id;
}

export function playerName(idx: DatasetIndex, id: string | null): string {
  if (!id) return "—";
  return idx.playerById.get(id)?.name ?? id;
}

export function eventLabel(idx: DatasetIndex, e: number): string {
  const ev = idx.ds.events[e];
  if (!ev) return "—";
  return `${ev.league} · ${ev.title}`;
}

export function patchLabel(idx: DatasetIndex, p: number): string {
  return idx.ds.patches[p] ?? String(p);
}

export function num(value: number): string {
  return value.toLocaleString("en-US");
}

export function pct(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`;
}

export function ratio(n: number, d: number): string {
  return `${n}/${d}`;
}

export function signed(n: number, digits = 1): string {
  const v = n.toFixed(digits);
  return n > 0 ? `+${v}` : v;
}

/** Search champions by fuzzy prefix or substring, ranked by games played. */
export function searchChampions(idx: DatasetIndex, query: string, role?: Role | "flex" | "all"): number[] {
  const q = query.trim().toLowerCase();
  const pool: number[] = [];
  idx.ds.champions.forEach((c, i) => {
    if (role && role !== "all" && c.role !== role && !(role !== "flex" && c.flex >= 0.25)) return;
    pool.push(i);
  });
  const scored = pool.map((i) => {
    const name = idx.ds.champions[i].name.toLowerCase();
    let score = 0;
    if (!q) score = 1;
    else if (name === q) score = 100;
    else if (name.startsWith(q)) score = 60;
    else if (name.includes(q)) score = 30;
    else if (initials(name).includes(q)) score = 10;
    return { i, score };
  });
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || idx.ds.champions[b.i].games - idx.ds.champions[a.i].games)
    .map((s) => s.i);
}

function initials(name: string): string {
  return name
    .replace(/[^a-z' ]/gi, "")
    .split(/[ ']+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("");
}
