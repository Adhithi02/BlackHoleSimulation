import { dot, normalize, Vec3 } from "../../physics/units";
import { f } from "../../physics/units";

export interface CameraBasis {
  right: Vec3;
  up: Vec3;
  forward: Vec3;
}

export interface ProjectedDirection {
  x: number;
  y: number;
  depth: number;
}

export function projectDirection(direction: Vec3, basis: CameraBasis): ProjectedDirection {
  const unit = normalize(direction);
  return {
    x: dot(unit, basis.right),
    y: dot(unit, basis.up),
    depth: dot(unit, basis.forward),
  };
}

export function logMapRadius(radius: number, playableRadius: number): number {
  const r = Math.max(0, radius);
  if (r < 1) return 0.12 * r;
  return 0.12 + 0.88 * Math.log(r) / Math.log(playableRadius);
}

export function isDirectionInView(
  projected: ProjectedDirection,
  verticalFovDeg: number,
  aspect: number,
): boolean {
  if (projected.depth <= 0) return false;
  const tanHalfVertical = Math.tan(verticalFovDeg * Math.PI / 360);
  const tanHalfHorizontal = tanHalfVertical * aspect;
  return Math.abs(projected.x / projected.depth) <= tanHalfHorizontal &&
    Math.abs(projected.y / projected.depth) <= tanHalfVertical;
}

export function properRadialStep(properDistance: number, radius: number): number {
  return properDistance * Math.sqrt(Math.max(0, f(radius)));
}
