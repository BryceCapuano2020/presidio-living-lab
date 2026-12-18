// Classic explicit Runge–Kutta (RK4) integrator for systems of ODEs.
//
// We integrate the population vector y' = f(t, y). RK4 gives O(h^4) accuracy,
// which is plenty for the smooth population dynamics here and far more stable
// than forward Euler when predation terms get stiff.

export type Derivative = (t: number, y: number[]) => number[];

export function rk4Step(f: Derivative, t: number, y: number[], h: number): number[] {
  const n = y.length;
  const k1 = f(t, y);
  const y2 = new Array<number>(n);
  for (let i = 0; i < n; i++) y2[i] = y[i] + (h / 2) * k1[i];
  const k2 = f(t + h / 2, y2);
  const y3 = new Array<number>(n);
  for (let i = 0; i < n; i++) y3[i] = y[i] + (h / 2) * k2[i];
  const k3 = f(t + h / 2, y3);
  const y4 = new Array<number>(n);
  for (let i = 0; i < n; i++) y4[i] = y[i] + h * k3[i];
  const k4 = f(t + h, y4);

  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    out[i] = y[i] + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    // Populations cannot go negative; clamp tiny numerical undershoot.
    if (out[i] < 0) out[i] = 0;
  }
  return out;
}

/** Advance the system by `dt` using `steps` sub-steps for stability. */
export function integrate(
  f: Derivative,
  t: number,
  y: number[],
  dt: number,
  steps = 4,
): number[] {
  const h = dt / steps;
  let cur = y;
  let tt = t;
  for (let s = 0; s < steps; s++) {
    cur = rk4Step(f, tt, cur, h);
    tt += h;
  }
  return cur;
}
