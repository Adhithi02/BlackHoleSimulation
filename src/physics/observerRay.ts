import { add, dot, f, length, normalize, scale, subtract, Vec3 } from "./units";

export interface ObserverRayInput {
  r: number;
  c: number;
}

export interface ObserverRayInitial {
  epsilon: number;
  w0: number;
}

export function staticObserverRay({ r, c }: ObserverRayInput): ObserverRayInitial {
  const sinPsi = Math.sqrt(Math.max(0, 1 - c * c));
  if (sinPsi < 1e-4) {
    return { epsilon: Math.sqrt(Math.max(0, f(r))), w0: 0 };
  }
  const sqrtF = Math.sqrt(Math.max(0, f(r)));
  return {
    epsilon: sqrtF,
    w0: (-c * sqrtF) / (r * sinPsi),
  };
}

export function skyFrequencyRatio(r: number): number {
  return 1 / Math.sqrt(Math.max(1e-8, f(r)));
}

export interface PathAResult extends ObserverRayInitial {
  c: number;
  staticDirection: Vec3;
  radial: boolean;
}

/**
 * P2 Path A: observer outside the horizon moving with local velocity `velocity`
 * (3-vector in the static frame, |v| < 1). `n` is the pixel view direction in the
 * observer's own frame, `rHat` the radial unit vector at the observer's position.
 */
export function pathARay(r: number, n: Vec3, rHat: Vec3, velocity: Vec3 = [0, 0, 0]): PathAResult {
  const nPrime = normalize(n);
  const kPrime = scale(nPrime, -1);
  const v = length(velocity);
  const vHat: Vec3 = v > 1e-9 ? scale(velocity, 1 / v) : [0, 0, 1];
  const kParallel = dot(kPrime, vHat);
  const gamma = 1 / Math.sqrt(Math.max(1e-9, 1 - v * v));
  const Es = gamma * (1 + dot(velocity, kPrime));
  const kHatS = scale(
    add(kPrime, scale(vHat, gamma * (kParallel + v) - kParallel)),
    1 / Math.max(Es, 1e-6),
  );
  const nStatic = scale(kHatS, -1);
  const sqrtF = Math.sqrt(Math.max(0, f(r)));
  const epsilon = sqrtF * Es;
  const c = dot(nStatic, rHat);
  const sinPsi = Math.sqrt(Math.max(0, 1 - c * c));
  if (sinPsi < 1e-4) {
    return { epsilon, w0: 0, c, staticDirection: nStatic, radial: true };
  }
  return {
    epsilon,
    w0: (-c * sqrtF) / (r * sinPsi),
    c,
    staticDirection: nStatic,
    radial: false,
  };
}

export interface PathBResult extends ObserverRayInitial {
  c: number;
}

/**
 * P2 Path B: observer inside the horizon in radial free-fall. `Eo` is the observer's
 * Killing energy, `rDotO` its (negative) radial proper velocity, `c = n'·r̂`.
 */
export function pathBRay(r: number, c: number, Eo: number, rDotO: number): PathBResult {
  const epsilon = Eo - c * rDotO;
  const pr = rDotO - c * Eo;
  const ell = r * Math.sqrt(Math.max(0, 1 - c * c));
  const w0 = ell > 1e-9 ? pr / ell : 0;
  return { epsilon, w0, c };
}

export function tangentialBasis(rHat: Vec3, direction: Vec3, c: number): Vec3 {
  return normalize(subtract(direction, scale(rHat, c)));
}
