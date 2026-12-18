// The simulation engine: owns the patch-structured population state vector,
// advances time with the RK4 integrator, records per-step flux breakdowns,
// keeps a rolling history for charts, and drives the agent layer.

import { integrate } from "./ode";
import { EcologyModel, type ModelConfig } from "./model";
import { AgentSystem, type Agent } from "./agents";
import { humanPressure, seasonForDay, yearPhase } from "./seasons";
import type { HabitatPatch, HabitatType, SimSnapshot, SpeciesState } from "./types";

export interface EngineHistoryPoint {
  day: number;
  populations: Record<string, number>;
}

export interface EngineOptions {
  /** When false, skips the AgentSystem entirely (headless/baseline mode). Default true. */
  trackAgents?: boolean;
}

export class SimEngine {
  model: EcologyModel;
  agents: AgentSystem | null;
  day = 0;
  /** Patch-structured state vector (species × habitat zone). */
  private N: number[];
  private lastStates: SpeciesState[] = [];
  history: EngineHistoryPoint[] = [];
  private maxHistory = 1500;

  constructor(config: ModelConfig, patches: HabitatPatch[], boundary: number[][], opts: EngineOptions = {}) {
    const { trackAgents = true } = opts;
    this.model = new EcologyModel(config);
    this.N = this.model.initialState();
    if (trackAgents) {
      this.agents = new AgentSystem(this.model.species, patches, boundary);
      this.recordSnapshotState();
      this.agents.sync(this.byZoneMap());
    } else {
      this.agents = null;
      this.recordSnapshotState();
    }
    this.pushHistory();
  }

  updateConfig(patch: Partial<ModelConfig>) {
    this.model.config = { ...this.model.config, ...patch };
  }

  populations(): Record<string, number> {
    const out: Record<string, number> = {};
    this.model.species.forEach((s, i) => {
      let t = 0;
      for (let z = 0; z < this.model.nZ; z++) t += this.N[this.model.cell(i, z)];
      out[s.id] = t;
    });
    return out;
  }

  /** Per-species population split across habitat zones (for the agent layer). */
  private byZoneMap(): Record<string, Partial<Record<HabitatType, number>>> {
    const out: Record<string, Partial<Record<HabitatType, number>>> = {};
    for (const st of this.lastStates) out[st.id] = st.byZone ?? {};
    return out;
  }

  /** Advance the simulation by `days` of model time. */
  step(days: number) {
    const f = this.model.asDerivative();
    // model rates are per-year; integrate in day units.
    const yScaled = (t: number, y: number[]) => f(t, y).map((d) => d / 365);
    this.N = integrate(yScaled, this.day, this.N, days, Math.max(2, Math.round(days)));
    this.day += days;
    this.recordSnapshotState();
    if (this.agents) {
      this.agents.sync(this.byZoneMap());
      this.agents.step();
    }
    this.pushHistory();
  }

  private recordSnapshotState() {
    // Recompute derivatives once (recording flux) at the current state. Rates
    // here are per-year for readability in the inspector.
    this.model.derivatives(this.day, this.N, this.lastStates);
  }

  private pushHistory() {
    this.history.push({ day: this.day, populations: this.populations() });
    if (this.history.length > this.maxHistory) this.history.shift();
  }

  snapshot(): SimSnapshot {
    const species: Record<string, SpeciesState> = {};
    for (const st of this.lastStates) species[st.id] = st;
    return {
      day: this.day,
      yearPhase: yearPhase(this.day),
      season: seasonForDay(this.day),
      humanPressure: humanPressure(this.day, this.model.config.humanIntensity),
      species,
    };
  }

  getAgents(): Agent[] {
    return this.agents?.getAgents() ?? [];
  }

  reset() {
    this.N = this.model.initialState();
    this.day = 0;
    this.history = [];
    this.recordSnapshotState();
    if (this.agents) this.agents.sync(this.byZoneMap());
    this.pushHistory();
  }
}
