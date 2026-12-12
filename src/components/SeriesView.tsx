import { useMemo, useState } from "react";
import type { TeamProfile } from "../data/types";
import type { DatasetIndex } from "../data/dataset";
import { ROLE_LABEL, pct } from "../data/dataset";
import { planSeries } from "../engine/series";
import { topChampions } from "../engine/stats";
import { Meter, SectionTitle } from "./ui";

export function SeriesView({
  idx,
  ourProfile,
  oppProfile,
}: {
  idx: DatasetIndex;
  ourProfile: TeamProfile;
  oppProfile: TeamProfile;
}) {
  const [bestOf, setBestOf] = useState(5);
  const plan = useMemo(() => planSeries(ourProfile, oppProfile, bestOf), [idx, ourProfile, oppProfile, bestOf]);
  const ourBans = topChampions(ourProfile.bans, "bans", 6);
  const theirPressure = topChampions(oppProfile.bans, "bans", 6);

  return (
    <div className="series">
      <header className="scout-head">
        <div>
          <div className="kicker">Series plan</div>
          <h1>
            {ourProfile.name} vs {oppProfile.name}
          </h1>
          <p className="muted">
            Fearless removes every champion picked in earlier games. This projection spends the opponent's historical
            ban targets first, then our most-used champion per role, game by game.
          </p>
        </div>
        <div className="segmented" role="group" aria-label="Series length">
          {[3, 5].map((n) => (
            <button
              key={n}
              type="button"
              className={bestOf === n ? "is-active" : ""}
              onClick={() => setBestOf(n)}
              data-testid={`bo-${n}`}
            >
              Bo{n}
            </button>
          ))}
        </div>
      </header>

      {plan.roles.length === 0 && (
        <p className="warnings" data-testid="series-empty">
          No games match this filter — widen the event, patch or window filter to plan a series.
        </p>
      )}

      {plan.warnings.length > 0 ? (
        <ul className="warnings" data-testid="series-warnings">
          {plan.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : (
        <p className="ok-note" data-testid="series-warnings">
          Every role has enough depth for a Bo{bestOf} on this sample.
        </p>
      )}

      <section className="plan-card">
        <SectionTitle hint={`Bo${bestOf} · ${ourProfile.games} games of our pool`}>Champion budget by role</SectionTitle>
        <table className="plan-table">
          <thead>
            <tr>
              <th>Role</th>
              <th>Player</th>
              <th className="num">Depth</th>
              {Array.from({ length: bestOf }).map((_, i) => (
                <th key={i}>G{i + 1}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {plan.roles.map((role) => (
              <tr key={role.role}>
                <td>
                  <span className="role-tag">{ROLE_LABEL[role.role]}</span>
                </td>
                <td>{role.player}</td>
                <td className="num">
                  {role.depth}
                  <Meter value={(role.depth / Math.max(1, bestOf)) * 100} />
                </td>
                {role.cells.map((cell) => (
                  <td key={cell.game} className={cell.pick === null ? "is-dry" : ""}>
                    <strong>{cell.pick !== null ? idx.ds.champions[cell.pick].name : "empty"}</strong>
                    <em className="muted small">
                      {cell.banned !== null && `ban ${idx.ds.champions[cell.banned].name} · `}
                      {cell.available} left
                    </em>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="scout-grid">
        <section className="mini-card">
          <SectionTitle hint="our own history">Self-scout: our bans</SectionTitle>
          <ul className="plain-list">
            {ourBans.map((b) => (
              <li key={b.champ}>
                <span>{idx.ds.champions[b.champ].name}</span>
                <em>
                  {b.bans} · {pct(b.bans / Math.max(1, ourProfile.games))}
                </em>
              </li>
            ))}
          </ul>
        </section>
        <section className="mini-card">
          <SectionTitle hint="ban pressure we should expect">Their ban pressure</SectionTitle>
          <ul className="plain-list">
            {theirPressure.map((b) => (
              <li key={b.champ}>
                <span>{idx.ds.champions[b.champ].name}</span>
                <em>
                  {b.bans} · {pct(b.bans / Math.max(1, oppProfile.games))}
                </em>
              </li>
            ))}
          </ul>
        </section>
        <section className="mini-card">
          <SectionTitle hint="per-player pool size">Pool depth</SectionTitle>
          <ul className="plain-list">
            {plan.roles.map((r) => (
              <li key={r.role}>
                <span>
                  {ROLE_LABEL[r.role]} · {r.player}
                </span>
                <em>{r.pool.length} champs</em>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
