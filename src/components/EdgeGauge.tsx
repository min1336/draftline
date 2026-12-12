import { pct, signed } from "../data/dataset";
import type { EdgeSnapshot } from "../engine/model";
import { Sparkline } from "./ui";

export function EdgeGauge({ edge, label }: { edge: EdgeSnapshot; label: string }) {
  const percent = edge.probability * 100;
  const tone = edge.draftEdge >= 0.05 ? "up" : edge.draftEdge <= -0.05 ? "down" : "flat";
  const values = [edge.neutral, ...edge.steps.map((s) => s.probability)];
  return (
    <div className={`gauge gauge-${tone}`} data-testid="edge-gauge">
      <div className="gauge-head">
        <span className="kicker">Match win probability</span>
        <span className="gauge-label">{label}</span>
      </div>
      <div className="gauge-main">
        <div className="gauge-value" data-testid="prob-value">
          {percent.toFixed(1)}
          <em>%</em>
        </div>
        <div className="gauge-side">
          <span className={`delta delta-${tone}`} data-testid="draft-edge">
            {signed(edge.draftEdge)} pts draft edge
          </span>
          <span className="muted small">
            neutral {pct(edge.neutral, 1)} · model with team rating + draft
          </span>
        </div>
      </div>
      <Sparkline values={values} />
      <div className="gauge-foot">
        <span className="muted small">
          Each pick moves the line. Hover it in the list below to see the contribution.
        </span>
      </div>
    </div>
  );
}
