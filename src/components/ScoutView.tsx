import { useMemo } from "react";
import type { TeamProfile } from "../data/types";
import type { DatasetIndex } from "../data/dataset";
import { ROLE_LABEL, eventLabel, pct, ratio, teamShort } from "../data/dataset";
import { buildInsights, filterGames, topChampions } from "../engine/stats";
import { Confidence, Meter, SectionTitle } from "./ui";

export function ScoutView({
  idx,
  ourProfile,
  oppProfile,
}: {
  idx: DatasetIndex;
  ourProfile: TeamProfile;
  oppProfile: TeamProfile;
}) {
  const insights = useMemo(() => buildInsights(idx, oppProfile, ourProfile), [idx, oppProfile, ourProfile]);
  const bans = topChampions(oppProfile.bans, "bans", 10);
  const picks = topChampions(oppProfile.picks, "picks", 10);

  const headToHead = useMemo(() => {
    const games = filterGames(idx.ds.games, {}).filter((g) => {
      const pair = [g.b, g.r];
      return pair.includes(oppProfile.teamId) && pair.includes(ourProfile.teamId);
    });
    let wins = 0;
    for (const g of games) {
      const won = (g.w === 0) === (g.b === ourProfile.teamId);
      if (won) wins += 1;
    }
    return { games, wins };
  }, [idx, oppProfile.teamId, ourProfile.teamId]);

  const firstPickTotal = Array.from(oppProfile.firstPicks.values()).reduce((s, n) => s + n, 0);
  const topFirst = Array.from(oppProfile.firstPicks.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6);

  return (
    <div className="scout">
      <header className="scout-head">
        <div>
          <div className="kicker">Opponent dossier</div>
          <h1>{oppProfile.name}</h1>
          <p className="muted">
            {oppProfile.games} games · {oppProfile.wins}-{oppProfile.games - oppProfile.wins} ({pct(
              oppProfile.wins / Math.max(1, oppProfile.games),
            )}
            ) · {oppProfile.patchCount} patches · last played {oppProfile.lastPlayed}
          </p>
        </div>
        <div className="scout-h2h">
          <span className="kicker">Head to head in sample</span>
          <strong>
            {headToHead.wins}-{headToHead.games.length - headToHead.wins}
          </strong>
          <em>{headToHead.games.length} games vs {ourProfile.name}</em>
        </div>
        <button type="button" className="btn" onClick={() => window.print()} data-testid="print-scout">
          Print / PDF
        </button>
      </header>

      {oppProfile.games === 0 && (
        <p className="warnings" data-testid="scout-empty">
          No games match this filter for {oppProfile.name}. Widen the event, patch or window filter.
        </p>
      )}

      <section className="scout-insights">
        <SectionTitle hint="Every finding carries its sample">Attack plan</SectionTitle>
        <div className="insight-list">
          {insights.map((i) => (
            <article key={i.id} className="insight" data-testid="insight">
              <header>
                <h3>{i.title}</h3>
                <Confidence level={i.strength} />
              </header>
              <p>{i.detail}</p>
              <footer>{i.evidence}</footer>
            </article>
          ))}
        </div>
      </section>

      <div className="scout-grid">
        <section className="table-card">
          <SectionTitle hint={`${oppProfile.games} games`}>Ban priority</SectionTitle>
          <table>
            <thead>
              <tr>
                <th>Champion</th>
                <th className="num">Bans</th>
                <th className="num">Rate</th>
                <th>G1</th>
                <th>G2</th>
                <th>G3</th>
                <th>G4</th>
                <th>G5</th>
              </tr>
            </thead>
            <tbody>
              {bans.map((b) => (
                <tr key={b.champ}>
                  <td>{idx.ds.champions[b.champ].name}</td>
                  <td className="num">{b.bans}</td>
                  <td className="num">{pct(b.bans / Math.max(1, oppProfile.games))}</td>
                  {b.byGame.map((n, i) => (
                    <td key={i} className="num muted">
                      {n || "·"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="table-card">
          <SectionTitle hint="pick and first-pick share">Pick priority</SectionTitle>
          <table>
            <thead>
              <tr>
                <th>Champion</th>
                <th className="num">Picks</th>
                <th className="num">Rate</th>
                <th className="num">1st</th>
                <th className="num">Record</th>
                <th>G1</th>
                <th>G3</th>
                <th>G5</th>
              </tr>
            </thead>
            <tbody>
              {picks.map((p) => (
                <tr key={p.champ}>
                  <td>{idx.ds.champions[p.champ].name}</td>
                  <td className="num">{p.picks}</td>
                  <td className="num">{pct(p.picks / Math.max(1, oppProfile.games))}</td>
                  <td className="num">{p.firstPicks || "·"}</td>
                  <td className="num">
                    {p.wins}-{p.picks - p.wins}
                  </td>
                  <td className="num muted">{p.byGame[0] || "·"}</td>
                  <td className="num muted">{p.byGame[2] || "·"}</td>
                  <td className="num muted">{p.byGame[4] || "·"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section className="pool-board">
        <SectionTitle hint="champion pool per player · 2025 and 2026 rosters are merged, so one role can list two players">Player pools</SectionTitle>
        <div className="pool-grid">
          {oppProfile.players.map((p) => (
            <article key={p.id} className="pool-card">
              <header>
                <span className="role-tag">{p.role ? ROLE_LABEL[p.role] : "FLEX"}</span>
                <strong>{p.name}</strong>
                <em>
                  {p.wins}-{p.games - p.wins}
                </em>
              </header>
              <ul>
                {p.champs.slice(0, 6).map((c) => (
                  <li key={c.champ}>
                    <span>{idx.ds.champions[c.champ].name}</span>
                    <Meter value={(c.games / Math.max(1, p.games)) * 100} />
                    <em>{c.games}</em>
                  </li>
                ))}
              </ul>
              <footer>
                {p.champs.length} champions · {p.games} games
              </footer>
            </article>
          ))}
        </div>
      </section>

      <div className="scout-grid">
        <section className="mini-card">
          <SectionTitle hint="blue / red split">Side profile</SectionTitle>
          <div className="side-bars">
            <div>
              <span>Blue</span>
              <Meter value={(oppProfile.blue.wins / Math.max(1, oppProfile.blue.games)) * 100} tone="blue" />
              <em>
                {ratio(oppProfile.blue.wins, oppProfile.blue.games)} ·{" "}
                {pct(oppProfile.blue.wins / Math.max(1, oppProfile.blue.games))}
              </em>
            </div>
            <div>
              <span>Red</span>
              <Meter value={(oppProfile.red.wins / Math.max(1, oppProfile.red.games)) * 100} tone="red" />
              <em>
                {ratio(oppProfile.red.wins, oppProfile.red.games)} ·{" "}
                {pct(oppProfile.red.wins / Math.max(1, oppProfile.red.games))}
              </em>
            </div>
          </div>
        </section>

        <section className="mini-card">
          <SectionTitle hint={`${firstPickTotal} first picks`}>First-pick priority</SectionTitle>
          <ul className="plain-list">
            {topFirst.map(([champ, n]) => (
              <li key={champ}>
                <span>{idx.ds.champions[champ].name}</span>
                <em>
                  {n} · {pct(n / Math.max(1, firstPickTotal))}
                </em>
              </li>
            ))}
          </ul>
        </section>

        <section className="mini-card">
          <SectionTitle hint="what opposing staffs ban">Feared by others</SectionTitle>
          <ul className="plain-list">
            {topChampions(oppProfile.bannedAgainst, "bans", 6).map((b) => (
              <li key={b.champ}>
                <span>{idx.ds.champions[b.champ].name}</span>
                <em>
                  {b.bans} bans · {pct(b.bans / Math.max(1, oppProfile.games))}
                </em>
              </li>
            ))}
          </ul>
        </section>

        <section className="mini-card">
          <SectionTitle hint="sample make-up">Coverage</SectionTitle>
          <ul className="plain-list">
            {oppProfile.events.slice(0, 6).map((e) => (
              <li key={e}>
                <span>{eventLabel(idx, e)}</span>
              </li>
            ))}
            <li>
              <span>Team rating</span>
              <em>{Math.round(idx.teamById.get(oppProfile.teamId)?.rating ?? 1500)}</em>
            </li>
          </ul>
        </section>
      </div>

      <p className="muted small scout-note">
        {teamShort(idx, oppProfile.teamId)} sample: {oppProfile.games} games from {oppProfile.events.length} events,
        filtered in the top bar. Small samples are labelled — the confidence dots show strong (12+), medium (5–11) and
        thin (under 5) evidence.
      </p>
    </div>
  );
}
