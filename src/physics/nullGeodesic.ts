import { cross, dot, length, normalize, scale, subtract, Vec3 } from "./units";

export const B_CRIT = (3 * Math.sqrt(3)) / 2;

export type RayOutcome = "captured" | "escaped" | "step-cap";

export interface NullRayBasis {
  e1: Vec3;
  e2: Vec3;
}

export interface NullRayTrace {
  outcome: RayOutcome;
  finalDirection: Vec3 | null;
  u: number;
  w: number;
  phi: number;
  windings: number;
  steps: number;
}

export interface NullRayOptions {
  dPhi?: number;
  maxSteps?: number;
  escapeRadius?: number;
  potential?: boolean;
  onStep?: (u: number, w: number, phi: number, position: Vec3) => void;
}

function pointAt(u: number, phi: number, basis: NullRayBasis): Vec3 {
  const safeU = Math.max(u, 1e-6);
  return scale(add(scale(basis.e1, Math.cos(phi)), scale(basis.e2, Math.sin(phi))), 1 / safeU);
}

function acceleration(u: number, potential: boolean): number {
  return potential ? -u + 1.5 * u * u : -u;
}

function rk4(u: number, w: number, h: number, potential: boolean): { u: number; w: number } {
  const k1u = w;
  const k1w = acceleration(u, potential);
  const k2u = w + h * k1w * 0.5;
  const k2w = acceleration(u + h * k1u * 0.5, potential);
  const k3u = w + h * k2w * 0.5;
  const k3w = acceleration(u + h * k2u * 0.5, potential);
  const k4u = w + h * k3w;
  const k4w = acceleration(u + h * k3u, potential);
  return {
    u: u + (h / 6) * (k1u + 2 * k2u + 2 * k3u + k4u),
    w: w + (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w),
  };
}

function finalDirection(u: number, w: number, phi: number, basis: NullRayBasis): Vec3 {
  const safeU = Math.max(u, Number.EPSILON);
  const r = 1 / safeU;
  const radial: Vec3 = [
    Math.cos(phi) * basis.e1[0] + Math.sin(phi) * basis.e2[0],
    Math.cos(phi) * basis.e1[1] + Math.sin(phi) * basis.e2[1],
    Math.cos(phi) * basis.e1[2] + Math.sin(phi) * basis.e2[2],
  ];
  const tangent: Vec3 = [
    -Math.sin(phi) * basis.e1[0] + Math.cos(phi) * basis.e2[0],
    -Math.sin(phi) * basis.e1[1] + Math.cos(phi) * basis.e2[1],
    -Math.sin(phi) * basis.e1[2] + Math.cos(phi) * basis.e2[2],
  ];
  const drDphi = -w / (safeU * safeU);
  return normalize(add(scale(radial, drDphi), scale(tangent, r)));
}

function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function makeRayBasis(cameraPosition: Vec3, viewDirection: Vec3): NullRayBasis | null {
  const e1 = normalize(cameraPosition);
  const tangential = subtract(normalize(viewDirection), scale(e1, dot(normalize(viewDirection), e1)));
  const tangentLength = length(tangential);
  if (tangentLength < 1e-12) return null;
  return { e1, e2: scale(tangential, 1 / tangentLength) };
}

export function traceNullRay(
  r0: number,
  c: number,
  w0: number,
  basis: NullRayBasis,
  options: NullRayOptions = {},
): NullRayTrace {
  const dPhi = options.dPhi ?? 0.025;
  const maxSteps = options.maxSteps ?? 500;
  const escapeRadius = options.escapeRadius ?? 200;
  const potential = options.potential ?? true;
  const escapeU = 1 / escapeRadius;
  let u = 1 / r0;
  let w = w0;
  let phi = 0;

  for (let steps = 1; steps <= maxSteps; steps++) {
    const next = rk4(u, w, dPhi, potential);
    phi += dPhi;
    u = next.u;
    w = next.w;
    if (options.onStep) options.onStep(u, w, phi, pointAt(u, phi, basis));

    if (u >= 1) {
      return { outcome: "captured", finalDirection: null, u, w, phi, windings: phi / (2 * Math.PI), steps };
    }
    if (u <= escapeU) {
      return {
        outcome: "escaped",
        finalDirection: finalDirection(u, w, phi, basis),
        u,
        w,
        phi,
        windings: phi / (2 * Math.PI),
        steps,
      };
    }
  }

  return { outcome: "step-cap", finalDirection: null, u, w, phi, windings: phi / (2 * Math.PI), steps: maxSteps };
}

export function traceFromView(
  cameraPosition: Vec3,
  viewDirection: Vec3,
  options: NullRayOptions = {},
): NullRayTrace {
  const r0 = length(cameraPosition);
  const rhat = normalize(cameraPosition);
  const n = normalize(viewDirection);
  const c = dot(n, rhat);
  const sinPsi = Math.sqrt(Math.max(0, 1 - c * c));
  const basis = makeRayBasis(cameraPosition, n);

  if (!basis || sinPsi < 1e-4) {
    const outward = c > 0;
    return {
      outcome: outward ? "escaped" : "captured",
      finalDirection: outward ? rhat : null,
      u: 1 / r0,
      w: 0,
      phi: 0,
      windings: 0,
      steps: 0,
    };
  }

  const sqrtF = Math.sqrt(Math.max(0, 1 - 1 / r0));
  const w0 = (-c * sqrtF) / (r0 * sinPsi);
  return traceNullRay(r0, c, w0, basis, options);
}

export function shadowHalfAngle(r: number): number {
  return Math.asin(Math.min(1, (B_CRIT * Math.sqrt(Math.max(0, 1 - 1 / r))) / r));
}

export function directionFromAngle(rhat: Vec3, tangent: Vec3, psi: number): Vec3 {
  const t = normalize(subtract(tangent, scale(rhat, dot(tangent, rhat))));
  return normalize(add(scale(rhat, Math.cos(psi)), scale(t, Math.sin(psi))));
}

