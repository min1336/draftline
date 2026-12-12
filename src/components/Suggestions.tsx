import type { DatasetIndex } from "../data/dataset";
import { ROLE_LABEL, signed } from "../data/dataset";
import type { Suggestion, SuggestionSet } from "../engine/recommend";
import { Meter } from "./ui";

export function Suggestions({
  idx,
  set,
  onPick,
  disabled,
}: {
  idx: DatasetIndex;
  set: SuggestionSet;
  onPick: (champ: number) => void;
  disabled?: boolean;
}) {
  if (!set.step) {
    return (
      <div className="suggest is-done" data-testid="suggestions">
        <div className="suggest-head">
          <h3>Draft complete</h3>
        </div>
        <p className="muted">Both line-ups are full. Export the report or start the next game of the series.</p>
      </div>
    );
  }

  return (
    <div className={`suggest ${set.side === "theirs" ? "is-theirs" : "is-ours"}`} data-testid="suggestions">
      <div className="suggest-head">
        <div>
          <div className="kicker">{set.side === "ours" ? "Our turn" : "Their turn"} · {set.kind}</div>
          <h3>{set.title}</h3>
        </div>
        <span className="muted small">
          {set.items.length > 0 && set.side === "theirs" && set.items.every((i) => i.samples === 0)
            ? "No games in this filter — projection falls back to meta presence."
            : set.note}
        </span>
      </div>

      <ol className="suggest-list" data-testid="suggestion-list">
        {set.items.map((item, i) => (
          <SuggestionRow
            key={item.champ}
            idx={idx}
            item={item}
            rank={i + 1}
            onPick={() => onPick(item.champ)}
            disabled={disabled || set.side !== "ours"}
          />
        ))}
      </ol>
    </div>
  );
}

function SuggestionRow({
  idx,
  item,
  rank,
  onPick,
  disabled,
}: {
  idx: DatasetIndex;
  item: Suggestion;
  rank: number;
  onPick: () => void;
  disabled?: boolean;
}) {
  const info = idx.ds.champions[item.champ];
  return (
    <li>
      <button type="button" className={`srow ${disabled ? "is-static" : ""}`} onClick={onPick} disabled={disabled} data-testid={`suggest-${info.name.replace(/[^a-zA-Z]/g, "")}`}>
        <span className="srow-rank">{rank}</span>
        <span className={`srow-champ role-${info.role}`}>
          <strong>{info.name}</strong>
          <em>
            {info.flex >= 0.25 ? "FLEX" : ROLE_LABEL[info.role as keyof typeof ROLE_LABEL]} · {info.games} games
          </em>
        </span>
        <span className="srow-score">
          <Meter value={item.score} tone={item.edge >= 0 ? "cyan" : "red"} />
          <em>{item.score}</em>
        </span>
        <span className="srow-why">
          {item.reasons.slice(0, 3).map((r, i) => (
            <span key={i} className={`reason reason-${r.kind}`}>
              {r.text}
            </span>
          ))}
        </span>
        {Math.abs(item.edge) >= 0.05 && (
          <span className={`srow-edge ${item.edge >= 0 ? "up" : "down"}`}>{signed(item.edge)} pts</span>
        )}
      </button>
    </li>
  );
}
