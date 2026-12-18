// Hash-based URL state for shareable scenario experiments. Uses
// history.replaceState (live sync) to avoid polluting the back-stack; the
// "Copy link" button builds an absolute permalink without touching the address
// bar.
//
// Format:  #s=<scenarioId>                       e.g. #s=remove-coyote
//          #s=custom&k=coyote:0,vole:0.5&h=3&r=vole:2&n=coyote:0
//          &sel=<speciesId>   selected species   (e.g. &sel=grayfox)
//          &c=1               compare baseline overlay
//          &t=<day>           simulation moment, in model days (fast-forwarded
//                             on load). Only written by "Copy link".

import { PRESETS } from "../data/scenarios";
import type { Scenario, ScenarioPatch } from "../data/scenarios";

export interface UrlScenarioState {
  scenario: Scenario | null;
  compare: boolean;
  customPatch: ScenarioPatch | null;
  selectedSpeciesId: string | null;
  /** Model day to fast-forward to on load, or null. */
  day: number | null;
}

export interface WritableUrlState {
  scenarioId: string | null;
  compare: boolean;
  patch?: ScenarioPatch;
  selectedSpeciesId?: string | null;
  /** Model day; emitted as t= only when > 0 (used by Copy link, not live sync). */
  day?: number | null;
}

// ---- Parsing ---------------------------------------------------------------

/** Decode comma-separated `id:value` pairs into a numeric record. */
function decodeFactors(raw: string | undefined): Record<string, number> | undefined {
  if (!raw) return undefined;
  const out: Record<string, number> = {};
  for (const entry of raw.split(",")) {
    const [id, val] = entry.split(":");
    if (id && val !== undefined) {
      const n = parseFloat(val);
      if (isFinite(n)) out[id] = n;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Parse `window.location.hash` into the scenario state encoded in it.
 *  Defensive: unknown ids and malformed values are silently ignored. */
export function readScenarioFromHash(): UrlScenarioState {
  const empty: UrlScenarioState = {
    scenario: null,
    compare: false,
    customPatch: null,
    selectedSpeciesId: null,
    day: null,
  };

  const raw = typeof window !== "undefined" ? window.location.hash : "";
  if (!raw || raw === "#") return empty;

  const params: Record<string, string> = {};
  for (const part of raw.slice(1).split("&")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    params[part.slice(0, eq)] = decodeURIComponent(part.slice(eq + 1));
  }

  const compare = params["c"] === "1";
  const selectedSpeciesId = params["sel"] || null;
  const dayRaw = params["t"];
  const dayNum = dayRaw !== undefined ? parseFloat(dayRaw) : NaN;
  const day = isFinite(dayNum) && dayNum > 0 ? dayNum : null;

  const scenarioId = params["s"] ?? null;

  // Preset lookup.
  if (scenarioId && scenarioId !== "custom") {
    const found = PRESETS.find((p) => p.id === scenarioId) ?? null;
    return { scenario: found, compare, customPatch: null, selectedSpeciesId, day };
  }

  // Custom overrides (h=, k=, r=, n=).
  let customPatch: ScenarioPatch | null = null;
  if (scenarioId === "custom") {
    const patch: ScenarioPatch = {};
    const h = parseFloat(params["h"] ?? "");
    if (isFinite(h)) patch.humanIntensity = h;
    const k = decodeFactors(params["k"]);
    if (k) patch.kFactors = k;
    const r = decodeFactors(params["r"]);
    if (r) patch.rFactors = r;
    const n = decodeFactors(params["n"]);
    if (n) patch.n0Factors = n;
    if (Object.keys(patch).length > 0) customPatch = patch;
  }

  return { scenario: null, compare, customPatch, selectedSpeciesId, day };
}

// ---- Encoding --------------------------------------------------------------

function encodeFactors(factors: Record<string, number> | undefined): string | null {
  if (!factors || Object.keys(factors).length === 0) return null;
  return Object.entries(factors)
    .map(([id, v]) => `${id}:${v}`)
    .join(",");
}

function patchHasOverrides(patch?: ScenarioPatch): boolean {
  if (!patch) return false;
  return (
    (patch.humanIntensity !== undefined && patch.humanIntensity !== 1) ||
    !!encodeFactors(patch.kFactors) ||
    !!encodeFactors(patch.rFactors) ||
    !!encodeFactors(patch.n0Factors)
  );
}

/** Build the hash body (without leading "#") for a given state, or "" if there
 *  is nothing meaningful to encode. */
function encodeHash(o: WritableUrlState): string {
  const parts: string[] = [];

  if (o.scenarioId && o.scenarioId !== "custom") {
    parts.push(`s=${o.scenarioId}`);
  } else if (patchHasOverrides(o.patch)) {
    parts.push("s=custom");
    const p = o.patch!;
    if (p.humanIntensity !== undefined && p.humanIntensity !== 1) parts.push(`h=${p.humanIntensity}`);
    const k = encodeFactors(p.kFactors);
    if (k) parts.push(`k=${k}`);
    const r = encodeFactors(p.rFactors);
    if (r) parts.push(`r=${r}`);
    const n = encodeFactors(p.n0Factors);
    if (n) parts.push(`n=${n}`);
  }

  if (o.selectedSpeciesId) parts.push(`sel=${o.selectedSpeciesId}`);
  if (o.compare) parts.push("c=1");
  if (o.day != null && o.day > 0) parts.push(`t=${Math.round(o.day)}`);

  return parts.join("&");
}

/** Live-sync the address bar to the current state via replaceState (no day). */
export function writeStateToHash(o: WritableUrlState): void {
  if (typeof window === "undefined") return;
  const body = encodeHash(o);
  if (!body) {
    history.replaceState(null, "", location.pathname + location.search);
  } else {
    history.replaceState(null, "", "#" + body);
  }
}

/** Build an absolute, shareable permalink for the given state (including the
 *  simulation moment if `day` is set). Does not modify the address bar. */
export function buildPermalink(o: WritableUrlState): string {
  if (typeof window === "undefined") return "";
  const body = encodeHash(o);
  const base = location.origin + location.pathname + location.search;
  return body ? `${base}#${body}` : base;
}
