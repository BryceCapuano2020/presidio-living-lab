// App shell + the simulation clock. A single requestAnimationFrame loop advances
// the engine while `running` is true; everything else is driven by the store.

import { useEffect, useRef } from "react";
import { useSim } from "./state/store";
import { MapView } from "./ui/MapView";
import { ControlPanel } from "./ui/ControlPanel";
import { SpeciesList } from "./ui/SpeciesList";
import { InspectorPanel } from "./ui/InspectorPanel";
import { ChartView } from "./ui/ChartView";
import { FoodWebView } from "./ui/FoodWebView";
import { TourOverlay } from "./ui/TourOverlay";
import { readScenarioFromHash, writeStateToHash } from "./lib/urlState";

/** Read the URL hash on mount and apply any encoded scenario/overrides,
 *  selected species, and simulation moment. Then keep the hash in sync as the
 *  scenario, compare flag, or selection change. */
function useHashSync() {
  const ranRef = useRef(false);

  // On mount: hydrate state from hash (once, guarded against StrictMode double-fire).
  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    const u = readScenarioFromHash();
    if (u.scenario || u.customPatch || u.selectedSpeciesId || u.compare || u.day) {
      useSim.getState().hydrateFromUrl(u);
    }
  }, []);

  // Keep hash in sync with store changes. Every what-if edit updates
  // activeScenario (see setKFactor etc.), so watching scenario + compare +
  // selection captures all shareable state. The sim moment (t=) is intentionally
  // omitted here — it is only emitted by the "Copy link" button.
  useEffect(() => {
    const unsub = useSim.subscribe((state, prev) => {
      if (
        state.activeScenario === prev.activeScenario &&
        state.compare === prev.compare &&
        state.selectedSpeciesId === prev.selectedSpeciesId
      )
        return;

      const s = state.activeScenario;
      writeStateToHash({
        scenarioId: s ? s.id : null,
        compare: state.compare,
        patch: s ? s.patch : undefined,
        selectedSpeciesId: state.selectedSpeciesId,
      });
    });
    return unsub;
  }, []);
}

function useClock() {
  const running = useSim((s) => s.running);
  const advance = useSim((s) => s.advance);
  const lastRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) {
      lastRef.current = null;
      return;
    }
    let raf = 0;
    const tick = (t: number) => {
      const last = lastRef.current;
      lastRef.current = t;
      if (last != null) {
        // clamp dt so a backgrounded tab doesn't jump years on return
        const dt = Math.min(0.1, (t - last) / 1000);
        advance(dt);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, advance]);
}

export default function App() {
  useHashSync();
  useClock();
  const chartExpanded = useSim((s) => s.chartExpanded);
  const view = useSim((s) => s.view);
  return (
    <div className="app">
      <ControlPanel />
      <div className="stage">
        <aside className="rail left">
          <SpeciesList />
        </aside>
        <main className="map-wrap">
          <MapView />
          <div className="map-legend">
            <span className="legend-title">Presidio of San Francisco</span>
            <span className="legend-sub">
              ~607 ha · hybrid population–agent model · live ecological math
            </span>
          </div>
          {chartExpanded && <ChartView />}
          {view === 'foodweb' && <FoodWebView />}
        </main>
        <aside className="rail right">
          <InspectorPanel />
        </aside>
      </div>
      <TourOverlay />
    </div>
  );
}
