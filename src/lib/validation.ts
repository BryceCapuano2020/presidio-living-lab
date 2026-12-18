// Model-vs-reality validation. Compares the simulation's predicted seasonal
// phenology for a species against real observation data (iNaturalist + GBIF),
// honestly correcting for observer effort and scoring the seasonal-shape match.
//
// Design notes / honesty:
//   • Raw observation counts ∝ abundance × detectability × observer effort. To
//     recover the seasonal-abundance signal we divide each month's count by the
//     all-taxa "background effort" for that month (effort-corrected presence).
//   • We score the *shape* of the seasonal curve (Pearson correlation), not the
//     absolute numbers — the model outputs individuals, observations are sightings.
//   • When the observed timing simply tracks the effort curve, we flag the
//     species as effort-biased: a weak match there says more about when people
//     log wildlife than about the model.
//   • Validation runs the model at its *default* parameters, independent of any
//     what-if edits the user has made — it tests the model as designed.

import { SimEngine } from "../sim/engine";
import type { ModelConfig } from "../sim/model";
import { yearPhase } from "../sim/seasons";
import { SPECIES, INTERACTIONS, COMPETITIONS } from "../data/species";
import { HABITAT_PATCHES, PRESIDIO_BOUNDARY } from "../data/geo";
import {
  SPECIES_OBSERVATIONS,
  BACKGROUND_EFFORT_INAT,
  BACKGROUND_EFFORT_GBIF,
} from "../data/observations.generated";

// ---- Small numeric helpers -------------------------------------------------

const EPS = 1e-9;
const sum = (a: number[]) => a.reduce((n, v) => n + v, 0);
const mean = (a: number[]) => (a.length ? sum(a) / a.length : 0);

function std(a: number[]): number {
  const m = mean(a);
  return Math.sqrt(mean(a.map((v) => (v - m) ** 2)));
}

/** Coefficient of variation — how "peaky" a curve is, scale-independent. */
function cv(a: number[]): number {
  const m = mean(a);
  return m < EPS ? 0 : std(a) / m;
}

/** Normalize to sum 1 (relative monthly presence). Zero curves stay zero. */
function normalizeSum(a: number[]): number[] {
  const t = sum(a);
  return t < EPS ? a.map(() => 0) : a.map((v) => v / t);
}

/** Pearson correlation over equal-length series. NaN-safe → 0 on flat input. */
function pearson(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return 0;
  const ma = mean(a);
  const mb = mean(b);
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] - ma;
    const y = b[i] - mb;
    num += x * y;
    da += x * x;
    db += y * y;
  }
  const den = Math.sqrt(da * db);
  return den < EPS ? 0 : num / den;
}

/** Divide observed monthly counts by observing effort, then normalize to a
 *  relative-presence curve summing to 1. Months with no effort contribute 0. */
export function effortCorrected(counts: number[], effort: number[]): number[] {
  const rate = counts.map((c, i) => (effort[i] > EPS ? c / effort[i] : 0));
  return normalizeSum(rate);
}

// ---- Model seasonal curve (memoized) ---------------------------------------

const FLAT = 0.08; // CV below this ⇒ the curve carries no real seasonal signal.
const SPARSE = 25; // fewer total observations ⇒ low confidence.
const EFFORT_BIAS = 0.75; // observed-vs-effort correlation above this ⇒ flag.
const BURN_IN_YEARS = 4; // reach the seasonal limit cycle before sampling.
const SAMPLE_YEARS = 2; // average the monthly means over this many years.

const modelCache = new Map<string, number[]>();

function defaultConfig(): ModelConfig {
  return {
    species: SPECIES,
    interactions: INTERACTIONS,
    competitions: COMPETITIONS,
    patches: HABITAT_PATCHES,
    humanIntensity: 1,
    kFactors: {},
    rFactors: {},
    n0Factors: {},
  };
}

/** Run the default-parameter model and return its mean monthly population for
 *  every species (Jan..Dec), keyed by id. Burns in to the seasonal limit cycle
 *  first, then averages over `SAMPLE_YEARS`. Computed once, cached. */
function computeAllModelMeans(): Map<string, number[]> {
  const engine = new SimEngine(defaultConfig(), HABITAT_PATCHES, PRESIDIO_BOUNDARY, {
    trackAgents: false,
  });
  for (let d = 0; d < BURN_IN_YEARS * 365; d++) engine.step(1);

  const totals = new Map<string, number[]>();
  const counts = new Array(12).fill(0);
  for (const s of SPECIES) totals.set(s.id, new Array(12).fill(0));

  for (let d = 0; d < SAMPLE_YEARS * 365; d++) {
    engine.step(1);
    const month = Math.min(11, Math.floor(yearPhase(engine.day) * 12));
    counts[month]++;
    const pops = engine.populations();
    for (const s of SPECIES) totals.get(s.id)![month] += pops[s.id] ?? 0;
  }

  const means = new Map<string, number[]>();
  for (const s of SPECIES) {
    const t = totals.get(s.id)!;
    means.set(
      s.id,
      t.map((v, m) => (counts[m] > 0 ? v / counts[m] : 0)),
    );
  }
  return means;
}

/** The model's predicted mean monthly population for a species (length 12). */
export function modelMonthlyMeans(speciesId: string): number[] {
  if (modelCache.size === 0) {
    for (const [id, curve] of computeAllModelMeans()) modelCache.set(id, curve);
  }
  return modelCache.get(speciesId) ?? new Array(12).fill(0);
}

// ---- Per-source + combined assessment --------------------------------------

export type MatchClass = "strong" | "moderate" | "weak";
/** How the score was derived: seasonal peak-timing vs year-round presence. */
export type MatchBasis = "shape" | "presence";

export interface SourceFit {
  label: string;
  /** Raw monthly observation counts (length 12). */
  raw: number[];
  /** Effort-corrected, normalized observed presence (length 12). */
  corrected: number[];
  /** Total observations behind this curve. */
  n: number;
  /** Pearson correlation of the raw observed curve with the effort curve. */
  effortCorr: number;
  /** Number of months with at least one observation. */
  monthsPresent: number;
}

export interface SpeciesValidation {
  speciesId: string;
  /** Model predicted monthly means (length 12, raw individuals). */
  model: number[];
  /** True when the model predicts essentially no seasonal cycle (resident). */
  modelFlat: boolean;
  sources: SourceFit[];
  /** Better-sampled source — the one the headline metric is computed against. */
  primary: SourceFit;
  /** Total observations across both sources. */
  totalN: number;
  /** Match score in [0, 1] against the best-sampled source. */
  score: number;
  klass: MatchClass;
  /** Seasonal species are judged on peak timing; residents on year-round presence. */
  basis: MatchBasis;
  /** Too few observations to judge confidently. */
  sparse: boolean;
  /** Observed month-to-month counts mostly track observer effort, not abundance. */
  effortBiased: boolean;
  /** Short, honest one-line interpretation for the UI. */
  verdict: string;
}

function classOf(score: number): MatchClass {
  if (score >= 0.6) return "strong";
  if (score >= 0.3) return "moderate";
  return "weak";
}

/** Seasonal-shape agreement for species the model predicts a real cycle for.
 *  Pearson maps [-1,1]→[0,1] so anti-phase (model peaks when reality troughs)
 *  scores near 0, not negative. Both-flat is treated as agreement. */
function shapeScore(model: number[], observed: number[]): number {
  const mFlat = cv(model) < FLAT;
  const oFlat = cv(observed) < FLAT;
  if (mFlat && oFlat) return 1;
  if (mFlat || oFlat) return 0;
  return Math.max(0, pearson(model, observed));
}

/** For a resident (flat model) the meaningful claim is "present year-round."
 *  Judge that by how many months carry observations, not by effort-driven
 *  month-to-month wiggle. A steady observed curve is full agreement. */
function presenceScore(src: SourceFit): number {
  const breadth = src.monthsPresent / 12;
  if (cv(src.corrected) < FLAT) return Math.max(0.7, breadth);
  return breadth;
}

const validationCache = new Map<string, SpeciesValidation | null>();

function buildSource(label: string, raw: number[], effort: number[]): SourceFit {
  return {
    label,
    raw,
    corrected: effortCorrected(raw, effort),
    n: sum(raw),
    effortCorr: pearson(raw, effort),
    monthsPresent: raw.filter((v) => v > 0).length,
  };
}

/** Assess a single species, or null if it has no observation record at all. */
export function getValidation(speciesId: string): SpeciesValidation | null {
  if (validationCache.has(speciesId)) return validationCache.get(speciesId)!;

  const obs = SPECIES_OBSERVATIONS.find((o) => o.speciesId === speciesId);
  if (!obs) {
    validationCache.set(speciesId, null);
    return null;
  }

  const model = modelMonthlyMeans(speciesId);
  const modelFlat = cv(model) < FLAT;

  const sources: SourceFit[] = [
    buildSource("iNaturalist", obs.inat, BACKGROUND_EFFORT_INAT),
    buildSource("GBIF", obs.gbif, BACKGROUND_EFFORT_GBIF),
  ];

  // Headline metric uses the better-sampled source.
  const primary = sources.reduce((a, b) => (b.n > a.n ? b : a));
  const totalN = sum(sources.map((s) => s.n));
  const sparse = primary.n < SPARSE;
  const basis: MatchBasis = modelFlat ? "presence" : "shape";
  const score = modelFlat ? presenceScore(primary) : shapeScore(model, primary.corrected);
  const effortBiased = primary.n >= SPARSE && primary.effortCorr > EFFORT_BIAS;

  const result: SpeciesValidation = {
    speciesId,
    model,
    modelFlat,
    sources,
    primary,
    totalN,
    score,
    klass: classOf(score),
    basis,
    sparse,
    effortBiased,
    verdict: "",
  };
  result.verdict = verdictFor(result);
  validationCache.set(speciesId, result);
  return result;
}

function verdictFor(v: SpeciesValidation): string {
  const { primary } = v;
  if (v.sparse) {
    return `Only ${primary.n} record${primary.n === 1 ? "" : "s"} of this species in the park bbox — too few to test the model's seasonality against.`;
  }
  if (v.basis === "presence") {
    const where = `recorded in ${primary.monthsPresent} of 12 months`;
    if (v.effortBiased) {
      return `Observed year-round (${where}); month-to-month counts track observer effort, so we test year-round presence rather than peak timing — which the model's steady resident matches.`;
    }
    if (v.score >= 0.6) {
      return `Model and data agree: a year-round resident, ${where}, with no strong seasonal cycle.`;
    }
    return `Observations cluster in part of the year (${where}), yet the model treats this species as a steady resident — a known simplification.`;
  }
  // Seasonal species, judged on peak timing.
  if (v.score >= 0.6) {
    return "Strong agreement — the model reproduces the real seasonal timing observers record in the park.";
  }
  if (v.score >= 0.3) {
    return "Partial agreement — the model captures the broad seasonal trend but not every month.";
  }
  return "Weak agreement — the model's predicted seasonal timing differs from what observers record here; migration timing is modeled as a single cosine pulse.";
}
