// Food web visualization — overlays the map in the center column.
//
// A trophic-tier diagram (hand-rolled SVG, fixed viewBox so geometry never
// recomputes on resize) showing energy flowing UP from the vegetation base
// through primary consumers and mesopredators to the apex coyote.
//
//  - Node positions + edge geometry are STATIC (computed once in buildLayout).
//  - Edge thickness/opacity encode LIVE predation energy flux from the sim
//    snapshot (~2 Hz) — a static encoding that is always visible.
//  - "Bubbling up" particles are an imperative rAF animation positioned by
//    cubic-bezier math (no DOM queries, no React state). They move ONLY while
//    the simulation is running — paused means no energy is flowing, so the
//    dots hold still. Width still shows the rate; only motion is gated.

import { useEffect, useMemo, useRef, useState } from "react";
import { useSim } from "../state/store";
import { SPECIES, INTERACTIONS, COMPETITIONS, relatedSpeciesIds } from "../data/species";
import type { SpeciesParams, SimSnapshot } from "../sim/types";
import { productivityIndex } from "../sim/seasons";
import { SpeciesIcon, SeasonIcon, CloseIcon } from "./icons";

// ---------------------------------------------------------------------------
// Geometry constants  (viewBox is 1000 x 740 — matches the wide center column)
// ---------------------------------------------------------------------------

const VB_W = 1000;
const VB_H = 740;
const MARGIN_X = 78; // horizontal inset for node centers

// Tier center lines (y) and the band each tier occupies.
const TIER = {
  apex: { y: 92, top: 20, bottom: 188, label: "Apex predator", color: "var(--gold)" },
  mesopredator: { y: 268, top: 188, bottom: 392, label: "Mesopredators", color: "var(--role-meso)" },
  primary_consumer: { y: 478, top: 392, bottom: 604, label: "Primary consumers", color: "var(--green)" },
  producer: { y: 668, top: 604, bottom: 740, label: "Vegetation", color: "#5c9e57" },
} as const;

const FLORA_Y = 648;
const FLORA_ANCHORS = [220, 400, 600, 780].map((x) => ({ x, y: FLORA_Y }));
const VEG_COLOR = "#6fae46";

// Particle "energy" colors — bright so they read as light against muted edges.
const ENERGY_TROPHIC = "#f0e3a0";
const ENERGY_VEG = "#bce88f";

const POOL_SIZE = 160;

// ---------------------------------------------------------------------------
// Small math helpers
// ---------------------------------------------------------------------------

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

interface Pt { x: number; y: number; }

/** Cubic bezier point at parameter t in [0,1]. */
function bezier(p0: Pt, c1: Pt, c2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return {
    x: a * p0.x + b * c1.x + c * c2.x + d * p3.x,
    y: a * p0.y + b * c1.y + c * c2.y + d * p3.y,
  };
}

function tierX(i: number, n: number): number {
  if (n <= 1) return VB_W / 2;
  return MARGIN_X + (i / (n - 1)) * (VB_W - 2 * MARGIN_X);
}

/** Node radius from live population — log scaled, clamped legible. */
function nodeRadius(N: number): number {
  const t = clamp01(Math.log10(Math.max(1, N)) / Math.log10(12000));
  return 15 + t * 19; // 15..34
}

// ---------------------------------------------------------------------------
// Static layout
// ---------------------------------------------------------------------------

interface NodeLayout { sp: SpeciesParams; x: number; y: number; }

/** An energy-carrying edge with both its path string (for rendering) and its
 *  bezier control points (for DOM-free particle positioning). */
interface Edge {
  key: string;
  fromId: string | null; // null = vegetation source
  toId: string;
  color: string;         // prey/source color — energy origin
  path: string;
  p0: Pt; c1: Pt; c2: Pt; p3: Pt; // p0 = lower (source), p3 = upper (consumer)
}

interface CompEdge { key: string; aId: string; bId: string; path: string; }

interface Layout {
  nodes: NodeLayout[];
  nodeMap: Map<string, NodeLayout>;
  edges: Edge[];
  compEdges: CompEdge[];
}

/** Build an upward bezier from a lower point to an upper point. */
function makeEdge(
  key: string,
  fromId: string | null,
  toId: string,
  color: string,
  lower: Pt,
  upper: Pt,
): Edge {
  const dy = lower.y - upper.y;
  const c1 = { x: lower.x, y: lower.y - dy * 0.42 };
  const c2 = { x: upper.x, y: upper.y + dy * 0.42 };
  const path = `M ${lower.x} ${lower.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${upper.x} ${upper.y}`;
  return { key, fromId, toId, color, path, p0: lower, c1, c2, p3: upper };
}

function buildLayout(): Layout {
  const apex = SPECIES.filter((s) => s.role === "apex");
  const meso = SPECIES.filter((s) => s.role === "mesopredator");
  const primary = SPECIES.filter((s) => s.role === "primary_consumer");

  // Primary tier: resident herbivores first (sorted by K so the keystone vole
  // lands near center), migratory waders/duck clustered at the right.
  const migratory = primary.filter((s) => s.migration != null);
  const residents = primary
    .filter((s) => s.migration == null)
    .sort((a, b) => b.K.value - a.K.value);
  const primaryOrdered = [...residents, ...migratory];

  const primaryNodes: NodeLayout[] = primaryOrdered.map((sp, i) => {
    const x = tierX(i, primaryOrdered.length);
    // gentle alternating stagger so the dense row's labels never collide
    const yStagger = i % 2 === 0 ? -18 : 18;
    return { sp, x, y: TIER.primary_consumer.y + yStagger };
  });
  const primaryNodeMap = new Map(primaryNodes.map((n) => [n.sp.id, n]));

  // Order mesopredators by the mean x of their prey to reduce edge crossings.
  const mesoBary = (sp: SpeciesParams) => {
    const xs = INTERACTIONS.filter((i) => i.predatorId === sp.id)
      .map((i) => primaryNodeMap.get(i.preyId)?.x)
      .filter((x): x is number => x != null);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : VB_W / 2;
  };
  const mesoSorted = [...meso].sort((a, b) => mesoBary(a) - mesoBary(b));
  const mesoNodes: NodeLayout[] = mesoSorted.map((sp, i) => ({
    sp, x: tierX(i, mesoSorted.length), y: TIER.mesopredator.y,
  }));

  const apexNodes: NodeLayout[] = apex.map((sp, i) => ({
    sp, x: tierX(i, apex.length), y: TIER.apex.y,
  }));

  const nodes = [...apexNodes, ...mesoNodes, ...primaryNodes];
  const nodeMap = new Map(nodes.map((n) => [n.sp.id, n]));

  // Trophic edges: prey (lower) -> predator (upper).
  const edges: Edge[] = [];
  for (const it of INTERACTIONS) {
    const pred = nodeMap.get(it.predatorId);
    const prey = nodeMap.get(it.preyId);
    if (!pred || !prey) continue;
    edges.push(
      makeEdge(
        `${it.predatorId}->${it.preyId}`,
        it.preyId,
        it.predatorId,
        prey.sp.color,
        { x: prey.x, y: prey.y },
        { x: pred.x, y: pred.y },
      ),
    );
  }

  // Vegetation -> resident herbivore edges (from nearest flora anchor).
  for (const node of residents.map((s) => primaryNodeMap.get(s.id)!)) {
    let best = FLORA_ANCHORS[0];
    let bestD = Infinity;
    for (const a of FLORA_ANCHORS) {
      const d = Math.abs(node.x - a.x);
      if (d < bestD) { bestD = d; best = a; }
    }
    edges.push(
      makeEdge(`veg->${node.sp.id}`, null, node.sp.id, VEG_COLOR, best, { x: node.x, y: node.y }),
    );
  }

  // Competition edges — dashed arcs within a tier.
  const compEdges: CompEdge[] = [];
  for (const c of COMPETITIONS) {
    const a = nodeMap.get(c.aId);
    const b = nodeMap.get(c.bId);
    if (!a || !b) continue;
    const midX = (a.x + b.x) / 2;
    const midY = Math.min(a.y, b.y) - 54;
    compEdges.push({
      key: `comp:${c.aId}-${c.bId}`,
      aId: c.aId, bId: c.bId,
      path: `M ${a.x} ${a.y} Q ${midX} ${midY} ${b.x} ${b.y}`,
    });
  }

  return { nodes, nodeMap, edges, compEdges };
}

// ---------------------------------------------------------------------------
// Live edge weights from the snapshot's predation flux  (0..1 per edge)
// ---------------------------------------------------------------------------

const LOG_FLOOR = -4;
const LOG_RANGE = 4;

function computeWeights(snapshot: SimSnapshot): Map<string, number> {
  const map = new Map<string, number>();

  // Predation: energy into predator from prey.
  for (const st of Object.values(snapshot.species)) {
    for (const f of st.flux) {
      if (f.kind === "predation_gain" && f.withId) {
        const t = clamp01((Math.log10(Math.abs(f.rate) + 1e-9) - LOG_FLOOR) / LOG_RANGE);
        map.set(`${st.id}->${f.withId}`, t);
      }
    }
  }

  // Vegetation -> herbivore: seasonal productivity x how full the population is.
  const green = productivityIndex(snapshot.day);
  for (const sp of SPECIES) {
    if (sp.role !== "primary_consumer" || sp.migration) continue;
    const st = snapshot.species[sp.id];
    if (!st || sp.K.value <= 0) continue;
    map.set(`veg->${sp.id}`, clamp01(green * (st.N / sp.K.value) * 1.4));
  }

  return map;
}

// ---------------------------------------------------------------------------
// Particle pool (imperative; positioned by bezier math each frame)
// ---------------------------------------------------------------------------

interface Particle { edge: Edge | null; s: number; speed: number; active: boolean; }

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function FoodWebView() {
  useSim((s) => s.tickCount); // re-render at the snapshot cadence (~2 Hz)
  const snapshot = useSim((s) => s.snapshot);
  const running = useSim((s) => s.running);
  const selectedId = useSim((s) => s.selectedSpeciesId);
  const selectSpecies = useSim((s) => s.selectSpecies);
  const setView = useSim((s) => s.setView);
  const activeScenario = useSim((s) => s.activeScenario);
  const view = useSim((s) => s.view);

  const [hoverId, setHoverId] = useState<string | null>(null);
  const [showComp, setShowComp] = useState(false);

  const layout = useMemo(buildLayout, []);
  const weights = useMemo(() => computeWeights(snapshot), [snapshot]);
  const green = productivityIndex(snapshot.day);

  // ---- particle refs ----
  const groupRef = useRef<SVGGElement>(null);
  const pool = useRef<Particle[]>([]);
  const emitAccum = useRef<Map<string, number>>(new Map());
  const weightsRef = useRef(weights);
  weightsRef.current = weights;

  useEffect(() => {
    pool.current = Array.from({ length: POOL_SIZE }, () => ({
      edge: null, s: 0, speed: 0, active: false,
    }));
  }, []);

  // rAF — runs only while the sim is playing and this view is mounted/visible.
  // Paused = no energy flow, so we clear the dots and stop.
  useEffect(() => {
    const g = groupRef.current;
    const circles = g ? (Array.from(g.children) as SVGCircleElement[]) : [];

    const hideAll = () => {
      for (const p of pool.current) p.active = false;
      for (const c of circles) c.setAttribute("opacity", "0");
    };

    if (view !== "foodweb" || !running) {
      hideAll();
      return;
    }

    let last = 0;
    let raf = 0;
    const tick = (t: number) => {
      const dt = last === 0 ? 0.016 : Math.min(0.05, (t - last) / 1000);
      last = t;
      step(dt, layout, weightsRef.current, pool.current, emitAccum.current, circles);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      hideAll();
    };
  }, [view, running, layout]);

  // Esc closes (mirrors ChartView).
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") setView("map"); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [setView]);

  // ---- highlight subgraph ----
  // Hovering EXPLORES: it dims everything outside the hovered species' links.
  // Selection only adds a persistent glow + brightens its links — the full web
  // stays vibrant by default so the trophic structure always reads.
  const focusId = hoverId ?? selectedId;
  const hoverRelated = hoverId ? new Set(relatedSpeciesIds(hoverId, 99)) : null;

  function edgeStyle(e: Edge) {
    const t = weights.get(e.key) ?? 0;
    let width = 1 + t * 5.5;
    let opacity = 0.12 + t * 0.5;
    const touches = focusId != null && (e.fromId === focusId || e.toId === focusId);
    if (touches) { width *= 1.4; opacity = Math.min(0.95, opacity + 0.35); }
    else if (hoverRelated) { opacity *= 0.16; }
    return { width, opacity };
  }

  return (
    <div className="chart-view fw-view">
      {/* Header */}
      <div className="chart-view-header">
        <span className="chart-view-title">
          Food web
          {activeScenario && activeScenario.id !== "custom" && (
            <span className="chart-scenario-tag">{activeScenario.name}</span>
          )}
        </span>
        <div className="chart-toolbar fw-toolbar">
          <span className="fw-season">
            <SeasonIcon season={snapshot.season} size={14} />
            {snapshot.season[0].toUpperCase() + snapshot.season.slice(1)} · Day {Math.round(snapshot.day)}
          </span>
          <button
            className={`fw-toggle-btn${showComp ? " active" : ""}`}
            onClick={() => setShowComp((v) => !v)}
            title="Show resource-competition links"
          >
            Competition
          </button>
          <button className="chart-close" onClick={() => setView("map")} title="Back to map (Esc)">
            <CloseIcon size={18} />
          </button>
        </div>
      </div>

      {/* Stage */}
      <div className="fw-stage">
        <svg
          className="fw-svg"
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          preserveAspectRatio="xMidYMid meet"
          aria-label="Trophic food web"
        >
          <defs>
            <filter id="fw-glow" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
            <linearGradient id="fw-veg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={VEG_COLOR} stopOpacity={0.55} />
              <stop offset="100%" stopColor="#2c4a2b" stopOpacity={0.25} />
            </linearGradient>
          </defs>

          {/* Tier bands + labels */}
          {(["producer", "primary_consumer", "mesopredator", "apex"] as const).map((role) => {
            const tb = TIER[role];
            return (
              <g key={role}>
                <rect
                  x={0} y={tb.top} width={VB_W} height={tb.bottom - tb.top}
                  fill={tb.color} opacity={0.04}
                />
                <line x1={0} x2={VB_W} y1={tb.top} y2={tb.top} stroke="var(--line)" strokeWidth={1} />
                <text className="fw-tier-label" x={16} y={tb.top + 22} fill={tb.color}>
                  {tb.label.toUpperCase()}
                </text>
              </g>
            );
          })}

          {/* Vegetation base band */}
          <rect
            x={40} y={FLORA_Y + 8} width={VB_W - 80} height={56} rx={14}
            fill="url(#fw-veg)" stroke={VEG_COLOR}
            strokeWidth={1} opacity={0.4 + green * 0.5}
          />
          <text className="fw-veg-label" x={VB_W / 2} y={FLORA_Y + 40} textAnchor="middle">
            VEGETATION
          </text>
          <text className="fw-veg-sub" x={VB_W / 2} y={FLORA_Y + 56} textAnchor="middle">
            seasonal productivity {Math.round(green * 100)}%
          </text>
          {FLORA_ANCHORS.map((a, i) => (
            <circle key={i} cx={a.x} cy={a.y} r={4} fill={VEG_COLOR} opacity={0.5 + green * 0.4} />
          ))}

          {/* Competition arcs (optional, behind) */}
          {showComp && layout.compEdges.map((ce) => {
            const touches = focusId != null && (ce.aId === focusId || ce.bId === focusId);
            const op = touches ? 0.45 : hoverRelated ? 0.05 : 0.16;
            return (
              <path key={ce.key} d={ce.path} fill="none" stroke="var(--neg)"
                strokeWidth={1.2} strokeDasharray="5 5" opacity={op} pointerEvents="none" />
            );
          })}

          {/* Energy edges */}
          {layout.edges.map((e) => {
            const { width, opacity } = edgeStyle(e);
            return (
              <path key={e.key} d={e.path} fill="none" stroke={e.color}
                strokeWidth={width} opacity={opacity} strokeLinecap="round" pointerEvents="none" />
            );
          })}

          {/* Particle pool — energy "bubbles" travelling up the edges */}
          <g ref={groupRef}>
            {Array.from({ length: POOL_SIZE }).map((_, i) => (
              <circle key={i} className="fw-particle" r={3.3} cx={-50} cy={-50} opacity={0} />
            ))}
          </g>

          {/* Nodes */}
          {layout.nodes.map(({ sp, x, y }) => {
            const st = snapshot.species[sp.id];
            const N = st?.N ?? sp.N0;
            const r = nodeRadius(N);
            const selected = selectedId === sp.id;
            const hovered = hoverId === sp.id;
            const dim = hoverRelated != null && !hoverRelated.has(sp.id);
            const absent = sp.migration != null && N < 1;

            return (
              <g
                key={sp.id}
                transform={`translate(${x},${y})`}
                className="fw-node"
                onClick={() => selectSpecies(selected ? null : sp.id)}
                onMouseEnter={() => setHoverId(sp.id)}
                onMouseLeave={() => setHoverId(null)}
                style={{ opacity: dim ? 0.22 : absent ? 0.45 : 1 }}
              >
                {selected && (
                  <circle r={r + 6} fill="none" stroke={sp.color} strokeWidth={2}
                    opacity={0.5} filter="url(#fw-glow)" />
                )}
                <circle
                  r={r}
                  fill={`color-mix(in srgb, ${sp.color} 26%, var(--panel-solid))`}
                  stroke={sp.color}
                  strokeWidth={selected || hovered ? 2.5 : 1.4}
                />
                <g transform={`scale(${(r * 1.05) / 12})`}>
                  <g transform="translate(-12,-12)">
                    <SpeciesIcon icon={sp.icon} size={24} color={sp.color} />
                  </g>
                </g>
                <text className="fw-node-code" y={r + 15} textAnchor="middle" fill={sp.color}>
                  {sp.code}
                </text>
                <text className="fw-node-count" y={r + 28} textAnchor="middle">
                  {Math.round(N).toLocaleString()}
                </text>
                {sp.migration != null && (
                  <circle cx={r - 3} cy={-r + 3} r={3.2} fill="var(--season-winter)"
                    stroke="var(--bg)" strokeWidth={1} />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="fw-legend">
        <span><b style={{ color: "var(--text-2)" }}>Energy flows up</b> — vegetation → herbivores → mesopredators → coyote</span>
        <span className="fw-legend-sep">edge width = live predation flux</span>
        <span className="fw-legend-sep">
          {running ? "moving dots = energy transfer" : "paused — press play to see energy flow"}
        </span>
        <span className="fw-legend-sep">
          <span className="fw-mig-key" /> migratory
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Particle step (called from rAF only while running)
// ---------------------------------------------------------------------------

function step(
  dt: number,
  layout: Layout,
  weights: Map<string, number>,
  pool: Particle[],
  emitAccum: Map<string, number>,
  circles: SVGCircleElement[],
) {
  // Advance + position active particles.
  for (let i = 0; i < pool.length; i++) {
    const p = pool[i];
    const c = circles[i];
    if (!p.active || !p.edge || !c) continue;
    p.s += p.speed * dt;
    if (p.s >= 1) {
      p.active = false;
      c.setAttribute("opacity", "0");
      continue;
    }
    const pt = bezier(p.edge.p0, p.edge.c1, p.edge.c2, p.edge.p3, p.s);
    c.setAttribute("cx", pt.x.toFixed(1));
    c.setAttribute("cy", pt.y.toFixed(1));
    // fade in/out at the ends for a soft "bubble"
    const a = Math.min(1, p.s * 6, (1 - p.s) * 6);
    c.setAttribute("opacity", (0.85 * a).toFixed(2));
  }

  // Emit new particles per edge, rate proportional to live flux.
  for (const e of layout.edges) {
    const t = weights.get(e.key) ?? 0;
    if (t <= 0.02) continue;
    // Energy reads as light: bright leaf-green from vegetation, warm gold up
    // the trophic chain — contrasts with the muted, prey-colored edges.
    const fill = e.fromId === null ? ENERGY_VEG : ENERGY_TROPHIC;
    const rate = 0.25 + 1.8 * t;           // particles/sec
    const acc = (emitAccum.get(e.key) ?? 0) + dt * rate;
    let n = Math.floor(acc);
    emitAccum.set(e.key, acc - n);
    while (n-- > 0) {
      const slot = pool.find((q) => !q.active);
      if (!slot) break;
      slot.edge = e;
      slot.s = 0;
      slot.speed = 0.22 + 0.4 * t;         // progress/sec (faster = clears sooner)
      slot.active = true;
      const idx = pool.indexOf(slot);
      const c = circles[idx];
      if (c) {
        c.setAttribute("fill", fill);
        c.setAttribute("cx", e.p0.x.toFixed(1));
        c.setAttribute("cy", e.p0.y.toFixed(1));
        c.setAttribute("opacity", "0");
      }
    }
  }
}
