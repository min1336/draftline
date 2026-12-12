import { useEffect, useMemo, useRef, useState } from "react";
import type { Role } from "../data/types";
import type { DatasetIndex } from "../data/dataset";
import { ROLE_LABEL, ROLE_ORDER, searchChampions } from "../data/dataset";

export function ChampionPicker({
  idx,
  taken,
  role,
  title,
  onPick,
  onClose,
}: {
  idx: DatasetIndex;
  taken: Set<number>;
  role?: Role | "all";
  title: string;
  onPick: (champ: number) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<Role | "all">(role ?? "all");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const results = useMemo(() => searchChampions(idx, query, roleFilter), [idx, query, roleFilter]);

  return (
    <div className="modal-backdrop" onClick={onClose} data-testid="picker">
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            <div className="kicker">Champion picker</div>
            <h3>{title}</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <input
          ref={inputRef}
          className="picker-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results.length > 0) {
              e.preventDefault();
              onPick(results[0]);
              onClose();
            }
          }}
          placeholder="Search a champion — type a name and press Enter"
          data-testid="picker-search"
          aria-label="Search a champion"
        />

        <div className="picker-roles">
          <button
            type="button"
            className={roleFilter === "all" ? "is-active" : ""}
            onClick={() => setRoleFilter("all")}
          >
            All
          </button>
          {ROLE_ORDER.map((r) => (
            <button
              key={r}
              type="button"
              className={roleFilter === r ? "is-active" : ""}
              onClick={() => setRoleFilter(r)}
            >
              {ROLE_LABEL[r]}
            </button>
          ))}
        </div>

        <div className="picker-grid" data-testid="picker-grid">
          {results.map((champ) => {
            const info = idx.ds.champions[champ];
            const isTaken = taken.has(champ);
            return (
              <button
                key={champ}
                type="button"
                className={`pick-tile role-${info.role} ${isTaken ? "is-taken" : ""}`}
                disabled={isTaken}
                onClick={() => {
                  onPick(champ);
                  onClose();
                }}
                data-testid={`pick-${info.name.replace(/[^a-zA-Z]/g, "")}`}
              >
                <span className="pick-tile-name">{info.name}</span>
                <span className="pick-tile-meta">
                  {info.flex >= 0.25 ? "FLEX" : ROLE_LABEL[info.role as Role]} · {info.games}
                </span>
              </button>
            );
          })}
          {results.length === 0 && <p className="muted">No champion matches “{query}”.</p>}
        </div>
      </div>
    </div>
  );
}

export function ChampionSearch({
  idx,
  taken,
  role,
  label,
  onPick,
  onOpen,
}: {
  idx: DatasetIndex;
  taken: Set<number>;
  role?: Role | "all";
  label: string;
  onPick: (champ: number) => void;
  onOpen: () => void;
}) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => searchChampions(idx, query, role ?? "all"), [idx, query, role]);
  const first = results.find((c) => !taken.has(c));

  return (
    <div className="quick-pick">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && first !== undefined) {
            e.preventDefault();
            onPick(first);
            setQuery("");
          }
        }}
        placeholder={label}
        data-testid="champ-search"
        aria-label={label}
      />
      <button type="button" className="btn btn-ghost" onClick={onOpen} data-testid="open-picker">
        Browse
      </button>
      {query && first !== undefined && (
        <div className="quick-hint">
          ⏎ {idx.ds.champions[first].name}
          <span className="muted"> · {idx.ds.champions[first].games} games</span>
        </div>
      )}
    </div>
  );
}
