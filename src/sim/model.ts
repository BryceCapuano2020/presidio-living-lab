// The ecological model — patch-structured (metapopulation).
//
// The state is a matrix N[i][z]: population of species i in habitat zone z. For
// each cell we assemble dN/dt from explicit, inspectable terms:
//
//   dN_iz/dt =  growth_iz                     seasonal logistic at local K
//             − Σ_k predation_loss(k→i, z)     within-zone Holling type-II
//             + Σ_j predation_gain(i→j, z)     within-zone, capped by local K
//             − Σ_j competition(i,j,z)         within-zone
//             − human_iz                       H(t) × per-zone visitor weight
//             + exchange_iz                    dispersal (residents) / migration
//
// Predators only eat prey they co-occur with, so populations couple *through
// space*: deplete the voles in the grassland and the grassland coyotes must
// disperse or starve. The exchange term relaxes each species toward its
// preference×area distribution; for migratory species it relaxes toward a
// seasonal park-wide presence instead, which is immigration/emigration.
//
// Flux terms are aggregated over zones per species so the inspector keeps
// showing one clear dN/dt breakdown.

import type {
  Competition,
  FluxTerm,
  HabitatPatch,
  HabitatType,
  Interaction,
  SpeciesParams,
  SpeciesState,
} from "./types";
import { breedingForcing, humanPressure, productivityIndex, yearPhase } from "./seasons";
import { buildZones, defaultDispersal, HUMAN_WEIGHT, zoneShares } from "./zones";
import type { Derivative } from "./ode";

export interface ModelConfig {
  species: SpeciesParams[];
  interactions: Interaction[];
  competitions: Competition[];
  patches: HabitatPatch[];
  /** User-controlled multiplier on overall human traffic (1 = baseline). */
  humanIntensity: number;
  /** Per-species K multipliers from user "what-if" sliders (id -> factor). */
  kFactors: Record<string, number>;
  /** Per-species r multipliers from user sliders (id -> factor). */
  rFactors: Record<string, number>;
  /** Per-species initial-population multipliers (id -> factor, default 1). Applied in initialState(). */
  n0Factors: Record<string, number>;
}

/** Seasonal presence of a migratory species in the park (individuals). */
export function migratoryPresence(s: SpeciesParams, day: number): number {
  if (!s.migration) return 0;
  const { peakMonth, breadthMonths, parkHigh, parkLow } = s.migration;
  const m = yearPhase(day) * 12;
  let d = Math.abs(m - peakMonth);
  if (d > 6) d = 12 - d; // wrap around the year
  const w = 0.5 * (1 + Math.cos(Math.PI * Math.min(1, d / breadthMonths)));
  return parkLow + (parkHigh - parkLow) * w;
}

/**
 * Floor on the logistic density-dependence factor (1 − N/K). In normal runs N
 * stays at or below K, so this factor lives in (−1, 1] and the floor never
 * binds. It only engages when a user zeroes a species' K (habitat removal):
 * there localK collapses to its 1e-6 floor and the raw factor dives toward −∞,
 * producing an absurd dN/dt (millions/yr) and a stiff derivative. Clamping it
 * turns "remove this species" into a bounded, fast-but-finite decline of about
 * |floor|·r per capita per year — the population still collapses to ~0 within a
 * model year, but the inspector shows a sane number.
 */
const MIN_LOGISTIC_FACTOR = -8;

export class EcologyModel {
  readonly species: SpeciesParams[];
  readonly index: Record<string, number> = {};
  readonly zones: HabitatType[];
  readonly nZ: number;
  private shares: number[][]; // [speciesIndex][zoneIndex]
  private interactions: Interaction[];
  private competitions: Competition[];
  config: ModelConfig;

  constructor(config: ModelConfig) {
    this.config = config;
    this.species = config.species;
    this.interactions = config.interactions;
    this.competitions = config.competitions;
    this.species.forEach((s, i) => (this.index[s.id] = i));
    const { zones, areaHa } = buildZones(config.patches);
    this.zones = zones;
    this.nZ = zones.length;
    this.shares = this.species.map((s) => zoneShares(s, zones, areaHa));
  }

  cell(i: number, z: number): number {
    return i * this.nZ + z;
  }

  stateSize(): number {
    return this.species.length * this.nZ;
  }

  /** Initial state vector: each species' N0 split across zones by share. */
  initialState(): number[] {
    const N = new Array<number>(this.stateSize()).fill(0);
    this.species.forEach((s, i) => {
      const base = s.migration ? migratoryPresence(s, 0) : s.N0;
      const total = base * (this.config.n0Factors[s.id] ?? 1);
      for (let z = 0; z < this.nZ; z++) N[this.cell(i, z)] = total * this.shares[i][z];
    });
    return N;
  }

  zoneSharesFor(id: string): number[] {
    return this.shares[this.index[id]] ?? [];
  }

  /** Total carrying capacity for a species (what-if scaled). */
  private totalK(s: SpeciesParams): number {
    const userK = this.config.kFactors[s.id] ?? 1;
    const base = s.migration ? s.migration.parkHigh : s.K.value;
    return base * userK;
  }

  /** Effective per-zone carrying capacity at time `day`. */
  private localK(i: number, z: number, day: number): number {
    const s = this.species[i];
    const greens = productivityIndex(day);
    const seasonality =
      s.role === "primary_consumer" || s.role === "producer"
        ? 0.55 + 0.45 * greens
        : 0.8 + 0.2 * greens;
    return Math.max(1e-6, this.totalK(s) * seasonality * this.shares[i][z]);
  }

  private effectiveR(s: SpeciesParams, day: number): number {
    const userR = this.config.rFactors[s.id] ?? 1;
    return s.r.value * userR * breedingForcing(day, s.breedingPeakMonth, s.breedingAmplitude);
  }

  derivatives(day: number, N: number[], record?: SpeciesState[]): number[] {
    const nS = this.species.length;
    const nZ = this.nZ;
    const dN = new Array<number>(N.length).fill(0);
    const H = humanPressure(day, this.config.humanIntensity);

    // Per-species aggregated flux accumulators (keyed kind|withId).
    const agg: Map<string, FluxTerm>[] | null = record
      ? this.species.map(() => new Map())
      : null;
    const add = (i: number, kind: FluxTerm["kind"], withId: string | undefined, rate: number) => {
      if (!agg) return;
      const key = `${kind}|${withId ?? ""}`;
      const cur = agg[i].get(key);
      if (cur) cur.rate += rate;
      else agg[i].set(key, { kind, withId, rate, formula: "" });
    };

    // --- Growth + human disturbance, per cell ---
    for (let i = 0; i < nS; i++) {
      const s = this.species[i];
      const r = this.effectiveR(s, day);
      for (let z = 0; z < nZ; z++) {
        const Niz = N[this.cell(i, z)];
        if (Niz === 0 && this.shares[i][z] === 0) continue;
        const K = this.localK(i, z, day);
        // Clamp the density-dependent factor so a user-zeroed K (K → ~0) yields
        // a bounded decline instead of a division-by-tiny-K blow-up. The floor
        // never binds in normal runs (N stays ≤ K). See MIN_LOGISTIC_FACTOR.
        const growth = r * Niz * Math.max(MIN_LOGISTIC_FACTOR, 1 - Niz / K);
        const hw = HUMAN_WEIGHT[this.zones[z]] ?? 0.5;
        const human = -0.5 * s.humanSensitivity.value * H * hw * Niz;
        dN[this.cell(i, z)] += growth + human;
        add(i, "growth", undefined, growth);
        add(i, "human", undefined, human);
      }
    }

    // --- Predation, within each zone ---
    for (const it of this.interactions) {
      const pi = this.index[it.predatorId];
      const yi = this.index[it.preyId];
      if (pi === undefined || yi === undefined) continue;
      const a = it.attackRate.value;
      const h = it.handlingTime.value;
      const e = it.efficiency.value;
      for (let z = 0; z < nZ; z++) {
        const P = N[this.cell(pi, z)];
        const V = N[this.cell(yi, z)];
        if (P <= 0 || V <= 0) continue;
        const perPredator = (a * V) / (1 + a * h * V);
        const killed = perPredator * P;
        const Kpred = this.localK(pi, z, day);
        const headroom = Math.max(0, 1 - P / Kpred);
        const gain = e * killed * headroom;
        dN[this.cell(yi, z)] -= killed;
        dN[this.cell(pi, z)] += gain;
        add(yi, "predation_loss", it.predatorId, -killed);
        add(pi, "predation_gain", it.preyId, gain);
      }
    }

    // --- Competition, within each zone ---
    for (const c of this.competitions) {
      const ai = this.index[c.aId];
      const bi = this.index[c.bId];
      if (ai === undefined || bi === undefined) continue;
      const alpha = c.strength.value;
      for (let z = 0; z < nZ; z++) {
        const Na = N[this.cell(ai, z)];
        const Nb = N[this.cell(bi, z)];
        if (Na <= 0 || Nb <= 0) continue;
        const Ka = this.localK(ai, z, day);
        const Kb = this.localK(bi, z, day);
        const ra = this.effectiveR(this.species[ai], day);
        const rb = this.effectiveR(this.species[bi], day);
        const lossA = (ra * alpha * Na * Nb) / Ka;
        const lossB = (rb * alpha * Nb * Na) / Kb;
        dN[this.cell(ai, z)] -= lossA;
        dN[this.cell(bi, z)] -= lossB;
        add(ai, "competition", c.bId, -lossA);
        add(bi, "competition", c.aId, -lossB);
      }
    }

    // --- Exchange: dispersal (residents) / migration (open populations) ---
    for (let i = 0; i < nS; i++) {
      const s = this.species[i];
      let total = 0;
      for (let z = 0; z < nZ; z++) total += N[this.cell(i, z)];
      const migratory = !!s.migration;
      const targetTotal = migratory ? migratoryPresence(s, day) : total;
      const rate = migratory
        ? s.dispersalRate ?? 8
        : s.dispersalRate ?? defaultDispersal(s.role);
      let net = 0;
      for (let z = 0; z < nZ; z++) {
        const flux = rate * (this.shares[i][z] * targetTotal - N[this.cell(i, z)]);
        dN[this.cell(i, z)] += flux;
        net += flux;
      }
      if (migratory) add(i, "migration", undefined, net);
      else add(i, "dispersal", undefined, net);
    }

    // --- Build the per-species snapshot ---
    if (record && agg) {
      for (let i = 0; i < nS; i++) {
        let Ntot = 0;
        let dtot = 0;
        const byZone: Partial<Record<HabitatType, number>> = {};
        for (let z = 0; z < nZ; z++) {
          const v = N[this.cell(i, z)];
          Ntot += v;
          dtot += dN[this.cell(i, z)];
          if (v > 0.5) byZone[this.zones[z]] = (byZone[this.zones[z]] ?? 0) + v;
        }
        const flux = [...agg[i].values()].map((f) => ({
          ...f,
          formula: this.describe(f, i, day),
        }));
        record[i] = { id: this.species[i].id, N: Ntot, flux, dNdt: dtot, byZone };
      }
    }
    return dN;
  }

  private describe(f: FluxTerm, i: number, day: number): string {
    const s = this.species[i];
    switch (f.kind) {
      case "growth":
        return `Σ_zones r(${this.effectiveR(s, day).toFixed(2)})·N·(1−N/K) = ${f.rate.toFixed(1)}/yr`;
      case "human":
        return `−0.5·sens(${s.humanSensitivity.value.toFixed(2)})·H·weight·N (Σ zones) = ${f.rate.toFixed(1)}/yr`;
      case "predation_loss":
        return `Σ_zones −[a·V/(1+a·h·V)]·P = ${f.rate.toFixed(1)}/yr`;
      case "predation_gain":
        return `Σ_zones e·kills·(1−P/K) = ${f.rate.toFixed(1)}/yr`;
      case "competition":
        return `Σ_zones −r·α·Na·Nb/K = ${f.rate.toFixed(1)}/yr`;
      case "migration":
        return `μ·(seasonal presence − N in park) = ${f.rate >= 0 ? "+" : ""}${f.rate.toFixed(1)}/yr (net arrivals)`;
      case "dispersal":
        return `redistribution between habitats (net ≈ ${f.rate.toFixed(1)})`;
    }
  }

  asDerivative(): Derivative {
    return (t, y) => this.derivatives(t, y);
  }
}
