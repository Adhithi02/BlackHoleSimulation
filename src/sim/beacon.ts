import { BEACON } from "../config";

/**
 * Beacon flash envelope at distant/coordinate time t (rs/c): a sharp flash that decays,
 * over a dim floor so the beacon can be found between flashes. Pulses are emitted at
 * BEACON.rateHz of distant time; for a static observer at infinity-direction the arrival
 * delay is constant, so the received phase is the emitted phase [APPROX: lensed images'
 * extra travel time is ignored].
 */
export function beaconPulse(simTime: number, rateHz: number = BEACON.rateHz): number {
  const cycles = simTime * rateHz;
  const phase = cycles - Math.floor(cycles);
  return 0.04 + 0.96 * Math.exp(-phase * 7);
}

/** Number of flashes received since t = 0 (the first flash is at t = 0). */
export function beaconFlashCount(simTime: number, rateHz: number = BEACON.rateHz): number {
  return Math.floor(Math.max(0, simTime) * rateHz) + 1;
}

/** Blink rate seen on the ship's clock: emitted rate × dt/dτ. */
export function observedBeaconRate(outsideRate: number, rateHz: number = BEACON.rateHz): number {
  return rateHz * outsideRate;
}
