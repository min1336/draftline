import type { ReactNode } from "react";

export function Meter({ value, tone = "cyan" }: { value: number; tone?: "cyan" | "red" | "blue" | "gold" }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className={`meter meter-${tone}`} role="presentation">
      <span style={{ width: `${clamped}%` }} />
    </div>
  );
}

export function Chip({
  children,
  tone = "neutral",
  title,
}: {
  children: ReactNode;
  tone?: "neutral" | "blue" | "red" | "cyan" | "gold" | "muted";
  title?: string;
}) {
  return (
    <span className={`chip chip-${tone}`} title={title}>
      {children}
    </span>
  );
}

export function Sparkline({
  values,
  width = 260,
  height = 54,
}: {
  values: number[];
  width?: number;
  height?: number;
}) {
  if (values.length === 0) return <svg width={width} height={height} aria-hidden />;
  const min = Math.min(0.35, ...values);
  const max = Math.max(0.65, ...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => {
    const x = (i / Math.max(1, values.length - 1)) * (width - 4) + 2;
    const y = height - 4 - ((v - min) / span) * (height - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const mid = height - 4 - ((0.5 - min) / span) * (height - 8);
  return (
    <svg width={width} height={height} className="spark" aria-hidden>
      <line x1="0" x2={width} y1={mid} y2={mid} className="spark-mid" />
      <polyline points={pts.join(" ")} className="spark-line" />
      <circle cx={pts[pts.length - 1].split(",")[0]} cy={pts[pts.length - 1].split(",")[1]} r="2.6" className="spark-dot" />
    </svg>
  );
}

export function Confidence({ level }: { level: "strong" | "medium" | "thin" }) {
  return (
    <span className={`conf conf-${level}`} title={`${level} sample`}>
      <i />
      <i />
      <i />
    </span>
  );
}

export function SectionTitle({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="section-title">
      <h2>{children}</h2>
      {hint && <span>{hint}</span>}
    </div>
  );
}
