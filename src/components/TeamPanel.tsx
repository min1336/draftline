import type { Role, Side, TeamProfile } from "../data/types";
import type { DatasetIndex } from "../data/dataset";
import { ROLE_LABEL, ROLE_ORDER, pct } from "../data/dataset";
import type { DraftAction, DraftState } from "../engine/draft";
import { bansFor, picksFor } from "../engine/draft";

interface Props {
  idx: DatasetIndex;
  state: DraftState;
  side: Side;
  teamId: string;
  profile: TeamProfile;
  isOur: boolean;
  selected: number | null;
  onSelect: (step: number | null) => void;
  onEmptySlot: (role: Role) => void;
  onSwap: (role: Role) => void;
  selectedRole: Role | null;
}

export function TeamPanel({
  idx,
  state,
  side,
  teamId,
  profile,
  isOur,
  selected,
  onSelect,
  onEmptySlot,
  onSwap,
  selectedRole,
}: Props) {
  const team = idx.teamById.get(teamId);
  const picks = picksFor(state, side);
  const bans = bansFor(state, side);
  const record = side === "blue" ? profile.blue : profile.red;
  const winRate = record.games ? record.wins / record.games : 0;

  return (
    <section className={`panel panel-${side} ${isOur ? "is-our" : ""}`} data-testid={`panel-${side}`}>
      <header className="panel-head">
        <div className="side-badge">{side === "blue" ? "BLUE" : "RED"}</div>
        <div className="panel-team">
          <strong>{team?.short ?? "—"}</strong>
          <em>{team?.name ?? teamId}</em>
        </div>
        <div className="panel-numbers">
          <span title="Team rating from the chronological Elo fit">{Math.round(team?.rating ?? 1500)}</span>
          <em>
            {side} {record.wins}-{record.games - record.wins} · {pct(winRate)}
          </em>
        </div>
      </header>
      {isOur && <div className="our-ribbon">OUR SIDE</div>}

      <div className="role-rows">
        {ROLE_ORDER.map((role) => {
          const pick = picks.find((p) => p?.role === role);
          const orderNo = pick ? state.actions.filter((a) => a.kind === "pick" && a.side === side).findIndex((a) => a.step === pick.step) + 1 : 0;
          const info = pick ? idx.ds.champions[pick.champ] : null;
          const player = profile.players.find((p) => p.role === role);
          const share = player && pick ? player.champs.find((c) => c.champ === pick.champ) : null;
          return (
            <button
              type="button"
              key={role}
              className={`role-row ${pick ? "is-filled" : "is-empty"} ${
                pick && selected === pick.step ? "is-selected" : ""
              } ${selectedRole === role ? "is-swap-target" : ""}`}
              aria-label={`${role} slot${pick ? `: ${idx.ds.champions[pick.champ].name}` : ": open"}`}
              onClick={() => {
                if (!pick) {
                  onEmptySlot(role);
                  return;
                }
                if (selected !== null && selected !== pick.step) {
                  onSwap(role);
                  return;
                }
                onSelect(selected === pick.step ? null : pick.step);
              }}
              data-testid={`slot-${side}-${role}`}
            >
              <span className="role-tag">{ROLE_LABEL[role]}</span>
              <span className="role-champ">
                {info ? (
                  <>
                    <span className="pick-no">{orderNo}</span>
                    {info.name}
                    {info.flex >= 0.25 && <span className="flex-tag">FLEX</span>}
                  </>
                ) : (
                  <em className="muted">open</em>
                )}
              </span>
              <span className="role-meta">
                {pick && (
                  <>
                    <span className="muted">{player?.name ?? "—"}</span>
                    {share && <span className="pool">{pct(share.share)} pool</span>}
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="ban-row">
        <span className="ban-label">BANS</span>
        <div className="ban-chips">
          {Array.from({ length: 5 }).map((_, i) => {
            const champ = bans[i];
            return (
              <span key={i} className={`ban-chip ${champ === undefined ? "is-empty" : ""}`}>
                {champ === undefined ? "—" : idx.ds.champions[champ].name}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export type { DraftAction };
