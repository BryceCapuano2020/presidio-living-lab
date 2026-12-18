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
  /** One-line hook shown on the card before the run starts. */
  hook: string;
  /** Teaching payload — the ecological explanation revealed after divergence. */
  outcome: string;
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
    hook: "What if the apex predator vanished overnight?",
    outcome:
      "Classic mesopredator release: gray fox and raccoon populations surge within 2–3 years, then rodent prey declines as suppressed predators fill the vacuum. Raptors benefit temporarily from the rodent peak before foxes deplete them.",
    icon: "canid",
    affects: ["coyote", "grayfox", "raccoon", "vole"],
    patch: { kFactors: { coyote: 0 } },
  },
  {
    id: "pre-coyote",
    name: "Pre-coyote (2002)",
    hook: "Rewind to before coyotes returned to the Presidio.",
    outcome:
      "Gray foxes flourish without intraguild suppression, then decline as coyotes slowly recolonize — exactly the 2002–2010 succession the Presidio Trust documented. Watch the trophic cascade reassert over ~6 years.",
    icon: "canid",
    affects: ["coyote", "grayfox", "brushrabbit"],
    patch: { n0Factors: { coyote: 0, grayfox: 2.5 } },
  },
  {
    id: "trail-closure",
    name: "Trails closed",
    hook: "Full trail closure — zero visitor pressure.",
    outcome:
      "Disturbance-sensitive shorebirds (sandpiper, willet) expand into zones normally off-limits. Gray fox and coyote home ranges extend into developed areas. A model of what targeted closures during breeding season can achieve.",
    icon: "wader",
    affects: ["sandpiper", "willet", "grayfox", "coyote"],
    patch: { humanIntensity: 0 },
  },
  {
    id: "peak-tourism",
    name: "Peak tourism",
    hook: "3× normal visitor pressure — a packed summer weekend.",
    outcome:
      "Shorebirds and brush rabbits retreat from high-traffic zones. Coyotes shift to the forest interior. The human disturbance term dominates dN/dt for the most sensitive species — open the inspector to see the math.",
    icon: "bird",
    affects: ["sandpiper", "brushrabbit", "coyote", "grayfox"],
    patch: { humanIntensity: 3 },
  },
  {
    id: "drought",
    name: "Drought year",
    hook: "A dry year cuts grassland productivity in half.",
    outcome:
      "Vole and deer mouse carrying capacities drop as forage thins. Raptor populations crash with a 2–3 year trophic lag — the signature of a bottom-up cascade. Red-tailed hawk numbers are the leading indicator to watch.",
    icon: "raptor",
    affects: ["vole", "deermouse", "redtail", "owl"],
    patch: { kFactors: { vole: 0.5, deermouse: 0.5, gopher: 0.5 } },
  },
  {
    id: "restoration",
    name: "Full habitat restoration",
    hook: "Habitat quality increases 50% across all zones.",
    outcome:
      "Carrying capacities rise for every resident species. The system finds a new ceiling — but which species gain the most? Apex predators are often limited by territory, not food, so coyotes may plateau while prey populations climb.",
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
    hook: "What if hawks and owls disappeared?",
    outcome:
      "Rodents explode without aerial predation pressure — then gray fox and coyote numbers climb on the enriched prey base. A textbook example of trophic release cascading both up and down the food web.",
    icon: "owl",
    affects: ["redtail", "owl", "vole", "deermouse", "grayfox"],
    patch: { kFactors: { redtail: 0, owl: 0 } },
  },
];
