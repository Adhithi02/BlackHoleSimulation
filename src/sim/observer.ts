import { DTDTAU_CLAMP } from "../config";
import {
  circularOrbit,
  dtDtau,
  localVelocityFromState,
  maxProperTimeStep,
  properTimeToSingularity,
  rk4Step,
} from "../physics/timelike";
import { add, cross, dot, f, length, normalize, scale, subtract, Vec3 } from "../physics/units";

export type ObserverMode = "FREECAM" | "HOVER" | "FREEFALL" | "ORBIT";

export interface ObserverFrame {
  position: Vec3;
  velocity: Vec3;
  insideHorizon: boolean;
  killingE: number;
  rDot: number;
  properTime: number;
  dtDtauNow: number;
  properTimeRemaining: number;
  crossedHorizon: boolean;
  singularityReached: boolean;
  warning: string | null;
}

/**
 * Drives FREEFALL and ORBIT observer motion along a timelike geodesic (P4).
 * FREECAM and HOVER remain the existing proper-distance flight model in Controls.
 */
export class ObserverController {
  private r: number;
  private rDot = 0;
  private phi = 0;
  private E = 0;
  private L = 0;
  private e1: Vec3 = [0, 0, 1];
  private e2: Vec3 = [1, 0, 0];
  private properTime = 0;
  private crossedHorizon = false;
  private singularity = false;

  constructor(initialPosition: Vec3) {
    this.r = Math.max(1e-3, length(initialPosition));
    this.e1 = normalize(initialPosition);
  }

  get insideHorizon(): boolean {
    return this.r < 1;
  }

  get singularityReached(): boolean {
    return this.singularity;
  }

  enterFreefall(position: Vec3, tangentDirection: Vec3 | null = null): void {
    this.r = Math.max(1e-3, length(position));
    this.E = Math.sqrt(Math.max(0, f(this.r)));
    this.L = 0;
    this.rDot = 0;
    this.phi = 0;
    this.properTime = 0;
    this.crossedHorizon = this.r < 1;
    this.singularity = false;
    this.e1 = normalize(position);
    this.e2 = this.pickTangent(tangentDirection);
  }

  /** Returns a warning string if the orbit is unstable, or null if refused. */
  enterOrbit(position: Vec3, tangentDirection: Vec3 | null = null): string | null {
    const r = length(position);
    if (r < 1.5) return null;
    const { E, L } = circularOrbit(r);
    this.r = r;
    this.E = E;
    this.L = L;
    this.rDot = 0;
    this.phi = 0;
    this.properTime = 0;
    this.crossedHorizon = false;
    this.singularity = false;
    this.e1 = normalize(position);
    this.e2 = this.pickTangent(tangentDirection);
    return r < 3 ? "unstable orbit" : null;
  }

  private pickTangent(hint: Vec3 | null): Vec3 {
    const base = hint ?? [0, 1, 0];
    const tangential = subtract(base, scale(this.e1, dot(base, this.e1)));
    if (length(tangential) < 1e-6) {
      const fallback = cross(this.e1, [0, 1, 0]);
      return length(fallback) < 1e-6 ? normalize(cross(this.e1, [1, 0, 0])) : normalize(fallback);
    }
    return normalize(tangential);
  }

  step(dtSim: number): ObserverFrame {
    if (!this.singularity && dtSim > 0) {
      const ratio = Math.min(dtDtau(Math.max(this.r, 1e-4), this.E), DTDTAU_CLAMP);
      let dTauRemaining = dtSim / Math.max(ratio, 1e-6);
      let guard = 0;
      while (dTauRemaining > 1e-9 && guard < 2000) {
        guard++;
        const step = Math.min(maxProperTimeStep(this.r), dTauRemaining);
        const next = rk4Step({ r: this.r, rDot: this.rDot, phi: this.phi }, this.L, step);
        const wasInside = this.r < 1;
        this.r = next.r;
        this.rDot = next.rDot;
        this.phi = next.phi;
        this.properTime += step;
        dTauRemaining -= step;
        if (!wasInside && this.r < 1) this.crossedHorizon = true;
        if (this.r <= 0.02) {
          this.r = Math.max(this.r, 1e-4);
          this.singularity = true;
          break;
        }
      }
    }
    return this.frame();
  }

  private frame(): ObserverFrame {
    const inside = this.r < 1;
    const { vr, vt } = localVelocityFromState(Math.max(this.r, 1e-4), this.rDot, this.L, this.E);
    const phiHat: Vec3 = [
      -Math.sin(this.phi) * this.e1[0] + Math.cos(this.phi) * this.e2[0],
      -Math.sin(this.phi) * this.e1[1] + Math.cos(this.phi) * this.e2[1],
      -Math.sin(this.phi) * this.e1[2] + Math.cos(this.phi) * this.e2[2],
    ];
    const rHat: Vec3 = [
      Math.cos(this.phi) * this.e1[0] + Math.sin(this.phi) * this.e2[0],
      Math.cos(this.phi) * this.e1[1] + Math.sin(this.phi) * this.e2[1],
      Math.cos(this.phi) * this.e1[2] + Math.sin(this.phi) * this.e2[2],
    ];
    const velocity = inside ? [0, 0, 0] as Vec3 : add(scale(rHat, vr), scale(phiHat, vt));
    return {
      position: scale(rHat, Math.max(this.r, 1e-4)),
      velocity,
      insideHorizon: inside,
      killingE: this.E,
      rDot: this.rDot,
      properTime: this.properTime,
      dtDtauNow: Math.max(this.r, 1e-4) > 1e-4 ? 1 / Math.max(dtDtau(this.r, this.E), 1e-6) : 0,
      properTimeRemaining: properTimeToSingularity(Math.max(this.r, 1e-4), this.E, this.L),
      crossedHorizon: this.crossedHorizon,
      singularityReached: this.singularity,
      warning: inside ? "no way out" : this.r < 3 && this.L > 0 ? "unstable orbit" : null,
    };
  }

  gForce(): number {
    const r = this.r;
    return 1 / (2 * r * r * Math.sqrt(Math.max(1e-6, f(r))));
  }
}
