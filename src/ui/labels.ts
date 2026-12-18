// Centralized display-label dictionaries — single source of truth used by
// SpeciesList, MapView, InspectorPanel, and the ScenarioPanel.

import type { HabitatType, TrophicRole } from "../sim/types";
import type { FluxTerm } from "../sim/types";

export const ROLE_LABEL: Record<TrophicRole, string> = {
  apex: "Apex predator",
  mesopredator: "Mesopredators",
  primary_consumer: "Primary consumers",
  producer: "Producers",
  decomposer: "Decomposers",
};

export const HABITAT_LABEL: Record<HabitatType, string> = {
  forest: "Forest",
  dune_scrub: "Dune & scrub",
  grassland: "Grassland",
  riparian: "Riparian",
  wetland: "Marsh",
  coastal_bluff: "Bluff",
  developed: "Developed",
};

/** Alias so existing code calling ZONE_LABEL still works after migration. */
export const ZONE_LABEL = HABITAT_LABEL;

export const KIND_LABEL: Record<FluxTerm["kind"], string> = {
  growth: "Seasonal growth",
  predation_loss: "Eaten by",
  predation_gain: "Energy from",
  competition: "Competition with",
  human: "Human disturbance",
  dispersal: "Dispersal between habitats",
  migration: "Migration (arrivals − departures)",
};
