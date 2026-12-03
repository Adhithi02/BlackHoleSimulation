import { R_PLAY } from "../config";
import { length, normalize, scale, Vec3 } from "../physics/units";

export function clampToPlayableBall(position: Vec3): { position: Vec3; leaving: boolean } {
  const distance = length(position);
  if (distance <= R_PLAY) {
    return { position, leaving: distance >= R_PLAY * 0.9 };
  }
  return { position: scale(normalize(position), R_PLAY), leaving: true };
}
