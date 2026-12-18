// Individual-agent layer. Agents are *representatives* sampled from the
// continuous population so the map feels alive without simulating millions of
// animals. Each species shows up to `MAX_AGENTS_PER_SPECIES`, with the count
// scaled to the current population.
//
// Movement is a target-seeking walk, not a box bounce: each agent strolls to a
// point, and on arrival usually picks a new point in the same patch (foraging)
// but occasionally heads off to a different patch of suitable habitat — a
// visible dispersal across the park. Everything is clamped to the park boundary.
// The agent layer is purely presentational; the ODE core owns the truth.

import type { HabitatPatch, HabitatType, SpeciesParams } from "./types";

export interface Agent {
  id: string;
  speciesId: string;
  lng: number;
  lat: number;
  /** heading (radians) for the correlated random walk */
  dir: number;
  /** home-range anchor (a point in a preferred patch) */
  hx: number;
  hy: number;
  /** patch the agent's home is currently in */
  patchId: string;
}

/** Max dots drawn per species. Below this, one dot = one individual (faithful);
 * above it, dots are evenly-scaled representatives of the real population. */
export const AGENT_CAP = 60;

function patchCentroid(p: HabitatPatch): [number, number] {
  const ring = p.polygon[0];
  let x = 0;
  let y = 0;
  for (const [lng, lat] of ring) {
    x += lng;
    y += lat;
  }
  return [x / ring.length, y / ring.length];
}

/** Ray-casting point-in-ring test. */
function inRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export class AgentSystem {
  private agents: Agent[] = [];
  private patchesByType: Map<string, HabitatPatch[]> = new Map();
  private speciesPatches: Map<string, HabitatPatch[]> = new Map();
  private speciesPatchesUnique: Map<string, HabitatPatch[]> = new Map();
  private bbox: Map<string, [number, number, number, number]> = new Map();
  private centroid: Map<string, [number, number]> = new Map();
  private spawnSeq = 0;

  constructor(
    private species: SpeciesParams[],
    private patches: HabitatPatch[],
    private boundary: number[][],
  ) {
    for (const p of patches) {
      const arr = this.patchesByType.get(p.type) ?? [];
      arr.push(p);
      this.patchesByType.set(p.type, arr);
      // cache each patch's bbox for fast point sampling
      let minx = 180;
      let miny = 90;
      let maxx = -180;
      let maxy = -90;
      for (const [x, y] of p.polygon[0]) {
        if (x < minx) minx = x;
        if (x > maxx) maxx = x;
        if (y < miny) miny = y;
        if (y > maxy) maxy = y;
      }
      this.bbox.set(p.id, [minx, miny, maxx, maxy]);
      this.centroid.set(p.id, patchCentroid(p));
    }
    for (const s of this.species) {
      const prefs = this.preferredPatches(s);
      this.speciesPatches.set(s.id, prefs);
      const seen = new Set<string>();
      this.speciesPatchesUnique.set(
        s.id,
        prefs.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true))),
      );
    }
  }

  /** Patches a species prefers, weighted by preference; falls back to all. */
  private preferredPatches(s: SpeciesParams): HabitatPatch[] {
    const out: HabitatPatch[] = [];
    for (const [habitat, weight] of Object.entries(s.habitatPreference)) {
      if (!weight) continue;
      const ps = this.patchesByType.get(habitat) ?? [];
      const copies = Math.max(1, Math.round(weight * 3));
      for (let c = 0; c < copies; c++) out.push(...ps);
    }
    return out.length ? out : this.patches;
  }

  /** Random point inside a patch (sample its bbox, reject outside the ring). */
  private samplePoint(p: HabitatPatch): [number, number] {
    const bb = this.bbox.get(p.id);
    if (bb) {
      const [minx, miny, maxx, maxy] = bb;
      for (let tries = 0; tries < 12; tries++) {
        const x = minx + Math.random() * (maxx - minx);
        const y = miny + Math.random() * (maxy - miny);
        if (inRing(x, y, p.polygon[0])) return [x, y];
      }
    }
    return patchCentroid(p);
  }

  private inBoundary(lng: number, lat: number): boolean {
    return inRing(lng, lat, this.boundary);
  }

  private spawn(speciesId: string, p: HabitatPatch, idx: number): Agent {
    const [lng, lat] = this.samplePoint(p);
    return {
      id: `${speciesId}-${idx}`,
      speciesId,
      lng,
      lat,
      dir: Math.random() * Math.PI * 2,
      hx: lng,
      hy: lat,
      patchId: p.id,
    };
  }

  /** Choose a patch from a list with probability proportional to its area, so
   * individuals spread evenly per unit area (a 10 ha block gets ~10× the dots of
   * a 1 ha sliver) instead of every patch getting an equal share. */
  private pickByArea(ps: HabitatPatch[]): HabitatPatch {
    let total = 0;
    for (const p of ps) total += p.areaHa;
    if (total <= 0) return ps[Math.floor(Math.random() * ps.length)];
    let r = Math.random() * total;
    for (const p of ps) {
      r -= p.areaHa;
      if (r <= 0) return p;
    }
    return ps[ps.length - 1];
  }

  /** Pick a patch for a species given its per-zone population weights. */
  private pickPatch(s: SpeciesParams, byZone: Partial<Record<HabitatType, number>>): HabitatPatch {
    const zones = Object.entries(byZone).filter(([, v]) => (v ?? 0) > 0) as [HabitatType, number][];
    const totalW = zones.reduce((a, [, v]) => a + v, 0);
    if (totalW > 0) {
      let r = Math.random() * totalW;
      for (const [zone, w] of zones) {
        r -= w;
        if (r <= 0) {
          const ps = this.patchesByType.get(zone);
          if (ps && ps.length) return this.pickByArea(ps);
          break;
        }
      }
    }
    const prefs = this.speciesPatchesUnique.get(s.id) ?? this.patches;
    return this.pickByArea(prefs);
  }

  /** Reconcile agent counts/placement to the current per-zone distribution. */
  sync(byZone: Record<string, Partial<Record<HabitatType, number>>>) {
    const next: Agent[] = [];
    const byId = new Map<string, Agent[]>();
    for (const a of this.agents) {
      const arr = byId.get(a.speciesId) ?? [];
      arr.push(a);
      byId.set(a.speciesId, arr);
    }

    for (const s of this.species) {
      const dist = byZone[s.id] ?? {};
      const N = Object.values(dist).reduce((a, v) => a + (v ?? 0), 0);
      // One dot per individual until we hit the cap; beyond that, dots are
      // evenly-scaled representatives. So 8 coyotes draw exactly 8 dots.
      const target = N < 0.5 ? 0 : Math.min(AGENT_CAP, Math.round(N));
      const existing = byId.get(s.id) ?? [];

      for (let i = 0; i < target; i++) {
        if (i < existing.length) next.push(existing[i]);
        else next.push(this.spawn(s.id, this.pickPatch(s, dist), i + this.spawnSeq++));
      }
    }
    this.agents = next;
  }

  /** Per-step probability that an agent shifts its home to a nearby patch. */
  private relocateProb(s: SpeciesParams): number {
    const disp = s.dispersalRate ?? 2;
    return Math.min(0.0008, 0.00006 + disp * 0.00006);
  }

  /** Nearest suitable patches to a point (excluding `exceptId`), closest first. */
  private nearestPatches(speciesId: string, lng: number, lat: number, exceptId?: string): HabitatPatch[] {
    const uniq = this.speciesPatchesUnique.get(speciesId) ?? this.patches;
    return uniq
      .filter((p) => p.id !== exceptId)
      .map((p) => {
        const c = this.centroid.get(p.id) ?? [lng, lat];
        return { p, d: Math.hypot(c[0] - lng, c[1] - lat) };
      })
      .sort((a, b) => a.d - b.d)
      .map((x) => x.p);
  }

  private speciesById = new Map<string, SpeciesParams>();

  // Home-range walk constants (degrees). Agents wander freely but are pulled
  // back toward home, so density is a smooth gradient that peaks in preferred
  // habitat and fades out across patch edges — not hard-edged boxes.
  private static SPEED = 0.00012;
  private static HOME_RANGE = 0.0012; // ~130 m typical roam radius
  private static PULL_MAX = 0.00022; // restoring drift at/beyond the range

  /** Advance every agent one small step (correlated walk + soft pull home). */
  step() {
    if (this.speciesById.size === 0) for (const s of this.species) this.speciesById.set(s.id, s);
    const S = AgentSystem;
    for (const a of this.agents) {
      // occasionally relocate the home range to a nearby suitable patch
      const sp = this.speciesById.get(a.speciesId);
      if (sp && Math.random() < this.relocateProb(sp)) {
        const near = this.nearestPatches(a.speciesId, a.hx, a.hy, a.patchId);
        const cand = near.slice(0, 3);
        const patch = cand.length ? this.pickByArea(cand) : undefined;
        if (patch) {
          const [hx, hy] = this.samplePoint(patch);
          a.hx = hx;
          a.hy = hy;
          a.patchId = patch.id;
        }
      }

      // correlated random heading
      a.dir += (Math.random() - 0.5) * 0.6;
      let mx = Math.cos(a.dir) * S.SPEED;
      let my = Math.sin(a.dir) * S.SPEED;

      // soft spring back toward home, growing with distance (0 at home, full
      // beyond HOME_RANGE), so agents stray across edges but rarely far.
      const dxh = a.hx - a.lng;
      const dyh = a.hy - a.lat;
      const dh = Math.hypot(dxh, dyh);
      if (dh > 1e-9) {
        const pull = Math.min(1, dh / S.HOME_RANGE) * S.PULL_MAX;
        mx += (dxh / dh) * pull;
        my += (dyh / dh) * pull;
      }

      const nlng = a.lng + mx;
      const nlat = a.lat + my;
      if (this.inBoundary(nlng, nlat)) {
        a.lng = nlng;
        a.lat = nlat;
      } else {
        // turn back inward at the park edge
        a.dir = Math.atan2(dyh, dxh) + (Math.random() - 0.5) * 0.6;
      }
    }
  }

  getAgents(): Agent[] {
    return this.agents;
  }
}
