import { dot, length, scale, Vec3 } from "./units";

export interface DiskHit {
  radius: number;
  position: Vec3;
  interpolation: number;
}

export function diskPlaneHit(
  previous: Vec3,
  current: Vec3,
  axis: Vec3,
  rIn: number,
  rOut: number,
): DiskHit | null {
  const previousSide = dot(previous, axis);
  const currentSide = dot(current, axis);
  if (previousSide * currentSide > 0 || Math.abs(previousSide - currentSide) < 1e-12) {
    return null;
  }

  const interpolation = previousSide / (previousSide - currentSide);
  const position = [
    previous[0] + (current[0] - previous[0]) * interpolation,
    previous[1] + (current[1] - previous[1]) * interpolation,
    previous[2] + (current[2] - previous[2]) * interpolation,
  ] as Vec3;
  const radius = length(position);
  return radius >= rIn && radius <= rOut
    ? { radius, position, interpolation }
    : null;
}

export function pointOnRayPlane(
  u: number,
  phi: number,
  e1: Vec3,
  e2: Vec3,
): Vec3 {
  const radial = [
    Math.cos(phi) * e1[0] + Math.sin(phi) * e2[0],
    Math.cos(phi) * e1[1] + Math.sin(phi) * e2[1],
    Math.cos(phi) * e1[2] + Math.sin(phi) * e2[2],
  ] as Vec3;
  return scale(radial, 1 / u);
}
