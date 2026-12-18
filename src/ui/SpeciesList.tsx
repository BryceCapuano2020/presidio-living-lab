// Left rail: food web by trophic level (primary navigation) with live counts
// and trend arrows, followed by scenario experiment controls.

import { useMemo, type CSSProperties } from "react";
import { useSim } from "../state/store";
import { SPECIES } from "../data/species";
import { SpeciesIcon } from "./icons";
import { CollapsibleSection } from "./controls";
import { ROLE_LABEL } from "./labels";
import { speciesTrend } from "../lib/format";
import { ScenarioPanel } from "./ScenarioPanel";
import type { TrophicRole } from "../sim/types";

const ROLE_ORDER: TrophicRole[] = ["apex", "mesopredator", "primary_consumer", "producer", "decomposer"];

export function SpeciesList() {
  const snapshot = useSim((s) => s.snapshot);
  const selectedId = useSim((s) => s.selectedSpeciesId);
  const select = useSim((s) => s.selectSpecies);
  const view = useSim((s) => s.view);
  const setView = useSim((s) => s.setView);

  const grouped = useMemo(
    () =>
      Object.fromEntries(
        ROLE_ORDER.map((role) => [role, SPECIES.filter((s) => s.role === role)]),
      ) as Record<TrophicRole, typeof SPECIES>,
    [],
  );

  return (
    <div className="species-list">
      <CollapsibleSection title="The Food Web" defaultOpen className="rail-section food-web-section">
        <button
          className={`fw-open-btn${view === 'foodweb' ? ' active' : ''}`}
          onClick={() => setView(view === 'foodweb' ? 'map' : 'foodweb')}
          title={view === 'foodweb' ? 'Back to map' : 'Open food web visualization'}
        >
          <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="5" cy="12" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="19" cy="18" r="2.5"/>
            <path d="M7.5 12h9M7.5 12L17 7.5M7.5 12L17 16.5"/>
          </svg>
          {view === 'foodweb' ? 'Back to map' : 'View food web'}
        </button>
        {ROLE_ORDER.map((role) => {
          const members = grouped[role];
          if (!members.length) return null;
          return (
            <div key={role} className="role-group">
              <div className={`role-header role-${role}`}>{ROLE_LABEL[role]}</div>
              {members.map((sp) => {
                const st = snapshot.species[sp.id];
                const N = st?.N ?? 0;
                const t = speciesTrend(st?.dNdt ?? 0, N);
                const active = selectedId === sp.id;
                const chipStyle = { color: sp.color, "--sp": sp.color } as CSSProperties;
                return (
                  <button
                    key={sp.id}
                    className={`species-row${active ? " active" : ""}`}
                    onClick={() => select(sp.id)}
                  >
                    <span className="sp-glyph" style={chipStyle}>
                      <SpeciesIcon icon={sp.icon} size={20} />
                    </span>
                    <span className="sp-names">
                      <span className="sp-common">
                        {sp.commonName}
                        {sp.migration && <span className="migrant-dot" title="Migratory" />}
                      </span>
                      <span className="sp-sci">{sp.scientificName}</span>
                    </span>
                    <span className="sp-stat">
                      <span className="sp-count">{Math.round(N).toLocaleString()}</span>
                      <span className={`sp-trend ${t.cls}`}>{t.sym}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </CollapsibleSection>

      <CollapsibleSection title="What If?" defaultOpen className="rail-section what-if-section">
        <ScenarioPanel />
      </CollapsibleSection>
    </div>
  );
}
