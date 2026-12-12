export type Side = "blue" | "red";
export type Role = "top" | "jungle" | "mid" | "bot" | "support";
export type StepKind = "ban" | "pick";
export type Template = "blue-first" | "red-first";

export interface Champion {
  name: string;
  role: Role | "flex";
  flex: number;
  games: number;
  strength: number;
}

export interface Team {
  id: string;
  name: string;
  short: string;
  region: string | null;
  games: number;
  wins: number;
  rating: number;
  events: number[];
}

export interface Player {
  id: string;
  name: string;
  team: string;
  role: Role | null;
  games: number;
  wins: number;
  last: string;
  champs: [number, number][];
}

export interface EventInfo {
  name: string;
  league: string;
  title: string;
  region: string | null;
}

/** pk: [championIndex, side(0=blue,1=red), playerIndex|null] */
export type Pick = [number, 0 | 1, string | null];
/** bn: [championIndex, side(0=blue,1=red)] */
export type Ban = [number, 0 | 1];

export interface Game {
  sid: string;
  e: number;
  d: string;
  g: number | null;
  p: number;
  b: string;
  r: string;
  w: 0 | 1;
  fp: Side;
  dur: number | null;
  bn: Ban[];
  pk: Pick[];
}

export interface ModelInfo {
  type: string;
  coefficients: { intercept: number; team: number; draft: number };
  strength: { formula: string; k: number };
  cv: { logLoss: number; brier: number; accuracy: number; n: number }[];
  cvMean: { logLoss: number; brier: number; accuracy: number };
  baseline: { logLoss: number; brier: number; accuracy: number; n: number };
  calibration: { bin: string; n: number; observed: number }[];
  n: number;
}

export interface Dataset {
  generated: string;
  source: { name: string; url: string; note: string };
  counts: {
    games: number;
    series: number;
    events: number;
    teams: number;
    champions: number;
    players: number;
    from: string;
    to: string;
    skipped: Record<string, string | number>;
  };
  validation: {
    gamesWithTenBansAndTenPicks: number;
    teamsWithFiveDistinctRoles: number;
    teamsChecked: number;
    roleCoverage: number | null;
  };
  events: EventInfo[];
  patches: string[];
  teams: Team[];
  champions: Champion[];
  players: Player[];
  games: Game[];
  model: ModelInfo;
}

export interface Filters {
  eventId?: number;
  patch?: number;
  since?: string;
  gameNumber?: number;
}

export interface ChampTally {
  champ: number;
  picks: number;
  bans: number;
  wins: number;
  firstPicks: number;
  byGame: number[];
}

export interface PlayerPool {
  id: string;
  name: string;
  role: Role | null;
  games: number;
  wins: number;
  champs: { champ: number; games: number; wins: number; share: number }[];
}

export interface TeamProfile {
  teamId: string;
  name: string;
  games: number;
  wins: number;
  blue: { games: number; wins: number };
  red: { games: number; wins: number };
  /** champions this team picked, aggregated over the filtered games */
  picks: Map<number, ChampTally>;
  /** champions banned by this team */
  bans: Map<number, ChampTally>;
  /** bans this team has suffered */
  bannedAgainst: Map<number, ChampTally>;
  /** first-pick champion distribution */
  firstPicks: Map<number, number>;
  /** champion -> per-game-number pick counts (index 0 = game 1) */
  byGame: Map<number, number[]>;
  players: PlayerPool[];
  patchCount: number;
  events: number[];
  lastPlayed: string;
}
