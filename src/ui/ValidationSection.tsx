// "Model vs. real observations" — the credibility surface. For the selected
// species it overlays the model's predicted seasonal curve on effort-corrected
// observation curves from iNaturalist and GBIF, and reports an honest fidelity
// verdict (seasonal peak timing for migrants, year-round presence for residents),
// with explicit caveats for sparse data and observer-effort bias.

import { useEffect, useState } from "react";
import { CollapsibleSection } from "./controls";
import { getValidation, type SpeciesValidation } from "../lib/validation";
import { OBSERVATIONS_META } from "../data/observations.generated";

const MONTH_LETTERS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

const MODEL_COLOR = "#8fb84e"; // moss-green accent (matches --gold)
const INAT_COLOR = "#5dd39e"; // green
const GBIF_COLOR = "#8ecae6"; // blue

/** Scale a 12-month curve so its peak is 1 (shape-only comparison). A curve with
 *  negligible variation is drawn as a clean flat line near the top rather than
 *  having float noise amplified into a meaningless wiggle. */
function toPeak(curve: number[]): number[] {
  const max = Math.max(0, ...curve);
  if (max < 1e-9) return curve.map(() => 0);
  const min = Math.min(...curve);
  if ((max - min) / max < 0.08) return curve.map(() => 0.92); // essentially flat
  return curve.map((v) => v / max);
}

function polyPoints(curve: number[]): string {
  return curve.map((v, m) => `${(m / 11) * 100},${(1 - v) * 100}`).join(" ");
}

function SeasonChart({ v }: { v: SpeciesValidation }) {
  const model = toPeak(v.model);
  const inat = toPeak(v.sources.find((s) => s.label === "iNaturalist")!.corrected);
  const gbif = toPeak(v.sources.find((s) => s.label === "GBIF")!.corrected);
  return (
    <div className="valid-chart">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="valid-chart-svg">
        {/* quarter gridlines */}
        {[25, 50, 75].map((y) => (
          <line key={y} x1={0} y1={y} x2={100} y2={y} className="valid-grid" vectorEffect="non-scaling-stroke" />
        ))}
        <polyline points={polyPoints(gbif)} fill="none" stroke={GBIF_COLOR} strokeWidth={1.5} opacity={0.85} vectorEffect="non-scaling-stroke" />
        <polyline points={polyPoints(inat)} fill="none" stroke={INAT_COLOR} strokeWidth={1.5} opacity={0.85} vectorEffect="non-scaling-stroke" />
        <polyline points={polyPoints(model)} fill="none" stroke={MODEL_COLOR} strokeWidth={2} vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="valid-months">
        {MONTH_LETTERS.map((m, i) => (
          <span key={i}>{m}</span>
        ))}
      </div>
    </div>
  );
}

function Legend({ v }: { v: SpeciesValidation }) {
  const inat = v.sources.find((s) => s.label === "iNaturalist")!;
  const gbif = v.sources.find((s) => s.label === "GBIF")!;
  return (
    <div className="valid-legend">
      <span className="valid-key">
        <span className="valid-swatch" style={{ background: MODEL_COLOR }} /> Model
      </span>
      <span className="valid-key">
        <span className="valid-swatch" style={{ background: INAT_COLOR }} /> iNaturalist ({inat.n.toLocaleString()})
      </span>
      <span className="valid-key">
        <span className="valid-swatch" style={{ background: GBIF_COLOR }} /> GBIF ({gbif.n.toLocaleString()})
      </span>
    </div>
  );
}

function Body({ v }: { v: SpeciesValidation }) {
  const pct = Math.round(v.score * 100);
  const basisLabel = v.basis === "shape" ? "seasonal timing" : "year-round presence";
  return (
    <div className="insp-section-inner">
      <div className={`valid-badge ${v.klass}`}>
        <span className="valid-badge-class">{v.klass} match</span>
        <span className="valid-badge-score">{pct}%</span>
        <span className="valid-badge-basis">{basisLabel}</span>
      </div>

      {(v.sparse || v.effortBiased) && (
        <div className="valid-flags">
          {v.sparse && <span className="valid-flag warn">sparse data</span>}
          {v.effortBiased && <span className="valid-flag warn">effort-biased</span>}
        </div>
      )}

      <SeasonChart v={v} />
      <Legend v={v} />

      <p className="valid-verdict">{v.verdict}</p>

      <p className="valid-sources">
        Real observations within the Presidio bbox, by month of year, corrected for observer effort.
        Sources:{" "}
        {OBSERVATIONS_META.sources.map((s, i) => (
          <span key={s.label}>
            {i > 0 && " · "}
            <a className="cite-link" href={s.url} target="_blank" rel="noreferrer" title={s.note}>
              {s.label}
            </a>
          </span>
        ))}{" "}
        · fetched {OBSERVATIONS_META.fetchedAt}.
      </p>
    </div>
  );
}

export function ValidationSection({ speciesId }: { speciesId: string }) {
  // Defer the (memoized, one-time) model run to after paint so selecting a
  // species never blocks the first inspector render.
  const [v, setV] = useState<SpeciesValidation | null | undefined>(undefined);
  useEffect(() => {
    setV(undefined);
    let alive = true;
    // setTimeout(0) lets the inspector paint before the burn-in run executes.
    const t = setTimeout(() => {
      const result = getValidation(speciesId);
      if (alive) setV(result);
    }, 0);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [speciesId]);

  return (
    <CollapsibleSection
      key={`${speciesId}-validation`}
      title="Model vs. real observations"
      defaultOpen
      className="insp-collapsible"
    >
      {v === undefined ? (
        <div className="insp-section-inner">
          <p className="insp-hint">Checking the model against real iNaturalist & GBIF records…</p>
        </div>
      ) : v === null ? (
        <div className="insp-section-inner">
          <p className="insp-hint">No occurrence records matched for this species.</p>
        </div>
      ) : (
        <Body v={v} />
      )}
    </CollapsibleSection>
  );
}
