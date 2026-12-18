// Global simulation state (Zustand). Owns the live SimEngine and an optional
// headless baseline engine for scenario comparison, drives the clock, and
// exposes what-if controls + scenario experiments.

import { create } from "zustand";
import { SimEngine } from "../sim/engine";
import type { ModelConfig } from "../sim/model";
import type { Agent } from "../sim/agents";
import type { SimSnapshot } from "../sim/types";
import { SPECIES, INTERACTIONS, COMPETITIONS } from "../data/species";
import { HABITAT_PATCHES, PRESIDIO_BOUNDARY } from "../data/geo";
import { type Scenario, BASELINE_PATCH, mergePatch, PRESETS } from "../data/scenarios";
import { TOURS } from "../data/tours";
import type { TourStep } from "../data/tours";
import type { UrlScenarioState } from "../lib/urlState";

// ---- Display throttle -------------------------------------------------------

/** Minimum ms between snapshot updates. ~2 Hz keeps numeric text readable. */
const SNAPSHOT_MS = 500;

// ---- Engine factory --------------------------------------------------------

function buildConfig(
  humanIntensity: number,
  kFactors: Record<string, number>,
  rFactors: Record<string, number>,
  n0Factors: Record<string, number>,
): ModelConfig {
  return {
    species: SPECIES,
    interactions: INTERACTIONS,
    competitions: COMPETITIONS,
    patches: HABITAT_PATCHES,
    humanIntensity,
    kFactors,
    rFactors,
    n0Factors,
  };
}

function makeEngine(
  humanIntensity: number,
  kFactors: Record<string, number>,
  rFactors: Record<string, number>,
  n0Factors: Record<string, number>,
  trackAgents = true,
): SimEngine {
  return new SimEngine(
    buildConfig(humanIntensity, kFactors, rFactors, n0Factors),
    HABITAT_PATCHES,
    PRESIDIO_BOUNDARY,
    { trackAgents },
  );
}

function makeBaselineEngine(): SimEngine {
  return makeEngine(
    BASELINE_PATCH.humanIntensity,
    BASELINE_PATCH.kFactors,
    BASELINE_PATCH.rFactors,
    BASELINE_PATCH.n0Factors,
    false, // headless
  );
}

// ---- State interface -------------------------------------------------------

export interface SimState {
  engine: SimEngine;
  /** Headless engine running neutral parameters for comparison. Null when
   *  compare mode is off. Stepped in lockstep with the live engine. */
  baseline: SimEngine | null;

  running: boolean;
  /** Model days advanced per real second when running. */
  daysPerSecond: number;
  /** Bumped every tick so React re-renders. */
  tickCount: number;

  snapshot: SimSnapshot;
  agents: Agent[];

  humanIntensity: number;
  kFactors: Record<string, number>;
  rFactors: Record<string, number>;
  n0Factors: Record<string, number>;

  activeScenario: Scenario | null;
  /** Whether to overlay the neutral baseline on the population chart. */
  compare: boolean;

  selectedSpeciesId: string | null;
  showHabitats: boolean;
  showAgents: boolean;
  /** When true, the rich chart view overlays the map in the center column. */
  chartExpanded: boolean;
  /** Which overlay is shown in the center column. */
  view: 'map' | 'foodweb';

  // --- guided tour ---
  tourActive: boolean;
  tourId: string | null;
  tourStep: number;

  // --- clock ---
  play: () => void;
  pause: () => void;
  toggle: () => void;
  setSpeed: (d: number) => void;
  advance: (realSeconds: number) => void;
  stepDays: (days: number) => void;
  reset: () => void;
  /** Reset and fast-forward both engines to a specific model day (paced steps
   *  so history fills). Shared by the guided tour and permalink time-restore. */
  fastForwardTo: (day: number) => void;
  /** Apply scenario / overrides / selection / time decoded from the URL hash. */
  hydrateFromUrl: (u: UrlScenarioState) => void;

  // --- what-if controls (manual) ---
  setHumanIntensity: (v: number) => void;
  setKFactor: (id: string, v: number) => void;
  setRFactor: (id: string, v: number) => void;
  setN0Factor: (id: string, v: number) => void;

  // --- scenario experiments ---
  applyScenario: (s: Scenario) => void;
  clearScenario: () => void;
  setCompare: (v: boolean) => void;

  // --- UI ---
  selectSpecies: (id: string | null) => void;
  setShowHabitats: (v: boolean) => void;
  setShowAgents: (v: boolean) => void;
  setChartExpanded: (v: boolean) => void;
  setView: (v: 'map' | 'foodweb') => void;

  // --- guided tour ---
  startTour: (id: string) => void;
  nextStep: () => void;
  prevStep: () => void;
  endTour: () => void;
}

// ---- Helpers ---------------------------------------------------------------

/** Tick-subscription hook — components call this to re-render on every sim step. */
export const useTick = (store: typeof useSim) => store((s) => s.tickCount);

// ---- Store -----------------------------------------------------------------

const initialEngine = makeEngine(1, {}, {}, {});

export const useSim = create<SimState>((set, get) => {
  // Last time the display snapshot was refreshed (for throttling).
  let lastSnapshotAt = 0;

  // Step both engines by `days` and refresh reactive state.
  // `force` bypasses the snapshot throttle (used for manual step buttons).
  function stepAll(days: number, force = false) {
    const { engine, baseline } = get();
    engine.step(days);
    baseline?.step(days);
    const now = performance.now();
    const refreshSnapshot = force || (now - lastSnapshotAt >= SNAPSHOT_MS);
    if (refreshSnapshot) lastSnapshotAt = now;
    set((s) => ({
      tickCount: s.tickCount + 1,
      agents: engine.getAgents(),
      ...(refreshSnapshot ? { snapshot: engine.snapshot() } : {}),
    }));
  }

  return {
    engine: initialEngine,
    baseline: null,

    running: false,
    daysPerSecond: 14,
    tickCount: 0,

    snapshot: initialEngine.snapshot(),
    agents: initialEngine.getAgents(),

    humanIntensity: 1,
    kFactors: {},
    rFactors: {},
    n0Factors: {},

    activeScenario: null,
    compare: false,

    selectedSpeciesId: "coyote",
    showHabitats: true,
    showAgents: true,
    chartExpanded: false,
    view: 'map' as const,

    tourActive: false,
    tourId: null,
    tourStep: 0,

    play: () => set({ running: true }),
    pause: () => set({ running: false }),
    toggle: () => set((s) => ({ running: !s.running })),
    setSpeed: (d) => set({ daysPerSecond: d }),

    advance: (realSeconds) => {
      const { daysPerSecond } = get();
      const days = daysPerSecond * realSeconds;
      if (days <= 0) return;
      stepAll(days);
    },

    stepDays: (days) => stepAll(days, true),

    reset: () => {
      const { engine, baseline } = get();
      engine.reset();
      baseline?.reset();
      set((s) => ({
        running: false,
        tickCount: s.tickCount + 1,
        snapshot: engine.snapshot(),
        agents: engine.getAgents(),
      }));
    },

    fastForwardTo: (targetDay) => {
      if (!(targetDay > 0)) return;
      const { engine, baseline } = get();
      engine.reset();
      baseline?.reset();
      const STEP = 5; // model days per increment — fills history (~1 pt / 5 days)
      let d = 0;
      while (d < targetDay) {
        const inc = Math.min(STEP, targetDay - d);
        engine.step(inc);
        baseline?.step(inc);
        d += inc;
      }
      set((s) => ({
        tickCount: s.tickCount + 1,
        snapshot: engine.snapshot(),
        agents: engine.getAgents(),
      }));
    },

    hydrateFromUrl: (u) => {
      const patch = u.scenario
        ? mergePatch(u.scenario.patch)
        : u.customPatch
          ? mergePatch(u.customPatch)
          : null;

      const { engine } = get();
      if (patch) {
        engine.updateConfig({
          humanIntensity: patch.humanIntensity,
          kFactors: patch.kFactors,
          rFactors: patch.rFactors,
          n0Factors: patch.n0Factors,
        });
      }
      engine.reset();

      const baseline = u.compare ? makeBaselineEngine() : null;
      const activeScenario =
        u.scenario ?? (patch ? customScenario(patch, {}) : null);

      set((s) => ({
        ...(patch
          ? {
              humanIntensity: patch.humanIntensity,
              kFactors: patch.kFactors,
              rFactors: patch.rFactors,
              n0Factors: patch.n0Factors,
            }
          : {}),
        activeScenario,
        compare: u.compare,
        baseline,
        selectedSpeciesId: u.selectedSpeciesId ?? s.selectedSpeciesId,
        running: false,
        daysPerSecond: 20,
        tickCount: s.tickCount + 1,
        snapshot: engine.snapshot(),
        agents: engine.getAgents(),
      }));

      if (u.day && u.day > 0) get().fastForwardTo(u.day);
    },

    // --- what-if controls ---

    setHumanIntensity: (v) => {
      const { engine, baseline } = get();
      engine.updateConfig({ humanIntensity: v });
      // Don't touch baseline — it always runs neutral params.
      set({ humanIntensity: v, activeScenario: customScenario(get(), { humanIntensity: v }) });
      void baseline; // baseline intentionally unchanged
    },

    setKFactor: (id, v) => {
      const kFactors = { ...get().kFactors, [id]: v };
      get().engine.updateConfig({ kFactors });
      set({ kFactors, activeScenario: customScenario(get(), { kFactors }) });
    },

    setRFactor: (id, v) => {
      const rFactors = { ...get().rFactors, [id]: v };
      get().engine.updateConfig({ rFactors });
      set({ rFactors, activeScenario: customScenario(get(), { rFactors }) });
    },

    setN0Factor: (id, v) => {
      const n0Factors = { ...get().n0Factors, [id]: v };
      get().engine.updateConfig({ n0Factors });
      set({ n0Factors, activeScenario: customScenario(get(), { n0Factors }) });
    },

    // --- scenario experiments ---

    applyScenario: (s) => {
      const patch = mergePatch(s.patch);
      const { engine } = get();
      engine.updateConfig({
        humanIntensity: patch.humanIntensity,
        kFactors: patch.kFactors,
        rFactors: patch.rFactors,
        n0Factors: patch.n0Factors,
      });
      engine.reset();

      const baseline = makeBaselineEngine();

      set({
        humanIntensity: patch.humanIntensity,
        kFactors: patch.kFactors,
        rFactors: patch.rFactors,
        n0Factors: patch.n0Factors,
        activeScenario: s,
        compare: true,
        baseline,
        running: true,
        daysPerSecond: 20,
        tickCount: 0,
        snapshot: engine.snapshot(),
        agents: engine.getAgents(),
      });
    },

    clearScenario: () => {
      const engine = makeEngine(1, {}, {}, {});
      set({
        engine,
        baseline: null,
        humanIntensity: 1,
        kFactors: {},
        rFactors: {},
        n0Factors: {},
        activeScenario: null,
        compare: false,
        running: false,
        daysPerSecond: 14,
        tickCount: 0,
        snapshot: engine.snapshot(),
        agents: engine.getAgents(),
      });
    },

    setCompare: (v) => {
      if (v) {
        // Build a fresh baseline stepped to day 0 (scenario was just applied).
        set({ compare: true, baseline: makeBaselineEngine() });
      } else {
        set({ compare: false, baseline: null });
      }
    },

    // --- UI ---
    selectSpecies: (id) => set({ selectedSpeciesId: id }),
    setShowHabitats: (v) => set({ showHabitats: v }),
    setShowAgents: (v) => set({ showAgents: v }),
    setChartExpanded: (v) => set({ chartExpanded: v, ...(v ? { view: 'map' as const } : {}) }),
    setView: (v) => set({ view: v, ...(v === 'foodweb' ? { chartExpanded: false } : {}) }),

    // --- guided tour ---
    startTour: (id) => {
      const tour = TOURS[id];
      if (!tour) return;
      set({ tourActive: true, tourId: id, tourStep: 0, chartExpanded: false, view: 'map' as const });
      applyTourStep(get, tour.steps[0]);
    },

    nextStep: () => {
      const { tourId, tourStep } = get();
      const tour = tourId ? TOURS[tourId] : null;
      if (!tour) return;
      const next = tourStep + 1;
      if (next >= tour.steps.length) {
        set({ tourActive: false });
        return;
      }
      set({ tourStep: next });
      applyTourStep(get, tour.steps[next]);
    },

    prevStep: () => {
      const { tourId, tourStep } = get();
      const tour = tourId ? TOURS[tourId] : null;
      if (!tour || tourStep <= 0) return;
      const prev = tourStep - 1;
      set({ tourStep: prev });
      applyTourStep(get, tour.steps[prev]);
    },

    endTour: () => set({ tourActive: false }),
  };
});

/** Dispatch a tour step's action through existing store setters. Idempotent so
 *  steps can be revisited (fast-forward uses an absolute day; scenarios reset). */
function applyTourStep(get: () => SimState, step: TourStep) {
  const a = step.action;
  if (!a) return;
  const st = get();
  if (a.clearScenario) st.clearScenario();
  if (a.applyScenario) {
    const preset = PRESETS.find((p) => p.id === a.applyScenario);
    if (preset) st.applyScenario(preset);
  }
  if (a.setCompare !== undefined) st.setCompare(a.setCompare);
  if (a.selectSpecies !== undefined) st.selectSpecies(a.selectSpecies);
  if (a.setSpeed !== undefined) st.setSpeed(a.setSpeed);
  if (a.fastForwardTo !== undefined) st.fastForwardTo(a.fastForwardTo);
  if (a.setView !== undefined) st.setView(a.setView);
  // End each step paused unless it explicitly wants live motion.
  if (a.play) st.play();
  else st.pause();
}

// ---- Private helpers -------------------------------------------------------

/** Build a synthetic "custom" scenario reflecting the current manual overrides. */
function customScenario(
  current: Pick<SimState, "humanIntensity" | "kFactors" | "rFactors" | "n0Factors">,
  overrides: Partial<Pick<SimState, "humanIntensity" | "kFactors" | "rFactors" | "n0Factors">>,
): Scenario {
  return {
    id: "custom",
    name: "Custom experiment",
    hook: "Manual parameter overrides",
    outcome: "Adjust any slider to explore how each parameter shapes the food web.",
    icon: "rodent",
    affects: [],
    patch: {
      humanIntensity: overrides.humanIntensity ?? current.humanIntensity,
      kFactors: overrides.kFactors ?? current.kFactors,
      rFactors: overrides.rFactors ?? current.rFactors,
      n0Factors: overrides.n0Factors ?? current.n0Factors,
    },
  };
}
