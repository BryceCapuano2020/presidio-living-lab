// Habitat zones for the patch-structured (metapopulation) model.
//
// The continuous model is solved per habitat ZONE (a habitat type), not just
// park-wide. Each species' carrying capacity is distributed across zones in
// proportion to (habitat preference × real zone area), so the actual Presidio
// habitat areas — including the now-correct Crissy Marsh — shape the ecology.
// Predation and competition happen *within* a zone (animals must co-occur to
// interact), and a dispersal term moves animals between zones.

import type { HabitatPatch, HabitatType, SpeciesParams } from "./types";

/** Build the ordered list of zones that actually exist, with their areas (ha). */
export function buildZones(patches: HabitatPatch[]): {
  zones: HabitatType[];
  areaHa: Record<string, number>;
} {
  const areaHa: Record<string, number> = {};
  for (const p of patches) areaHa[p.type] = (areaHa[p.type] ?? 0) + p.areaHa;
  const order: HabitatType[] = [
    "forest",
    "dune_scrub",
    "grassland",
    "riparian",
    "wetland",
    "coastal_bluff",
    "developed",
  ];
  const zones = order.filter((t) => (areaHa[t] ?? 0) > 0);
  return { zones, areaHa };
}

/**
 * Per-zone human-disturbance weight (0..1): how concentrated visitor pressure is
 * in each habitat. Developed areas and the Crissy/airfield grasslands draw the
 * crowds; remote bluffs and the protected marsh see far fewer people. Multiplies
 * the park-wide pressure H(t) in the local human term.
 */
export const HUMAN_WEIGHT: Record<HabitatType, number> = {
  developed: 1.0,
  grassland: 0.8,
  forest: 0.55,
  wetland: 0.5,
  dune_scrub: 0.45,
  riparian: 0.4,
  coastal_bluff: 0.3,
};

/**
 * Fraction of a species' carrying capacity assigned to each zone, aligned with
 * `zones`. Proportional to preference × zone area, normalized to sum to 1. If a
 * species prefers only zones with no area, it falls back to an even split over
 * all zones (so it still exists somewhere).
 */
export function zoneShares(
  species: SpeciesParams,
  zones: HabitatType[],
  areaHa: Record<string, number>,
): number[] {
  const raw = zones.map((z) => (species.habitatPreference[z] ?? 0) * (areaHa[z] ?? 0));
  const total = raw.reduce((a, b) => a + b, 0);
  if (total <= 0) return zones.map(() => 1 / zones.length);
  return raw.map((v) => v / total);
}

/** Default dispersal rate (per year) by trophic role when not specified. */
export function defaultDispersal(role: SpeciesParams["role"]): number {
  switch (role) {
    case "apex":
      return 6; // coyotes range the whole park quickly
    case "mesopredator":
      return 4;
    case "primary_consumer":
      return 1.5; // rodents/lizards move between adjacent patches slowly
    default:
      return 1;
  }
}
