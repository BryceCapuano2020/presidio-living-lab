// Shared formatting utilities: simulation dates, trend indicators, color helpers.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatSimDate(day: number): string {
  const d = Math.floor(day % 365);
  const month = Math.min(11, Math.floor((d / 365) * 12));
  const yr = Math.floor(day / 365) + 1;
  return `${MONTHS[month]}, Yr ${yr}`;
}

/** Relative rate threshold for trend arrows: ±5%/yr per individual. */
export function speciesTrend(dNdt: number, N: number): { sym: string; cls: string } {
  if (N <= 0) return { sym: "·", cls: "flat" };
  const rel = dNdt / Math.max(1, N);
  if (rel > 0.05) return { sym: "▲", cls: "up" };
  if (rel < -0.05) return { sym: "▼", cls: "down" };
  return { sym: "▬", cls: "flat" };
}

/** Parse a CSS hex color (#rrggbb) into an [r, g, b] triple for deck.gl. */
export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
