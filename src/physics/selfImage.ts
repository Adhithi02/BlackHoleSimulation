/**
 * Self-images near the photon sphere (See Yourself).
 *
 * A static observer at radius r sends light out at elevation ψ above the local horizontal
 * (ψ > 0 = outward). In the u = 1/r, φ formulation (rs = 1):
 *   u'' = −u + (3/2)u²,          u(0) = 1/r,   u'(0) = −u·√f·tanψ   (static-frame aberration),
 *   dt/dφ = (1/b) / (f u²),      1/b² = u'² + u² − u³  (conserved).
 * The ray comes back to the observer after n laps when u(2πn) = 1/r: that ray is the n-th
 * image of yourself, seen in every horizontal direction (a band around the sky at elevation ψn).
 * At r = 1.5 every lap is horizontal and takes 2π·b_crit = 3√3·π ≈ 16.32 rs/c of distant time,
 * i.e. 3π ≈ 9.42 rs/c of your own time. Emitter and receiver are the same static observer, so the
 * image has no gravitational frequency shift (g = 1).
 */

export interface SelfImageRay {
  /** Lap count n (1 = first image). */
  lap: number;
  /** Launch/arrival elevation above the local horizontal, radians (+ = away from the hole). */
  elevation: number;
  /** Light travel time in distant (Schwarzschild) time, rs/c. */
  coordinateDelay: number;
  /** The same delay on your own clock: coordinateDelay·√(1 − 1/r) (static observer). */
  properDelay: number;
  /**
   * Angular half-thickness (radians) of the band for a body of size `size` rs: how far the
   * launch angle can change before the returning ray misses you by more than `size`.
   */
  halfThickness: (size: number) => number;
}

interface Arrival {
  /** u(2πn) − u0, or ±1 if the ray was captured (+) / escaped (−) before getting there. */
  miss: number;
  coordinateTime: number;
}

const STEP = 0.004;

function integrate(r: number, elevation: number, laps: number): Arrival {
  const u0 = 1 / r;
  const f = 1 - u0;
  let u = u0;
  let w = -u0 * Math.sqrt(f) * Math.tan(elevation);
  const invB = Math.sqrt(Math.max(0, w * w + u * u - u * u * u));
  const total = 2 * Math.PI * laps;
  const steps = Math.ceil(total / STEP);
  const h = total / steps;
  const acc = (x: number): number => -x + 1.5 * x * x;
  const dtdphi = (x: number): number => invB / Math.max(1e-9, (1 - x) * x * x);
  let t = 0;
  for (let i = 0; i < steps; i++) {
    const k1u = w;
    const k1w = acc(u);
    const k2u = w + 0.5 * h * k1w;
    const k2w = acc(u + 0.5 * h * k1u);
    const k3u = w + 0.5 * h * k2w;
    const k3w = acc(u + 0.5 * h * k2u);
    const k4u = w + h * k3w;
    const k4w = acc(u + h * k3u);
    const uNext = u + (h / 6) * (k1u + 2 * k2u + 2 * k3u + k4u);
    // Simpson on dt/dφ across the step (the midpoint u from the RK4 stages).
    const uMid = u + 0.5 * h * k2u;
    t += (h / 6) * (dtdphi(u) + 4 * dtdphi(uMid) + dtdphi(uNext));
    w += (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w);
    u = uNext;
    if (u >= 1) return { miss: 1, coordinateTime: t };
    if (u <= 1e-3) return { miss: -1, coordinateTime: t };
  }
  return { miss: u - u0, coordinateTime: t };
}

/** Distance (rs) between the returning ray's endpoint and the observer. */
function returnDistance(r: number, elevation: number, laps: number): number {
  const a = integrate(r, elevation, laps);
  if (Math.abs(a.miss) >= 1) return Infinity;
  const u0 = 1 / r;
  return Math.abs(1 / (u0 + a.miss) - r);
}

/**
 * The ray that leaves you and returns after `lap` full turns, or null when none exists
 * (r ≤ 1 or the search failed). Bisection on the elevation between capture and escape.
 */
export function selfImageRay(r: number, lap = 1): SelfImageRay | null {
  if (!(r > 1) || lap < 1) return null;
  let low = -1.5; // steeply inward: captured (miss > 0)
  let high = 1.5; // steeply outward: escapes (miss < 0)
  if (integrate(r, low, lap).miss <= 0 || integrate(r, high, lap).miss >= 0) return null;
  for (let i = 0; i < 64; i++) {
    const mid = 0.5 * (low + high);
    if (integrate(r, mid, lap).miss > 0) low = mid;
    else high = mid;
  }
  const elevation = 0.5 * (low + high);
  const arrival = integrate(r, elevation, lap);
  const coordinateDelay = arrival.coordinateTime;
  const sqrtF = Math.sqrt(1 - 1 / r);
  return {
    lap,
    elevation,
    coordinateDelay,
    properDelay: coordinateDelay * sqrtF,
    halfThickness: (size: number) => {
      // Return distance grows linearly with the angle error near the root: measure the slope.
      const d = 1e-6;
      const slope = (returnDistance(r, elevation + d, lap) + returnDistance(r, elevation - d, lap)) / (2 * d);
      return Number.isFinite(slope) && slope > 0 ? size / slope : 0;
    },
  };
}

/** Exact first-lap values at the photon sphere, for reference and tests. */
export const PHOTON_SPHERE_LAP_COORDINATE = 3 * Math.sqrt(3) * Math.PI;
export const PHOTON_SPHERE_LAP_PROPER = 3 * Math.PI;
