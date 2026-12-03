import { f } from "./units";

export interface GeodesicConstants {
  E: number;
  L: number;
}

export interface RadialState {
  r: number;
  rDot: number;
  phi: number;
}

export function accelerationR(r: number, L: number): number {
  return -1 / (2 * r * r) + (L * L) / (r * r * r) - 1.5 * (L * L) / (r * r * r * r);
}

export function fromLocalVelocity(r: number, vr: number, vt: number): GeodesicConstants & { rDot: number } {
  const v2 = vr * vr + vt * vt;
  const gamma = 1 / Math.sqrt(Math.max(1e-9, 1 - v2));
  const sqrtF = Math.sqrt(Math.max(0, f(r)));
  return { E: gamma * sqrtF, L: r * gamma * vt, rDot: gamma * vr * sqrtF };
}

export function circularOrbit(r: number): GeodesicConstants {
  const L2 = (0.5 * r * r) / (r - 1.5);
  const L = Math.sqrt(Math.max(0, L2));
  const E = (r - 1) / Math.sqrt(r * (r - 1.5));
  return { E, L };
}

export function localVelocityFromState(r: number, rDot: number, L: number, E: number): { vr: number; vt: number } {
  const sqrtF = Math.sqrt(Math.max(0, f(r)));
  return { vr: rDot / E, vt: (L * sqrtF) / (r * E) };
}

export function radialVelocitySquared(r: number, E: number, L: number): number {
  return E * E - f(r) * (1 + (L * L) / (r * r));
}

function derivative(state: RadialState, L: number): RadialState {
  return { r: state.rDot, rDot: accelerationR(state.r, L), phi: L / (state.r * state.r) };
}

export function rk4Step(state: RadialState, L: number, dTau: number): RadialState {
  const k1 = derivative(state, L);
  const s2: RadialState = {
    r: state.r + 0.5 * dTau * k1.r,
    rDot: state.rDot + 0.5 * dTau * k1.rDot,
    phi: state.phi + 0.5 * dTau * k1.phi,
  };
  const k2 = derivative(s2, L);
  const s3: RadialState = {
    r: state.r + 0.5 * dTau * k2.r,
    rDot: state.rDot + 0.5 * dTau * k2.rDot,
    phi: state.phi + 0.5 * dTau * k2.phi,
  };
  const k3 = derivative(s3, L);
  const s4: RadialState = {
    r: state.r + dTau * k3.r,
    rDot: state.rDot + dTau * k3.rDot,
    phi: state.phi + dTau * k3.phi,
  };
  const k4 = derivative(s4, L);
  return {
    r: state.r + (dTau / 6) * (k1.r + 2 * k2.r + 2 * k3.r + k4.r),
    rDot: state.rDot + (dTau / 6) * (k1.rDot + 2 * k2.rDot + 2 * k3.rDot + k4.rDot),
    phi: state.phi + (dTau / 6) * (k1.phi + 2 * k2.phi + 2 * k3.phi + k4.phi),
  };
}

export function maxProperTimeStep(r: number): number {
  return r < 5 ? 0.01 : 0.05;
}

export function energyResidual(r: number, rDot: number, E: number, L: number): number {
  return rDot * rDot - radialVelocitySquared(r, E, L);
}

export function dtDtau(r: number, E: number): number {
  return E / Math.max(1e-6, f(r));
}

/** [APPROX-free] numeric estimate of remaining proper time to r=0 along the current geodesic. */
export function properTimeToSingularity(r: number, E: number, L: number, steps = 400): number {
  if (r <= 0) return 0;
  const dr = r / steps;
  let total = 0;
  for (let i = 0; i < steps; i++) {
    const rMid = r - (i + 0.5) * dr;
    if (rMid <= 1e-4) continue;
    const v2 = Math.max(1e-6, radialVelocitySquared(rMid, E, L));
    total += dr / Math.sqrt(v2);
  }
  return total;
}
