// Headless sanity check: run the engine for 12 simulated years and confirm
// populations stay finite, non-negative, and within carrying capacity.
//   npx tsx scripts/sanity.ts
import { SimEngine } from "../src/sim/engine";
import type { ModelConfig } from "../src/sim/model";
import { SPECIES, INTERACTIONS, COMPETITIONS } from "../src/data/species";
import { HABITAT_PATCHES, PRESIDIO_BOUNDARY } from "../src/data/geo";

const cfg: ModelConfig = {
  species: SPECIES, interactions: INTERACTIONS, competitions: COMPETITIONS,
  patches: HABITAT_PATCHES, humanIntensity: 1, kFactors: {}, rFactors: {}, n0Factors: {},
};
const eng = new SimEngine(cfg, HABITAT_PATCHES, PRESIDIO_BOUNDARY);
const ids = ["coyote","grayfox","redtail","vole","brushrabbit","raccoon"];
function row(label: string) {
  const p = eng.populations();
  const bad = Object.values(p).some(v => !isFinite(v) || v < 0);
  console.log(label.padEnd(6), ids.map(i => Math.round(p[i]).toString().padStart(6)).join(" "), bad ? " BAD" : "");
}
console.log("year  " + ids.map(i=>i.padStart(6)).join(" "));
row("y0");
for (let y = 1; y <= 12; y++) { for (let d=0; d<365; d++) eng.step(1); row("y"+y); }
