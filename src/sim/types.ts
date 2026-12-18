// Core type definitions for the Presidio ecological simulation.
//
// The model is a hybrid: a continuous population-dynamics core (coupled ODEs,
// generalized Lotka–Volterra with Holling type-II predation, seasonal forcing,
// and a human-disturbance field) drives the numbers, while individual agents are
// sampled from those populations so the user can watch interactions on the map.

export type Citation = {
  /** Short label, e.g. "NPS 2023". */
  label: string;
  /** What this source backs up. */
  note: string;
  url?: string;
};

/** A value that carries its provenance so the UI can show "the math behind it". */
export type Cited<T> = {
  value: T;
  source: Citation;
};

export type TrophicRole =
  | "producer" // vegetation / primary producers
  | "primary_consumer" // herbivores / granivores
  | "mesopredator" // foxes, raptors, snakes
  | "apex" // coyote
  | "decomposer";

export type HabitatType =
  | "forest" // historic planted forest (Monterey pine/cypress, eucalyptus)
  | "dune_scrub" // restored coastal dune & scrub
  | "grassland"
  | "riparian" // creeks / Mountain Lake / Tennessee Hollow
  | "wetland"
  | "coastal_bluff"
  | "developed"; // built environment / lawns / roads

export type Season = "winter" | "spring" | "summer" | "fall";

export interface SpeciesParams {
  id: string;
  commonName: string;
  scientificName: string;
  role: TrophicRole;
  /** Two-letter monogram shown on species chips. */
  code: string;
  /** Icon key (see ui/icons) for the species silhouette. */
  icon: string;
  /** Display color (hex). */
  color: string;

  /** Intrinsic per-capita growth rate, per year. */
  r: Cited<number>;
  /** Carrying capacity within the Presidio (individuals), park-wide. */
  K: Cited<number>;
  /** Initial population. */
  N0: number;

  /** Habitats this species uses, with preference weight 0..1. */
  habitatPreference: Partial<Record<HabitatType, number>>;

  /**
   * Human-disturbance sensitivity 0..1. Scales how strongly local human
   * traffic depresses the species (flushing, avoidance, road mortality).
   */
  humanSensitivity: Cited<number>;

  /** Month (0=Jan) of peak breeding/recruitment. */
  breedingPeakMonth: number;
  /** Amplitude 0..1 of seasonal modulation of r around its mean. */
  breedingAmplitude: number;

  /**
   * Dispersal rate (per year) — how fast the species redistributes itself across
   * habitats toward its preferred/available distribution. Higher = more mobile.
   * Defaults by trophic role when omitted.
   */
  dispersalRate?: number;

  /**
   * If set, this species is an open (migratory) population: instead of a closed
   * park-wide total, the number present in the park tracks a seasonal target,
   * modeling immigration in season and emigration out of season.
   */
  migration?: {
    /** Month (0=Jan) of peak presence. */
    peakMonth: number;
    /** Half-width (months) of the presence window. */
    breadthMonths: number;
    /** Park-wide individuals present at peak season. */
    parkHigh: number;
    /** Park-wide individuals present in the off-season (often ~0). */
    parkLow: number;
  };

  /** Notes shown in the inspector. */
  notes: string;
}

/** A directed trophic interaction: predator eats prey. */
export interface Interaction {
  predatorId: string;
  preyId: string;
  /** Holling type-II attack/encounter rate (per prey, per year). */
  attackRate: Cited<number>;
  /** Handling time (years per prey). */
  handlingTime: Cited<number>;
  /** Assimilation/conversion efficiency 0..1 (prey biomass -> predator growth). */
  efficiency: Cited<number>;
  notes: string;
}

/** Inter-species competition (shared resource), symmetric coefficient. */
export interface Competition {
  aId: string;
  bId: string;
  /** Competition coefficient 0..1. */
  strength: Cited<number>;
  notes: string;
}

export interface HabitatPatch {
  id: string;
  type: HabitatType;
  /** Area in hectares. */
  areaHa: number;
  /** GeoJSON polygon ring(s): [lng, lat] coordinates. */
  polygon: number[][][];
  label: string;
}

/** Snapshot of one term contributing to dN/dt for a species — for the inspector. */
export interface FluxTerm {
  kind:
    | "growth"
    | "predation_loss"
    | "predation_gain"
    | "competition"
    | "human"
    | "dispersal"
    | "migration";
  /** The other species involved, if any. */
  withId?: string;
  /** Signed rate contribution (individuals/year). */
  rate: number;
  /** Human-readable formula with numbers substituted. */
  formula: string;
}

export interface SpeciesState {
  id: string;
  N: number;
  /** Per-term breakdown of dN/dt at the current step (aggregated over zones). */
  flux: FluxTerm[];
  dNdt: number;
  /** Population split across habitat zones (for the "where it lives" view). */
  byZone?: Partial<Record<HabitatType, number>>;
}

export interface SimSnapshot {
  /** Simulation time in days since start. */
  day: number;
  /** Fractional year position 0..1 used for seasonal forcing. */
  yearPhase: number;
  season: Season;
  /** Normalized park-wide human pressure 0..1 at this instant. */
  humanPressure: number;
  species: Record<string, SpeciesState>;
}
