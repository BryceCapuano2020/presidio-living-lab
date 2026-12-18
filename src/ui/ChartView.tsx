// Rich expanded population chart — overlays the map when chartExpanded is true.
// Labeled axes, gridlines, linear/log scale toggle, hover crosshair + tooltip,
// and a clickable legend to show/hide any of the 14 species.
//
// Architecture: pixel-coordinate SVG rendered inside a measured container via
// useElementSize (ResizeObserver). All scale math is in src/lib/scale.ts.
// Series data comes from buildChartSeries() — same pipeline as the sparkline.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSim } from "../state/store";
import { SPECIES, SPECIES_BY_ID, relatedSpeciesIds } from "../data/species";
import { buildChartSeries } from "./PopulationChart";
import { SpeciesIcon, CloseIcon } from "./icons";
import { useElementSize } from "../lib/useElementSize";
import {
  niceLinearTicks,
  logTicks,
  mapLinear,
  mapLog,
  yearTicks,
  fmtCount,
} from "../lib/scale";
import { formatSimDate } from "../lib/format";

// ---- Layout constants -------------------------------------------------------

const MARGIN = { top: 24, right: 20, bottom: 48, left: 70 };

// ---- ChartView -------------------------------------------------------------

export function ChartView() {
  useSim((s) => s.tickCount); // re-render on every sim step

  const engine = useSim((s) => s.engine);
  const baseline = useSim((s) => s.baseline);
  const compare = useSim((s) => s.compare);
  const selectedId = useSim((s) => s.selectedSpeciesId);
  const activeScenario = useSim((s) => s.activeScenario);
  const setChartExpanded = useSim((s) => s.setChartExpanded);

  // ---- View state -----------------------------------------------------------

  const [logScale, setLogScale] = useState(false);

  // Which species are visible — seeded from the selected species + its links.
  const defaultVisible = useMemo(
    () => new Set(selectedId ? relatedSpeciesIds(selectedId) : SPECIES.map((s) => s.id)),
    // Only re-seed when the chart opens (selectedId at mount time). After that,
    // user legend clicks control visibility independently.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [visible, setVisible] = useState<Set<string>>(defaultVisible);

  function toggleSpecies(id: string) {
    setVisible((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  // ---- Plot sizing ----------------------------------------------------------

  const [containerRef, containerSize] = useElementSize<HTMLDivElement>();
  const plotW = Math.max(0, containerSize.width - MARGIN.left - MARGIN.right);
  const plotH = Math.max(0, containerSize.height - MARGIN.top - MARGIN.bottom);

  // ---- Data pipeline --------------------------------------------------------

  const visibleIds = SPECIES.map((s) => s.id).filter((id) => visible.has(id));
  const colors = Object.fromEntries(SPECIES.map((s) => [s.id, s.color]));

  const liveHistory = engine.history;
  const baseHistory = compare && baseline ? baseline.history : undefined;

  // All series (solid + optional dashed baseline), filtered to visible.
  const allSeries = useMemo(
    () =>
      buildChartSeries(visibleIds, colors, liveHistory, baseHistory).filter(
        (s) => !s.dashed || compare,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleIds.join(","), liveHistory, baseHistory, compare, colors],
  );

  // Derived scale values.
  const { firstDay, lastDay, maxVal, minPositive } = useMemo(() => {
    const allPts = allSeries.flatMap((s) => s.points);
    if (allPts.length < 2) return { firstDay: 0, lastDay: 365, maxVal: 1, minPositive: 0.5 };
    const days = allPts.map((p) => p.day);
    const vals = allPts.map((p) => p.value);
    const positives = vals.filter((v) => v > 0);
    return {
      firstDay: Math.min(...days),
      lastDay: Math.max(...days),
      maxVal: Math.max(1, ...vals),
      minPositive: positives.length ? Math.min(...positives) : 0.5,
    };
  }, [allSeries]);

  const spanDays = Math.max(1, lastDay - firstDay);

  // ---- Axis ticks -----------------------------------------------------------

  const yLinearTicks = useMemo(() => niceLinearTicks(maxVal, 5), [maxVal]);
  const yLogTicks = useMemo(() => logTicks(minPositive, maxVal), [minPositive, maxVal]);
  const xTicks = useMemo(() => yearTicks(firstDay, lastDay), [firstDay, lastDay]);

  // ---- Y-pixel mapping -------------------------------------------------------

  const toY = useCallback(
    (v: number) =>
      logScale ? mapLog(v, minPositive, maxVal, plotH) : mapLinear(v, maxVal, plotH),
    [logScale, minPositive, maxVal, plotH],
  );

  // ---- Hover ----------------------------------------------------------------

  const [hover, setHover] = useState<{ x: number; dayIndex: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  function onMouseMove(e: React.MouseEvent<SVGRectElement>) {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || !liveHistory.length) return;
    const relX = e.clientX - rect.left - MARGIN.left;
    const frac = Math.max(0, Math.min(1, relX / plotW));
    const targetDay = firstDay + frac * spanDays;
    // Find nearest history index by day.
    let best = 0;
    let bestDist = Infinity;
    liveHistory.forEach((h, i) => {
      const d = Math.abs(h.day - targetDay);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    setHover({ x: MARGIN.left + ((liveHistory[best].day - firstDay) / spanDays) * plotW, dayIndex: best });
  }

  // ---- Polylines ------------------------------------------------------------

  function toPolyline(series: typeof allSeries[0]) {
    if (series.points.length < 2) return null;
    const pts = series.points
      .map((p) => {
        const x = ((p.day - firstDay) / spanDays) * plotW;
        const y = toY(p.value);
        return `${(x + MARGIN.left).toFixed(1)},${(y + MARGIN.top).toFixed(1)}`;
      })
      .join(" ");
    return (
      <polyline
        key={`${series.id}-${series.dashed ? "b" : "l"}`}
        points={pts}
        fill="none"
        stroke={series.color}
        strokeWidth={series.dashed ? 1.2 : 1.8}
        strokeDasharray={series.dashed ? "5 3" : undefined}
        opacity={series.dashed ? 0.45 : 0.9}
        vectorEffect="non-scaling-stroke"
      />
    );
  }

  // Dots on hover crosshair.
  function hoverDots() {
    if (!hover || liveHistory.length <= hover.dayIndex) return null;
    const h = liveHistory[hover.dayIndex];
    return allSeries
      .filter((s) => !s.dashed)
      .map((s) => {
        const id = s.id;
        const v = h.populations[id] ?? 0;
        const y = toY(v) + MARGIN.top;
        return (
          <circle
            key={id}
            cx={hover.x}
            cy={y}
            r={3.5}
            fill={s.color}
            stroke="var(--bg)"
            strokeWidth={1.5}
          />
        );
      });
  }

  // ---- Close on Escape -------------------------------------------------------

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") setChartExpanded(false); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [setChartExpanded]);

  // ---- Total SVG size -------------------------------------------------------

  const svgW = containerSize.width;
  const svgH = containerSize.height;

  // ---- Render ---------------------------------------------------------------

  const hasData = liveHistory.length >= 2;

  const hoverHistory = hover && liveHistory[hover.dayIndex];

  return (
    <div className="chart-view">
      {/* Header */}
      <div className="chart-view-header">
        <span className="chart-view-title">
          Population history
          {activeScenario && activeScenario.id !== "custom" && (
            <span className="chart-scenario-tag">{activeScenario.name}</span>
          )}
        </span>
        <div className="chart-toolbar">
          <div className="chart-scale-toggle">
            <button
              className={`chart-scale-btn${!logScale ? " active" : ""}`}
              onClick={() => setLogScale(false)}
            >
              Linear
            </button>
            <button
              className={`chart-scale-btn${logScale ? " active" : ""}`}
              onClick={() => setLogScale(true)}
            >
              Log
            </button>
          </div>
          <button
            className="chart-close"
            onClick={() => setChartExpanded(false)}
            title="Close chart (Esc)"
          >
            <CloseIcon size={18} />
          </button>
        </div>
      </div>

      {/* Plot area + axes */}
      <div className="chart-plot" ref={containerRef}>
        {!hasData ? (
          <div className="chart-empty">Press play to begin — history will appear here.</div>
        ) : svgW > 0 && svgH > 0 ? (
          <>
            <svg
              ref={svgRef}
              width={svgW}
              height={svgH}
              className="chart-svg"
              onMouseLeave={() => setHover(null)}
            >
              {/* Y gridlines + tick labels */}
              {(logScale ? yLogTicks : yLinearTicks).map((tick) => {
                const y = toY(tick) + MARGIN.top;
                if (y < MARGIN.top - 2 || y > MARGIN.top + plotH + 2) return null;
                return (
                  <g key={tick}>
                    <line
                      x1={MARGIN.left}
                      x2={MARGIN.left + plotW}
                      y1={y}
                      y2={y}
                      stroke="var(--line)"
                      strokeWidth={1}
                    />
                    <text
                      x={MARGIN.left - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="chart-tick"
                    >
                      {fmtCount(tick)}
                    </text>
                  </g>
                );
              })}

              {/* X gridlines + tick labels */}
              {xTicks.map(({ day, label }) => {
                const x = ((day - firstDay) / spanDays) * plotW + MARGIN.left;
                if (x < MARGIN.left - 2 || x > MARGIN.left + plotW + 2) return null;
                return (
                  <g key={day}>
                    <line
                      x1={x} x2={x}
                      y1={MARGIN.top} y2={MARGIN.top + plotH}
                      stroke="var(--line)"
                      strokeWidth={1}
                    />
                    <text
                      x={x}
                      y={MARGIN.top + plotH + 18}
                      textAnchor="middle"
                      className="chart-tick"
                    >
                      {label}
                    </text>
                  </g>
                );
              })}

              {/* Axis borders */}
              <line
                x1={MARGIN.left} x2={MARGIN.left}
                y1={MARGIN.top} y2={MARGIN.top + plotH}
                stroke="var(--line-strong)" strokeWidth={1}
              />
              <line
                x1={MARGIN.left} x2={MARGIN.left + plotW}
                y1={MARGIN.top + plotH} y2={MARGIN.top + plotH}
                stroke="var(--line-strong)" strokeWidth={1}
              />

              {/* Y axis label */}
              <text
                x={16}
                y={MARGIN.top + plotH / 2}
                textAnchor="middle"
                transform={`rotate(-90, 16, ${MARGIN.top + plotH / 2})`}
                className="chart-axis-label"
              >
                Individuals{logScale ? " (log)" : ""}
              </text>

              {/* X axis label */}
              <text
                x={MARGIN.left + plotW / 2}
                y={svgH - 6}
                textAnchor="middle"
                className="chart-axis-label"
              >
                Time
              </text>

              {/* Series lines */}
              {allSeries.map(toPolyline)}

              {/* Hover crosshair */}
              {hover && (
                <line
                  x1={hover.x} x2={hover.x}
                  y1={MARGIN.top} y2={MARGIN.top + plotH}
                  stroke="var(--text-3)"
                  strokeWidth={1}
                  strokeDasharray="3 2"
                  className="chart-crosshair"
                />
              )}

              {/* Hover dots */}
              {hoverDots()}

              {/* Invisible mouse-capture rect */}
              <rect
                x={MARGIN.left}
                y={MARGIN.top}
                width={plotW}
                height={plotH}
                fill="transparent"
                onMouseMove={onMouseMove}
                style={{ cursor: "crosshair" }}
              />
            </svg>

            {/* Hover tooltip */}
            {hover && hoverHistory && (
              <div
                className="chart-tooltip"
                style={{
                  left: hover.x + 14,
                  top: MARGIN.top + 8,
                  ...(hover.x > svgW * 0.65 ? { left: "auto", right: svgW - hover.x + 14 } : {}),
                }}
              >
                <div className="chart-tt-date">
                  {formatSimDate(hoverHistory.day)}
                </div>
                {allSeries
                  .filter((s) => !s.dashed)
                  .map((s) => {
                    const v = hoverHistory.populations[s.id] ?? 0;
                    return (
                      <div key={s.id} className="chart-tt-row">
                        <span className="chart-tt-swatch" style={{ background: s.color }} />
                        <span className="chart-tt-name">
                          {SPECIES_BY_ID[s.id]?.commonName ?? s.id}
                        </span>
                        <span className="chart-tt-val">{Math.round(v).toLocaleString()}</span>
                      </div>
                    );
                  })}
              </div>
            )}
          </>
        ) : null}
      </div>

      {/* Legend */}
      <div className="chart-legend2">
        {SPECIES.map((sp) => (
          <button
            key={sp.id}
            className={`chart-legend-chip${visible.has(sp.id) ? "" : " off"}`}
            onClick={() => toggleSpecies(sp.id)}
            style={{ "--sp": sp.color } as React.CSSProperties}
          >
            <span className="chart-tt-swatch" style={{ background: sp.color }} />
            <SpeciesIcon icon={sp.icon} size={12} />
            <span>{sp.commonName}</span>
          </button>
        ))}
        {compare && baseline && (
          <span className="chart-legend-note">solid = current · dashed = baseline</span>
        )}
      </div>
    </div>
  );
}
