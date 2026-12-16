// Accretion-disk physics for the Schwarzschild disk (G = c = 1, rs = 1, rho = R / rs).
//
// [EXACT] Novikov-Thorne / Page-Thorne flux of a thin disk around a non-rotating hole:
//   F(rho) = 3 c^2 Mdot / (16 pi rs^2) * Q(rho) / rho^3,   F = 0 for rho <= 3 (ISCO),
// with x = sqrt(2 rho) and the closed form for Q below.
// [APPROX] Spin only changes the angular velocity of the drawn gas *pattern* (diskOmega); the
// spacetime, gas velocity and redshift stay Schwarzschild. Kerr ISCO is a display number only.

import { circularOrbit, radialVelocitySquared } from "./timelike";

const SQRT2 = Math.SQRT2;
const SQRT3 = Math.sqrt(3);
const SQRT6 = Math.sqrt(6);

/** Radius (rs) where the Novikov-Thorne flux peaks, and the peak of S = Q / rho^3. */
export const NT_PEAK_R = 4.77546;
export const NT_SHAPE_MAX = 9.167158e-4;

/** Page-Thorne Q(rho) (rho in rs; Q -> 1 at large rho, Q = 0 at and inside the ISCO rho = 3). */
export function novikovThorneQ(rho: number): number {
  if (!(rho > 3)) return 0;
  const x = Math.sqrt(2 * rho);
  const numerator = x - SQRT6 + (SQRT3 / 2) * Math.log(((3 - 2 * SQRT2) * (x + SQRT3)) / (x - SQRT3));
  const denominator = x * (1 - 3 / (2 * rho));
  return Math.max(0, numerator / denominator);
}

/** S = Q / rho^3 (flux up to the constant 3 c^2 Mdot / (16 pi rs^2)). */
export function novikovThorneS(rho: number): number {
  return rho > 3 ? novikovThorneQ(rho) / (rho * rho * rho) : 0;
}

/** Normalised flux shape S / S_MAX: 0 at rho <= 3, 1 at the peak rho = 4.775. */
export function novikovThorneShape(rho: number): number {
  return novikovThorneS(rho) / NT_SHAPE_MAX;
}

/**
 * Angular velocity (units c / rs) of the gas pattern at radius rho (rs) for dimensionless
 * spin a* and orbit sense `spinSign` (+1 prograde, -1 retrograde): 2 / ((2 rho)^(3/2) + s a*).
 * a* = 0 gives the Schwarzschild sqrt(1 / (2 rho^3)).
 */
export function diskOmega(rho: number, spin: number, spinSign = 1): number {
  return 2 / (Math.pow(2 * rho, 1.5) + spinSign * spin);
}

/** Kerr ISCO radius in rs for dimensionless prograde spin a* in [0, 1] (Bardeen et al. 1972). Display only. */
export function kerrIscoRs(spin: number): number {
  const a = Math.min(1, Math.max(0, spin));
  const z1 = 1 + Math.cbrt(1 - a * a) * (Math.cbrt(1 + a) + Math.cbrt(1 - a));
  const z2 = Math.sqrt(3 * a * a + z1 * z1);
  const rM = 3 + z2 - Math.sqrt((3 - z1) * (3 + z1 + 2 * z2));
  return rM / 2;
}

/**
 * Circularisation radius (rs) of debris with specific angular momentum L (rs c): the radius of the
 * stable circular orbit with that L, r_c = L^2 + sqrt(L^4 - 3 L^2). Null if L^2 < 3 (no stable
 * circular orbit has that little angular momentum: the debris plunges).
 */
export function circularizationRadius(L: number): number | null {
  const l2 = L * L;
  if (l2 < 3 - 1e-9) return null;
  return l2 + Math.sqrt(Math.max(0, l2 * l2 - 3 * l2));
}

/**
 * Closest approach of an inbound geodesic (E, L) currently at r: the largest radius below r where
 * the radial velocity squared reaches zero. Null if it reaches the horizon first (plunge).
 */
export function pericenterRs(E: number, L: number, r: number): number | null {
  if (!(r > 1)) return null;
  const step = 0.01;
  let hi = r;
  let lo = r;
  while (lo > 1) {
    lo = Math.max(1, hi - step);
    if (radialVelocitySquared(lo, E, L) < 0) {
      for (let i = 0; i < 80; i++) {
        const mid = 0.5 * (lo + hi);
        if (radialVelocitySquared(mid, E, L) < 0) lo = mid;
        else hi = mid;
      }
      return hi;
    }
    if (lo <= 1) break;
    hi = lo;
  }
  return null;
}

/** Specific energy and angular momentum of the ISCO circular orbit (for efficiency checks). */
export function iscoOrbit(): { E: number; L: number } {
  return circularOrbit(3);
}
