// Physical scale for a black hole of mass M. The simulation itself runs in geometric
// units (G = c = 1, rs = 1, time in rs/c); these helpers convert to SI for display and
// derive the mass-dependent inputs (tidal stretch K, disk temperature T0).

import { BLACK_HOLES, DEFAULT_BLACK_HOLE_ID, type BlackHolePreset } from "../config";

const G = 6.6743e-11;
const C = 299_792_458;
const M_SUN = 1.98892e30;
const SIGMA_SB = 5.670374e-8;
const L_EDD_PER_MSUN = 1.2572e31; // W, electron-scattering Eddington luminosity
const ETA_SCHWARZSCHILD = 1 - Math.sqrt(8 / 9); // radiative efficiency at ISCO r = 3 rs
const G_EARTH = 9.80665;
const AU_M = 1.495978707e11;
const LY_M = 9.4607304725808e15;

/** Schwarzschild radius in metres. */
export function rsMeters(massSolar: number): number {
  return (2 * G * massSolar * M_SUN) / (C * C);
}

/** One geometric time unit (rs/c) in seconds. */
export function timeUnitSeconds(massSolar: number): number {
  return rsMeters(massSolar) / C;
}

/** Geometric acceleration (units of c²/rs) → metres per second². */
export function accelerationSI(geometric: number, massSolar: number): number {
  return (geometric * C * C) / rsMeters(massSolar);
}

/**
 * Head-to-foot tidal acceleration across a body of length `bodyMeters` at radius r (rs),
 * in Earth g. Newtonian 2GM·L/R³, which equals the radial GR tidal term for Schwarzschild.
 */
export function tidalG(r: number, massSolar: number, bodyMeters = 2): number {
  const R = r * rsMeters(massSolar);
  return (2 * G * massSolar * M_SUN * bodyMeters) / (R * R * R) / G_EARTH;
}

/**
 * Visual tidal-stretch constant K for P8 (`s = 1 + K/r³`) [APPROX]. Real tidal acceleration
 * at fixed r/rs scales as 1/M², so K does too, normalised to the spec's stellar preset
 * (K = 8 at 10 M☉).
 */
export function tidalStretchK(massSolar: number): number {
  return Math.min(50, 8 * (10 / massSolar) ** 2);
}

/**
 * Peak temperature (K) of a Shakura–Sunyaev thin disk with inner edge at 3 rs accreting at
 * `eddingtonRatio` × Eddington. Used as the disk T0 [APPROX: the shader's profile is
 * T0·(r/rIn)^(-3/4) without the inner-edge zero]. Scales as M^(-1/4).
 */
export function thinDiskPeakTemperature(massSolar: number, eddingtonRatio: number): number {
  const m = massSolar * M_SUN;
  const rIn = 3 * rsMeters(massSolar);
  const mDot = (eddingtonRatio * L_EDD_PER_MSUN * massSolar) / (ETA_SCHWARZSCHILD * C * C);
  const tStar = ((3 * G * m * mDot) / (8 * Math.PI * SIGMA_SB * rIn ** 3)) ** 0.25;
  // max over x = R/Rin of x^-3 (1 - x^-1/2) is at x = 49/36 → factor 0.0567^(1/4) ≈ 0.488
  return tStar * 0.48804;
}

export interface BlackHoleScale {
  preset: BlackHolePreset;
  rsMeters: number;
  timeUnitSeconds: number;
  tidalK: number;
  diskT0: number;
}

export function blackHoleScale(preset: BlackHolePreset): BlackHoleScale {
  return {
    preset,
    rsMeters: rsMeters(preset.massSolar),
    timeUnitSeconds: timeUnitSeconds(preset.massSolar),
    tidalK: tidalStretchK(preset.massSolar),
    diskT0: thinDiskPeakTemperature(preset.massSolar, preset.eddingtonRatio),
  };
}

export function findBlackHole(id: string | null | undefined): BlackHolePreset | undefined {
  return BLACK_HOLES.find((bh) => bh.id === id);
}

export function blackHoleOrDefault(id: string | null | undefined): BlackHolePreset {
  return findBlackHole(id) ?? (findBlackHole(DEFAULT_BLACK_HOLE_ID) as BlackHolePreset);
}

// ---- formatting ----

function sig(value: number, digits = 3): string {
  if (value === 0 || !Number.isFinite(value)) return String(value);
  const abs = Math.abs(value);
  if (abs >= 1e7 || abs < 1e-3) return value.toExponential(digits - 1);
  return Number(value.toPrecision(digits)).toLocaleString("en-US");
}

export function formatDistance(meters: number): string {
  const abs = Math.abs(meters);
  if (abs >= 0.1 * LY_M) return `${sig(meters / LY_M)} ly`;
  if (abs >= 0.01 * AU_M) return `${sig(meters / AU_M)} AU`;
  if (abs >= 1000) return `${sig(meters / 1000)} km`;
  return `${sig(meters)} m`;
}

export function formatDuration(seconds: number): string {
  const abs = Math.abs(seconds);
  if (abs < 1e-3) return `${sig(seconds * 1e6)} µs`;
  if (abs < 1) return `${sig(seconds * 1e3)} ms`;
  if (abs < 120) return `${sig(seconds)} s`;
  if (abs < 7200) return `${sig(seconds / 60)} min`;
  if (abs < 2 * 86400) return `${sig(seconds / 3600)} h`;
  if (abs < 2 * 31_557_600) return `${sig(seconds / 86400)} d`;
  return `${sig(seconds / 31_557_600)} yr`;
}

export function formatMass(massSolar: number): string {
  return `${sig(massSolar)} M☉`;
}

export function formatG(g: number): string {
  return `${sig(g)} g`;
}
