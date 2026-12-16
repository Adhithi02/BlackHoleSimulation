export const R_PLAY = 100;
export const R_MIN_FREECAM = 1.02;
export const R_ESCAPE = 200;
export const PRESETS = [10, 3, 1.5, 1.1] as const;

export const DISK = {
  rIn: 3,
  rOut: 15,
  inclinationDeg: 75,
  T0: 12000,
  spinSign: 1,
  /** Largest disk radius actually drawn (rs); real disks are far bigger (see BlackHolePreset.diskOuterRs). */
  renderMaxRs: 15, // drawn radius cap (the original disk size); a wider disk hides thrown objects from the start distance
} as const;

/**
 * Tidal disruption event feeding the disk [APPROX]. The real fallback time (months) is shown as a
 * time-lapse: t_min lasts `displayTminSim` sim time units (rs/c); fallback is capped at
 * `eddingtonCap` x Eddington; the extra flux fades into the quiet disk below `endBoost`.
 */
export const TDE = {
  displayTminSim: 20,
  eddingtonCap: 1,
  ringWidthFrac: 0.25,
  endBoost: 1e-3,
} as const;

export const QUALITY = {
  LOW: { renderScale: 0.5, maxSteps: 120, dPhi: 0.06 },
  MED: { renderScale: 0.75, maxSteps: 250, dPhi: 0.04 },
  HIGH: { renderScale: 1.0, maxSteps: 500, dPhi: 0.025 },
  PHOTO: { renderScale: 1.0, maxSteps: 2000, dPhi: 0.01, accumulate: true },
} as const;

/**
 * Real black holes. The renderer works in units of rs, where every Schwarzschild hole
 * looks identical; the mass sets the physical scale (km, seconds), tidal strength and
 * disk temperature (see src/physics/scale.ts).
 * eddingtonRatio drives the thin-disk temperature [APPROX]: Sgr A* and M87* really accrete
 * at ~1e-9 / ~1e-5 Eddington through hot, thick flows, so their value is an illustrative
 * "bright disk" choice; Cygnus X-1's is close to its observed state.
 */
export interface BlackHolePreset {
  id: string;
  name: string;
  massSolar: number;
  distanceLy: number;
  eddingtonRatio: number;
  /** Dimensionless spin a* of the hole. Literature values, uncertain; only the disk's pattern rotation uses it [APPROX]. */
  spin: number;
  /** Physical outer edge of the disk in rs [APPROX, order of magnitude] (AGN-like presets). */
  diskOuterRs?: number;
  /** Binary companion (Cygnus X-1): sets the outer disk through the Roche lobe. */
  companionMassSolar?: number;
  orbitalPeriodDays?: number;
  note: string;
}

export const BLACK_HOLES: readonly BlackHolePreset[] = [
  {
    id: "sgr-a",
    name: "Sagittarius A*",
    massSolar: 4.3e6,
    distanceLy: 26_700,
    eddingtonRatio: 0.1,
    spin: 0.9,
    diskOuterRs: 1e3,
    note: "Milky Way centre (GRAVITY / EHT 2022)",
  },
  {
    id: "m87",
    name: "M87*",
    massSolar: 6.5e9,
    distanceLy: 55e6,
    eddingtonRatio: 0.1,
    spin: 0.9,
    diskOuterRs: 1e4,
    note: "first imaged black hole (EHT 2019)",
  },
  {
    id: "cyg-x1",
    name: "Cygnus X-1",
    massSolar: 21.2,
    distanceLy: 7_240,
    eddingtonRatio: 0.02,
    spin: 0.998,
    companionMassSolar: 40.6,
    orbitalPeriodDays: 5.5998,
    note: "stellar-mass X-ray binary (Miller-Jones et al. 2021)",
  },
];

export const DEFAULT_BLACK_HOLE_ID = "sgr-a";

/**
 * Home beacon: a pulsing light at infinity in a fixed sky direction (no parallax). It blinks
 * at rateHz per unit of distant/coordinate time (rs/c), so a hovering ship sees it
 * speed up by 1/√(1 − 1/r). Colour is T·g and brightness ∝ g⁴ with g = sky blueshift.
 */
export const BEACON = {
  // "Home": roughly where you came from, ~33° off the outward +Z axis. From deep in the well
  // it sits well inside the shrunken sky window behind you.
  direction: [-0.45, 0.3, 0.84] as [number, number, number],
  rateHz: 0.5,
  temperatureK: 4000,
  angularRadius: 0.007, // rad, deliberately larger than a real point source [APPROX]
} as const;

/** Cap on how much faster the outside world runs while hovering (matches DTDTAU_CLAMP). */
export const TIME_WARP_MAX = 40;

/**
 * Your own body in See Yourself: a pilot figure of this half-height (rs), eye at the helmet.
 * Visual, not physical (a real person is ~1e-9 rs at Sgr A*). Was a 0.06 rs sphere; the band
 * of returning light is ~R/230 rad thick, so the figure is larger and the view can zoom.
 */
export const AVATAR_RADIUS = 0.15;

export const SELF_VIEW = {
  /** Orientation history for the delayed self-image: count × spacing (sim time, rs/c). */
  historySamples: 40, // must equal AVATAR_HISTORY in avatar.glsl
  historySpacing: 1.0, // 40 rs/c covers lap 2 (32.6 rs/c at r = 1.5)
  /** Helmet beacon blink period, in your proper time (rs/c). */
  blinkPeriod: 1.0,
  maxFlashes: 4, // must equal AVATAR_FLASHES in avatar.glsl
  /** Telescope zoom steps (U). The lap-1 band is ~1 px thick at 1×. */
  zoomLevels: [1, 8, 32, 128],
  /** Guided look-around (J): one full turn in this many real seconds. */
  lookAroundSeconds: 45,
  /** Radius slider range (rs). */
  rMin: 1.4,
  rMax: 2.0,
};
export const OBJECT_MAX = 16;

/**
 * Astronaut figure and delayed-image trail (Throw and Watch). Sizes are visual, not physical:
 * a real 2 m astronaut is ~3e-5 rs even for Cygnus X-1.
 */
export const FIGURE = {
  halfHeight: 0.2, // rs
  trailLength: 6, // ghost images of the last object
  trailSpacing: 1.5, // rs/c of distant time between ghosts
  trailRadius: 0.06,
  beepPeriod: 1, // object proper time (rs/c) between signal beeps
  beepHz: 660,
} as const;

/** Shader object slots: thrown objects plus the trail (must match MAX_OBJECTS in objects.glsl). */
export const OBJECT_RENDER_SLOTS = OBJECT_MAX + 6;
export const TIDAL_K = 2.0;
export const DTDTAU_CLAMP = 40;

export const SKY_PATH = "/sky";
export const FOV_DEG = 75;
export const MOUSE_SENSITIVITY = 0.002;
export const BASE_SPEED_RS = 2.0;
