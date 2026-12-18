// Presidio geography. The boundary and habitat patches are REAL OpenStreetMap
// geometry, generated into geo.generated.ts by scripts/build-geo.mjs (boundary
// via Nominatim relation leisure=park; habitat patches via Overpass natural/
// landuse features, clipped to the park, de-noised, and simplified).
// © OpenStreetMap contributors, ODbL.

import type { HabitatPatch } from "../sim/types";
import { PRESIDIO_BOUNDARY, HABITAT_PATCHES } from "./geo.generated";

export { PRESIDIO_BOUNDARY, HABITAT_PATCHES };

// Center of the Presidio (bbox center of the real boundary).
export const PRESIDIO_CENTER: [number, number] = [-122.4662, 37.7989];

export const HABITAT_COLORS: Record<HabitatPatch["type"], string> = {
  forest: "#2d6a4f",
  dune_scrub: "#bc8a5f",
  grassland: "#a3b18a",
  riparian: "#48cae4",
  wetland: "#5e9e8f",
  coastal_bluff: "#caa472",
  developed: "#8d99ae",
};
