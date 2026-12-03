import { cross, dot, f, length, normalize, scale, Vec3 } from "./units";

export function orbitalSpeed(r: number): number {
  return Math.sqrt(1 / (2 * (r - 1)));
}

/**
 * Disk axis for an inclination measured, as in astronomy, between the axis and the line of
 * sight from the default camera on +Z: 0° = face-on, 90° = edge-on (SPEC H3.1/H3.4).
 * The axis is +Z tilted about world X toward +Y.
 */
export function diskAxis(inclinationDeg: number): Vec3 {
  const inclination = inclinationDeg * Math.PI / 180;
  return [0, Math.sin(inclination), Math.cos(inclination)];
}

export function diskVelocity(
  rHat: Vec3,
  axis: Vec3,
  spinSign: number,
  radius: number,
): Vec3 {
  return scale(normalize(cross(axis, rHat)), spinSign * orbitalSpeed(radius));
}

export function redshiftFactor(
  emitterRadius: number,
  epsilon: number,
  emitterVelocity: Vec3 = [0, 0, 0],
  photonForward: Vec3 = [1, 0, 0],
  includeGravitational = true,
  includeDoppler = true,
): number {
  const gravitational = includeGravitational ? Math.sqrt(Math.max(0, f(emitterRadius))) : 1;
  const speed = length(emitterVelocity);
  const gamma = 1 / Math.sqrt(Math.max(1e-8, 1 - speed * speed));
  const doppler = includeDoppler ? gamma * (1 - dot(emitterVelocity, photonForward)) : 1;
  return gravitational / (epsilon * doppler);
}
