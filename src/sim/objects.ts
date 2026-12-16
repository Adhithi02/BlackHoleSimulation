import { FIGURE, OBJECT_MAX, OBJECT_RENDER_SLOTS, TIDAL_K } from "../config";
import { redshiftFactor } from "../physics/redshift";
import {
  dtDtau,
  fromLocalVelocity,
  localVelocityFromState,
  maxProperTimeStep,
  rk4Step,
} from "../physics/timelike";
import { bodyTidalRadiusRs, sunDisruption } from "../physics/scale";
import { rStar } from "../physics/tortoise";
import { add, cross, dot, f, length, normalize, scale, subtract, Vec3 } from "../physics/units";
import { DTDTAU_CLAMP } from "../config";

export type ObjectType = "astronaut" | "rock" | "star" | "probe" | "sun";

/** Shader shape per object: 0 = glowing ellipsoid blob, 1 = astronaut figure. */
export const KIND_BLOB = 0;
export const KIND_ASTRONAUT = 1;
/** Trail marker: translucent, untinted (a visual aid, not a physical image). */
export const KIND_GHOST = 2;

// Astronaut radius is its half-height, scaled up for visibility (non-physical, like the avatar).
// A real Sun at Cygnus X-1 (rs ≈ 300 km) would be ~2300 rs across, far bigger than the hole
// itself — not something this point-tracer could render as a disrupted body. `sun` is a visual
// stand-in sized to actually show tidal stretching against the hole, not a to-scale star.
const TYPE_RADIUS: Record<ObjectType, number> = { astronaut: FIGURE.halfHeight, rock: 0.05, star: 0.15, probe: 0.03, sun: 0.45 };
// The sun's radius and tidal radius come from the selected hole's mass (ObjectsManager.sunRadius /
// sunTidalRadius, from physics/scale.ts `sunDisruption`). It is stretched by s = 1 + (r_t/r)³
// [APPROX]: s = 2 at its tidal radius, far outside the horizon, so the tearing is visible well
// before contact. The streak is capped, and clipped so it never extends past the horizon.
const MAX_STRETCH = 12;

/**
 * Real size and the head-to-foot tidal acceleration each body tolerates before it fails (Earth g)
 * [APPROX: stand-in for structural strength]. Its tidal radius follows from the hole's mass
 * (physics/scale.ts `bodyTidalRadiusRs`); drawn sizes stay oversized for visibility.
 */
const BODY_SPECS: Partial<Record<ObjectType, { lengthM: number; critG: number }>> = {
  astronaut: { lengthM: 2, critG: 50 }, // a person: tens of g along the body
  rock: { lengthM: 0.5, critG: 700 }, // tensile strength ~10 MPa over density ~3000 kg/m³
  probe: { lengthM: 1, critG: 200 }, // spacecraft structure
};
const TYPE_COLOR: Record<ObjectType, Vec3> = {
  astronaut: [1, 1, 1],
  rock: [0.55, 0.5, 0.45],
  star: [1.0, 0.85, 0.5],
  probe: [0.3, 0.9, 1.0],
  sun: [1.0, 0.92, 0.6],
};
// Blob kinds render as a flat-shaded colour × g⁴, which reads as a dim grey lump at g ≈ 1 (the
// same brightness range as the suit on an astronaut). A real Sun is emissive, not reflective —
// pushing it well past the bloom pass's threshold (UnrealBloomPass at 0.75, see renderer.ts) is
// what actually reads as "a small sun" instead of "a slightly bigger rock".
const TYPE_GLOW: Record<ObjectType, number> = { astronaut: 1, rock: 1, star: 2.5, probe: 1, sun: 6 };

interface HistorySample {
  t: number;
  /** Object's own proper time at this sample, so the clock you see can freeze. */
  tau: number;
  r: number;
  rDot: number;
  phi: number;
}

export interface ThrownObject {
  id: number;
  type: ObjectType;
  radius: number;
  color: Vec3;
  E: number;
  L: number;
  r: number;
  rDot: number;
  phi: number;
  e1: Vec3;
  e2: Vec3;
  tau: number;
  t: number;
  crossedHorizon: boolean;
  history: HistorySample[];
  alive: boolean;
  /** Spin about the radial axis, radians per unit of the object's proper time. */
  spinRate: number;
  /** Set once a sun has been reported to the disruption queue (it crosses r_t only once). */
  disrupted?: boolean;
}

/** A sun crossing its tidal radius outside the horizon: the start of a tidal disruption event. */
export interface DisruptionEvent {
  id: number;
  E: number;
  L: number;
  /** Radius where it was torn apart (rs) and the unit vector from the hole to that point. */
  r: number;
  direction: Vec3;
}

/** What the ship sees of an object right now (its delayed image). */
export interface ApparentInfo {
  r: number;
  tauSeen: number;
  g: number;
  visible: boolean;
}

export interface ObjectRenderData {
  count: number;
  position: Vec3[];
  stretchAxis: Vec3[];
  stretchFactor: number[];
  color: Vec3[];
  intensity: number[];
  objectRadius: number[];
  kind: number[];
  /** Figure frame: up (head, = stretch axis) and side; forward = side × up. */
  up: Vec3[];
  side: Vec3[];
  /** Frequency shift g = ν_obs/ν_emit, for colour. */
  shift: number[];
}

/** Wrap an angle to (-π, π]. */
function wrapAngle(angle: number): number {
  const twoPi = 2 * Math.PI;
  return angle - twoPi * Math.floor((angle + Math.PI) / twoPi);
}

/**
 * How strongly tides have locked the figure feet-first: 0 = free tumble, 1 = aligned with the
 * radial direction. Driven by the visual tidal excess (s − 1) = K/r³ [APPROX: stands in for
 * tidal torque]. Near Cygnus X-1 this reaches 1 around r ≈ 1.8; near Sgr A* it stays ≈ 0.
 */
export function tidalAlignment(tidalK: number, r: number): number {
  const excess = tidalK / Math.pow(Math.max(r, 1e-3), 3);
  const x = Math.min(1, Math.max(0, (excess - 0.02) / (0.3 - 0.02)));
  return x * x * (3 - 2 * x);
}

/**
 * Figure frame (mirrored by objects.glsl): the figure cartwheels about `side` (perpendicular to
 * the radial direction and its motion) by angle `tumble`; tidal alignment pulls that angle to
 * 0, where up = radial (head out, feet toward the hole). tumble = π/2 is upright, facing back
 * along the radial line. Returns orthonormal side, up, forward (forward = side × up).
 */
export function figureBasis(
  rHat: Vec3,
  phiHat: Vec3,
  tumble: number,
  alignment = 0,
): { side: Vec3; up: Vec3; forward: Vec3 } {
  const a = normalize(rHat);
  const side = scale(normalize(subtract(phiHat, scale(a, dot(phiHat, a)))), -1);
  const b = cross(a, side);
  const theta = wrapAngle(tumble) * (1 - Math.min(1, Math.max(0, alignment)));
  const up = add(scale(a, Math.cos(theta)), scale(b, Math.sin(theta)));
  return { side, up, forward: cross(side, up) };
}

/**
 * World point → figure-local units (mirrors objects.glsl `toLocal`). Tides stretch space along
 * the radial axis by s and squeeze it across by 1/√s (volume preserved), whatever the figure's
 * orientation; the result is then expressed in the body frame, in units of the object radius
 * (the unstretched figure spans |q| ≲ 1).
 */
export function toFigureLocal(
  point: Vec3,
  center: Vec3,
  basis: { side: Vec3; up: Vec3; forward: Vec3 },
  stretch: number,
  radius: number,
  radialAxis: Vec3 = basis.up,
): Vec3 {
  const d = subtract(point, center);
  const s = Math.max(stretch, 1);
  const axis = normalize(radialAxis);
  const along = dot(d, axis);
  const unstretched = add(scale(subtract(d, scale(axis, along)), Math.sqrt(s)), scale(axis, along / s));
  return [dot(unstretched, basis.side) / radius, dot(unstretched, basis.up) / radius, dot(unstretched, basis.forward) / radius];
}

let nextId = 1;

export class ObjectsManager {
  objects: ThrownObject[] = [];
  tidalK = TIDAL_K;
  /** Sun radius and tidal radius (rs) for the selected hole; set via setSun(). */
  sunRadius: number = TYPE_RADIUS.sun;
  sunTidalRadius = 4;

  /** Tidal override K from the tidal-preset buttons / scenario; null = real physics per body. */
  tidalKOverride: number | null = null;
  private disruptions: DisruptionEvent[] = [];
  private bodyTidalRadius: Partial<Record<ObjectType, number>> = {};

  /** Derive the sun's size and every body's tidal-failure radius from the hole's mass. */
  setHole(massSolar: number): void {
    const sun = sunDisruption(massSolar);
    this.setSun(sun.radiusRs, sun.tidalRadiusRs);
    this.bodyTidalRadius = {};
    for (const [type, spec] of Object.entries(BODY_SPECS) as Array<[ObjectType, { lengthM: number; critG: number }]>) {
      this.bodyTidalRadius[type] = bodyTidalRadiusRs(massSolar, spec.lengthM, spec.critG);
    }
  }

  setSun(radiusRs: number, tidalRadiusRs: number): void {
    this.sunRadius = radiusRs;
    this.sunTidalRadius = tidalRadiusRs;
  }

  /** Drawn radius for a type (the sun's depends on the black hole). */
  radiusFor(type: ObjectType): number {
    return type === "sun" ? this.sunRadius : TYPE_RADIUS[type];
  }

  spawn(position: Vec3, throwDirection: Vec3, shipVelocity: Vec3, throwSpeed: number, type: ObjectType): ThrownObject {
    const r = length(position);
    const rHat = normalize(position);
    const rawVelocity = add(shipVelocity, scale(normalize(throwDirection), throwSpeed));
    const speed = length(rawVelocity);
    const clampedVelocity = speed > 0.95 ? scale(rawVelocity, 0.95 / speed) : rawVelocity;
    const vr = dot(clampedVelocity, rHat);
    const tangential = subtract(clampedVelocity, scale(rHat, vr));
    const vt = length(tangential);
    const { E, L, rDot } = fromLocalVelocity(r, vr, vt);
    const fallback = cross(rHat, [0, 1, 0]);
    const e2 = vt > 1e-6 ? normalize(tangential) : normalize(length(fallback) > 1e-6 ? fallback : [1, 0, 0]);

    const obj: ThrownObject = {
      id: nextId++,
      type,
      radius: this.radiusFor(type),
      color: TYPE_COLOR[type],
      E,
      L,
      r,
      rDot,
      phi: 0,
      e1: rHat,
      e2,
      tau: 0,
      t: 0,
      crossedHorizon: false,
      history: [{ t: 0, tau: 0, r, rDot, phi: 0 }],
      alive: true,
      spinRate: (0.35 + 0.4 * Math.random()) * (Math.random() < 0.5 ? -1 : 1),
    };

    if (this.objects.length >= OBJECT_MAX) this.objects.shift();
    this.objects.push(obj);
    return obj;
  }

  get last(): ThrownObject | null {
    return this.objects.length > 0 ? this.objects[this.objects.length - 1] : null;
  }

  /** True (non-retarded) world position, radial velocity direction and type, for the nav maps. */
  trueStates(): Array<{ position: Vec3; velocity: Vec3; type: ObjectType; alive: boolean }> {
    return this.objects.map((obj) => {
      const rHat: Vec3 = [
        Math.cos(obj.phi) * obj.e1[0] + Math.sin(obj.phi) * obj.e2[0],
        Math.cos(obj.phi) * obj.e1[1] + Math.sin(obj.phi) * obj.e2[1],
        Math.cos(obj.phi) * obj.e1[2] + Math.sin(obj.phi) * obj.e2[2],
      ];
      const phiHat: Vec3 = [
        -Math.sin(obj.phi) * obj.e1[0] + Math.cos(obj.phi) * obj.e2[0],
        -Math.sin(obj.phi) * obj.e1[1] + Math.cos(obj.phi) * obj.e2[1],
        -Math.sin(obj.phi) * obj.e1[2] + Math.cos(obj.phi) * obj.e2[2],
      ];
      const { vr, vt } = localVelocityFromState(Math.max(obj.r, 1e-4), obj.rDot, obj.L, obj.E);
      return {
        position: scale(rHat, Math.max(obj.r, 1e-4)),
        velocity: add(scale(rHat, vr), scale(phiHat, vt)),
        type: obj.type,
        alive: obj.alive,
      };
    });
  }

  /** Ride-along observer frame for the last thrown object (reuses the Stage 5 state shape). */
  rideAlongFrame(obj: ThrownObject): { position: Vec3; velocity: Vec3; insideHorizon: boolean; killingE: number; rDot: number } {
    const rHat: Vec3 = [
      Math.cos(obj.phi) * obj.e1[0] + Math.sin(obj.phi) * obj.e2[0],
      Math.cos(obj.phi) * obj.e1[1] + Math.sin(obj.phi) * obj.e2[1],
      Math.cos(obj.phi) * obj.e1[2] + Math.sin(obj.phi) * obj.e2[2],
    ];
    const phiHat: Vec3 = [
      -Math.sin(obj.phi) * obj.e1[0] + Math.cos(obj.phi) * obj.e2[0],
      -Math.sin(obj.phi) * obj.e1[1] + Math.cos(obj.phi) * obj.e2[1],
      -Math.sin(obj.phi) * obj.e1[2] + Math.cos(obj.phi) * obj.e2[2],
    ];
    const r = Math.max(obj.r, 1e-4);
    const inside = obj.r < 1;
    const { vr, vt } = localVelocityFromState(r, obj.rDot, obj.L, obj.E);
    const velocity = inside ? ([0, 0, 0] as Vec3) : add(scale(rHat, vr), scale(phiHat, vt));
    return { position: scale(rHat, r), velocity, insideHorizon: inside, killingE: obj.E, rDot: obj.rDot };
  }

  /** Disruption events queued since the last call (suns that crossed r_t with r > 1). */
  drainDisruptions(): DisruptionEvent[] {
    const out = this.disruptions;
    this.disruptions = [];
    return out;
  }

  private checkDisruption(obj: ThrownObject): void {
    if (obj.type !== "sun" || obj.disrupted || obj.crossedHorizon) return;
    if (obj.r > this.sunTidalRadius || obj.r <= 1) return;
    obj.disrupted = true;
    const direction = normalize(
      add(scale(obj.e1, Math.cos(obj.phi)), scale(obj.e2, Math.sin(obj.phi))),
    );
    this.disruptions.push({ id: obj.id, E: obj.E, L: obj.L, r: obj.r, direction });
  }

  step(dtSim: number): void {
    for (const obj of this.objects) {
      if (!obj.alive || dtSim <= 0) continue;
      const ratio = Math.min(dtDtau(Math.max(obj.r, 1e-4), obj.E), DTDTAU_CLAMP);
      let remaining = dtSim / Math.max(ratio, 1e-6);
      let guard = 0;
      while (remaining > 1e-9 && guard < 2000) {
        guard++;
        const step = Math.min(maxProperTimeStep(obj.r), remaining);
        const next = rk4Step({ r: obj.r, rDot: obj.rDot, phi: obj.phi }, obj.L, step);
        const wasInside = obj.r < 1;
        obj.r = next.r;
        obj.rDot = next.rDot;
        obj.phi = next.phi;
        obj.tau += step;
        remaining -= step;
        if (!obj.crossedHorizon && !wasInside && obj.r < 1) obj.crossedHorizon = true;
        if (!obj.crossedHorizon) {
          obj.t += Math.min(dtDtau(Math.max(obj.r, 1e-4), obj.E), DTDTAU_CLAMP) * step;
          obj.history.push({ t: obj.t, tau: obj.tau, r: obj.r, rDot: obj.rDot, phi: obj.phi });
          if (obj.history.length > 480) {
            obj.history = obj.history.filter((_, index) => index % 2 === 0);
          }
        }
        this.checkDisruption(obj);
        if (obj.r <= 0.02) {
          obj.alive = false;
          break;
        }
      }
    }
  }

  private apparentSample(obj: ThrownObject, camR: number, camT: number): HistorySample {
    const history = obj.history;
    if (history.length === 0) return { t: 0, tau: obj.tau, r: obj.r, rDot: obj.rDot, phi: obj.phi };
    const arrival = (s: HistorySample): number => s.t + Math.abs(rStar(camR) - rStar(s.r));
    let best = history[0];
    for (let i = history.length - 1; i >= 0; i--) {
      if (arrival(history[i]) <= camT) {
        best = history[i];
        const next = history[i + 1];
        if (next) {
          const a0 = arrival(history[i]);
          const a1 = arrival(next);
          const frac = a1 > a0 ? (camT - a0) / (a1 - a0) : 0;
          return {
            t: best.t + (next.t - best.t) * frac,
            tau: best.tau + (next.tau - best.tau) * frac,
            r: best.r + (next.r - best.r) * frac,
            rDot: best.rDot + (next.rDot - best.rDot) * frac,
            phi: best.phi + (next.phi - best.phi) * frac,
          };
        }
        return best;
      }
    }
    return history[0];
  }

  /** Delayed image of `obj` as seen from the camera at distant time camT. */
  private apparentState(obj: ThrownObject, cameraPosition: Vec3, camT: number) {
    const camR = length(cameraPosition);
    const sample = this.apparentSample(obj, camR, camT);
    const rEmit = Math.max(sample.r, 1.0001);
    const rHat: Vec3 = [
      Math.cos(sample.phi) * obj.e1[0] + Math.sin(sample.phi) * obj.e2[0],
      Math.cos(sample.phi) * obj.e1[1] + Math.sin(sample.phi) * obj.e2[1],
      Math.cos(sample.phi) * obj.e1[2] + Math.sin(sample.phi) * obj.e2[2],
    ];
    const phiHat: Vec3 = [
      -Math.sin(sample.phi) * obj.e1[0] + Math.cos(sample.phi) * obj.e2[0],
      -Math.sin(sample.phi) * obj.e1[1] + Math.cos(sample.phi) * obj.e2[1],
      -Math.sin(sample.phi) * obj.e1[2] + Math.cos(sample.phi) * obj.e2[2],
    ];
    const position = scale(rHat, rEmit);
    const { vr, vt } = localVelocityFromState(rEmit, sample.rDot, obj.L, obj.E);
    const velocity = add(scale(rHat, vr), scale(phiHat, vt));
    const photonForward = normalize(subtract(cameraPosition, position));
    const epsilonApprox = Math.sqrt(Math.max(1e-6, f(camR)));
    const g = redshiftFactor(rEmit, epsilonApprox, velocity, photonForward);
    return { sample, rEmit, rHat, phiHat, position, g };
  }

  /** HUD readout for an object: where you see it, the clock you see on it, and g. */
  apparentInfo(obj: ThrownObject, cameraPosition: Vec3, camT: number): ApparentInfo {
    const state = this.apparentState(obj, cameraPosition, camT);
    return { r: state.rEmit, tauSeen: state.sample.tau, g: state.g, visible: state.g > 0.02 };
  }

  computeRenderData(cameraPosition: Vec3, camT: number): ObjectRenderData {
    const data: ObjectRenderData = {
      count: 0,
      position: [],
      stretchAxis: [],
      stretchFactor: [],
      color: [],
      intensity: [],
      objectRadius: [],
      kind: [],
      up: [],
      side: [],
      shift: [],
    };
    const push = (
      state: ReturnType<ObjectsManager["apparentState"]>,
      obj: ThrownObject,
      kind: number,
      radius: number,
      intensityScale: number,
      ghost = false,
      color?: Vec3,
    ): void => {
      const visible = state.g > 0.02;
      // Tidal strength K/r³. Real bodies: r_t³, where r_t is the radius at which tides reach what
      // the body tolerates (the sun/star: its own gravity), so s = 2 at r_t. Ghost trail markers and
      // the tidal-preset buttons use the plain visual K.
      const bodyRt = obj.type === "sun" || obj.type === "star" ? this.sunTidalRadius : this.bodyTidalRadius[obj.type];
      const useBody = !ghost && this.tidalKOverride === null && bodyRt !== undefined;
      const isSun = !ghost && obj.type === "sun";
      const clipStreak = useBody || isSun;
      const effectiveK = useBody ? Math.pow(bodyRt as number, 3) : isSun ? Math.pow(this.sunTidalRadius, 3) : (this.tidalKOverride ?? this.tidalK);
      // The tumble runs on the clock you see, so it freezes with the image; tides lock it
      // feet-first as they grow.
      const basis = figureBasis(
        state.rHat,
        state.phiHat,
        Math.PI / 2 + obj.spinRate * state.sample.tau,
        tidalAlignment(effectiveK, state.rEmit),
      );
      let position = state.position;
      let stretch = 1 + effectiveK * Math.pow(1 / state.rEmit, 3);
      if (clipStreak) {
        // Keep the streak outside the horizon: its near end stops at r = 1 (the part already
        // swallowed is gone), so it runs from the horizon outward instead of through the hole.
        const sRaw = Math.min(MAX_STRETCH, stretch);
        const near = Math.max(state.rEmit - radius * sRaw, 1.0);
        const far = state.rEmit + radius * sRaw;
        position = scale(state.rHat, (near + far) / 2);
        stretch = Math.max(1, (far - near) / (2 * radius));
      }
      data.position.push(position);
      data.stretchAxis.push(state.rHat);
      data.stretchFactor.push(stretch);
      data.color.push(color ?? obj.color);
      const g4 = Math.pow(Math.max(state.g, 0), 4) * (ghost ? 1 : TYPE_GLOW[obj.type]);
      data.intensity.push(visible ? (ghost ? intensityScale * Math.min(1, Math.max(0.25, state.g * state.g)) : g4) : 0);
      data.objectRadius.push(radius);
      data.kind.push(kind);
      data.up.push(basis.up);
      data.side.push(basis.side);
      data.shift.push(state.g);
      data.count++;
    };

    for (const obj of this.objects) {
      if (data.count >= OBJECT_MAX) break;
      const kind = obj.type === "astronaut" ? KIND_ASTRONAUT : KIND_BLOB;
      push(this.apparentState(obj, cameraPosition, camT), obj, kind, obj.radius, 1);
    }

    // Trail of earlier delayed images of the last object: where you saw it FIGURE.trailSpacing,
    // 2× ... ago. Near the horizon these bunch up, making the freeze visible. Drawn as faint blobs
    // after all real objects (so object i stays at index i).
    const last = this.last;
    if (last && last.history.length > 1) {
      for (let k = 1; k <= FIGURE.trailLength && data.count < OBJECT_RENDER_SLOTS; k++) {
        const pastT = camT - k * FIGURE.trailSpacing;
        if (pastT <= 0) break;
        const state = this.apparentState(last, cameraPosition, pastT);
        if (state.sample.t <= 0) break;
        // Too close to the camera it would cover the view rather than mark a path.
        if (length(subtract(state.position, cameraPosition)) < 1) continue;
        // Visual aid (not a physical image): constant-ish brightness so the bunching is visible.
        push(state, last, KIND_GHOST, FIGURE.trailRadius, 0.9 * (1 - k / (FIGURE.trailLength + 1)), true, [0.55, 0.8, 1.0]);
      }
    }
    return data;
  }
}
