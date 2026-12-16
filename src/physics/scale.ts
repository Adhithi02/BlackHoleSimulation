// Physical scale for a black hole of mass M. The simulation itself runs in geometric
// units (G = c = 1, rs = 1, time in rs/c); these helpers convert to SI for display and
// derive the mass-dependent inputs (tidal stretch K, disk temperature T0).

import { BLACK_HOLES, DEFAULT_BLACK_HOLE_ID, DISK, TDE, type BlackHolePreset } from "../config";
import { NT_SHAPE_MAX, kerrIscoRs } from "./accretion";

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

const R_SUN_M = 6.957e8;

export interface SunDisruption {
  /** Drawn radius of the sun (rs). */
  radiusRs: number;
  /** Radius (rs) inside which tides rival the sun's own gravity and start to stretch it. */
  tidalRadiusRs: number;
  /** True when the real, to-scale values were used; false for the stellar-mass stand-in. */
  toScale: boolean;
}

/**
 * Size of a real Sun and its tidal-disruption radius r_t = R☉ (M/M☉)^(1/3) in units of the
 * hole's rs. Around a supermassive hole the Sun is tiny next to the horizon (Sgr A*: R☉ ≈ 0.055 rs,
 * r_t ≈ 9 rs) and above ~1e8 M☉ r_t falls inside the horizon, so it is swallowed whole. Around a
 * stellar-mass hole the Sun is thousands of rs wide and can't be drawn as a body against the hole,
 * so a fixed visual stand-in is used there [APPROX]. A floor keeps tiny suns visible.
 */
export function sunDisruption(massSolar: number): SunDisruption {
  const rs = rsMeters(massSolar);
  const radiusReal = R_SUN_M / rs;
  const tidalReal = radiusReal * Math.cbrt(massSolar);
  if (tidalReal > 20) return { radiusRs: 0.45, tidalRadiusRs: 4, toScale: false };
  return { radiusRs: Math.max(radiusReal, 0.08), tidalRadiusRs: tidalReal, toScale: true };
}

/**
 * Tidal-failure radius (in rs) of a body of length `lengthM` that tolerates a head-to-foot tidal
 * acceleration of `critG` (Earth g): where 2GM·L/R³ = critG. With 2GM = rs·c² this is
 * (R/rs)³ = c²·L / (critG·g·rs²), so lighter holes (smaller rs) tear things apart much farther out.
 * Below ~1 the body survives to the horizon (supermassive holes).
 */
export function bodyTidalRadiusRs(massSolar: number, lengthM: number, critG: number): number {
  const rs = rsMeters(massSolar);
  return Math.cbrt((C * C * lengthM) / (critG * G_EARTH * rs * rs));
}

/** Accretion rate (kg/s) for a luminosity of `eddingtonRatio` x Eddington at the Schwarzschild efficiency. */
export function accretionRate(massSolar: number, eddingtonRatio: number): number {
  return (eddingtonRatio * L_EDD_PER_MSUN * massSolar) / (ETA_SCHWARZSCHILD * C * C);
}

/** Eddington accretion rate (kg/s). */
export function eddingtonAccretionRate(massSolar: number): number {
  return accretionRate(massSolar, 1);
}

/**
 * Peak temperature (K) of the Novikov-Thorne thin disk accreting at `eddingtonRatio` x Eddington
 * [EXACT flux profile]: T = [3 c² Ṁ S_MAX / (16 π σ rs²)]^(1/4) with S_MAX the peak of Q/ρ³
 * (at ρ = 4.775 rs). Scales as M^(-1/4).
 */
export function thinDiskPeakTemperature(massSolar: number, eddingtonRatio: number): number {
  const rs = rsMeters(massSolar);
  const mDot = accretionRate(massSolar, eddingtonRatio);
  return ((3 * C * C * mDot * NT_SHAPE_MAX) / (16 * Math.PI * SIGMA_SB * rs * rs)) ** 0.25;
}

/**
 * Minimum fallback time (s) of the most-bound debris when a 1 M☉, 1 R☉ star is disrupted:
 * t_min = 2π sqrt(a_min³ / GM), a_min = r_t² / (2 R*), r_t = R* (M/M*)^(1/3). Scales as M^(1/2).
 */
export function tdeFallbackTime(massSolar: number, starMassSolar = 1, starRadiusM = R_SUN_M): number {
  const rt = starRadiusM * Math.cbrt(massSolar / starMassSolar);
  const aMin = (rt * rt) / (2 * starRadiusM);
  return 2 * Math.PI * Math.sqrt((aMin * aMin * aMin) / (G * massSolar * M_SUN));
}

/**
 * Eggleton (1983) Roche-lobe radius of the black hole in a binary, in rs: r_L = a 0.49 q^(2/3) /
 * (0.6 q^(2/3) + ln(1 + q^(1/3))), q = M_bh / M_companion, a from Kepler's third law.
 */
export function rocheLobeEggleton(massSolar: number, companionSolar: number, periodDays: number): number {
  const period = periodDays * 86400;
  const a = Math.cbrt((G * (massSolar + companionSolar) * M_SUN * period * period) / (4 * Math.PI * Math.PI));
  const q = massSolar / companionSolar;
  const q23 = Math.pow(q, 2 / 3);
  const fraction = (0.49 * q23) / (0.6 * q23 + Math.log(1 + Math.cbrt(q)));
  return (a * fraction) / rsMeters(massSolar);
}

export interface BlackHoleScale {
  preset: BlackHolePreset;
  rsMeters: number;
  timeUnitSeconds: number;
  tidalK: number;
  /** Peak (Novikov-Thorne) disk temperature, K. */
  diskT0: number;
  spin: number;
  /** Physical outer disk radius (rs) and the radius actually drawn (capped at DISK.renderMaxRs). */
  diskROutPhys: number;
  diskROutRender: number;
  /** Kerr ISCO for the preset spin (rs). Display only; the drawn disk's inner edge stays 3 rs. */
  kerrIscoRs: number;
  /** Real minimum fallback time of a disrupted Sun, in seconds and in sim time units (rs/c). */
  tdeTminSeconds: number;
  tdeTminSim: number;
  /** Peak fallback rate over the quiet accretion rate, and the Eddington cap over the quiet rate. */
  tdePeakOverQuiet: number;
  tdeCapOverQuiet: number;
}

export function blackHoleScale(preset: BlackHolePreset): BlackHoleScale {
  const tUnit = timeUnitSeconds(preset.massSolar);
  const tMin = tdeFallbackTime(preset.massSolar);
  const quiet = accretionRate(preset.massSolar, preset.eddingtonRatio);
  const peakFallback = M_SUN / (3 * tMin);
  const diskROutPhys =
    preset.companionMassSolar !== undefined && preset.orbitalPeriodDays !== undefined
      ? 0.9 * rocheLobeEggleton(preset.massSolar, preset.companionMassSolar, preset.orbitalPeriodDays)
      : (preset.diskOuterRs ?? 1e3);
  return {
    preset,
    rsMeters: rsMeters(preset.massSolar),
    timeUnitSeconds: tUnit,
    tidalK: tidalStretchK(preset.massSolar),
    diskT0: thinDiskPeakTemperature(preset.massSolar, preset.eddingtonRatio),
    spin: preset.spin,
    diskROutPhys,
    diskROutRender: Math.min(diskROutPhys, DISK.renderMaxRs),
    kerrIscoRs: kerrIscoRs(preset.spin),
    tdeTminSeconds: tMin,
    tdeTminSim: tMin / tUnit,
    tdePeakOverQuiet: peakFallback / quiet,
    tdeCapOverQuiet: (TDE.eddingtonCap * eddingtonAccretionRate(preset.massSolar)) / quiet,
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
