// Pure axis and scale helpers for the rich population chart.
// No external dependencies — hand-rolled to match the project's ethos.

/** Round a "nice" maximum for linear tick generation. */
function niceCeil(v: number): number {
  if (v <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const frac = v / exp;
  const nice = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 5 ? 5 : 10;
  return nice * exp;
}

/** Generate `count` evenly-spaced tick values from 0 to at least `max`. */
export function niceLinearTicks(max: number, count = 5): number[] {
  const top = niceCeil(max);
  const step = top / count;
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

/** Format a large number compactly: 4500 → "4.5k", 1200000 → "1.2M". */
export function fmtCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toPrecision(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toPrecision(2)}k`;
  return String(Math.round(n));
}

/**
 * Generate decade tick values spanning [min, max] for a log axis.
 * Returns ticks at powers of 10 within the range.
 */
export function logTicks(min: number, max: number): number[] {
  if (max <= 0) return [1];
  const floorExp = Math.floor(Math.log10(Math.max(0.5, min)));
  const ceilExp = Math.ceil(Math.log10(max));
  const ticks: number[] = [];
  for (let e = floorExp; e <= ceilExp; e++) ticks.push(Math.pow(10, e));
  return ticks;
}

/** Map a linear value to a y-pixel within [0, h] (0 = top, h = bottom). */
export function mapLinear(v: number, max: number, h: number): number {
  return h - (v / Math.max(1, max)) * h;
}

/**
 * Map a log value to a y-pixel within [0, h].
 * Values ≤ 0 are floored to 0.5 so log10 is always finite.
 */
export function mapLog(v: number, min: number, max: number, h: number): number {
  const safeV = Math.max(0.5, v);
  const safeMin = Math.max(0.5, min);
  const safeMax = Math.max(1, max);
  const logMin = Math.log10(safeMin);
  const logMax = Math.log10(safeMax);
  const logV = Math.log10(safeV);
  if (logMax === logMin) return h;
  return h - ((logV - logMin) / (logMax - logMin)) * h;
}

export interface XTick {
  /** Day value (fractional years since start). */
  day: number;
  label: string;
}

/**
 * Generate year (or month) tick marks for the x-axis.
 * Uses year boundaries when span > ~2 years, otherwise month ticks.
 */
export function yearTicks(firstDay: number, lastDay: number): XTick[] {
  const spanDays = lastDay - firstDay;
  const spanYears = spanDays / 365;

  const ticks: XTick[] = [];

  if (spanYears >= 2) {
    // Year ticks: Yr 1, Yr 2, …
    const startYr = Math.ceil(firstDay / 365);
    const endYr = Math.floor(lastDay / 365);
    for (let yr = startYr; yr <= endYr; yr++) {
      ticks.push({ day: yr * 365, label: `Yr ${yr}` });
    }
  } else {
    // Month ticks — every 2 months
    const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const startMonth = Math.ceil((firstDay / 365) * 12);
    const endMonth = Math.floor((lastDay / 365) * 12);
    for (let m = startMonth; m <= endMonth; m += 2) {
      const day = (m / 12) * 365;
      ticks.push({ day, label: MONTHS[m % 12] });
    }
  }
  return ticks;
}
