// Tidal disruption event (TDE) feeding the accretion disk [APPROX]. Runs on SIM time, so pause,
// speed and time warp all apply. The real fallback time (months) is shown as a time-lapse in which
// t_min lasts TDE.displayTminSim sim time units. Single slot: a new TDE replaces the old one.

import { TDE } from "../config";

export interface TdeParams {
  /** Peak fallback rate over the quiet accretion rate (Mdot_fb(t_min) / Mdot_quiet). */
  peakOverQuiet: number;
  /** Eddington cap over the quiet accretion rate. */
  capOverQuiet: number;
}

/**
 * Extra accretion over the quiet rate at x = t / t_min: the fallback rate (rising as x^2 before
 * t_min, falling as x^(-5/3) after) capped at the Eddington rate, relative to the quiet rate.
 */
export function tdeBoostAt(x: number, params: TdeParams): number {
  if (x <= 0) return 0;
  const shape = x < 1 ? x * x : Math.pow(x, -5 / 3);
  return Math.min(params.peakOverQuiet * shape, params.capOverQuiet);
}

export interface TdeUniforms {
  boost: number;
  rc: number;
  impactDir: [number, number, number];
}

export class TdeTracker {
  private params: TdeParams = { peakOverQuiet: 1, capOverQuiet: 1 };
  private startTime = 0;
  private rc = 0;
  private impact: [number, number, number] = [1, 0, 0];
  private running = false;

  /** Set the selected hole's fallback scale; also stops any running event. */
  configure(params: TdeParams): void {
    this.params = params;
    this.reset();
  }

  /** Begin a flare at sim time `simTime`, debris circularising at radius rc (rs). */
  start(simTime: number, rc: number, impactDir: [number, number, number]): void {
    this.startTime = simTime;
    this.rc = rc;
    this.impact = impactDir;
    this.running = true;
  }

  reset(): void {
    this.running = false;
  }

  /** Boost at sim time; also ends the event once it has faded below TDE.endBoost after the peak. */
  boostAt(simTime: number): number {
    if (!this.running) return 0;
    const x = (simTime - this.startTime) / TDE.displayTminSim;
    const boost = tdeBoostAt(x, this.params);
    if (x > 1 && boost < TDE.endBoost) this.running = false;
    return this.running ? boost : 0;
  }

  get active(): boolean {
    return this.running;
  }

  uniforms(simTime: number): TdeUniforms {
    const boost = this.boostAt(simTime);
    return { boost, rc: this.rc, impactDir: this.impact };
  }

  /** Short HUD text, or null when no event is running. */
  describe(simTime: number): string | null {
    if (!this.running) return null;
    const x = (simTime - this.startTime) / TDE.displayTminSim;
    const boost = this.boostAt(simTime);
    if (!this.running) return null;
    const phase = x < 1 ? "rising" : boost >= this.params.capOverQuiet - 1e-9 ? "at the Eddington cap" : "fading as t^-5/3";
    return `TDE flare ${phase} · disk +${boost.toFixed(boost < 10 ? 2 : 0)}× quiet accretion · debris rings at ${this.rc.toFixed(1)} rs`;
  }
}
