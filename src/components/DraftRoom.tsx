import { useMemo, useState } from "react";
import type { Role, TeamProfile } from "../data/types";
import type { DatasetIndex } from "../data/dataset";
import { ROLE_LABEL, eventLabel, pct, signed, teamName } from "../data/dataset";
import type { DraftState } from "../engine/draft";
import {
  applyAction,
  canPlay,
  currentStep,
  draftSteps,
  isComplete,
  nextGame,
  reassignRole,
  replayGame,
  resetDraft,
  spentChampions,
  undo,
} from "../engine/draft";
import { edgeSnapshot } from "../engine/model";
import { suggestions } from "../engine/recommend";
import { buildInsights } from "../engine/stats";
import { TeamPanel } from "./TeamPanel";
import { SequenceRail } from "./SequenceRail";
import { EdgeGauge } from "./EdgeGauge";
import { Suggestions } from "./Suggestions";
import { ChampionPicker, ChampionSearch } from "./ChampionPicker";
import { Confidence, SectionTitle } from "./ui";

function FinalRead({
  idx,
  items,
  ourSide,
  probability,
  draftEdge,
}: {
  idx: DatasetIndex;
  items: { champ: number; side: "blue" | "red"; delta: number; probability: number; step: number }[];
  ourSide: "blue" | "red";
  probability: number;
  draftEdge: number;
}) {
  return (
    <div className="suggest is-done" data-testid="suggestions">
      <div className="suggest-head">
        <div>
          <div className="kicker">Draft complete</div>
          <h3>
            Final read · {pct(probability, 1)} to win · draft {signed(draftEdge)} pts
          </h3>
        </div>
        <span className="muted small">Biggest swings in pick order</span>
      </div>
      <ol className="suggest-list">
        {items.map((item) => (
          <li key={`${item.champ}-${item.side}`}>
            <div className={`srow ${item.side === ourSide ? "is-ours" : ""}`}>
              <span className="srow-rank" title={`step ${item.step + 1}`}>
                {item.side === ourSide ? "US" : "OPP"}
              </span>
              <span className={`srow-champ role-${idx.ds.champions[item.champ].role}`}>
                <strong>{idx.ds.champions[item.champ].name}</strong>
                <em>{idx.ds.champions[item.champ].games} games</em>
              </span>
              <span className="srow-score">
                <em>
                  #{item.step + 1} · {pct(item.probability, 1)}
                </em>
              </span>
              <span className="srow-why">
                <span className={`reason ${item.delta >= 0 ? "reason-impact" : "reason-contest"}`}>
                  {item.delta >= 0 ? "raises" : "lowers"} our win probability
                </span>
              </span>
              <span className={`srow-edge ${item.delta >= 0 ? "up" : "down"}`}>{signed(item.delta)} pts</span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

interface Props {
  idx: DatasetIndex;
  ourTeamId: string;
  oppTeamId: string;
  ourProfile: TeamProfile;
  oppProfile: TeamProfile;
  draft: DraftState;
  setDraft: (next: DraftState) => void;
}

export function DraftRoom({ idx, ourTeamId, oppTeamId, ourProfile, oppProfile, draft, setDraft }: Props) {
  const [selected, setSelected] = useState<number | null>(null);
  const [picker, setPicker] = useState<{ role: Role | "all"; title: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const step = currentStep(draft);
  const spent = useMemo(() => spentChampions(draft), [draft]);
  const edge = useMemo(() => edgeSnapshot(idx, draft, ourTeamId, oppTeamId), [idx, draft, ourTeamId, oppTeamId]);
  const set = useMemo(
    () => suggestions(idx, draft, ourTeamId, oppTeamId, ourProfile, oppProfile),
    [idx, draft, ourTeamId, oppTeamId, ourProfile, oppProfile],
  );
  const insights = useMemo(() => buildInsights(idx, oppProfile, ourProfile).slice(0, 3), [idx, oppProfile, ourProfile]);
  const selectedAction = selected !== null ? draft.actions.find((a) => a.step === selected) : undefined;
  const ourTurn = step?.side === draft.ourSide;

  const roleOf = (champ: number) => idx.ds.champions[champ];

  const play = (champ: number) => {
    if (!canPlay(draft, champ)) return;
    const next = applyAction(draft, champ, roleOf(champ));
    if (next === draft) {
      const info = idx.ds.champions[champ];
      setNotice(
        `${info.name} has no open ${info.role} slot — move a pick or choose a flex champion.`,
      );
      return;
    }
    setNotice(null);
    setDraft(next);
    setSelected(null);
  };

  const playTheirs = () => {
    let next = draft;
    let guard = 0;
    while (guard < 22) {
      const s = currentStep(next);
      if (!s || s.side === next.ourSide) break;
      const pickSet = suggestions(idx, next, ourTeamId, oppTeamId, ourProfile, oppProfile);
      const choice = pickSet.items[0];
      if (!choice) break;
      next = applyAction(next, choice.champ, idx.ds.champions[choice.champ]);
      guard += 1;
    }
    setDraft(next);
    setSelected(null);
  };

  const replayOptions = useMemo(() => {
    const games = (idx.gamesByTeam.get(ourTeamId) ?? []).slice(0, 40);
    return games;
  }, [idx, ourTeamId]);

  return (
    <div className="room">
      <div className="room-bar">
        <div className="game-pill">
          <span className="kicker">Series state</span>
          <strong>Game {draft.gameNumber}</strong>
          <em>
            {draft.template === "blue-first" ? "Blue-first order" : "Red-first order"} ·{" "}
            {draft.fearless.length} Fearless champions spent
          </em>
        </div>

        <div className="room-actions">
          <button
            type="button"
            className="btn"
            onClick={() => setDraft(undo(draft))}
            disabled={draft.actions.length === 0}
            data-testid="undo"
          >
            ↩ Undo
          </button>
          <button type="button" className="btn" onClick={() => setDraft(resetDraft(draft))} data-testid="reset">
            Reset draft
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setDraft(nextGame(draft))}
            disabled={!isComplete(draft) || draft.gameNumber >= 5}
            data-testid="next-game"
            title="Bank this game's picks as Fearless exclusions and start the next game"
          >
            Game {Math.min(5, draft.gameNumber + 1)} →
          </button>
          <button
            type="button"
            className="btn btn-accent"
            onClick={playTheirs}
            disabled={!step || ourTurn}
            data-testid="play-theirs"
          >
            Simulate their turn
          </button>
          <label className="field field-inline">
            <span>Our side</span>
            <select
              value={draft.ourSide}
              onChange={(e) => setDraft({ ...draft, ourSide: e.target.value as "blue" | "red", actions: [] })}
              data-testid="select-our-side"
            >
              <option value="blue">Blue</option>
              <option value="red">Red</option>
            </select>
          </label>
          <label className="field field-inline">
            <span>Order</span>
            <select
              value={draft.template}
              onChange={(e) => setDraft({ ...draft, template: e.target.value as DraftState["template"], actions: [] })}
              data-testid="select-template"
            >
              <option value="blue-first">Blue first pick</option>
              <option value="red-first">Red first pick</option>
            </select>
          </label>
          <label className="field field-inline">
            <span>Replay</span>
            <select
              value=""
              onChange={(e) => {
                const game = replayOptions.find((g) => g.sid + "-" + g.g === e.target.value);
                if (game) {
                  setDraft(replayGame(game, ourTeamId, (c) => idx.ds.champions[c]));
                  setSelected(null);
                }
              }}
              data-testid="select-replay"
            >
              <option value="">Real game…</option>
              {replayOptions.map((g) => (
                <option key={`${g.sid}-${g.g}`} value={`${g.sid}-${g.g}`}>
                  {g.d} · {teamName(idx, g.b === ourTeamId ? g.r : g.b)} · G{g.g}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="room-grid">
        <TeamPanel
          idx={idx}
          state={draft}
          side="blue"
          teamId={draft.ourSide === "blue" ? ourTeamId : oppTeamId}
          profile={draft.ourSide === "blue" ? ourProfile : oppProfile}
          isOur={draft.ourSide === "blue"}
          selected={selected}
          selectedRole={selectedAction?.role ?? null}
          onSelect={setSelected}
          onEmptySlot={(role) => {
            if (ourTurn && step?.kind === "pick") setPicker({ role, title: `Pick for ${ROLE_LABEL[role]}` });
          }}
          onSwap={(role) => {
            if (selectedAction) {
              const index = draft.actions.findIndex((a) => a.step === selectedAction.step);
              setDraft(reassignRole(draft, index, role));
              setSelected(null);
            }
          }}
        />

        <div className="stage">
          <SequenceRail idx={idx} state={draft} selected={selected} onSelect={setSelected} />

          <div className="stage-row">
            <EdgeGauge edge={edge} label={`${ourProfile.name} vs ${oppProfile.name}`} />
            <div className="turn-box">
              <div className="kicker">On the clock</div>
              <div className={`turn-side turn-${step?.side ?? "none"}`}>
                {step ? `${step.side === "blue" ? "Blue" : "Red"} ${step.kind}` : "Complete"}
              </div>
              <div className="muted small">
                {step
                  ? `${step.side === draft.ourSide ? "Us" : oppProfile.name} · step ${step.index + 1} of ${
                      draftSteps(draft.template).length
                    }`
                  : "Both line-ups are locked"}
              </div>
              {ourTurn && step?.kind === "pick" && (
                <div className="muted small">
                  Role still open:{" "}
                  {["top", "jungle", "mid", "bot", "support"]
                    .filter((r) => !draft.actions.some((a) => a.kind === "pick" && a.side === step.side && a.role === r))
                    .map((r) => ROLE_LABEL[r as Role])
                    .join(" / ") || "full"}
                </div>
              )}
            </div>
          </div>

          <div className="stage-controls">
            <ChampionSearch
              idx={idx}
              taken={spent}
              role={ourTurn && step?.kind === "pick" ? "all" : "all"}
              label={
                isComplete(draft)
                  ? "Draft complete — start game 2 or replay a game"
                  : ourTurn
                    ? `Type a champion to ${step?.kind ?? "play"} — Enter`
                    : "Waiting on the opponent"
              }
              onPick={(champ) => {
                if (!ourTurn) {
                  setNotice("Waiting on the opponent — use “Simulate their turn” or pick after their move.");
                  return;
                }
                play(champ);
              }}
              onOpen={() => setPicker({ role: "all", title: ourTurn ? `Our ${step?.kind ?? "pick"}` : "Champion list" })}
            />
            {notice && (
              <div className="notice" role="status" data-testid="notice">
                {notice}
              </div>
            )}
            <div className="fearless-pool" data-testid="fearless-pool">
              <span className="kicker">Fearless pool</span>
              {draft.fearless.length === 0 ? (
                <span className="muted small">Nothing spent yet — game 1</span>
              ) : (
                <div className="fp-chips">
                  {draft.fearless.slice(0, 14).map((c) => (
                    <span key={c} className="fp-chip">
                      {idx.ds.champions[c].name}
                    </span>
                  ))}
                  {draft.fearless.length > 14 && <span className="fp-chip">+{draft.fearless.length - 14}</span>}
                </div>
              )}
            </div>
          </div>

        </div>

        <TeamPanel
          idx={idx}
          state={draft}
          side="red"
          teamId={draft.ourSide === "red" ? ourTeamId : oppTeamId}
          profile={draft.ourSide === "red" ? ourProfile : oppProfile}
          isOur={draft.ourSide === "red"}
          selected={selected}
          selectedRole={selectedAction?.role ?? null}
          onSelect={setSelected}
          onEmptySlot={(role) => {
            if (ourTurn && step?.kind === "pick") setPicker({ role, title: `Pick for ${ROLE_LABEL[role]}` });
          }}
          onSwap={(role) => {
            if (selectedAction) {
              const index = draft.actions.findIndex((a) => a.step === selectedAction.step);
              setDraft(reassignRole(draft, index, role));
              setSelected(null);
            }
          }}
        />
      </div>

      <div className="room-bottom">
      {isComplete(draft) ? (
        <FinalRead
          items={edge.steps
            .filter((s) => s.action.kind === "pick")
            .map((s) => ({
              ...s,
              champ: s.action.champ,
              side: s.action.side,
              step: s.action.step,
              delta: s.delta * 100,
            }))
            .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
            .slice(0, 6)}
          idx={idx}
          ourSide={draft.ourSide}
          probability={edge.probability}
          draftEdge={edge.draftEdge}
        />
      ) : (
        <Suggestions idx={idx} set={set} onPick={play} disabled={!ourTurn} />
      )}

      <section className="opponent-brief">
        <SectionTitle hint={`${oppProfile.games} games · ${oppProfile.patchCount} patches · last ${oppProfile.lastPlayed}`}>
          Opponent brief — {oppProfile.name}
        </SectionTitle>
        <div className="brief-grid">
          {insights.map((insight) => (
            <article key={insight.id} className="brief-card" data-testid="insight-card">
              <header>
                <h4>{insight.title}</h4>
                <Confidence level={insight.strength} />
              </header>
              <p>{insight.detail}</p>
              <footer>{insight.evidence}</footer>
            </article>
          ))}
          <article className="brief-card brief-bans">
            <header>
              <h4>Ban list (recent sample)</h4>
            </header>
            <div className="chip-wrap">
              {Array.from(oppProfile.bans.values())
                .sort((a, b) => b.bans - a.bans)
                .slice(0, 6)
                .map((b) => (
                  <span key={b.champ} className="chip chip-red">
                    {idx.ds.champions[b.champ].name} {b.bans}/{oppProfile.games}
                  </span>
                ))}
            </div>
            <footer>
              {eventLabel(idx, oppProfile.events[0] ?? 0)} · edge impact shown per pick:{" "}
              {signed(edge.draftEdge)} pts
            </footer>
          </article>
        </div>
      </section>
      </div>

      {picker && (
        <ChampionPicker
          idx={idx}
          taken={spent}
          role={picker.role}
          title={picker.title}
          onPick={play}
          onClose={() => setPicker(null)}
        />
      )}

      <div className="sr-only" aria-live="polite">
        {pct(edge.probability, 1)} win probability, draft edge {signed(edge.draftEdge)} points.
      </div>
    </div>
  );
}
