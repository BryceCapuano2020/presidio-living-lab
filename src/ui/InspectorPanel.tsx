// Right rail inspector: the "show me the math" surface. For the selected
// species it shows the live dN/dt broken into its terms (growth, predation,
// competition, human disturbance), the cited parameters behind them, the
// trophic links it participates in, and "what-if" sliders that rewrite the
// model's carrying capacity and growth rate in real time.

import type { CSSProperties } from "react";
import { useSim } from "../state/store";
import { SPECIES_BY_ID, INTERACTIONS, COMPETITIONS, relatedSpeciesIds } from "../data/species";
import { HABITAT_COLORS } from "../data/geo";
import { PopulationChart, buildChartSeries, type ChartSeries } from "./PopulationChart";
import { ValidationSection } from "./ValidationSection";
import { LabeledSlider, CollapsibleSection } from "./controls";
import { SpeciesIcon, ExpandIcon } from "./icons";
import { ZONE_LABEL, KIND_LABEL } from "./labels";
import type { Citation, FluxTerm, HabitatType, SpeciesState } from "../sim/types";

// Stable ordering for flux rows — indexed by kind so values update in-place
// without cards reordering as magnitudes fluctuate.
const KIND_ORDER: Record<FluxTerm["kind"], number> = {
  growth: 0,
  predation_gain: 1,
  predation_loss: 2,
  competition: 3,
  human: 4,
  dispersal: 5,
  migration: 6,
};

function HabitatBar({ state }: { state: SpeciesState }) {
  const entries = Object.entries(state.byZone ?? {}) as [HabitatType, number][];
  const total = entries.reduce((a, [, v]) => a + v, 0);
  if (total < 1 || entries.length === 0) return null;
  entries.sort((a, b) => b[1] - a[1]);
  return (
    <div className="insp-section-inner">
      <div className="habitat-bar">
        {entries.map(([z, v]) => (
          <span
            key={z}
            className="habitat-seg"
            style={{ width: `${(v / total) * 100}%`, background: HABITAT_COLORS[z] }}
            title={`${ZONE_LABEL[z]}: ${Math.round((v / total) * 100)}%`}
          />
        ))}
      </div>
      <div className="habitat-legend">
        {entries.map(([z, v]) => (
          <span key={z} className="habitat-key">
            <span className="key-dot" style={{ background: HABITAT_COLORS[z] }} />
            {ZONE_LABEL[z]} {Math.round((v / total) * 100)}%
          </span>
        ))}
      </div>
    </div>
  );
}

function Source({ source }: { source: Citation }) {
  const inner = (
    <span className="cite" title={source.note}>
      {source.label}
    </span>
  );
  return source.url ? (
    <a className="cite-link" href={source.url} target="_blank" rel="noreferrer">
      {inner}
    </a>
  ) : (
    inner
  );
}

type LinkKind = "eats" | "eaten-by" | "competes";

interface LinkEntry {
  key: string;
  kind: LinkKind;
  otherId: string;
  meta: string;
  source?: Citation;
}

function LinkRow({ entry }: { entry: LinkEntry }) {
  const other = SPECIES_BY_ID[entry.otherId];
  const kindLabel =
    entry.kind === "eats" ? "Eats" : entry.kind === "eaten-by" ? "Eaten by" : "Competes with";
  const rowClass = entry.kind === "eats" ? "eats" : entry.kind === "eaten-by" ? "eaten" : "competes";
  return (
    <div className={`link-row ${rowClass}`}>
      <span className="link-name">
        {kindLabel}{" "}
        <SpeciesIcon icon={other.icon} size={14} style={{ color: other.color }} />{" "}
        {other.commonName}
      </span>
      <span className="link-meta">{entry.meta}</span>
      {entry.source && <Source source={entry.source} />}
    </div>
  );
}

export function InspectorPanel() {
  const id = useSim((s) => s.selectedSpeciesId);
  const snapshot = useSim((s) => s.snapshot);
  const engine = useSim((s) => s.engine);
  const baseline = useSim((s) => s.baseline);
  const compare = useSim((s) => s.compare);
  const kFactors = useSim((s) => s.kFactors);
  const rFactors = useSim((s) => s.rFactors);
  const n0Factors = useSim((s) => s.n0Factors);
  const setKFactor = useSim((s) => s.setKFactor);
  const setRFactor = useSim((s) => s.setRFactor);
  const setN0Factor = useSim((s) => s.setN0Factor);
  const setChartExpanded = useSim((s) => s.setChartExpanded);

  if (!id) {
    return (
      <div className="inspector empty">
        <p>Select a species to see its population math, food-web links, and sources.</p>
      </div>
    );
  }

  const sp = SPECIES_BY_ID[id];
  const st = snapshot.species[id];
  const N = st?.N ?? 0;
  const dNdt = st?.dNdt ?? 0;

  const asPrey = INTERACTIONS.filter((i) => i.preyId === id);
  const asPredator = INTERACTIONS.filter((i) => i.predatorId === id);
  const competes = COMPETITIONS.filter((c) => c.aId === id || c.bId === id);

  const kFactor = kFactors[id] ?? 1;
  const rFactor = rFactors[id] ?? 1;
  const n0Factor = n0Factors[id] ?? 1;

  // Species to overlay on the sparkline: selected + food-web links.
  const chartIds = relatedSpeciesIds(id);
  const colors = Object.fromEntries(chartIds.map((cid) => [cid, SPECIES_BY_ID[cid]?.color ?? "#fff"]));
  const series: ChartSeries[] = buildChartSeries(
    chartIds,
    colors,
    engine.history,
    compare && baseline ? baseline.history : undefined,
  );

  // Build unified food-web link list
  const links: LinkEntry[] = [
    ...asPredator.map((i) => ({
      key: `eats-${i.preyId}`,
      kind: "eats" as LinkKind,
      otherId: i.preyId,
      meta: `a=${i.attackRate.value.toExponential(1)} · e=${i.efficiency.value}`,
      source: i.efficiency.source,
    })),
    ...asPrey.map((i) => ({
      key: `eaten-${i.predatorId}`,
      kind: "eaten-by" as LinkKind,
      otherId: i.predatorId,
      meta: i.notes ?? "",
    })),
    ...competes.map((c) => {
      const otherId = c.aId === id ? c.bId : c.aId;
      return {
        key: `comp-${otherId}`,
        kind: "competes" as LinkKind,
        otherId,
        meta: `α=${c.strength.value}`,
      };
    }),
  ];

  // Stable flux sort: by kind precedence, then by withId (alphabetical) for ties.
  const sortedFlux = (st?.flux ?? [])
    .filter((f) => Math.abs(f.rate) > 1e-6)
    .slice()
    .sort((a, b) => {
      const ko = (KIND_ORDER[a.kind] ?? 99) - (KIND_ORDER[b.kind] ?? 99);
      if (ko !== 0) return ko;
      return (a.withId ?? "").localeCompare(b.withId ?? "");
    });

  return (
    <div className="inspector">
      {/* Always-visible identity block */}
      <header className="insp-head">
        <span
          className="insp-glyph"
          style={{ color: sp.color, "--sp": sp.color } as CSSProperties}
        >
          <SpeciesIcon icon={sp.icon} size={26} />
        </span>
        <div>
          <div className="insp-common">
            {sp.commonName}
            {sp.migration && <span className="migrant-tag">migrant</span>}
          </div>
          <div className="insp-sci">{sp.scientificName}</div>
        </div>
      </header>

      <p className="insp-notes">{sp.notes}</p>

      <div className="insp-bignum">
        <div>
          <div className="bignum">{Math.round(N).toLocaleString()}</div>
          <div className="bignum-label">individuals</div>
        </div>
        <div>
          <div className={`bignum ${dNdt >= 0 ? "pos" : "neg"}`}>
            {dNdt >= 0 ? "+" : ""}
            {dNdt.toFixed(1)}
          </div>
          <div className="bignum-label">net / year</div>
        </div>
      </div>

      <button
        className="pop-chart-expand"
        onClick={() => setChartExpanded(true)}
        title="Open full chart"
        aria-label="Expand population chart"
      >
        <PopulationChart series={series} />
        <span className="pop-chart-expand-hint">
          <ExpandIcon size={12} /> Expand chart
        </span>
      </button>

      {/* Collapsible sections */}
      <ValidationSection key={`${id}-validation`} speciesId={id} />

      {st && (
        <CollapsibleSection key={`${id}-habitat`} title="Where it lives now" defaultOpen className="insp-collapsible">
          <HabitatBar state={st} />
        </CollapsibleSection>
      )}

      <CollapsibleSection key={`${id}-math`} title="The math right now" defaultOpen className="insp-collapsible">
        <div className="insp-section-inner">
          <p className="insp-hint">
            Live decomposition of dN/dt. Each row is a term in the differential equation, with the
            numbers from this exact timestep substituted in.
          </p>
          <table className="flux-table">
            <tbody>
              {sortedFlux.map((f, idx) => {
                const other = f.withId ? SPECIES_BY_ID[f.withId] : null;
                return (
                  <tr key={idx} className={f.rate >= 0 ? "pos" : "neg"}>
                    <td className="flux-kind">
                      {KIND_LABEL[f.kind]}
                      {other ? (
                        <span className="flux-other" style={{ color: other.color }}>
                          <SpeciesIcon icon={other.icon} size={13} /> {other.commonName}
                        </span>
                      ) : null}
                    </td>
                    <td className="flux-rate">
                      {f.rate >= 0 ? "+" : ""}
                      {f.rate.toFixed(1)}
                    </td>
                    <td className="flux-formula">{f.formula}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CollapsibleSection>

      <CollapsibleSection key={`${id}-whatif`} title="What-if: rewrite the ecology" defaultOpen className="insp-collapsible">
        <div className="insp-section-inner">
          <LabeledSlider
            label={`Starting pop ×${n0Factor.toFixed(2)}`}
            value={n0Factor}
            min={0}
            max={3}
            step={0.05}
            onChange={(v) => setN0Factor(id, v)}
          />
          <LabeledSlider
            label={`Carrying capacity ×${kFactor.toFixed(2)} — ${Math.round(sp.K.value * kFactor).toLocaleString()} max`}
            value={kFactor}
            min={0.2}
            max={3}
            step={0.05}
            onChange={(v) => setKFactor(id, v)}
          />
          <LabeledSlider
            label={`Reproductive rate ×${rFactor.toFixed(2)}`}
            value={rFactor}
            min={0.2}
            max={3}
            step={0.05}
            onChange={(v) => setRFactor(id, v)}
          />
          <p className="insp-hint">
            Try halving the coyote's capacity and watch mesopredators rebound — a trophic cascade.
          </p>
        </div>
      </CollapsibleSection>

      <CollapsibleSection key={`${id}-params`} title="Cited parameters" defaultOpen={false} className="insp-collapsible">
        <div className="insp-section-inner">
          <ul className="param-list">
            <li>
              <span className="param-name">Intrinsic growth r</span>
              <span className="param-val">{sp.r.value}/yr</span>
              <Source source={sp.r.source} />
            </li>
            <li>
              <span className="param-name">Carrying capacity K</span>
              <span className="param-val">{sp.K.value.toLocaleString()}</span>
              <Source source={sp.K.source} />
            </li>
            <li>
              <span className="param-name">Human sensitivity</span>
              <span className="param-val">{sp.humanSensitivity.value}</span>
              <Source source={sp.humanSensitivity.source} />
            </li>
          </ul>
        </div>
      </CollapsibleSection>

      {links.length > 0 && (
        <CollapsibleSection key={`${id}-links`} title="Food-web links" defaultOpen className="insp-collapsible">
          <div className="insp-section-inner">
            {links.map((entry) => (
              <LinkRow key={entry.key} entry={entry} />
            ))}
          </div>
        </CollapsibleSection>
      )}
    </div>
  );
}
