// Compact multi-series SVG line chart. Pure data-in: callers pass ChartSeries
// descriptors built from engine.history / baseline.history. No chart library
// — just scaled polylines, keeping the bundle fast and dependency-light.

import { useMemo } from "react";

export interface ChartSeries {
  id: string;
  /** Pre-extracted population history for this series. */
  points: { day: number; value: number }[];
  color: string;
  /** When true, renders as a dashed (baseline) line. */
  dashed?: boolean;
  label?: string;
}

export function PopulationChart({ series }: { series: ChartSeries[] }) {
  const { paths, maxN, days } = useMemo(() => {
    const allPoints = series.flatMap((s) => s.points);
    if (allPoints.length < 2) return { paths: [], maxN: 1, days: 0 };

    const maxN = Math.max(1, ...allPoints.map((p) => p.value));
    const firstDay = Math.min(...allPoints.map((p) => p.day));
    const lastDay = Math.max(...allPoints.map((p) => p.day));
    const span = Math.max(1, lastDay - firstDay);

    const paths = series.map((s) => {
      const pts = s.points
        .map((p) => {
          const x = ((p.day - firstDay) / span) * 100;
          const y = 100 - (p.value / maxN) * 100;
          return `${x.toFixed(2)},${y.toFixed(2)}`;
        })
        .join(" ");
      return { id: s.id, pts, color: s.color, dashed: s.dashed ?? false };
    });

    return { paths, maxN, days: lastDay };
  }, [series]);

  if (!paths.length) {
    return <div className="chart-empty">Press play to begin — history will appear here.</div>;
  }

  return (
    <div className="pop-chart">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pop-chart-svg">
        {paths.map((p) => (
          <polyline
            key={`${p.id}-${p.dashed ? "base" : "live"}`}
            points={p.pts}
            fill="none"
            stroke={p.color}
            strokeWidth={1}
            strokeDasharray={p.dashed ? "3 2" : undefined}
            opacity={p.dashed ? 0.45 : 1}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <div className="chart-axis">
        <span>peak {Math.round(maxN).toLocaleString()}</span>
        <span>{(days / 365).toFixed(1)} yr</span>
      </div>
    </div>
  );
}

/** Build ChartSeries descriptors from engine histories + species colors.
 *  Pass `baselineHistory` to overlay the dashed comparison lines. */
export function buildChartSeries(
  ids: string[],
  colors: Record<string, string>,
  liveHistory: { day: number; populations: Record<string, number> }[],
  baselineHistory?: { day: number; populations: Record<string, number> }[],
): ChartSeries[] {
  const live: ChartSeries[] = ids.map((id) => ({
    id,
    points: liveHistory.map((h) => ({ day: h.day, value: h.populations[id] ?? 0 })),
    color: colors[id] ?? "#fff",
  }));

  if (!baselineHistory?.length) return live;

  const baseline: ChartSeries[] = ids.map((id) => ({
    id: `${id}-baseline`,
    points: baselineHistory.map((h) => ({ day: h.day, value: h.populations[id] ?? 0 })),
    color: colors[id] ?? "#fff",
    dashed: true,
  }));

  // Interleave: solid first so dashed renders on top
  return [...live, ...baseline];
}
