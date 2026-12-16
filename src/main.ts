import "./style.css";
import * as THREE from "three";
import { Controls } from "./input/controls";
import { Renderer } from "./render/renderer";
import { ObserverController } from "./sim/observer";
import { ObjectsManager, type ObjectRenderData, type ObjectType } from "./sim/objects";
import { TdeTracker } from "./sim/tde";
import { circularizationRadius, pericenterRs } from "./physics/accretion";
import { FAST_FORWARD_MULTIPLIER, SimClock, outsideTimeRate, timeDilation } from "./sim/clock";
import { SignalAudio } from "./audio/signal";
import { AmbientAudio } from "./audio/ambient";
import { isSoundEnabled, setSoundEnabled, unlockAudio } from "./audio/context";
import type { ApparentInfo, ThrownObject } from "./sim/objects";
import { beaconFlashCount, observedBeaconRate } from "./sim/beacon";
import { ThrowControls } from "./ui/throwControls";
import { BriefingOverlay } from "./ui/briefing";
import { DiskControls } from "./ui/diskControls";
import { Hud } from "./ui/hud";
import { ClocksPanel } from "./ui/panels/clocks";
import { NavPanel } from "./ui/panels/nav";
import { PauseMenu } from "./ui/pauseMenu";
import { SingularityOverlay } from "./ui/singularityOverlay";
import { TidalEffect } from "./ui/tidalEffect";
import {
  configureScenarioHost,
  currentScenario,
  listScenarios,
  loadScenario,
  restartScenario,
} from "./scenarios";
import type { ScenarioDef, ObserverModeId } from "./scenarios/types";
import { AVATAR_RADIUS, BEACON, BLACK_HOLES, FIGURE, PRESETS, SELF_VIEW, TIME_WARP_MAX } from "./config";
import { AvatarHistory, LampFlashes, bodySideSeen, sampleAvatarHistory, type AvatarPose } from "./sim/selfView";
import { selfImageRay, type SelfImageRay } from "./physics/selfImage";
import { SelfViewPanel } from "./ui/selfViewPanel";
import { ObjectMarkers } from "./ui/objectMarkers";
import {
  accelerationSI,
  blackHoleOrDefault,
  blackHoleScale,
  formatDuration,
  formatG,
  tidalG,
  type BlackHoleScale,
} from "./physics/scale";

const canvas = document.querySelector<HTMLCanvasElement>("#app");
if (!canvas) throw new Error("Missing canvas");
const appCanvas = canvas;

const renderer = new Renderer(appCanvas);
renderer.resize();
const controls = new Controls(appCanvas, renderer.camera);
const hud = new Hud();
controls.setPointerLockFailureHandler((error) => {
  console.error("Pointer lock request failed", error);
  hud.setStatus("Mouse capture unavailable; click the view to retry.");
});
const clock = new SimClock();
const diskControls = new DiskControls(renderer.material);
const nav = new NavPanel(
  (sensitivity) => { controls.sensitivity = sensitivity; },
  controls.sensitivity,
);
const clocksPanel = new ClocksPanel((radius) => controls.teleport(radius));
const briefing = new BriefingOverlay();
const tidal = new TidalEffect(appCanvas);
const singularityOverlay = new SingularityOverlay();
let activeScenario: ScenarioDef = currentScenario();
let activeObserverMode: ObserverModeId = "HOVER";
/** Which "universe" you're in — incremented each time a white hole throws you into a new one. */
let universeIndex = 1;
/** True from ejection until R returns you to universe 1: the central body renders and behaves as
 * a white hole (radiant, permanently repelling) instead of a black one. See ejectThroughWhiteHole
 * / returnToHomeUniverse. */
let whiteHoleMode = false;
/** The black hole this scenario starts you at — what "universe 1" and R return you to. Set once
 * bhScale exists (below) and refreshed on every scenario load. */
let homeBlackHoleId = "";
let allowedModes: ObserverModeId[] = ["FREECAM", "HOVER"];
let activeFeatures = activeScenario.features;
let properTime = 0;
let menuRestoreSpeed = 1;
let initialBriefing = true;
let briefingRestoreSpeed = 1;
const objects = new ObjectsManager();
const tde = new TdeTracker();
const objectTypes: ObjectType[] = ["astronaut", "rock", "star", "probe", "sun"];
let activeObjectType: ObjectType = "astronaut";
const signal = new SignalAudio();
const ambient = new AmbientAudio();
const pipLabel = document.createElement("div");
pipLabel.className = "pip-label";
pipLabel.hidden = true;
document.body.appendChild(pipLabel);
let beepObjectId = -1;
let beepTick = 0;
let rideAlong = false;
let charging = false;
let chargeStart = 0;
let lastShipVelocity: [number, number, number] = [0, 0, 0];
const objectMarkers = new ObjectMarkers();
let lastRenderData: ObjectRenderData | null = null;
const throwControls = new ThrowControls((k) => { objects.tidalKOverride = k ?? null; });

// Selected real black hole: sets physical units, tidal K and disk temperature.
// Priority: scenario params.blackHole > #bh= in the URL > DEFAULT_BLACK_HOLE_ID.
const initialHash = new URLSearchParams(location.hash.slice(1));
let bhScale: BlackHoleScale = blackHoleScale(blackHoleOrDefault(initialHash.get("bh")));
homeBlackHoleId = bhScale.preset.id;

function updateUrl(): void {
  history.replaceState(
    null,
    "",
    `${location.pathname}${location.search}#scenario=${encodeURIComponent(activeScenario.id)}&bh=${bhScale.preset.id}`,
  );
}

function selectBlackHole(id: string, announce = true): void {
  bhScale = blackHoleScale(blackHoleOrDefault(id));
  renderer.setDiskProfile({ T0: bhScale.diskT0, rOut: bhScale.diskROutRender, spin: bhScale.spin });
  tde.configure({ peakOverQuiet: bhScale.tdePeakOverQuiet, capOverQuiet: bhScale.tdeCapOverQuiet });
  renderer.setTde({ boost: 0, rc: 6, impactDir: [1, 0, 0] });
  objects.tidalK = bhScale.tidalK;
  objects.tidalKOverride = activeScenario.params?.tidalK ?? null;
  objects.setHole(bhScale.preset.massSolar);
  hud.setBlackHole(bhScale);
  if (announce) hud.setStatus(`${bhScale.preset.name}: disk ${Math.round(bhScale.diskT0).toLocaleString("en-US")} K`);
  updateUrl();
}
let observer = new ObserverController([0, 0, 10]);

function cameraPositionTuple(): [number, number, number] {
  return [renderer.camera.position.x, renderer.camera.position.y, renderer.camera.position.z];
}

function forwardTuple(): [number, number, number] {
  return [controls.forward.x, controls.forward.y, controls.forward.z];
}

function setObserverMode(mode: ObserverModeId): void {
  if (!allowedModes.includes(mode)) {
    hud.setStatus(`${mode} is not available in this experience`);
    return;
  }
  const insideHorizon = observer.insideHorizon;
  if (insideHorizon && (mode === "FREECAM" || mode === "HOVER")) {
    hud.setStatus("no way out");
    return;
  }
  if (mode === "FREEFALL") {
    observer.enterFreefall(cameraPositionTuple(), forwardTuple());
    controls.setThrustEnabled(false);
    activeObserverMode = mode;
    hud.setStatus("");
  } else if (mode === "ORBIT") {
    const warning = observer.enterOrbit(cameraPositionTuple(), forwardTuple());
    if (warning === null && renderer.camera.position.length() < 1.5) {
      hud.setStatus("no circular orbit exists below r=1.5");
      return;
    }
    controls.setThrustEnabled(false);
    activeObserverMode = mode;
    hud.setStatus(warning ?? "");
  } else {
    controls.setThrustEnabled(true);
    activeObserverMode = mode;
    hud.setStatus("");
  }
}

/**
 * Crossing into the horizon isn't a mode switch the player chooses — it's forced by physics the
 * instant FREECAM/HOVER hits its wall, regardless of what this scenario's allowedModes says.
 */
function pullIntoHole(): void {
  observer.enterFreefall(cameraPositionTuple(), forwardTuple());
  controls.setThrustEnabled(false);
  activeObserverMode = "FREEFALL";
  hud.setStatus("pulled in — there is no way back out");
}

document.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  if (event.code === "KeyZ") setObserverMode("FREECAM");
  else if (event.code === "KeyX") setObserverMode("FREEFALL");
  else if (event.code === "KeyC") setObserverMode("ORBIT");
  else if (event.code === "KeyG") setObserverMode("HOVER");
  else if (event.code === "KeyM") {
    const index = BLACK_HOLES.findIndex((bh) => bh.id === bhScale.preset.id);
    selectBlackHole(BLACK_HOLES[(index + 1) % BLACK_HOLES.length].id);
  }
  else if (event.code === "KeyR" && whiteHoleMode) returnToHomeUniverse();
  else if (event.code === "KeyT" && activeFeatures.objects) {
    activeObjectType = objectTypes[(objectTypes.indexOf(activeObjectType) + 1) % objectTypes.length];
    throwControls.setType(activeObjectType);
  } else if (event.code === "KeyL") {
    setSoundEnabled(!isSoundEnabled());
    unlockAudio();
    ambient.start();
    throwControls.setSound(isSoundEnabled());
    hud.setStatus(`sound ${isSoundEnabled() ? "on" : "off"} (L)`);
  } else if (event.code === "KeyO" && activeFeatures.objects) {
    rideAlong = objects.last !== null && !rideAlong;
    throwControls.setRideAlong(rideAlong);
  }
});

// ---- Photon-sphere self-view (See Yourself) -------------------------------------------------
const selfHistory = new AvatarHistory(SELF_VIEW.historySamples, SELF_VIEW.historySpacing);
const lampFlashes = new LampFlashes(SELF_VIEW.maxFlashes);
const selfView = {
  zoomIndex: 0,
  lookAround: false,
  lookAroundTurned: 0,
  lapTint: false,
  cacheR: NaN,
  laps: [] as SelfImageRay[],
};
const selfViewPanel = new SelfViewPanel((r) => {
  controls.setRadius(r);
});

function resetSelfView(enabled: boolean): void {
  selfHistory.reset();
  lampFlashes.reset();
  selfView.zoomIndex = 0;
  selfView.lookAround = false;
  selfView.lapTint = false;
  selfView.cacheR = NaN;
  renderer.setZoom(1);
  controls.lookScale = 1;
  selfViewPanel.setEnabled(enabled);
}

function currentPose(): AvatarPose {
  return { forward: forwardTuple(), up: [controls.up.x, controls.up.y, controls.up.z] };
}

/** Lap 1 and 2 self-image rays at the current radius (cached; ~5 ms per solve). */
function selfImageLaps(r: number): SelfImageRay[] {
  if (!(Math.abs(r - selfView.cacheR) < 0.002)) {
    selfView.cacheR = r;
    selfView.laps = [1, 2].map((lap) => selfImageRay(r, lap)).filter((x): x is SelfImageRay => x !== null);
  }
  return selfView.laps;
}

document.addEventListener("keydown", (event) => {
  if (event.repeat || !activeFeatures.selfView || briefing.isVisible || pauseMenu.isVisible) return;
  if (event.code === "KeyP") {
    lampFlashes.flash(clock.simTime);
    hud.setStatus("lamp flashed — watch the band for it to come back around");
  } else if (event.code === "KeyU") {
    selfView.zoomIndex = (selfView.zoomIndex + 1) % SELF_VIEW.zoomLevels.length;
    const zoom = SELF_VIEW.zoomLevels[selfView.zoomIndex];
    renderer.setZoom(zoom);
    controls.lookScale = 1 / zoom;
    hud.setStatus(`telescope ${zoom}×`);
  } else if (event.code === "KeyJ") {
    selfView.lookAround = !selfView.lookAround;
    selfView.lookAroundTurned = 0;
    hud.setStatus(selfView.lookAround ? "guided turn: one slow full circle along the horizon" : "guided turn off");
  } else if (event.code === "KeyI") {
    selfView.lapTint = !selfView.lapTint;
    hud.setStatus(selfView.lapTint ? "images labelled: lap 1 gold, lap 2 cyan, lap 3+ magenta" : "image labels off");
  }
});

function formatWait(simUnits: number, speed: number): string {
  if (speed <= 0) return "paused";
  return `${(simUnits / speed).toFixed(1)} s`;
}

function updateSelfView(simTime: number, speed: number, dt: number, uiTick: boolean): void {
  const pose = currentPose();
  selfHistory.record(simTime, pose);
  const r = renderer.camera.position.length();
  const sqrtF = Math.sqrt(Math.max(0, 1 - 1 / r));
  renderer.setSelfView(pose, selfHistory.data(simTime), properTime, lampFlashes.properAgo(simTime, sqrtF), selfView.lapTint);

  if (selfView.lookAround) {
    const step = (2 * Math.PI * dt) / SELF_VIEW.lookAroundSeconds;
    controls.yawAboutRadial(-step);
    selfView.lookAroundTurned += step;
    if (selfView.lookAroundTurned >= 2 * Math.PI) {
      selfView.lookAround = false;
      hud.setStatus("guided turn complete");
    }
  }

  // Band marker: where the lap-1 band crosses the screen (vertical angle vs the view centre).
  const laps = selfImageLaps(r);
  // One enlarged portrait (lap 1, the first image of you) by default; lap 2 joins it only while
  // the lap labels (I) are on, so you don't always see two bodies.
  renderer.setAvatarImages(selfView.lapTint ? laps : laps.slice(0, 1));
  const radial = renderer.camera.position.clone().normalize();
  const viewElevation = Math.asin(THREE.MathUtils.clamp(controls.forward.dot(radial), -1, 1));
  const lap1 = laps[0];
  if (lap1) {
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(renderer.camera.fov / 2));
    const offset = Math.tan(lap1.elevation - viewElevation) / tanHalf; // −1..1 = screen bottom..top
    selfViewPanel.setBandMarker(Math.abs(lap1.elevation - viewElevation) < 1.4 ? window.innerHeight * (0.5 - 0.5 * offset) : null);
  } else {
    selfViewPanel.setBandMarker(null);
  }
  if (!uiTick) return;

  selfViewPanel.setRadius(r);
  const unit = bhScale.timeUnitSeconds;
  const deg = (x: number): string => `${x >= 0 ? "+" : ""}${THREE.MathUtils.radToDeg(x).toFixed(2)}°`;
  const lines: string[] = [];
  if (!lap1) {
    lines.push("no returning light here");
  } else {
    const where = Math.abs(lap1.elevation) < 1e-4 ? "exactly on the horizon"
      : lap1.elevation > 0 ? "above the horizon (shadow covers more than half the sky)"
      : "below the horizon";
    lines.push(`lap-1 band ${deg(lap1.elevation)} — ${where}`);
    const pxPerRad = window.innerHeight / (2 * Math.tan(THREE.MathUtils.degToRad(renderer.camera.fov / 2)));
    // Eye to boots is 1.7 figure radii; the band shows that height compressed by the slope.
    const thickPx = lap1.halfThickness(1.7 * AVATAR_RADIUS) * pxPerRad;
    lines.push(`band ${deg(lap1.elevation - viewElevation).replace("+", "")} from view centre · your body spans ${thickPx.toFixed(1)} px (U zoom ${SELF_VIEW.zoomLevels[selfView.zoomIndex]}×)`);
    for (const lap of laps) {
      lines.push(`lap ${lap.lap}: light delay ${lap.coordinateDelay.toFixed(2)} rs/c far away = ${lap.properDelay.toFixed(2)} on your clock (${formatDuration(lap.properDelay * unit)})`);
    }
    const delayed = sampleAvatarHistory(selfHistory.data(simTime), pose, lap1.coordinateDelay);
    const side = bodySideSeen(forwardTuple(), [radial.x, radial.y, radial.z], delayed);
    lines.push(`looking this way you see your ${side.toUpperCase()}, as you were ${lap1.properDelay.toFixed(1)} rs/c ago`);
    if (laps[1]) lines.push(`lap 2 is ${(lap1.halfThickness(1) / Math.max(laps[1].halfThickness(1), 1e-30)).toFixed(0)}× thinner (e^2π) — too thin to resolve`);
    const flash = lampFlashes.latest;
    if (flash !== null) {
      const parts = laps.map((lap) => {
        const remaining = flash + lap.coordinateDelay - simTime;
        if (remaining > 0) return `lap ${lap.lap} in ${formatWait(remaining, speed)}`;
        if (remaining > -1.5) return `lap ${lap.lap} ARRIVING NOW`;
        return `lap ${lap.lap} seen`;
      });
      lines.push(`lamp flash: ${parts.join(" · ")}`);
    }
    if (selfView.lookAround) lines.push(`guided turn ${THREE.MathUtils.radToDeg(selfView.lookAroundTurned).toFixed(0)}° / 360°`);
  }
  selfViewPanel.setReadout(lines);
}

appCanvas.addEventListener("mousedown", (event) => {
  if (event.button !== 0 || !activeFeatures.objects || document.pointerLockElement !== appCanvas) return;
  charging = true;
  chargeStart = performance.now();
  unlockAudio();
});

document.addEventListener("mouseup", (event) => {
  if (event.button !== 0 || !charging) return;
  charging = false;
  const chargeSeconds = (performance.now() - chargeStart) / 1000;
  const throwSpeed = Math.min(0.9, chargeSeconds / 1.5);
  // Release from just ahead of the ship so the camera is not inside the (oversized) figure.
  const forward = forwardTuple();
  const camera = cameraPositionTuple();
  const releaseOffset = Math.max(FIGURE.halfHeight, objects.radiusFor(activeObjectType)) * 1.6;
  const releasePoint: [number, number, number] = [
    camera[0] + forward[0] * releaseOffset,
    camera[1] + forward[1] * releaseOffset,
    camera[2] + forward[2] * releaseOffset,
  ];
  const safeRelease = Math.hypot(...releasePoint) >= Math.min(1.05, Math.hypot(...camera)) ? releasePoint : camera;
  objects.spawn(safeRelease, forward, lastShipVelocity, throwSpeed, activeObjectType);
  throwControls.setCharge(0);
});

/**
 * Readout and "last signal" beeps for the most recently thrown object. The clock you SEE is
 * the object's proper time on its delayed image (it freezes at the horizon); its OWN clock
 * keeps running. Beeps are emitted once per FIGURE.beepPeriod of its own time and heard when
 * the seen clock ticks over, at pitch ∝ g.
 */
function updateLastObjectSignal(last: ThrownObject | null, simTime: number, running: boolean, uiTick: boolean): void {
  if (!last) {
    if (uiTick) throwControls.setReadout([]);
    return;
  }
  const info = objects.apparentInfo(last, cameraPositionTuple(), simTime);
  if (uiTick) writeObjectReadout(last, info);

  const tickNow = Math.floor(info.tauSeen / FIGURE.beepPeriod);
  if (last.id !== beepObjectId) {
    beepObjectId = last.id;
    beepTick = tickNow;
    if (info.visible) signal.beep(FIGURE.beepHz * info.g, 1);
  } else if (tickNow > beepTick) {
    beepTick = tickNow;
    if (running && info.visible) {
      signal.beep(FIGURE.beepHz * Math.min(3, info.g), Math.min(1, info.g * info.g + 0.05));
    }
  }
}

function writeObjectReadout(last: ThrownObject, info: ApparentInfo): void {
  const unit = bhScale.timeUnitSeconds;
  const mass = bhScale.preset.massSolar;
  const ownClock = last.crossedHorizon
    ? `${formatDuration(last.tau * unit)} (inside the horizon)`
    : formatDuration(last.tau * unit);
  const seen = info.visible
    ? `seen at r ${info.r.toFixed(3)} rs · g ${info.g.toFixed(3)}`
    : `image faded at r ${info.r.toFixed(3)} rs (g < 0.02)`;
  throwControls.setReadout([
    `LAST ${last.type.toUpperCase()}`,
    `clock you see  ${formatDuration(info.tauSeen * unit)}`,
    `its own clock  ${ownClock}`,
    seen,
    `head-to-foot tide (2 m) ${formatG(tidalG(Math.max(last.r, 0.02), mass))}`,
  ]);
}

/**
 * The white hole on the other side of the singularity (see singularityOverlay.ts for the caveat
 * that this is speculative, not a simulated prediction): a fresh universe, not the one you left —
 * a different black hole, a vantage point you didn't choose, and no route back to universe
 * `universeIndex - 1` except by choosing to give up on this universe entirely (R, see below).
 * You spawn right at it — close enough that it fills the view — and watch yourself get thrown
 * clear by the repulsion in real time, rather than being told it already happened and dropped
 * somewhere safe. Free to fly, stop and watch once you're out of its reach, but it never lets
 * you back in, ever, in this universe.
 */
const WHITE_HOLE_SPAWN_RADIUS = 1.25;

function ejectThroughWhiteHole(): void {
  universeIndex++;
  const alternatives = BLACK_HOLES.filter((bh) => bh.id !== bhScale.preset.id);
  const next = alternatives[Math.floor(Math.random() * alternatives.length)] ?? BLACK_HOLES[0];
  selectBlackHole(next.id, false);
  observer = new ObserverController([0, 0, WHITE_HOLE_SPAWN_RADIUS]);
  controls.setThrustEnabled(true);
  // Literally white — every photon that would have fallen in instead comes back out — and
  // permanently repelling: the opposite of a black hole, for as long as you stay in this universe.
  // Set before teleport/kick so the very first rendered frame already shows it this way.
  whiteHoleMode = true;
  renderer.setWhiteHole(true);
  controls.repelHorizon = true;
  controls.teleport(WHITE_HOLE_SPAWN_RADIUS);
  controls.kick(renderer.camera.position.clone().normalize().multiplyScalar(1.0));
  activeObserverMode = "FREECAM";
  controls.setInputEnabled(true);
  controls.requestPointerLock();
  hud.setStatus(`universe ${universeIndex} — thrown clear of a white hole at ${bhScale.preset.name} — it will never let you back in (R: give up, return to universe 1)`);
}

/** R, while a white hole is holding you off: give up on every universe you've reached since
 * universe 1 and go back to where you started — the only way "back" this engine offers. */
function returnToHomeUniverse(): void {
  universeIndex = 1;
  whiteHoleMode = false;
  renderer.setWhiteHole(false);
  controls.repelHorizon = false;
  selectBlackHole(homeBlackHoleId, false);
  observer = new ObserverController([0, 0, PRESETS[0]]);
  controls.setThrustEnabled(true);
  controls.teleport(PRESETS[0]);
  activeObserverMode = "HOVER";
  controls.setInputEnabled(true);
  controls.requestPointerLock();
  hud.setStatus(`back in universe 1 — ${bhScale.preset.name}`);
}

function startExperience(): void {
  briefing.hide();
  if (initialBriefing) {
    clock.reset(activeScenario.start.simSpeed, activeScenario.start.paused);
    properTime = 0;
    initialBriefing = false;
  } else {
    clock.restoreSpeed(briefingRestoreSpeed);
  }
  clock.setKeyboardEnabled(true);
  controls.setInputEnabled(true);
  controls.requestPointerLock();
  // Immersion: sound and fullscreen need a user gesture, which this click is.
  unlockAudio();
  ambient.start();
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    void document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
  }
}

const pauseMenu = new PauseMenu({
  resume: () => {
    pauseMenu.hide();
    clock.restoreSpeed(menuRestoreSpeed);
    if (briefing.isVisible) {
      clock.setKeyboardEnabled(false);
      controls.setInputEnabled(false);
    } else {
      clock.setKeyboardEnabled(true);
      controls.setInputEnabled(true);
      controls.requestPointerLock();
    }
  },
  restart: () => {
    restartScenario();
  },
  switchScenario: (id) => {
    loadScenario(id);
  },
  selectBlackHole: (id) => selectBlackHole(id, false),
});

configureScenarioHost({
  applyScenario(scenario): void {
    whiteHoleMode = false;
    renderer.setWhiteHole(false);
    controls.repelHorizon = false;
    universeIndex = 1;
    activeScenario = scenario;
    activeObserverMode = scenario.start.observerMode;
    allowedModes = [...scenario.allowedModes];
    activeFeatures = {
      ...scenario.features,
      panels: [...scenario.features.panels],
    };
    objects.objects.splice(0);
    if (scenario.params?.blackHole) bhScale = blackHoleScale(blackHoleOrDefault(scenario.params.blackHole));
    selectBlackHole(bhScale.preset.id, false);
    homeBlackHoleId = bhScale.preset.id;
    rideAlong = false;
    throwControls.setEnabled(scenario.features.objects);
    throwControls.setRideAlong(false);
    activeObjectType = scenario.params?.defaultObjectType ?? "astronaut";
    throwControls.setType(activeObjectType);
    throwControls.setReadout([]);
    beepObjectId = -1;
    properTime = 0;
    initialBriefing = true;
    controls.resetScenario(scenario.start.r, scenario.start.viewTowardHole);
    if (scenario.start.levelView) controls.placeLevel(scenario.start.r);
    resetSelfView(scenario.features.selfView ?? false);
    controls.setThrustEnabled(scenario.start.observerMode === "FREECAM" || scenario.start.observerMode === "HOVER");
    controls.setInputEnabled(false);
    observer = new ObserverController(cameraPositionTuple());
    if (scenario.start.observerMode === "FREEFALL") {
      observer.enterFreefall(cameraPositionTuple(), forwardTuple());
    } else if (scenario.start.observerMode === "ORBIT") {
      observer.enterOrbit(cameraPositionTuple(), forwardTuple());
    }
    singularityOverlay.hide();
    clock.reset(scenario.start.simSpeed, true);
    clock.setKeyboardEnabled(false);
    renderer.applyScenarioFeatures(scenario);
    diskControls.setScenario(scenario.features.disk, scenario.params);
    nav.resetScenario(scenario.features.panels.includes("nav"));
    clocksPanel.resetScenario(scenario.features.panels.includes("clocks"));
    hud.resetScenario(scenario.features.hud);
    pauseMenu.hide();
    briefing.show(scenario, startExperience);
    updateUrl();
  },
});

hud.setOnHelp(() => {
  briefingRestoreSpeed = clock.pause();
  clock.setKeyboardEnabled(false);
  controls.setInputEnabled(false);
  briefing.show(activeScenario, startExperience);
});

hud.setOnFastForward(() => {
  clock.toggleFastForward();
  hud.setFastForward(clock.fastForward);
  hud.setStatus(clock.fastForward ? `fast-forward ×${FAST_FORWARD_MULTIPLIER}` : "fast-forward off");
});

function openPauseMenu(): void {
  if (pauseMenu.isVisible) return;
  menuRestoreSpeed = clock.pause();
  clock.setKeyboardEnabled(false);
  controls.setInputEnabled(false);
  if (document.pointerLockElement) document.exitPointerLock();
  pauseMenu.show(listScenarios(), activeScenario.title, bhScale.preset.name);
}

document.addEventListener("keydown", (event) => {
  if (event.code !== "Escape" || event.repeat) return;
  event.preventDefault();
  openPauseMenu();
});

// In fullscreen the browser consumes Esc to leave fullscreen, so the keydown above never
// arrives: treat leaving fullscreen during an experience as "open the pause menu".
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && !briefing.isVisible && !singularityOverlay.isActive) openPauseMenu();
});

// While flying (mouse captured) the panels fade back so the view dominates; they return
// to full opacity when the mouse is free (menus, sliders).
document.addEventListener("pointerlockchange", () => {
  document.body.classList.toggle("flying", document.pointerLockElement === appCanvas);
});

const scenarioFromHash = initialHash.get("scenario") ?? "sandbox";
loadScenario(scenarioFromHash);

// Dev-only handle for scripted checks (headless profiling, screenshots); stripped from builds.
if (import.meta.env.DEV) {
  (window as unknown as { __bhsim: unknown }).__bhsim = { renderer, objects, clock, controls };
}

let previous = performance.now();
let fpsSmoothed = 60;

// Dynamic resolution: lower the internal render scale when frames are slow, raise it when
// there is headroom. Hysteresis (drop below ~50 fps, rise only after two windows above ~57 fps)
// keeps it from oscillating on 60 Hz displays.
const dynamicResolution = { time: 0, frames: 0, goodWindows: 0 };
function adaptResolution(rawDt: number): void {
  if (rawDt > 2) return; // tab was hidden: not representative
  dynamicResolution.time += Math.min(rawDt, 0.25); // slow frames must count, but capped
  if (rawDt > 0.1) dynamicResolution.time = Math.max(dynamicResolution.time, 0.5); // react at once
  dynamicResolution.frames++;
  if (dynamicResolution.time < 0.5) return;
  const average = dynamicResolution.time / dynamicResolution.frames;
  dynamicResolution.time = 0;
  dynamicResolution.frames = 0;
  if (average > 1 / 50) {
    dynamicResolution.goodWindows = 0;
    renderer.setRenderScale(renderer.renderScale * (average > 1 / 30 ? 0.75 : 0.88));
  } else if (average < 1 / 57 && renderer.renderScale < 1) {
    dynamicResolution.goodWindows++;
    if (dynamicResolution.goodWindows >= 2) {
      dynamicResolution.goodWindows = 0;
      renderer.setRenderScale(renderer.renderScale * 1.08);
    }
  } else {
    dynamicResolution.goodWindows = 0;
  }
}

// Text panels are refreshed at ~10 Hz: rewriting DOM text every frame forces style/layout work
// that competes with rendering, and numbers changing 60×/s are unreadable anyway.
let lastUiUpdate = 0;

function frame(now: number): void {
  const rawDt = (now - previous) / 1000;
  const dt = Math.min(0.05, rawDt);
  previous = now;
  adaptResolution(rawDt);
  const uiTick = now - lastUiUpdate >= 100;
  if (uiTick) lastUiUpdate = now;

  const geodesicMode = activeObserverMode === "FREEFALL" || activeObserverMode === "ORBIT";
  let distance: number;
  let dilation: number;
  let velocity: THREE.Vector3 = new THREE.Vector3();
  let insideHorizon = false;
  let frameExtra: string[] = [];

  // Time warp (static observers only): a real second is a second of ship proper time, so
  // distant time — disk, objects, beacon, twinkle — advances dt/dτ = 1/√(1 − 1/r) faster.
  const outsideRate = outsideTimeRate(
    renderer.camera.position.length(),
    (activeFeatures.timeWarp ?? false) && !geodesicMode,
    TIME_WARP_MAX,
  );
  const tick = clock.update(dt, outsideRate);

  if (geodesicMode) {
    const obsFrame = observer.step(tick.simDelta);
    controls.setPosition(obsFrame.position);
    distance = renderer.camera.position.length();
    dilation = Math.max(1e-6, 1 / Math.max(obsFrame.dtDtauNow, 1e-6));
    velocity = new THREE.Vector3(...obsFrame.velocity);
    insideHorizon = obsFrame.insideHorizon;
    properTime = obsFrame.properTime;
    renderer.setObserverState(velocity, insideHorizon, obsFrame.killingE, obsFrame.rDot);
    frameExtra.push(`MODE ${activeObserverMode}${obsFrame.crossedHorizon ? " · horizon crossed" : ""}`);
    if (insideHorizon) frameExtra.push("no way out");
    else if (obsFrame.warning) frameExtra.push(obsFrame.warning);
    frameExtra.push(`τ→singularity ≈ ${formatDuration(obsFrame.properTimeRemaining * bhScale.timeUnitSeconds)} [approx]`);
    if (obsFrame.singularityReached && !singularityOverlay.isActive) {
      singularityOverlay.show(ejectThroughWhiteHole);
      controls.setInputEnabled(false);
      if (document.pointerLockElement) document.exitPointerLock();
    }
  } else {
    controls.update(dt);
    // No static or freely-flying observer can exist at or inside the horizon: reaching the wall
    // FREECAM/HOVER are clamped to means there is nothing left to do but fall in, in every
    // scenario, whether or not it normally offers FREEFALL — this is not a choice, it's physics.
    // Exception: a white hole repels instead (see ejectThroughWhiteHole/Controls.repelHorizon).
    if (controls.atHorizon && !whiteHoleMode) pullIntoHole();
    distance = renderer.camera.position.length();
    dilation = timeDilation(distance);
    properTime += tick.simDelta * dilation;
    renderer.setObserverState(new THREE.Vector3(), false, 1, 0);
    if (activeObserverMode === "HOVER") {
      const g = 1 / (2 * distance * distance * Math.max(dilation, 1e-6));
      const gEarth = accelerationSI(g, bhScale.preset.massSolar) / 9.80665;
      frameExtra.push(`MODE HOVER · thrust to hover ${formatG(gEarth)}`);
    } else {
      frameExtra.push("MODE FREECAM");
    }
  }

  lastShipVelocity = [velocity.x, velocity.y, velocity.z];

  if (activeFeatures.objects) {
    objects.step(tick.simDelta);
    for (const event of objects.drainDisruptions()) {
      // Debris keeps the sun's angular momentum: it circularises at r_c unless it plunges.
      const rc = circularizationRadius(event.L);
      const peri = pericenterRs(event.E, event.L, event.r);
      if (rc === null || peri === null) {
        hud.setStatus("sun torn apart, but debris swallowed directly (too little angular momentum): no flare. Throw it sideways.");
      } else {
        tde.start(tick.simTime, rc, event.direction);
        hud.setStatus(`sun torn apart: debris circularises at ${rc.toFixed(1)} rs and feeds the disk`);
      }
    }
    {
      const flare = tde.uniforms(tick.simTime);
      renderer.setTde(flare);
      const tdeLine = tde.describe(tick.simTime);
      if (tdeLine) frameExtra.push(tdeLine);
    }
    lastRenderData = objects.computeRenderData(cameraPositionTuple(), tick.simTime);
    renderer.setObjects(lastRenderData);
    if (charging) {
      throwControls.setCharge(Math.min(1, (performance.now() - chargeStart) / 1000 / 1.5));
    }
    updateLastObjectSignal(objects.last, tick.simTime, tick.simDelta > 0, uiTick);
  } else {
    lastRenderData = null;
    renderer.setObjects({
      count: 0, position: [], stretchAxis: [], stretchFactor: [], color: [], intensity: [], objectRadius: [],
      kind: [], up: [], side: [], shift: [],
    });
  }

  if (activeFeatures.selfView) updateSelfView(tick.simTime, tick.speed, dt, uiTick);
  renderer.render(tick.simTime);
  objectMarkers.update(lastRenderData ?? { count: 0 } as ObjectRenderData, objects.objects, renderer.camera, lastRenderData !== null);

  if (rideAlong && objects.last) {
    const ride = objects.rideAlongFrame(objects.last);
    const velLen = Math.hypot(ride.velocity[0], ride.velocity[1], ride.velocity[2]);
    const forward = velLen > 1e-4 ? ride.velocity : ride.position;
    renderer.renderPIP(
      new THREE.Vector3(...ride.position),
      new THREE.Vector3(...forward).normalize(),
      new THREE.Vector3(...ride.velocity),
      ride.insideHorizon,
      ride.killingE,
      ride.rDot,
      objects.objects.length - 1, // render index of the last object: don't draw the one we ride
    );
    // Label above the PIP (same geometry as Renderer.renderPIP): the rider's own clock never stops.
    const last = objects.last;
    const pipHeight = Math.floor(window.innerWidth * 0.22) * (window.innerHeight / window.innerWidth);
    pipLabel.style.bottom = `${Math.round(16 + pipHeight + 4)}px`;
    if (uiTick) pipLabel.textContent =
      `RIDE-ALONG · its clock ${formatDuration(last.tau * bhScale.timeUnitSeconds)} · r ${last.r.toFixed(3)} rs` +
      (last.crossedHorizon ? " · inside the horizon" : "");
    pipLabel.hidden = false;
  } else {
    pipLabel.hidden = true;
  }

  fpsSmoothed = fpsSmoothed * 0.9 + (1 / Math.max(dt, 1e-4)) * 0.1;
  if (!insideHorizon) frameExtra.push(`tidal stretch (2 m body) ${formatG(tidalG(distance, bhScale.preset.massSolar))}`);
  if (activeFeatures.timeWarp) {
    frameExtra.push(`outside world ×${outsideRate.toFixed(2)} (time warp)`);
  }
  if (renderer.renderScale < 0.99) frameExtra.push(`resolution ${Math.round(renderer.renderScale * 100)}% (auto)`);
  if (uiTick) {
    hud.update(fpsSmoothed, distance, controls.speed, controls.leaving, tick.speed, tick.simTime, properTime, dilation, frameExtra);
    clocksPanel.update(tick.simTime, properTime, dilation, distance, bhScale.timeUnitSeconds, {
      timeWarp: activeFeatures.timeWarp ?? false,
      outsideRate,
      beacon: activeFeatures.beacon ?? false,
      beaconHz: observedBeaconRate(outsideRate),
      beaconFlashes: beaconFlashCount(tick.simTime),
    });
  }
  tidal.update(distance, dt, activeScenario.params?.tidalK ?? bhScale.tidalK);
  ambient.update(distance, geodesicMode ? 0 : controls.speed, insideHorizon ? 0 : dilation);
  nav.update({
    position: cameraPositionTuple(),
    basis: {
      right: [controls.right.x, controls.right.y, controls.right.z],
      up: [controls.up.x, controls.up.y, controls.up.z],
      forward: [controls.forward.x, controls.forward.y, controls.forward.z],
    },
    verticalFovDeg: renderer.camera.fov,
    aspect: renderer.camera.aspect,
    velocity: [velocity.x, velocity.y, velocity.z],
    mode: activeObserverMode,
    insideHorizon,
    objects: activeFeatures.objects ? objects.trueStates().filter((s) => s.alive).map((s) => s.position) : [],
    beacon: activeFeatures.beacon ? [...BEACON.direction] : undefined,
  });
  requestAnimationFrame(frame);
}

window.addEventListener("resize", () => renderer.resize());
requestAnimationFrame(frame);
