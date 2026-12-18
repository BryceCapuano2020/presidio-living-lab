// Presidio of San Francisco — species roster with research-backed parameters.
//
// PROVENANCE & HONESTY NOTE
// ------------------------------------------------------------------------
// Two classes of parameters appear below:
//   1) Presence / relative abundance / carrying capacity — anchored to the
//      Presidio's actual area (~607 ha / 1,500 acres, of which ~300 acres is
//      the historic forest) and to NPS / Presidio Trust / California Academy
//      of Sciences accounts of which species live here and how common they are.
//   2) Vital rates (intrinsic growth r, predation attack rates, handling times,
//      assimilation efficiencies) — drawn from the general ecological
//      literature for each taxon (mammalian/avian species accounts, standard
//      population-ecology values). These are LITERATURE ESTIMATES scaled to the
//      Presidio, not site-specific measurements, and are flagged as such so the
//      inspector can show the user exactly how firm each number is.
//
// Every parameter carries a Cited<> wrapper so the UI can surface its source.

import type { Competition, Interaction, SpeciesParams } from "../sim/types";

const NPS_MAMMALS = {
  label: "NPS — Presidio Mammals",
  note: "Species presence in the Presidio.",
  url: "https://www.nps.gov/prsf/learn/nature/mammals.htm",
};
const NPS_COYOTE = {
  label: "NPS / USGS (Boydston)",
  note: "Presidio (2.3 sq mi) supports ~2 coyote breeding pairs.",
  url: "https://home.nps.gov/prsf/learn/nature/coyote.htm",
};
const PRESIDIO_WILDLIFE = {
  label: "Presidio Trust — Wildlife Mgmt",
  note: "Restored habitats, reintroduced species, coyote return (~2002).",
  url: "https://presidio.gov/about/sustainability/wildlife-management",
};
const CALACADEMY_SMALL = {
  label: "Cal Academy — Small mammals of the Presidio",
  note: "California vole, deer mouse, shrews documented in the Presidio.",
  url: "https://www.calacademy.org/blogs/project-lab/small-mammals-of-the-presidio",
};
const NPS_BIRDS = {
  label: "NPS — Presidio Birds",
  note: "~200 bird species recorded; resident raptors incl. red-tailed hawk.",
  url: "https://www.nps.gov/prsf/learn/nature/presidio-birds.htm",
};
const LIT_RODENT = {
  label: "Pop. ecology literature (Microtus/Peromyscus)",
  note: "High intrinsic growth and density typical of small rodents; literature estimate.",
};
const LIT_VITALRATES = {
  label: "Mammalian/avian species accounts",
  note: "Intrinsic growth and demographic rates from taxon literature; literature estimate.",
};
const LIT_PREDATION = {
  label: "Functional-response literature",
  note: "Holling type-II attack/handling parameters estimated from predator diet studies.",
};

export const SPECIES: SpeciesParams[] = [
  // ---- Primary consumers (prey base) ----
  {
    id: "vole",
    commonName: "California vole",
    scientificName: "Microtus californicus",
    role: "primary_consumer",
    code: "VO",
    icon: "rodent",
    color: "#b08968",
    r: { value: 5.0, source: LIT_RODENT },
    K: { value: 6000, source: { ...CALACADEMY_SMALL, note: "Abundant grassland rodent; K scaled to Presidio grassland." } },
    N0: 3500,
    habitatPreference: { grassland: 1, dune_scrub: 0.5, wetland: 0.4 },
    humanSensitivity: { value: 0.1, source: LIT_VITALRATES },
    breedingPeakMonth: 3,
    breedingAmplitude: 0.6,
    notes: "Keystone prey: the engine of the food web. Boom-bust grassland rodent that drives raptor, fox, and coyote numbers.",
  },
  {
    id: "deermouse",
    commonName: "Deer mouse",
    scientificName: "Peromyscus maniculatus",
    role: "primary_consumer",
    code: "DM",
    icon: "rodent",
    color: "#9c6644",
    r: { value: 4.5, source: LIT_RODENT },
    K: { value: 4000, source: CALACADEMY_SMALL },
    N0: 2400,
    habitatPreference: { forest: 0.8, dune_scrub: 0.7, grassland: 0.6, developed: 0.3 },
    humanSensitivity: { value: 0.08, source: LIT_VITALRATES },
    breedingPeakMonth: 4,
    breedingAmplitude: 0.5,
    notes: "Generalist granivore/omnivore; abundant across forest and scrub. Key secondary prey item.",
  },
  {
    id: "gopher",
    commonName: "Botta's pocket gopher",
    scientificName: "Thomomys bottae",
    role: "primary_consumer",
    code: "GO",
    icon: "rodent",
    color: "#7f5539",
    r: { value: 2.5, source: LIT_VITALRATES },
    K: { value: 2500, source: NPS_MAMMALS },
    N0: 1500,
    habitatPreference: { grassland: 1, dune_scrub: 0.4 },
    humanSensitivity: { value: 0.05, source: LIT_VITALRATES },
    breedingPeakMonth: 3,
    breedingAmplitude: 0.5,
    notes: "Fossorial herbivore; an ecosystem engineer whose mounds turn soil. Staple of red-tailed hawk and coyote diets.",
  },
  {
    id: "foxsquirrel",
    commonName: "Eastern fox squirrel",
    scientificName: "Sciurus niger",
    role: "primary_consumer",
    code: "FS",
    icon: "squirrel",
    color: "#bc6c25",
    r: { value: 1.2, source: LIT_VITALRATES },
    K: { value: 1200, source: { ...NPS_MAMMALS, note: "Introduced urban squirrel of the historic forest (~300 acres)." } },
    N0: 800,
    habitatPreference: { forest: 1, developed: 0.6 },
    humanSensitivity: { value: 0.04, source: LIT_VITALRATES },
    breedingPeakMonth: 2,
    breedingAmplitude: 0.4,
    notes: "Introduced; thrives in the planted forest and around picnic areas (human food subsidy lowers its disturbance sensitivity).",
  },
  {
    id: "brushrabbit",
    commonName: "Brush rabbit",
    scientificName: "Sylvilagus bachmani",
    role: "primary_consumer",
    code: "BR",
    icon: "rabbit",
    color: "#a98467",
    r: { value: 3.0, source: LIT_VITALRATES },
    K: { value: 700, source: NPS_MAMMALS },
    N0: 420,
    habitatPreference: { dune_scrub: 1, coastal_bluff: 0.6, grassland: 0.4 },
    humanSensitivity: { value: 0.25, source: LIT_VITALRATES },
    breedingPeakMonth: 3,
    breedingAmplitude: 0.6,
    notes: "Coastal-scrub specialist; tied to restored dune and bluff habitat. Important prey for coyote, fox, and great horned owl.",
  },
  {
    id: "fencelizard",
    commonName: "Western fence lizard",
    scientificName: "Sceloporus occidentalis",
    role: "primary_consumer",
    code: "FL",
    icon: "lizard",
    color: "#606c38",
    r: { value: 1.4, source: LIT_VITALRATES },
    K: { value: 5000, source: NPS_MAMMALS },
    N0: 3000,
    habitatPreference: { dune_scrub: 0.9, coastal_bluff: 0.8, grassland: 0.6, forest: 0.4 },
    humanSensitivity: { value: 0.15, source: LIT_VITALRATES },
    breedingPeakMonth: 5,
    breedingAmplitude: 0.7,
    notes: "Insectivorous lizard of sunny scrub and rock. Prey for hawks, foxes, and snakes; the 'lizard that reduces Lyme' in oak/scrub systems.",
  },
  {
    id: "salamander",
    commonName: "California slender salamander",
    scientificName: "Batrachoseps attenuatus",
    role: "primary_consumer",
    code: "SA",
    icon: "salamander",
    color: "#3a5a40",
    r: { value: 0.8, source: LIT_VITALRATES },
    K: { value: 14000, source: { ...PRESIDIO_WILDLIFE, note: "Abundant in moist forest leaf litter." } },
    N0: 9000,
    habitatPreference: { forest: 1, riparian: 0.7 },
    humanSensitivity: { value: 0.12, source: LIT_VITALRATES },
    breedingPeakMonth: 0,
    breedingAmplitude: 0.5,
    notes: "Lungless, fully terrestrial salamander; a forest-floor indicator of soil moisture. Sensitive to the dry summer and to forest loss.",
  },
  {
    id: "hummingbird",
    commonName: "Anna's hummingbird",
    scientificName: "Calypte anna",
    role: "primary_consumer",
    code: "AH",
    icon: "bird",
    color: "#e07a5f",
    r: { value: 1.5, source: LIT_VITALRATES },
    K: { value: 600, source: NPS_BIRDS },
    N0: 380,
    habitatPreference: { dune_scrub: 0.8, developed: 0.7, riparian: 0.6, forest: 0.4 },
    humanSensitivity: { value: 0.05, source: LIT_VITALRATES },
    breedingPeakMonth: 1,
    breedingAmplitude: 0.6,
    notes: "Year-round resident nectarivore; an early (winter) breeder tied to flowering natives and garden plantings.",
  },

  // ---- Migratory birds (open populations: arrive/leave by season) ----
  {
    id: "sandpiper",
    commonName: "Western sandpiper",
    scientificName: "Calidris mauri",
    role: "primary_consumer",
    code: "WS",
    icon: "wader",
    color: "#8ecae6",
    r: { value: 0.1, source: LIT_VITALRATES },
    K: { value: 450, source: { ...NPS_BIRDS, note: "Winter flocks on Crissy mudflats at low tide." } },
    N0: 0,
    habitatPreference: { wetland: 1, riparian: 0.5 },
    humanSensitivity: { value: 0.45, source: { ...NPS_BIRDS, note: "Roosting/foraging flocks flush from people and off-leash dogs." } },
    breedingPeakMonth: 5,
    breedingAmplitude: 0,
    dispersalRate: 10,
    migration: { peakMonth: 0, breadthMonths: 4.5, parkHigh: 450, parkLow: 8 },
    notes: "Arctic-breeding shorebird that winters on the Bay. Hundreds probe the Crissy Marsh mudflats at low tide, then leave for the tundra in spring — a pure immigration/emigration signal.",
  },
  {
    id: "willet",
    commonName: "Willet",
    scientificName: "Tringa semipalmata",
    role: "primary_consumer",
    code: "WI",
    icon: "wader",
    color: "#a8b9c0",
    r: { value: 0.1, source: LIT_VITALRATES },
    K: { value: 120, source: NPS_BIRDS },
    N0: 0,
    habitatPreference: { wetland: 1, riparian: 0.4, dune_scrub: 0.3 },
    humanSensitivity: { value: 0.4, source: NPS_BIRDS },
    breedingPeakMonth: 5,
    breedingAmplitude: 0,
    dispersalRate: 10,
    migration: { peakMonth: 0, breadthMonths: 4.5, parkHigh: 120, parkLow: 4 },
    notes: "A large, loud shorebird of the marsh edge and beach, present fall through spring. Breeds inland; only winters in the Presidio.",
  },
  {
    id: "bufflehead",
    commonName: "Bufflehead",
    scientificName: "Bucephala albeola",
    role: "primary_consumer",
    code: "BU",
    icon: "duck",
    color: "#90e0ef",
    r: { value: 0.1, source: LIT_VITALRATES },
    K: { value: 60, source: { ...NPS_BIRDS, note: "Wintering diving duck on Mountain Lake and the Bay." } },
    N0: 0,
    habitatPreference: { riparian: 1, wetland: 0.5 },
    humanSensitivity: { value: 0.3, source: NPS_BIRDS },
    breedingPeakMonth: 5,
    breedingAmplitude: 0,
    dispersalRate: 10,
    migration: { peakMonth: 0, breadthMonths: 3, parkHigh: 60, parkLow: 0 },
    notes: "A small diving duck that winters on Mountain Lake and the Bay and breeds in boreal Canada — absent the Presidio entirely each summer.",
  },

  // ---- Mesopredators ----
  {
    id: "grayfox",
    commonName: "Gray fox",
    scientificName: "Urocyon cinereoargenteus",
    role: "mesopredator",
    code: "GF",
    icon: "canid",
    color: "#9a8c98",
    r: { value: 0.6, source: LIT_VITALRATES },
    K: { value: 22, source: { ...NPS_MAMMALS, note: "Native fox; limited by territory and coyote suppression." } },
    N0: 12,
    habitatPreference: { dune_scrub: 0.9, forest: 0.9, coastal_bluff: 0.6 },
    humanSensitivity: { value: 0.45, source: LIT_VITALRATES },
    breedingPeakMonth: 3,
    breedingAmplitude: 0.5,
    notes: "Native omnivore that climbs trees. Suppressed by coyotes (intraguild interactions) — a textbook mesopredator under apex control.",
  },
  {
    id: "raccoon",
    commonName: "Raccoon",
    scientificName: "Procyon lotor",
    role: "mesopredator",
    code: "RC",
    icon: "raccoon",
    color: "#6d6875",
    r: { value: 0.8, source: LIT_VITALRATES },
    K: { value: 120, source: { ...NPS_MAMMALS, note: "Human food subsidy supports high urban density." } },
    N0: 80,
    habitatPreference: { riparian: 1, wetland: 0.9, developed: 0.8, forest: 0.6 },
    humanSensitivity: { value: 0.05, source: LIT_VITALRATES },
    breedingPeakMonth: 3,
    breedingAmplitude: 0.4,
    notes: "Human-subsidized omnivore; raids wetlands and is a major nest/egg predator (a threat to reintroduced pond turtles and amphibians).",
  },
  {
    id: "skunk",
    commonName: "Striped skunk",
    scientificName: "Mephitis mephitis",
    role: "mesopredator",
    code: "SK",
    icon: "skunk",
    color: "#495057",
    r: { value: 0.9, source: LIT_VITALRATES },
    K: { value: 90, source: NPS_MAMMALS },
    N0: 55,
    habitatPreference: { grassland: 0.8, developed: 0.7, dune_scrub: 0.6, forest: 0.5 },
    humanSensitivity: { value: 0.08, source: LIT_VITALRATES },
    breedingPeakMonth: 2,
    breedingAmplitude: 0.4,
    notes: "Insectivore/omnivore; also a nest predator. Coexists with the urban food web but is suppressed where coyotes are active.",
  },
  {
    id: "redtail",
    commonName: "Red-tailed hawk",
    scientificName: "Buteo jamaicensis",
    role: "mesopredator",
    code: "RH",
    icon: "raptor",
    color: "#bc4749",
    r: { value: 0.4, source: LIT_VITALRATES },
    K: { value: 12, source: { ...NPS_BIRDS, note: "Resident breeding raptor; a few territorial pairs." } },
    N0: 8,
    habitatPreference: { grassland: 1, coastal_bluff: 0.7, forest: 0.6, developed: 0.5 },
    humanSensitivity: { value: 0.1, source: LIT_VITALRATES },
    breedingPeakMonth: 3,
    breedingAmplitude: 0.5,
    notes: "Diurnal hunter of voles, gophers, and squirrels from forest-edge perches. Its numbers track the vole cycle.",
  },
  {
    id: "owl",
    commonName: "Great horned owl",
    scientificName: "Bubo virginianus",
    role: "mesopredator",
    code: "GH",
    icon: "owl",
    color: "#7d6b58",
    r: { value: 0.35, source: LIT_VITALRATES },
    K: { value: 8, source: NPS_BIRDS },
    N0: 5,
    habitatPreference: { forest: 1, riparian: 0.6, grassland: 0.5 },
    humanSensitivity: { value: 0.12, source: LIT_VITALRATES },
    breedingPeakMonth: 0,
    breedingAmplitude: 0.5,
    notes: "Nocturnal apex of the bird world; takes rabbits, rodents, and even skunks. Very early (mid-winter) nester in the historic forest.",
  },

  // ---- Apex ----
  {
    id: "coyote",
    commonName: "Coyote",
    scientificName: "Canis latrans",
    role: "apex",
    code: "CY",
    icon: "canid",
    color: "#e9c46a",
    r: { value: 0.5, source: LIT_VITALRATES },
    K: { value: 10, source: NPS_COYOTE },
    N0: 7,
    habitatPreference: { grassland: 0.9, dune_scrub: 0.8, forest: 0.8, coastal_bluff: 0.6 },
    humanSensitivity: { value: 0.2, source: PRESIDIO_WILDLIFE },
    breedingPeakMonth: 3,
    breedingAmplitude: 0.6,
    notes: "Returned to the Presidio ~2002. The apex predator: it controls mesopredators and rodents and reshapes the whole community (trophic cascade).",
  },
];

// Directed predator -> prey interactions (Holling type-II).
// attackRate = encounter/attack rate per prey per year; handlingTime in years
// per prey; efficiency = fraction of consumed prey converted to predator growth.
export const INTERACTIONS: Interaction[] = [
  // Coyote — broad diet, top-down control
  mkInt("coyote", "vole", 4e-4, 2e-4, 0.18, "Rodents are a coyote diet staple."),
  mkInt("coyote", "gopher", 3e-4, 3e-4, 0.2, "Gophers dug from grassland."),
  mkInt("coyote", "brushrabbit", 6e-4, 1.2e-3, 0.3, "Rabbits are high-value prey."),
  mkInt("coyote", "foxsquirrel", 2e-4, 6e-4, 0.18, "Opportunistic in the forest edge."),
  mkInt("coyote", "deermouse", 2e-4, 1.5e-4, 0.12, "Small but abundant prey."),
  mkInt("coyote", "grayfox", 1.3e-3, 5e-3, 0.05, "Intraguild killing — coyotes suppress foxes more than they eat them."),
  mkInt("coyote", "skunk", 1e-3, 4e-3, 0.08, "Occasional; skunk chemical defense limits intake."),
  mkInt("coyote", "raccoon", 8e-4, 5e-3, 0.08, "Intraguild predation on smaller mesopredators."),
  mkInt("coyote", "sandpiper", 1.2e-4, 4e-4, 0.12, "Coyotes hunt roosting shorebirds at Crissy."),
  mkInt("coyote", "willet", 1e-4, 6e-4, 0.14, "Opportunistic on the marsh edge."),

  // Raptors take the wintering shorebirds/waterfowl
  mkInt("redtail", "sandpiper", 2e-4, 3e-4, 0.1, "Hawks stoop on shorebird flocks."),

  // Gray fox
  mkInt("grayfox", "vole", 6e-4, 3e-4, 0.2, "Voles dominate small-fox diets."),
  mkInt("grayfox", "deermouse", 5e-4, 3e-4, 0.18, "Forest/scrub rodents."),
  mkInt("grayfox", "fencelizard", 4e-4, 4e-4, 0.12, "Reptiles in warm months."),
  mkInt("grayfox", "brushrabbit", 4e-4, 1.5e-3, 0.25, "Young rabbits in scrub."),

  // Red-tailed hawk
  mkInt("redtail", "vole", 1.2e-3, 4e-4, 0.18, "Primary prey; hawk numbers track voles."),
  mkInt("redtail", "gopher", 9e-4, 6e-4, 0.2, "Surface-active gophers."),
  mkInt("redtail", "foxsquirrel", 5e-4, 1e-3, 0.2, "Diurnal squirrels."),
  mkInt("redtail", "fencelizard", 6e-4, 3e-4, 0.1, "Basking lizards."),

  // Great horned owl
  mkInt("owl", "deermouse", 1.2e-3, 4e-4, 0.18, "Nocturnal rodent hunting."),
  mkInt("owl", "vole", 1e-3, 4e-4, 0.18, "Voles at night."),
  mkInt("owl", "brushrabbit", 6e-4, 1.5e-3, 0.28, "Rabbits are prime owl prey."),
  mkInt("owl", "skunk", 4e-4, 5e-3, 0.12, "Owls notoriously take skunks (poor sense of smell)."),

  // Raccoon — nest/forest-floor predator
  mkInt("raccoon", "salamander", 5e-4, 2e-4, 0.06, "Forages leaf litter and creek margins."),
  mkInt("raccoon", "fencelizard", 3e-4, 3e-4, 0.06, "Opportunistic."),

  // Skunk — mostly insects (low here) plus small vertebrates
  mkInt("skunk", "salamander", 4e-4, 2e-4, 0.06, "Forest-floor foraging."),
  mkInt("skunk", "deermouse", 2e-4, 3e-4, 0.08, "Occasional rodent."),
];

// Exploitative competition (shared resources), symmetric.
export const COMPETITIONS: Competition[] = [
  mkComp("vole", "gopher", 0.3, "Both graze grassland forbs/roots."),
  mkComp("deermouse", "foxsquirrel", 0.15, "Overlap on seeds/mast in the forest."),
  mkComp("grayfox", "raccoon", 0.12, "Overlap on small prey and fruit."),
  mkComp("grayfox", "skunk", 0.1, "Shared rodent/insect resources."),
  mkComp("raccoon", "skunk", 0.2, "Omnivore overlap in developed/edge zones."),
  mkComp("redtail", "owl", 0.3, "Day/night raptors sharing the same rodent base."),
];

function mkInt(
  predatorId: string,
  preyId: string,
  attackRate: number,
  handlingTime: number,
  efficiency: number,
  notes: string,
): Interaction {
  return {
    predatorId,
    preyId,
    attackRate: { value: attackRate, source: LIT_PREDATION },
    handlingTime: { value: handlingTime, source: LIT_PREDATION },
    efficiency: { value: efficiency, source: LIT_PREDATION },
    notes,
  };
}

function mkComp(aId: string, bId: string, strength: number, notes: string): Competition {
  return { aId, bId, strength: { value: strength, source: LIT_VITALRATES }, notes };
}

/** Lookup map for O(1) species access by id — single source of truth. */
export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

/**
 * Return the ids to show by default on the chart for a selected species:
 * the species itself plus predators and prey it interacts with, deduped,
 * capped at `limit` (default 5). Used by both InspectorPanel and ChartView.
 */
export function relatedSpeciesIds(id: string, limit = 5): string[] {
  const prey = INTERACTIONS.filter((i) => i.predatorId === id).map((i) => i.preyId);
  const predators = INTERACTIONS.filter((i) => i.preyId === id).map((i) => i.predatorId);
  return [id, ...predators, ...prey].filter((v, i, a) => a.indexOf(v) === i).slice(0, limit);
}
