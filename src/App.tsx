import { useEffect, useMemo, useState } from "react";
import type { Dataset, Filters } from "./data/types";
import { indexDataset } from "./data/dataset";
import { buildTeamProfile } from "./engine/stats";
import { newDraft, replayGame, type DraftState } from "./engine/draft";
import { DraftRoom } from "./components/DraftRoom";
import { ScoutView } from "./components/ScoutView";
import { SeriesView } from "./components/SeriesView";
import { MethodView } from "./components/MethodView";

type View = "draft" | "scout" | "series" | "method";

const VIEWS: { id: View; label: string; hint: string }[] = [
  { id: "draft", label: "Draft Room", hint: "Live Fearless board" },
  { id: "scout", label: "Scout", hint: "Opponent dossier" },
  { id: "series", label: "Series Plan", hint: "Bo3 / Bo5 pool budget" },
  { id: "method", label: "Method", hint: "Data & model card" },
];

const SAVE_VERSION = 1;

interface SavedState {
  version: number;
  dataset: string;
  view: View;
  ourTeamId: string;
  oppTeamId: string;
  draft: DraftState;
}

/** A saved draft only makes sense against the dataset it was built on. */
function savedDraftIsUsable(saved: SavedState | null, datasetGenerated: string): boolean {
  if (!saved || saved.version !== SAVE_VERSION || saved.dataset !== datasetGenerated) return false;
  const draft = saved.draft;
  if (!draft || !Array.isArray(draft.actions)) return false;
  if (draft.actions.length > 20) return false;
  return draft.actions.every((a) => a && typeof a.champ === "number" && a.champ >= 0);
}

function loadSaved(): SavedState | null {
  try {
    const raw = localStorage.getItem("draftline.v1");
    if (!raw) return null;
    return JSON.parse(raw) as SavedState;
  } catch {
    return null;
  }
}

export default function App() {
  const [ds, setDs] = useState<Dataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>("draft");
  const [ourTeamId, setOurTeamId] = useState<string>("");
  const [oppTeamId, setOppTeamId] = useState<string>("");
  const [filters, setFilters] = useState<Filters>({});
  const [draft, setDraft] = useState<DraftState>(newDraft());

  useEffect(() => {
    let alive = true;
    fetch(`${import.meta.env.BASE_URL}data/dataset.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`dataset ${r.status}`);
        return r.json() as Promise<Dataset>;
      })
      .then((data) => {
        if (!alive) return;
        setDs(data);
        const saved = loadSaved();
        const c9 = data.teams.find((t) => t.name === "Cloud9 Kia") ?? data.teams[0];
        const our = saved?.ourTeamId ?? c9.id;
        const fallbackOpp =
          data.teams.find((t) => t.id !== our && t.region === c9.region) ?? data.teams.find((t) => t.id !== our);
        setOurTeamId(our);
        setOppTeamId(saved?.oppTeamId ?? fallbackOpp?.id ?? data.teams[0].id);
        if (saved?.view) setView(saved.view);
        if (savedDraftIsUsable(saved, data.generated)) setDraft(saved!.draft);
      })
      .catch((e: Error) => setError(e.message));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ds || !ourTeamId) return;
    const payload: SavedState = {
      version: SAVE_VERSION,
      dataset: ds.generated,
      view,
      ourTeamId,
      oppTeamId,
      draft,
    };
    try {
      localStorage.setItem("draftline.v1", JSON.stringify(payload));
    } catch {
      /* storage is optional */
    }
  }, [ds, view, ourTeamId, oppTeamId, draft]);

  const idx = useMemo(() => (ds ? indexDataset(ds) : null), [ds]);
  const ourProfile = useMemo(
    () => (idx && ourTeamId ? buildTeamProfile(idx, ourTeamId, filters) : null),
    [idx, ourTeamId, filters],
  );
  const oppProfile = useMemo(
    () => (idx && oppTeamId ? buildTeamProfile(idx, oppTeamId, filters) : null),
    [idx, oppTeamId, filters],
  );

  if (error) {
    return (
      <div className="boot boot-error" data-testid="boot-error">
        <h1>Draftline could not load its data set</h1>
        <p>{error}</p>
        <p className="muted">Run `python3 tools/build_dataset.py` to regenerate `public/data/dataset.json`.</p>
      </div>
    );
  }

  if (!ds || !idx || !ourProfile || !oppProfile) {
    return (
      <div className="boot" data-testid="boot">
        <div className="boot-mark">DRAFTLINE</div>
        <p className="muted">Loading the GRID draft archive…</p>
      </div>
    );
  }

  const teams = ds.teams.filter((t) => t.games > 0);
  const events = ds.events
    .map((e, i) => ({ ...e, id: i }))
    .filter((e) => ds.teams.some((t) => t.events.includes(e.id)));

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <div className="brand-mark" aria-hidden>
            <svg viewBox="0 0 32 32" width="26" height="26">
              <path d="M4 26V6h5l7 9 7-9h5v20h-5V14l-7 9-7-9v12z" fill="currentColor" />
            </svg>
          </div>
          <div>
            <div className="brand-name">DRAFTLINE</div>
            <div className="brand-sub">Fearless draft command center</div>
          </div>
        </div>

        <nav className="tabs" aria-label="Views">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`tab ${view === v.id ? "is-active" : ""}`}
              onClick={() => setView(v.id)}
              data-testid={`tab-${v.id}`}
            >
              <span>{v.label}</span>
              <em>{v.hint}</em>
            </button>
          ))}
        </nav>

        <div className="data-badge" title={ds.source.name}>
          <strong>{ds.counts.games.toLocaleString()}</strong>
          <span>GRID drafts</span>
          <em>
            {ds.counts.from.slice(0, 7)} → {ds.counts.to.slice(0, 7)}
          </em>
        </div>
      </header>

      {view !== "method" && (
        <section className="context" aria-label="Matchup and filters">
          <label className="field">
            <span>Our team</span>
            <select
              value={ourTeamId}
              onChange={(e) => {
                const next = e.target.value;
                setOurTeamId(next);
                setDraft(newDraft(draft.template, draft.ourSide));
                if (next === oppTeamId) {
                  const other = teams.find((t) => t.id !== next);
                  if (other) setOppTeamId(other.id);
                }
              }}
              data-testid="select-our-team"
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.games})
                </option>
              ))}
            </select>
          </label>
          <div className="versus">vs</div>
          <label className="field">
            <span>Opponent</span>
            <select
              value={oppTeamId}
              onChange={(e) => setOppTeamId(e.target.value)}
              data-testid="select-opp-team"
            >
              {teams
                .filter((t) => t.id !== ourTeamId)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.games})
                  </option>
                ))}
            </select>
          </label>

          <div className="spacer" />

          <label className="field field-sm">
            <span>Event</span>
            <select
              value={filters.eventId ?? ""}
              onChange={(e) =>
                setFilters({ ...filters, eventId: e.target.value === "" ? undefined : Number(e.target.value) })
              }
            >
              <option value="">All events</option>
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.league} · {e.title}
                </option>
              ))}
            </select>
          </label>
          <label className="field field-sm">
            <span>Patch</span>
            <select
              value={filters.patch ?? ""}
              onChange={(e) =>
                setFilters({ ...filters, patch: e.target.value === "" ? undefined : Number(e.target.value) })
              }
            >
              <option value="">All patches</option>
              {ds.patches.map((p, i) =>
                i === 0 ? null : (
                  <option key={p} value={i}>
                    {p}
                  </option>
                ),
              )}
            </select>
          </label>
          <label className="field field-sm">
            <span>Window</span>
            <select
              value={filters.since ?? ""}
              onChange={(e) => setFilters({ ...filters, since: e.target.value || undefined })}
            >
              <option value="">All time</option>
              <option value="2026-01-01">2026 only</option>
              <option value="2026-06-01">Since 2026-06</option>
            </select>
          </label>
        </section>
      )}

      <main className="main">
        {view === "draft" && (
          <DraftRoom
            idx={idx}
            ourTeamId={ourTeamId}
            oppTeamId={oppTeamId}
            ourProfile={ourProfile}
            oppProfile={oppProfile}
            draft={draft}
            setDraft={setDraft}
          />
        )}
        {view === "scout" && <ScoutView idx={idx} ourProfile={ourProfile} oppProfile={oppProfile} />}
        {view === "series" && <SeriesView idx={idx} ourProfile={ourProfile} oppProfile={oppProfile} />}
        {view === "method" && <MethodView idx={idx} />}
      </main>

      <footer className="foot">
        <span>
          Data: official GRID League of Legends feeds via the Cloud9 × JetBrains hackathon data set. Aggregates only.
        </span>
        <span className="muted">
          Draftline is a coaching aid. It is not endorsed by Riot Games and does not reflect the views of Riot Games
          or anyone officially involved in producing or managing League of Legends. League of Legends and Riot Games
          are trademarks or registered trademarks of Riot Games, Inc.
        </span>
      </footer>
    </div>
  );
}

export { replayGame };
