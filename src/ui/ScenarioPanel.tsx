// Scenario experiment panel — pinned at the top of the left rail above the
// species list. Shows preset "what-if" cards and an active-scenario banner.

import { useSim } from "../state/store";
import { PRESETS } from "../data/scenarios";
import { SPECIES_BY_ID } from "../data/species";
import { SpeciesIcon } from "./icons";
import { LabeledCheckbox } from "./controls";

export function ScenarioPanel() {
  const activeScenario = useSim((s) => s.activeScenario);
  const compare = useSim((s) => s.compare);
  const applyScenario = useSim((s) => s.applyScenario);
  const clearScenario = useSim((s) => s.clearScenario);
  const setCompare = useSim((s) => s.setCompare);
  const day = useSim((s) => s.snapshot.day);

  // Reveal the outcome text after ~90 sim days have elapsed since the scenario was applied.
  const diverged = day > 90;

  return (
    <div className="scenario-panel">
      {activeScenario && (
        <div className="scenario-banner">
          <div className="scenario-banner-name">{activeScenario.name}</div>
          {activeScenario.affects.length > 0 && (
            <div className="affects-chips">
              {activeScenario.affects.map((id) => {
                const sp = SPECIES_BY_ID[id];
                if (!sp) return null;
                return (
                  <span key={id} className="affects-chip" style={{ color: sp.color }}>
                    <SpeciesIcon icon={sp.icon} size={12} />
                    {sp.commonName}
                  </span>
                );
              })}
            </div>
          )}
          <LabeledCheckbox
            label="Compare to baseline"
            checked={compare}
            onChange={setCompare}
          />
          {diverged && activeScenario.id !== "custom" && (
            <p className="scenario-outcome">{activeScenario.outcome}</p>
          )}
          <button className="btn ghost scenario-reset" onClick={clearScenario}>
            Reset to baseline
          </button>
        </div>
      )}

      <div className="scenario-deck">
        {PRESETS.map((preset) => {
          const active = activeScenario?.id === preset.id;
          return (
            <button
              key={preset.id}
              className={`scenario-card${active ? " active" : ""}`}
              onClick={() => applyScenario(preset)}
              title={preset.hook}
            >
              <span className="scenario-card-icon">
                <SpeciesIcon icon={preset.icon} size={18} />
              </span>
              <span className="scenario-card-text">
                <span className="scenario-card-name">{preset.name}</span>
                <span className="scenario-card-hook">{preset.hook}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
