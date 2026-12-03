/** P7 [APPROX] tortoise coordinate, clamped near the horizon. */
export function rStar(r: number): number {
  const safe = Math.max(Math.abs(r - 1), 1e-4);
  return r + Math.log(safe);
}

/** Apparent emission time at the camera for an emitter at rEmit, per P7. */
export function retardedEmissionTime(tCam: number, rCam: number, rEmit: number): number {
  return tCam - Math.abs(rStar(rCam) - rStar(rEmit));
}
