// Build src/data/geo.generated.ts from real OpenStreetMap geometry:
//   - the Presidio boundary (Nominatim, relation leisure=park)
//   - habitat patches (Overpass ways) mapped to our HabitatType, clipped to the
//     park, de-noised by area, and simplified.
//
// Run after refreshing the /tmp source files:
//   node scripts/build-geo.mjs
import fs from "node:fs";

const nom = JSON.parse(fs.readFileSync("/tmp/presidio-nom.json", "utf8"));
const osm = JSON.parse(fs.readFileSync("/tmp/presidio-osm.json", "utf8"));
const grass = JSON.parse(fs.readFileSync("/tmp/presidio-grass.json", "utf8"));
// Wetland/water multipolygon relations (e.g. Crissy Marsh) + ways.
const wet = JSON.parse(fs.readFileSync("/tmp/presidio-wet.json", "utf8"));
// Wood/scrub/grassland multipolygon relations (big contiguous habitats).
const veg = JSON.parse(fs.readFileSync("/tmp/presidio-veg.json", "utf8"));
// Coastal heath, the National Cemetery, community gardens — open habitat OSM
// tags that the natural/landuse queries missed (fill remaining green swaths).
const extra = JSON.parse(fs.readFileSync("/tmp/presidio-extra.json", "utf8"));

const boundary = nom[0].geojson.coordinates[0].map(([x, y]) => [round(x), round(y)]);

// OSM tag -> our habitat type
function classify(tags) {
  const n = tags.natural;
  const lu = tags.landuse;
  const le = tags.leisure;
  if (n === "water") return "riparian";
  if (n === "wetland") return "wetland";
  if (n === "wood" || lu === "forest") return "forest";
  if (n === "scrub" || n === "heath") return "dune_scrub";
  if (n === "beach" || n === "sand") return "dune_scrub";
  if (
    lu === "grass" ||
    lu === "meadow" ||
    lu === "recreation_ground" ||
    lu === "cemetery" ||
    le === "golf_course" ||
    le === "garden"
  )
    return "grassland";
  return null;
}

// Minimum area (m^2) to keep, per type — cuts lawn/sand-fragment noise while
// still giving the park near-complete natural-habitat coverage.
const MIN_AREA = {
  forest: 1500,
  grassland: 2000,
  dune_scrub: 700,
  wetland: 300,
  riparian: 300,
  coastal_bluff: 3000,
  developed: 6000,
};

const LAT = 37.799;
const M_PER_DEG_LAT = 111320;
const M_PER_DEG_LNG = 111320 * Math.cos((LAT * Math.PI) / 180);

function round(v) {
  return Math.round(v * 1e6) / 1e6;
}

function ringFromGeometry(geom) {
  return geom.map((p) => [p.lon, p.lat]);
}

// Stitch a multipolygon relation's outer members into closed rings. Members may
// arrive as separate ways that share endpoints; chain them end-to-end.
function outerRings(members) {
  const segs = members
    .filter((m) => m.role === "outer" && m.geometry && m.geometry.length >= 2)
    .map((m) => m.geometry.map((p) => [p.lon, p.lat]));
  const rings = [];
  const near = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
  const used = new Set();
  for (let i = 0; i < segs.length; i++) {
    if (used.has(i)) continue;
    used.add(i);
    let ring = [...segs[i]];
    let extended = true;
    while (extended && !near(ring[0], ring[ring.length - 1])) {
      extended = false;
      for (let j = 0; j < segs.length; j++) {
        if (used.has(j)) continue;
        const s = segs[j];
        const end = ring[ring.length - 1];
        if (near(end, s[0])) ring.push(...s.slice(1));
        else if (near(end, s[s.length - 1])) ring.push(...s.slice(0, -1).reverse());
        else continue;
        used.add(j);
        extended = true;
        break;
      }
    }
    if (ring.length >= 4) rings.push(ring);
  }
  return rings;
}

function areaM2(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0] * M_PER_DEG_LNG;
    const yi = ring[i][1] * M_PER_DEG_LAT;
    const xj = ring[j][0] * M_PER_DEG_LNG;
    const yj = ring[j][1] * M_PER_DEG_LAT;
    a += xj * yi - xi * yj;
  }
  return Math.abs(a) / 2;
}

function centroid(ring) {
  let x = 0;
  let y = 0;
  for (const [lng, lat] of ring) {
    x += lng;
    y += lat;
  }
  return [x / ring.length, y / ring.length];
}

function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const hit = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

// Drop points closer than ~4 m to the previous kept point; round to 6 dp.
function simplify(ring) {
  const out = [];
  let last = null;
  for (const [lng, lat] of ring) {
    if (last) {
      const dx = (lng - last[0]) * M_PER_DEG_LNG;
      const dy = (lat - last[1]) * M_PER_DEG_LAT;
      if (Math.hypot(dx, dy) < 4) continue;
    }
    const p = [round(lng), round(lat)];
    out.push(p);
    last = p;
  }
  // close ring
  if (out.length && (out[0][0] !== out[out.length - 1][0] || out[0][1] !== out[out.length - 1][1])) {
    out.push([...out[0]]);
  }
  return out;
}

const LABELS = {
  forest: "Historic forest grove",
  grassland: "Grassland / dune meadow",
  dune_scrub: "Coastal dune & scrub",
  wetland: "Tidal marsh",
  riparian: "Open water",
  coastal_bluff: "Coastal bluff",
  developed: "Developed",
};

const elements = [...osm.elements, ...grass.elements, ...extra.elements].filter(
  (e) => e.type === "way" && e.geometry && e.geometry.length >= 4,
);

const patches = [];
let idCounters = {};
for (const e of elements) {
  const type = classify(e.tags || {});
  if (!type) continue;
  const ring = ringFromGeometry(e.geometry);
  const [clng, clat] = centroid(ring);
  if (!pointInRing(clng, clat, boundary)) continue; // keep only inside the park
  const area = areaM2(ring);
  if (area < (MIN_AREA[type] ?? 3000)) continue;
  const simp = simplify(ring);
  if (simp.length < 4) continue;
  idCounters[type] = (idCounters[type] ?? 0) + 1;
  patches.push({
    id: `${type}-${idCounters[type]}`,
    type,
    label: (e.tags && e.tags.name) || LABELS[type],
    areaHa: Math.round((area / 10000) * 10) / 10,
    polygon: [simp],
  });
}

// Add multipolygon relations that the way-only query missed — the Crissy Marsh
// and East Beach lagoon (wetland/water) plus big contiguous wood/scrub blocks
// (the central forest, the west-bluff coastal scrub near Baker Beach).
for (const e of [...wet.elements, ...veg.elements, ...extra.elements]) {
  if (e.type !== "relation" || !e.members) continue;
  const type = classify(e.tags || {});
  if (!type) continue;
  for (const ring of outerRings(e.members)) {
    const [clng, clat] = centroid(ring);
    if (!pointInRing(clng, clat, boundary)) continue;
    const area = areaM2(ring);
    if (area < (MIN_AREA[type] ?? 3000)) continue;
    const simp = simplify(ring);
    if (simp.length < 4) continue;
    idCounters[type] = (idCounters[type] ?? 0) + 1;
    patches.push({
      id: `${type}-${idCounters[type]}`,
      type,
      label: (e.tags && e.tags.name) || LABELS[type],
      areaHa: Math.round((area / 10000) * 10) / 10,
      polygon: [simp],
    });
  }
}

// Keep the largest N per type so the map stays clean and fast.
const CAP = { forest: 45, grassland: 28, dune_scrub: 45, wetland: 12, riparian: 8 };
const byType = {};
for (const p of patches) (byType[p.type] ??= []).push(p);
const kept = [];
for (const [type, arr] of Object.entries(byType)) {
  arr.sort((a, b) => b.areaHa - a.areaHa);
  kept.push(...arr.slice(0, CAP[type] ?? 12));
}

kept.sort((a, b) => a.type.localeCompare(b.type) || b.areaHa - a.areaHa);

const totalPts = kept.reduce((n, p) => n + p.polygon[0].length, 0);
console.error(
  `boundary pts=${boundary.length}; patches=${kept.length} (pts=${totalPts}) by type:`,
  Object.fromEntries(Object.entries(byType).map(([t, a]) => [t, Math.min(a.length, CAP[t] ?? 12)])),
);

const header = `// AUTO-GENERATED by scripts/build-geo.mjs — do not edit by hand.
// Real Presidio geometry from OpenStreetMap: boundary via Nominatim
// (relation leisure=park), habitat patches via Overpass (natural/landuse),
// clipped to the park, de-noised by area, and simplified. © OpenStreetMap
// contributors, ODbL.
import type { HabitatPatch } from "../sim/types";

export const PRESIDIO_BOUNDARY: number[][] = ${JSON.stringify(boundary)};

export const HABITAT_PATCHES: HabitatPatch[] = ${JSON.stringify(kept)};
`;

fs.writeFileSync("src/data/geo.generated.ts", header);
console.error("wrote src/data/geo.generated.ts");
