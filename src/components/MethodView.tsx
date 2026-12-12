import type { DatasetIndex } from "../data/dataset";
import { pct } from "../data/dataset";
import { SectionTitle } from "./ui";

export function MethodView({ idx }: { idx: DatasetIndex }) {
  const { ds } = idx;
  const m = ds.model;

  return (
    <div className="method">
      <header className="method-head">
        <div className="kicker">Method & model card</div>
        <h1>How Draftline turns {ds.counts.games.toLocaleString()} drafts into a decision</h1>
        <p className="muted">
          Everything below is computed from the official GRID League of Legends fight feed shipped for this hackathon:
          {" "}
          {ds.counts.series} series, {ds.counts.games} complete drafts, {ds.counts.events} events,{" "}
          {ds.counts.from} to {ds.counts.to}.
        </p>
      </header>

      <section className="method-grid">
        <article className="method-card">
          <SectionTitle hint="pipeline">1 · Ingest</SectionTitle>
          <ol className="steps">
            <li>
              <strong>Stream the feed.</strong> Each series is a <code>.jsonl.zst</code> event stream.{" "}
              <code>tools/extract_grid.py</code> keeps only draft events, sides, patch, winner and game length.
            </li>
            <li>
              <strong>Validate.</strong> A game is accepted only with exactly ten bans, ten picks, no duplicate
              champion, and a pick sequence matching one of the two professional orders (blue-first or red-first).
            </li>
            <li>
              <strong>Attribute players.</strong> The GRID roster table maps every pick to the player who played it, so
              champion pools are per player, not per team.
            </li>
            <li>
              <strong>Normalise.</strong> Sponsor renames (Team Liquid Honda → Team Liquid, KIWOOM DRX → DRX) collapse to
              one identity.
            </li>
          </ol>
          <p className="muted small">
            Accepted: {ds.validation.gamesWithTenBansAndTenPicks.toLocaleString()} games. Rejected feeds are counted by
            reason and never silently dropped.
          </p>
        </article>

        <article className="method-card">
          <SectionTitle hint="unsupervised">2 · Infer roles</SectionTitle>
          <p>
            The feed has no role column. Every professional line-up still has exactly one champion per role, so the
            champion-to-role table is recovered by an EM-style solver over all {ds.validation.teamsChecked.toLocaleString()}{" "}
            line-ups: each line-up picks the permutation of roles that best matches the current table, then the table is
            re-estimated from those assignments, for twelve rounds.
          </p>
          <p className="muted small">
            {ds.validation.teamsWithFiveDistinctRoles.toLocaleString()} of{" "}
            {ds.validation.teamsChecked.toLocaleString()} line-ups ({pct(ds.validation.roleCoverage ?? 0, 1)}) admit a
            perfect five-role assignment with the resulting table; the rest are genuine flex drafts.
          </p>
        </article>

        <article className="method-card">
          <SectionTitle hint="model card">3 · Draft edge</SectionTitle>
          <p>
            Win probability is a three-parameter logistic model fitted on the sample:
          </p>
          <pre className="formula">
{`P(blue wins) = σ( a + b·(eloBlue − eloRed)/400 + c·(strengthBlue − strengthRed) )

a = ${m.coefficients.intercept}   b = ${m.coefficients.team}   c = ${m.coefficients.draft}`}
          </pre>
          <p>
            Team strength is a chronological Elo (K = 24, start 1500). Champion strength is the champion's win surplus{" "}
            <em>relative to the team that picked it</em>, shrunk toward zero with K = 50, so strong rosters do not make
            their champions look strong. Strength is refitted inside every cross-validation fold.
          </p>
          <p className="muted small">
            "Draft edge" is the difference between the model's probability with the current draft and the same match-up
            with both drafts held neutral. It is a coaching signal, not a prediction of a specific game.
          </p>
        </article>

        <article className="method-card">
          <SectionTitle hint="5-fold, out of fold">4 · Validation</SectionTitle>
          <table className="tiny-table">
            <thead>
              <tr>
                <th>Metric</th>
                <th className="num">Draftline</th>
                <th className="num">Baseline</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Accuracy</td>
                <td className="num">{(m.cvMean.accuracy * 100).toFixed(1)}%</td>
                <td className="num">{(m.baseline.accuracy * 100).toFixed(1)}%</td>
              </tr>
              <tr>
                <td>Log loss</td>
                <td className="num">{m.cvMean.logLoss.toFixed(3)}</td>
                <td className="num">{m.baseline.logLoss.toFixed(3)}</td>
              </tr>
              <tr>
                <td>Brier</td>
                <td className="num">{m.cvMean.brier.toFixed(3)}</td>
                <td className="num">{m.baseline.brier.toFixed(3)}</td>
              </tr>
              <tr>
                <td>Games</td>
                <td className="num">{m.n.toLocaleString()}</td>
                <td className="num">{m.baseline.n.toLocaleString()}</td>
              </tr>
            </tbody>
          </table>
          <p className="muted small">
            Baseline = always pick the more common side (blue {pct(m.baseline.accuracy, 1)} in this sample).
          </p>
          <div className="calib">
            {m.calibration.map((c) => (
              <div key={c.bin} className="calib-row">
                <span>{c.bin}</span>
                <div className="calib-bar">
                  <span style={{ width: `${c.observed * 100}%` }} />
                </div>
                <em>
                  {pct(c.observed)} <span className="muted">n={c.n}</span>
                </em>
              </div>
            ))}
          </div>
          <p className="muted small">Out-of-fold calibration: predicted bucket vs. observed win rate.</p>
        </article>

        <article className="method-card">
          <SectionTitle hint="honest limits">5 · Limits</SectionTitle>
          <ul className="limits">
            <li>
              The feed covers LCK, LEC, LCS and LTA (north and south). Ratings are comparable inside that pool; a
              cross-region match-up inherits the model's uncertainty.
            </li>
            <li>
              Draft explains part of the outcome, not all of it. The gauge deliberately separates team rating from
              draft edge so staffs can see which part they control.
            </li>
            <li>
              Bans are attributed to a team and a game, not to a draft phase: the feed timestamps bans in pairs, so
              phase-2 ban order is not always recoverable. Pick order is exact and validated.
            </li>
            <li>
              Champion roles are inferred, not official. Flex champions are marked and may be assigned to any open
              slot.
            </li>
            <li>
              The data is licensed for hackathon use only. This app ships aggregates — counts, ratings, role labels —
              never raw feeds, and the build scripts read the feeds from outside the repository.
            </li>
          </ul>
        </article>

        <article className="method-card">
          <SectionTitle hint="reproduce">6 · Rebuild</SectionTitle>
          <pre className="formula">
{`git clone https://github.com/cloud9esports/stl-hackathon-2026-grid-starter ../stl-data
python3 tools/extract_grid.py --data-dir ../stl-data --out work/games.jsonl
python3 tools/build_dataset.py --games work/games.jsonl \\
    --meta ../stl-data/meta --out public/data/dataset.json
npm ci && npm run verify`}
          </pre>
          <p className="muted small">
            Aggregates are {Math.round(JSON.stringify(ds).length / 1024)} KB of JSON; the raw feeds stay outside the
            repository. The build is deterministic apart from the shuffle seed used for cross-validation.
          </p>
        </article>
      </section>

      <footer className="method-foot">
        <span>
          Source: {ds.source.name}. {ds.source.note}
        </span>
        <span className="muted">
          Draftline is not endorsed by Riot Games. League of Legends and Riot Games are trademarks of Riot Games, Inc.
        </span>
      </footer>
    </div>
  );
}
