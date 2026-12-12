import type { DatasetIndex } from "../data/dataset";
import type { DraftState } from "../engine/draft";
import { draftSteps, currentStep } from "../engine/draft";
import type { DraftStep } from "../engine/draft";

export function SequenceRail({
  idx,
  state,
  selected,
  onSelect,
}: {
  idx: DatasetIndex;
  state: DraftState;
  selected: number | null;
  onSelect: (step: number | null) => void;
}) {
  const steps = draftSteps(state.template);
  const now = currentStep(state);
  const byStep = new Map(state.actions.map((a) => [a.step, a]));

  const groups: { key: string; label: string; steps: DraftStep[] }[] = [];
  for (const s of steps) {
    const key = `${s.kind}-${s.phase}`;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.steps.push(s);
    else groups.push({ key, label: `${s.kind === "ban" ? "Ban" : "Pick"} ${s.phase}`, steps: [s] });
  }

  return (
    <div className="rail" aria-label="Draft order" data-testid="rail">
      {groups.map((group) => (
        <div key={group.key} className={`rail-group rail-${group.key}`}>
          <span className="rail-label">{group.label}</span>
          <div className="rail-steps">
            {group.steps.map((s) => {
              const action = byStep.get(s.index);
              const isNow = now?.index === s.index;
              return (
                <button
                  key={s.index}
                  type="button"
                  className={`step step-${s.side} ${action ? "is-done" : ""} ${isNow ? "is-now" : ""} ${
                    selected === s.index ? "is-selected" : ""
                  }`}
                  title={
                    action
                      ? `${s.kind === "ban" ? "Ban" : "Pick"} ${idx.ds.champions[action.champ].name} (${s.side})`
                      : `${s.side} ${s.kind}`
                  }
                  onClick={() => onSelect(selected === s.index ? null : s.index)}
                  data-testid={`step-${s.index}`}
                  aria-current={isNow ? "step" : undefined}
                >
                  <span className="step-side">{s.side === "blue" ? "B" : "R"}</span>
                  <span className="step-champ">
                    {action ? idx.ds.champions[action.champ].name : isNow ? "•" : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
