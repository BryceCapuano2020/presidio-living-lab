// Scenario experiment definitions. A scenario is declarative data — a named
// bundle of parameter overrides applied to the running engine. Adding a new
// preset is a single array entry here; no engine changes required.

// icon values correspond to keys in the SPECIES_ICONS map in icons.tsx

export interface ScenarioPatch {
  humanIntensity?: number;
  kFactors?: Record<string, number>;
  rFactors?: Record<string, number>;
  /** Per-species initial-population multipliers. Applied on reset() so the
   *  simulation restarts from the new starting conditions. */
  n0Factors?: Record<string, number>;
}

export interface Scenario {
  id: string;
  name: string;
  /** Icon key matching SPECIES_ICONS in icons.tsx. */
  icon: string;
  /** Species ids most visibly affected (used for "affects" chips in the banner). */
  affects: string[];
  patch: ScenarioPatch;
}

/** Merge a patch with neutral defaults so the result is a complete override set. */
export function mergePatch(p: ScenarioPatch): Required<ScenarioPatch> {
  return {
    humanIntensity: p.humanIntensity ?? 1,
    kFactors: p.kFactors ?? {},
    rFactors: p.rFactors ?? {},
    n0Factors: p.n0Factors ?? {},
  };
}

/** The neutral (baseline) patch — no overrides. */
export const BASELINE_PATCH: Required<ScenarioPatch> = mergePatch({});

export const PRESETS: Scenario[] = [
  {
    id: "remove-coyote",
    name: "Coyotes disappear",
    icon: "canid",
    affects: ["coyote", "grayfox", "raccoon", "vole"],
    patch: { kFactors: { coyote: 0 } },
  },
  {
    id: "pre-coyote",
    name: "Pre-coyote (2002)",
    icon: "canid",
    affects: ["coyote", "grayfox", "brushrabbit"],
    patch: { n0Factors: { coyote: 0, grayfox: 2.5 } },
  },
  {
    id: "trail-closure",
    name: "Trails closed",
    icon: "wader",
    affects: ["sandpiper", "willet", "grayfox", "coyote"],
    patch: { humanIntensity: 0 },
  },
  {
    id: "peak-tourism",
    name: "Peak tourism",
    icon: "bird",
    affects: ["sandpiper", "brushrabbit", "coyote", "grayfox"],
    patch: { humanIntensity: 3 },
  },
  {
    id: "drought",
    name: "Drought year",
    icon: "raptor",
    affects: ["vole", "deermouse", "redtail", "owl"],
    patch: { kFactors: { vole: 0.5, deermouse: 0.5, gopher: 0.5 } },
  },
  {
    id: "restoration",
    name: "Full habitat restoration",
    icon: "bird",
    affects: ["vole", "brushrabbit", "coyote", "grayfox"],
    patch: {
      kFactors: {
        vole: 1.5, deermouse: 1.5, gopher: 1.5, foxsquirrel: 1.5,
        brushrabbit: 1.5, fencelizard: 1.5, salamander: 1.5,
        hummingbird: 1.5, grayfox: 1.5, raccoon: 1.5, skunk: 1.5,
        redtail: 1.5, owl: 1.5, coyote: 1.5,
      },
    },
  },
  {
    id: "no-raptors",
    name: "Raptors removed",
    icon: "owl",
    affects: ["redtail", "owl", "vole", "deermouse", "grayfox"],
    patch: { kFactors: { redtail: 0, owl: 0 } },
  },
];
