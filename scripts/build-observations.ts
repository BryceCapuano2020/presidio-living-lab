// Build src/data/observations.generated.ts from real species-occurrence data.
//
// For every species in the roster we fetch the month-of-year distribution of
// observations inside the Presidio bounding box from two independent public
// sources — iNaturalist and GBIF — plus an all-taxa "background effort" curve
// from each. The effort curve lets the UI divide a species' raw monthly counts
// by overall observing effort, isolating the true seasonal-abundance signal
// from the artifact of when people happen to be out logging wildlife.
//
//   npm run build-observations        (tsx scripts/build-observations.ts)
//
// Re-run to refresh. Output is committed so the app has no runtime API
// dependency, mirroring scripts/build-geo.mjs.
//
// Sources:
//   iNaturalist  — https://api.inaturalist.org/v1   (observations CC-BY / CC0)
//   GBIF         — https://api.gbif.org/v1          (occurrence download)

import { writeFileSync } from "node:fs";
import { SPECIES } from "../src/data/species";

// Presidio bounding box [minLng, minLat, maxLng, maxLat] — from geo.generated.ts.
const BBOX = { minLng: -122.485875, minLat: 37.786801, maxLng: -122.446489, maxLat: 37.811032 };

const INAT = "https://api.inaturalist.org/v1";
const GBIF = "https://api.gbif.org/v1";

// Be a polite API citizen: iNaturalist asks for <=60 req/min. Space all calls.
const DELAY_MS = 700;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** GET JSON with retry/backoff on transient failures (429, 5xx, non-JSON). */
async function getJSON(url: string, attempt = 1): Promise<any> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "presidio-living-lab/1.0 (ecology sim; build-observations)" },
    });
    if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    return JSON.parse(text);
  } catch (err) {
    if (attempt >= 4) throw err;
    const backoff = DELAY_MS * 2 ** attempt;
    console.error(`  retry ${attempt} after ${backoff}ms (${(err as Error).message})`);
    await sleep(backoff);
    return getJSON(url, attempt + 1);
  }
}

/** Normalize a {"1": n, ...} month map into a 12-length Jan..Dec array. */
function monthMapToArray(map: Record<string, number> | undefined): number[] {
  const out = new Array(12).fill(0);
  if (!map) return out;
  for (const [k, v] of Object.entries(map)) {
    const m = parseInt(k, 10);
    if (m >= 1 && m <= 12) out[m - 1] = Number(v) || 0;
  }
  return out;
}

// ---- iNaturalist -----------------------------------------------------------

const inatBbox = `nelat=${BBOX.maxLat}&nelng=${BBOX.maxLng}&swlat=${BBOX.minLat}&swlng=${BBOX.minLng}`;

/** Resolve a scientific name to the best-matching iNat taxon id. */
async function inatTaxonId(name: string): Promise<number | null> {
  const data = await getJSON(`${INAT}/taxa?q=${encodeURIComponent(name)}&rank=species&per_page=5`);
  const results: any[] = data.results ?? [];
  if (!results.length) return null;
  const exact = results.find((t) => (t.name ?? "").toLowerCase() === name.toLowerCase());
  return (exact ?? results[0]).id ?? null;
}

/** Month-of-year histogram of verifiable observations in the bbox. */
async function inatMonthly(taxonId: number | null): Promise<number[]> {
  const taxon = taxonId != null ? `taxon_id=${taxonId}&` : "";
  const url =
    `${INAT}/observations/histogram?${taxon}${inatBbox}` +
    `&date_field=observed&interval=month_of_year&verifiable=true`;
  const data = await getJSON(url);
  return monthMapToArray(data.results?.month_of_year);
}

// ---- GBIF ------------------------------------------------------------------

const gbifBbox =
  `decimalLatitude=${BBOX.minLat},${BBOX.maxLat}` +
  `&decimalLongitude=${BBOX.minLng},${BBOX.maxLng}` +
  `&hasCoordinate=true&hasGeospatialIssue=false`;

/** Resolve a scientific name to a GBIF usageKey (species match). */
async function gbifKey(name: string): Promise<number | null> {
  const data = await getJSON(`${GBIF}/species/match?name=${encodeURIComponent(name)}`);
  return typeof data.usageKey === "number" ? data.usageKey : null;
}

/** Month facet of occurrences in the bbox (optionally filtered to a taxonKey). */
async function gbifMonthly(key: number | null): Promise<number[]> {
  const taxon = key != null ? `taxonKey=${key}&` : "";
  const url = `${GBIF}/occurrence/search?${taxon}${gbifBbox}&facet=month&facetLimit=12&limit=0`;
  const data = await getJSON(url);
  const counts: Record<string, number> = {};
  const facet = (data.facets ?? []).find((f: any) => f.field === "MONTH");
  for (const c of facet?.counts ?? []) counts[String(c.name)] = c.count;
  return monthMapToArray(counts);
}

const sum = (a: number[]) => a.reduce((n, v) => n + v, 0);

// ---- Driver ----------------------------------------------------------------

async function main() {
  console.error(`Fetching observations for ${SPECIES.length} species in the Presidio bbox…`);

  console.error("background effort (all taxa)…");
  const bgInat = await inatMonthly(null);
  await sleep(DELAY_MS);
  const bgGbif = await gbifMonthly(null);
  await sleep(DELAY_MS);
  console.error(`  iNat=${sum(bgInat)} obs, GBIF=${sum(bgGbif)} records`);

  const records: any[] = [];
  for (const s of SPECIES) {
    const name = s.scientificName;
    const taxonId = await inatTaxonId(name);
    await sleep(DELAY_MS);
    const inat = await inatMonthly(taxonId);
    await sleep(DELAY_MS);
    const key = await gbifKey(name);
    await sleep(DELAY_MS);
    const gbif = await gbifMonthly(key);
    await sleep(DELAY_MS);

    const inatTotal = sum(inat);
    const gbifTotal = sum(gbif);
    console.error(
      `  ${s.id.padEnd(12)} ${name.padEnd(28)} iNat=${String(inatTotal).padStart(5)} GBIF=${String(gbifTotal).padStart(6)}`,
    );
    records.push({
      speciesId: s.id,
      scientificName: name,
      inatTaxonId: taxonId,
      gbifKey: key,
      inat,
      gbif,
      inatTotal,
      gbifTotal,
    });
  }

  const meta = {
    fetchedAt: new Date().toISOString().slice(0, 10),
    bbox: [BBOX.minLng, BBOX.minLat, BBOX.maxLng, BBOX.maxLat],
    sources: [
      {
        label: "iNaturalist",
        note: "Verifiable observations within the Presidio bounding box, by month of year. Community science; counts reflect observer effort. Data CC-BY / CC0.",
        url: "https://www.inaturalist.org",
      },
      {
        label: "GBIF",
        note: "Georeferenced occurrence records within the Presidio bounding box, by month. Aggregates museum, survey, and community datasets.",
        url: "https://www.gbif.org",
      },
    ],
  };

  const header = `// AUTO-GENERATED by scripts/build-observations.ts — do not edit by hand.
// Real species-occurrence data for the Presidio of San Francisco, fetched from
// two independent public sources and binned by month of year (Jan..Dec):
//   • iNaturalist — verifiable observations in the park bbox (CC-BY / CC0)
//   • GBIF        — georeferenced occurrence records in the park bbox
// Plus an all-taxa "background effort" curve from each source, so the UI can
// divide a species' raw monthly counts by overall observing effort and recover
// the real seasonal-abundance signal. Re-generate with: npm run build-observations
// © iNaturalist contributors; © GBIF.org and its data publishers.

export interface SpeciesObservations {
  speciesId: string;
  scientificName: string;
  /** iNaturalist taxon id this curve was fetched for (null if unmatched). */
  inatTaxonId: number | null;
  /** GBIF usageKey this curve was fetched for (null if unmatched). */
  gbifKey: number | null;
  /** Monthly observation counts, Jan..Dec (length 12). */
  inat: number[];
  gbif: number[];
  inatTotal: number;
  gbifTotal: number;
}

export interface ObservationSource {
  label: string;
  note: string;
  url: string;
}

export const SPECIES_OBSERVATIONS: SpeciesObservations[] = ${JSON.stringify(records)};

/** All-taxa observing effort by month (Jan..Dec) — the detectability baseline. */
export const BACKGROUND_EFFORT_INAT: number[] = ${JSON.stringify(bgInat)};
export const BACKGROUND_EFFORT_GBIF: number[] = ${JSON.stringify(bgGbif)};

export const OBSERVATIONS_META: {
  fetchedAt: string;
  bbox: number[];
  sources: ObservationSource[];
} = ${JSON.stringify(meta)};
`;

  writeFileSync("src/data/observations.generated.ts", header);
  console.error("wrote src/data/observations.generated.ts");
}

main().catch((err) => {
  console.error("build-observations failed:", err);
  process.exit(1);
});
