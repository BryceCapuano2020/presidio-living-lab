// Seasonal forcing and the human-traffic pressure field.
//
// San Francisco has a Mediterranean climate: a cool wet winter/spring and a
// dry, fog-cooled summer. Primary productivity (annual grasses, forbs) greens
// up with the winter rains and peaks in spring, then senesces over the dry
// summer. Most vertebrate breeding is timed to that spring resource pulse.

import type { Season } from "./types";

export const DAYS_PER_YEAR = 365;

/** Fractional year position in [0,1). day 0 = Jan 1. */
export function yearPhase(day: number): number {
  return ((day % DAYS_PER_YEAR) + DAYS_PER_YEAR) % DAYS_PER_YEAR / DAYS_PER_YEAR;
}

export function seasonForDay(day: number): Season {
  const month = Math.floor((yearPhase(day) * 12)) % 12;
  if (month <= 1 || month === 11) return "winter"; // Dec–Feb
  if (month <= 4) return "spring"; // Mar–May
  if (month <= 7) return "summer"; // Jun–Aug
  return "fall"; // Sep–Nov
}

/**
 * Seasonal multiplier on a species' growth rate, peaking in its breeding month.
 * Returns a factor in [1-amp, 1+amp]. A smooth cosine centered on the peak.
 */
export function breedingForcing(day: number, peakMonth: number, amplitude: number): number {
  const phase = yearPhase(day);
  const peakPhase = peakMonth / 12;
  // angular distance around the year
  const theta = 2 * Math.PI * (phase - peakPhase);
  return 1 + amplitude * Math.cos(theta);
}

/**
 * Seasonal primary-productivity index 0..1 (greenness). Peaks in spring (~April),
 * trough in late summer/early fall. Scales herbivore carrying capacity.
 */
export function productivityIndex(day: number): number {
  const phase = yearPhase(day);
  const peakPhase = 3.5 / 12; // mid-April
  const theta = 2 * Math.PI * (phase - peakPhase);
  // range ~0.35..1.0
  return 0.675 + 0.325 * Math.cos(theta);
}

/**
 * Normalized park-wide human pressure in [0,1].
 *
 * The Presidio receives on the order of 7+ million visits/year (Presidio Trust).
 * Visitation is higher in the dry summer/early fall and on weekends, and follows
 * a daytime arc. `intensity` is a user multiplier (1 = baseline). The returned
 * value is clamped to [0,1] and represents instantaneous crowding pressure.
 */
export function humanPressure(day: number, intensity: number): number {
  const phase = yearPhase(day);
  // Seasonal: peak late summer (~Aug), milder in winter.
  const seasonal = 0.6 + 0.4 * Math.cos(2 * Math.PI * (phase - 7.5 / 12));
  // Weekly: weekends busier. day fractional -> day of week.
  const dow = Math.floor(day) % 7; // 0..6
  const weekend = dow === 5 || dow === 6 ? 1.25 : 0.9;
  // Daily: a daytime arc (peak ~1pm). Use fractional part of the day.
  const tod = day - Math.floor(day); // 0..1 of the day
  const daily = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (tod - 0.25) / 0.6))));
  const base = seasonal * weekend * (0.4 + 0.6 * daily);
  return Math.min(1, Math.max(0, base * intensity * 0.7));
}
