import type { Vec3 } from "../physics/units";

/**
 * Self-view state for See Yourself: a history of your orientation (so the shader can draw you
 * as you were when the returning light left you) and your lamp flashes.
 * `sampleAvatarHistory` mirrors avatarBasisAt in src/render/shaders/avatar.glsl.
 */

export interface AvatarPose {
  forward: Vec3;
  up: Vec3;
}

export interface AvatarHistoryData {
  /** Newest first. */
  forward: Vec3[];
  up: Vec3[];
  /** Sim time since the newest sample. */
  age0: number;
  spacing: number;
}

function normalize(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]);
  return l > 0 ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 0];
}

function mix(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** Pose `delay` sim-time units ago (same interpolation as the shader). */
export function sampleAvatarHistory(data: AvatarHistoryData, now: AvatarPose, delay: number): AvatarPose {
  let f0 = now.forward;
  let u0 = now.up;
  let f1 = f0;
  let u1 = u0;
  let t = 0;
  const count = data.forward.length;
  if (count > 0) {
    if (delay <= data.age0) {
      f1 = data.forward[0];
      u1 = data.up[0];
      t = delay / Math.max(data.age0, 1e-4);
    } else {
      let x = (delay - data.age0) / data.spacing;
      let i = Math.floor(x);
      if (i >= count - 1) {
        i = count - 1;
        x = i;
      }
      const j = Math.min(i + 1, count - 1);
      f0 = data.forward[i];
      u0 = data.up[i];
      f1 = data.forward[j];
      u1 = data.up[j];
      t = x - i;
    }
  }
  const fm = mix(f0, f1, t);
  const forward = Math.hypot(...fm) > 1e-3 ? normalize(fm) : f0;
  const um = mix(u0, u1, t);
  const proj = dot(um, forward);
  const ur: Vec3 = [um[0] - forward[0] * proj, um[1] - forward[1] * proj, um[2] - forward[2] * proj];
  const up = Math.hypot(...ur) > 1e-3 ? normalize(ur) : u0;
  return { forward, up };
}

export class AvatarHistory {
  private forward: Vec3[] = [];
  private up: Vec3[] = [];
  private lastSampleTime = -Infinity;

  constructor(readonly samples: number, readonly spacing: number) {}

  reset(): void {
    this.forward = [];
    this.up = [];
    this.lastSampleTime = -Infinity;
  }

  /** Call every frame with the sim time and the current pose; stores one sample per spacing. */
  record(simTime: number, pose: AvatarPose): void {
    if (simTime < this.lastSampleTime) this.reset(); // clock was reset
    if (this.lastSampleTime === -Infinity) {
      this.push(simTime, pose);
      return;
    }
    // Catch up if a frame spans several samples (keeps the spacing exact).
    let guard = 0;
    while (simTime - this.lastSampleTime >= this.spacing && guard++ < this.samples) {
      this.push(this.lastSampleTime + this.spacing, pose);
    }
  }

  private push(time: number, pose: AvatarPose): void {
    this.forward.unshift([...pose.forward]);
    this.up.unshift([...pose.up]);
    if (this.forward.length > this.samples) {
      this.forward.length = this.samples;
      this.up.length = this.samples;
    }
    this.lastSampleTime = time;
  }

  data(simTime: number): AvatarHistoryData {
    return {
      forward: this.forward,
      up: this.up,
      age0: this.forward.length > 0 ? Math.max(0, simTime - this.lastSampleTime) : 0,
      spacing: this.spacing,
    };
  }
}

/** Lamp flashes, stored in sim (distant) time. */
export class LampFlashes {
  private times: number[] = [];

  constructor(readonly max: number) {}

  reset(): void {
    this.times = [];
  }

  flash(simTime: number): void {
    this.times.unshift(simTime);
    if (this.times.length > this.max) this.times.length = this.max;
  }

  get latest(): number | null {
    return this.times.length > 0 ? this.times[0] : null;
  }

  /** Proper time since each flash for a static observer (dτ = dt·√f); 1e6 = no flash. */
  properAgo(simTime: number, sqrtF: number): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.max; i++) {
      out.push(i < this.times.length ? Math.max(0, simTime - this.times[i]) * sqrtF : 1e6);
    }
    return out;
  }
}

export type BodySide = "back" | "front" | "left side" | "right side";

/**
 * Which side of your (delayed) body you see when looking along `look`: the returning ray
 * arrives travelling along `look`, so it hits the side of you that faces −look.
 * `radial` is the outward direction; only the horizontal part of `look` matters.
 */
export function bodySideSeen(look: Vec3, radial: Vec3, pose: AvatarPose): BodySide {
  const r = normalize(radial);
  const horizontal = (v: Vec3): Vec3 => {
    const d = dot(v, r);
    return normalize([v[0] - r[0] * d, v[1] - r[1] * d, v[2] - r[2] * d]);
  };
  const toward = horizontal([-look[0], -look[1], -look[2]]); // from you to the side seen
  const forward = horizontal(pose.forward);
  const up = pose.up;
  const left = normalize([
    up[1] * forward[2] - up[2] * forward[1],
    up[2] * forward[0] - up[0] * forward[2],
    up[0] * forward[1] - up[1] * forward[0],
  ]);
  const f = dot(toward, forward);
  const l = dot(toward, left);
  if (Math.abs(f) >= Math.abs(l)) return f > 0 ? "front" : "back";
  return l > 0 ? "left side" : "right side";
}
