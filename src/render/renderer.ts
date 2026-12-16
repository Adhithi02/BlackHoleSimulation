import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import skyVertex from "./shaders/sky.vert?raw";
import skyFragment from "./shaders/sky.glsl?raw";
import rayInit from "./shaders/ray_init.glsl?raw";
import integrate from "./shaders/integrate.glsl?raw";
import avatar from "./shaders/avatar.glsl?raw";
import objects from "./shaders/objects.glsl?raw";
import { AVATAR_RADIUS, BEACON, DISK, FOV_DEG, OBJECT_RENDER_SLOTS, QUALITY, R_ESCAPE, SELF_VIEW, SKY_PATH } from "../config";
import type { AvatarHistoryData, AvatarPose } from "../sim/selfView";
import type { SelfImageRay } from "../physics/selfImage";
import { diskAxis } from "../physics/redshift";
import { beaconPulse } from "../sim/beacon";
import type { ScenarioDef } from "../scenarios/types";
import type { ObjectRenderData } from "../sim/objects";

export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.01, 1);
  readonly quad: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
  readonly composer: EffectComposer;
  debugMode = 0;
  skyGridEnabled = false;
  private sky: THREE.CubeTexture | null = null;

  constructor(canvas: HTMLCanvasElement) {
    // high-performance: ask for the discrete GPU on dual-GPU laptops. No MSAA on the renderer
    // itself: the image goes through the composer's render targets (which now carry their own
    // MSAA, below), so default-framebuffer antialiasing would only cost bandwidth.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    // Pixel ratio 1 on a HiDPI/scaled display (125%/150% Windows scaling is common) renders at a
    // visibly lower resolution than the screen and gets upscaled, reading as soft/pixelated. Cap
    // at 1.5 rather than the full devicePixelRatio: this shader is per-pixel-expensive (up to
    // 2000 raymarch steps), and the dynamic resolution scaler (S1-R8, see setRenderScale) already
    // compensates for the extra cost if it's too slow for a given GPU.
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.camera.position.set(0, 0, 10);
    this.camera.lookAt(0, 0, 0);
    this.material = new THREE.ShaderMaterial({
      vertexShader: skyVertex,
      fragmentShader: skyFragment
        .replace('#include "ray_init.glsl"', rayInit)
        .replace('#include "integrate.glsl"', integrate)
        .replace('#include "avatar.glsl"', avatar)
        .replace('#include "objects.glsl"', objects),
      depthTest: false,
      depthWrite: false,
      glslVersion: THREE.GLSL3,
      uniforms: {
        uViewBasis: { value: new THREE.Matrix3() },
        uCameraPos: { value: new THREE.Vector3() },
        uProjection: { value: new THREE.Vector2() },
        uMaxSteps: { value: QUALITY.HIGH.maxSteps },
        uDPhi: { value: QUALITY.HIGH.dPhi },
        uEscapeRadius: { value: R_ESCAPE },
        uDebugMode: { value: 0 },
        uDiskAxis: { value: new THREE.Vector3(...diskAxis(DISK.inclinationDeg)) },
        uDiskRIn: { value: DISK.rIn },
        uDiskROut: { value: DISK.rOut },
        uDiskT0: { value: DISK.T0 },
        uDiskBrightness: { value: 1.0 },
        uDiskSpinSign: { value: DISK.spinSign },
        uDiskTime: { value: 0 },
        uHoleSpin: { value: 0 },
        uTdeBoost: { value: 0 },
        uTdeRc: { value: 6 },
        uTdeImpactDir: { value: new THREE.Vector3(1, 0, 0) },
        uDiskGrav: { value: true },
        uDiskDoppler: { value: true },
        uDiskEnabled: { value: true },
        uAvatarEnabled: { value: false },
        uSelfViewEnabled: { value: false },
        uObjectsEnabled: { value: false },
        uSkyGrid: { value: false },
        uSky: { value: null },
        uCamVelocity: { value: new THREE.Vector3() },
        uInsideHorizon: { value: false },
        uKillingE: { value: 1 },
        uRDotO: { value: 0 },
        uAvatarRadius: { value: AVATAR_RADIUS },
        uBeaconEnabled: { value: false },
        uBeaconDir: { value: new THREE.Vector3(...BEACON.direction).normalize() },
        uBeaconPulse: { value: 1 },
        uBeaconTemp: { value: BEACON.temperatureK },
        uBeaconRadius: { value: BEACON.angularRadius },
        uTwinkleEnabled: { value: false },
        uSkyTime: { value: 0 },
        uToneMap: { value: false },
        uExposure: { value: 1 },
        uObjectCount: { value: 0 },
        uObjectPos: { value: Array.from({ length: OBJECT_RENDER_SLOTS }, () => new THREE.Vector3()) },
        uObjectStretchAxis: { value: Array.from({ length: OBJECT_RENDER_SLOTS }, () => new THREE.Vector3(1, 0, 0)) },
        uObjectStretchFactor: { value: new Array(OBJECT_RENDER_SLOTS).fill(1) },
        uObjectColor: { value: Array.from({ length: OBJECT_RENDER_SLOTS }, () => new THREE.Vector3()) },
        uObjectIntensity: { value: new Array(OBJECT_RENDER_SLOTS).fill(0) },
        uObjectRadius: { value: new Array(OBJECT_RENDER_SLOTS).fill(0) },
        uObjectKind: { value: new Array(OBJECT_RENDER_SLOTS).fill(0) },
        uObjectUp: { value: Array.from({ length: OBJECT_RENDER_SLOTS }, () => new THREE.Vector3(0, 1, 0)) },
        uObjectSide: { value: Array.from({ length: OBJECT_RENDER_SLOTS }, () => new THREE.Vector3(1, 0, 0)) },
        uObjectShift: { value: new Array(OBJECT_RENDER_SLOTS).fill(1) },
        uSkipObject: { value: -1 },
        uAvatarHistForward: { value: Array.from({ length: SELF_VIEW.historySamples }, () => new THREE.Vector3(0, 0, -1)) },
        uAvatarHistUp: { value: Array.from({ length: SELF_VIEW.historySamples }, () => new THREE.Vector3(0, 1, 0)) },
        uAvatarHistCount: { value: 0 },
        uAvatarHistAge0: { value: 0 },
        uAvatarHistSpacing: { value: SELF_VIEW.historySpacing },
        uAvatarForwardNow: { value: new THREE.Vector3(0, 0, -1) },
        uAvatarUpNow: { value: new THREE.Vector3(0, 1, 0) },
        uAvatarTau: { value: 0 },
        uAvatarBlinkPeriod: { value: SELF_VIEW.blinkPeriod },
        uAvatarFlashAgo: { value: new Array(SELF_VIEW.maxFlashes).fill(1e6) },
        uAvatarLapTint: { value: false },
        uAvatarImageCount: { value: 0 },
        uAvatarImageElevation: { value: [0, 0] },
        uAvatarImageCoordinateDelay: { value: [0, 0] },
        uAvatarImageProperDelay: { value: [0, 0] },
        uAvatarImageAngle: { value: [0, 0] },
        uPixelAngle: { value: 0.001 },
        uSupersample: { value: 1 },
        uWhiteHole: { value: false },
      },
    });

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    // MSAA on the composer's own render target: plain `antialias: true` on the WebGLRenderer
    // (see above) only smooths the default framebuffer, which the composer never draws to.
    // A multisampled target here (resolved automatically before the bloom pass reads it) is
    // what actually removes the jaggies along the shadow edge and the self-view band.
    const initialSize = this.renderer.getSize(new THREE.Vector2());
    const msaaTarget = new THREE.WebGLRenderTarget(initialSize.x, initialSize.y, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    this.composer = new EffectComposer(this.renderer, msaaTarget);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.7, 0.45, 0.75));

    const loader = new THREE.CubeTextureLoader();
    loader.setPath(`${SKY_PATH}/`);
    this.sky = loader.load(["px.png", "nx.png", "py.png", "ny.png", "pz.png", "nz.png"]);
    this.sky.colorSpace = THREE.SRGBColorSpace;
    document.addEventListener("keydown", (event) => {
      if (event.code === "F3") {
        event.preventDefault();
        this.debugMode = (this.debugMode + 1) % 4;
      } else if (event.code === "KeyK") {
        this.skyGridEnabled = !this.skyGridEnabled;
      } else if (event.code === "KeyY") {
        this.material.uniforms.uAvatarEnabled.value = !this.material.uniforms.uAvatarEnabled.value;
      }
    });
  }

  /** Internal resolution as a fraction of the window (dynamic resolution, S1-R8). */
  renderScale: number = QUALITY.HIGH.renderScale;

  setRenderScale(scale: number): void {
    const clamped = Math.min(1, Math.max(0.5, scale));
    if (Math.abs(clamped - this.renderScale) < 0.01) return;
    this.renderScale = clamped;
    this.resize();
  }

  /** GPU name as reported by WebGL (for diagnostics), or "" if hidden by the browser. */
  gpuName(): string {
    const gl = this.renderer.getContext();
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  }

  resize(): void {
    const width = Math.max(1, Math.floor(window.innerWidth * this.renderScale));
    const height = Math.max(1, Math.floor(window.innerHeight * this.renderScale));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    this.material.uniforms.uProjection.value.set(tanHalfFov * this.camera.aspect, tanHalfFov);
    // uPixelAngle is "radians per actual drawing-buffer pixel" (used to size the self-view band
    // glow): width/height above are CSS-pixel-ish, but the drawing buffer is pixelRatio× denser.
    const drawingBufferHeight = height * this.renderer.getPixelRatio();
    this.material.uniforms.uPixelAngle.value = (2 * tanHalfFov) / drawingBufferHeight;
    this.composer.setSize(width, height);
  }

  applyScenarioFeatures(scenario: ScenarioDef): void {
    this.debugMode = 0;
    this.material.uniforms.uDiskEnabled.value = scenario.features.disk;
    this.material.uniforms.uAvatarEnabled.value = scenario.features.avatar;
    this.material.uniforms.uSelfViewEnabled.value = scenario.features.selfView ?? false;
    this.material.uniforms.uObjectsEnabled.value = scenario.features.objects;
    this.material.uniforms.uBeaconEnabled.value = scenario.features.beacon ?? false;
    this.material.uniforms.uTwinkleEnabled.value = scenario.features.timeWarp ?? false;
    this.material.uniforms.uToneMap.value = scenario.features.timeWarp ?? false;
    this.skyGridEnabled = scenario.features.skyGrid;
    this.material.uniforms.uDiskAxis.value.set(...diskAxis(
      scenario.params?.diskInclinationDeg ?? DISK.inclinationDeg,
    ));
    this.material.uniforms.uDiskSpinSign.value = scenario.params?.diskSpinSign ?? DISK.spinSign;
  }

  /** Self-view: your current pose, its delayed history, proper time and lamp flashes. */
  setSelfView(now: AvatarPose, history: AvatarHistoryData, properTime: number, flashAgo: number[], lapTint: boolean): void {
    const u = this.material.uniforms;
    (u.uAvatarForwardNow.value as THREE.Vector3).set(...now.forward);
    (u.uAvatarUpNow.value as THREE.Vector3).set(...now.up);
    const count = Math.min(history.forward.length, SELF_VIEW.historySamples);
    for (let i = 0; i < count; i++) {
      (u.uAvatarHistForward.value[i] as THREE.Vector3).set(...history.forward[i]);
      (u.uAvatarHistUp.value[i] as THREE.Vector3).set(...history.up[i]);
    }
    u.uAvatarHistCount.value = count;
    u.uAvatarHistAge0.value = history.age0;
    u.uAvatarHistSpacing.value = history.spacing;
    // Wrapped so float32 keeps precision; the shader only needs the blink phase.
    const wrap = SELF_VIEW.blinkPeriod * 1000;
    u.uAvatarTau.value = ((properTime % wrap) + wrap) % wrap + wrap;
    for (let i = 0; i < SELF_VIEW.maxFlashes; i++) (u.uAvatarFlashAgo.value as number[])[i] = flashAgo[i] ?? 1e6;
    u.uAvatarLapTint.value = lapTint;
  }

  setAvatarImages(images: readonly SelfImageRay[]): void {
    const u = this.material.uniforms;
    const count = Math.min(images.length, 2);
    u.uAvatarImageCount.value = count;
    for (let i = 0; i < 2; i++) {
      const image = images[i];
      if (i < count && image) {
        (u.uAvatarImageElevation.value as number[])[i] = image.elevation;
        (u.uAvatarImageCoordinateDelay.value as number[])[i] = image.coordinateDelay;
        (u.uAvatarImageProperDelay.value as number[])[i] = image.properDelay;
        // True angular height of your whole body in this lap's image (rad), from the ray's focusing.
        (u.uAvatarImageAngle.value as number[])[i] = image.halfThickness(1.7 * AVATAR_RADIUS);
      }
    }
  }

  /**
   * [APPROX] This universe's white hole is modelled as the inverse of this engine's black hole
   * in the way the briefing describes it, not in general relativity: mass pushes spacetime out
   * instead of curving it in, so there's no lensing and nothing orbits it (no disk) — just a
   * plain glowing sphere in an undistorted sky. See the uWhiteHole branch in sky.glsl, which
   * skips the curved-geodesic ray tracer entirely rather than reusing it.
   */
  setWhiteHole(active: boolean): void {
    this.material.uniforms.uWhiteHole.value = active;
  }

  /**
   * Telescope zoom: divides the field of view (1 = normal). Near the photon sphere, nearby
   * rays diverge exponentially (the band sits right on the critical impact parameter), so a
   * single ray per pixel aliases into a noisy, "pixelated" line once you zoom in on it. Jittered
   * supersampling (averaging a few sub-pixel ray directions, see uSupersample in sky.glsl) is
   * only worth its cost once zoomed enough to actually be inspecting that band.
   */
  setZoom(zoom: number): void {
    const fov = FOV_DEG / Math.max(1, zoom);
    this.material.uniforms.uSupersample.value = zoom >= 8 ? 4 : 1;
    if (Math.abs(this.camera.fov - fov) < 1e-6) return;
    this.camera.fov = fov;
    this.resize();
  }

  /** Disk peak temperature in kelvin, from the selected black hole's mass. */
  setDiskTemperature(kelvin: number): void {
    this.material.uniforms.uDiskT0.value = kelvin;
  }

  /** Selected hole's disk: peak temperature (K), drawn outer radius (rs) and spin a* (pattern rotation only). */
  setDiskProfile(profile: { T0: number; rOut: number; spin: number }): void {
    this.material.uniforms.uDiskT0.value = profile.T0;
    this.material.uniforms.uDiskROut.value = profile.rOut;
    this.material.uniforms.uHoleSpin.value = profile.spin;
  }

  /** Tidal-disruption flare: extra flux boost, debris ring radius (rs) and impact direction. */
  setTde(tde: { boost: number; rc: number; impactDir: [number, number, number] }): void {
    this.material.uniforms.uTdeBoost.value = tde.boost;
    this.material.uniforms.uTdeRc.value = tde.rc;
    (this.material.uniforms.uTdeImpactDir.value as THREE.Vector3).set(...tde.impactDir);
  }

  setObserverState(velocity: THREE.Vector3, insideHorizon: boolean, killingE: number, rDot: number): void {
    this.material.uniforms.uCamVelocity.value.copy(velocity);
    this.material.uniforms.uInsideHorizon.value = insideHorizon;
    this.material.uniforms.uKillingE.value = killingE;
    this.material.uniforms.uRDotO.value = rDot;
  }

  setObjects(data: ObjectRenderData): void {
    const u = this.material.uniforms;
    u.uObjectCount.value = data.count;
    for (let i = 0; i < OBJECT_RENDER_SLOTS; i++) {
      if (i < data.count) {
        (u.uObjectKind.value as number[])[i] = data.kind[i];
        (u.uObjectUp.value[i] as THREE.Vector3).set(...data.up[i]);
        (u.uObjectSide.value[i] as THREE.Vector3).set(...data.side[i]);
        (u.uObjectShift.value as number[])[i] = data.shift[i];
        (u.uObjectPos.value[i] as THREE.Vector3).set(...data.position[i]);
        (u.uObjectStretchAxis.value[i] as THREE.Vector3).set(...data.stretchAxis[i]);
        (u.uObjectStretchFactor.value as number[])[i] = data.stretchFactor[i];
        (u.uObjectColor.value[i] as THREE.Vector3).set(...data.color[i]);
        (u.uObjectIntensity.value as number[])[i] = data.intensity[i];
        (u.uObjectRadius.value as number[])[i] = data.objectRadius[i];
      } else {
        (u.uObjectRadius.value as number[])[i] = 0;
        (u.uObjectIntensity.value as number[])[i] = 0;
      }
    }
  }

  render(simTime: number): void {
    this.camera.updateMatrixWorld();
    const basis = new THREE.Matrix4().extractRotation(this.camera.matrixWorld);
    this.material.uniforms.uViewBasis.value.setFromMatrix4(basis);
    this.material.uniforms.uCameraPos.value.copy(this.camera.position);
    const avatarStepBoost = this.material.uniforms.uAvatarEnabled.value ? 3 : 1;
    this.material.uniforms.uMaxSteps.value = Math.min(2000, QUALITY.HIGH.maxSteps * avatarStepBoost);
    this.material.uniforms.uDPhi.value = QUALITY.HIGH.dPhi;
    this.material.uniforms.uDebugMode.value = this.debugMode;
    this.material.uniforms.uDiskTime.value = simTime;
    this.material.uniforms.uSkyTime.value = simTime;
    // Adapt exposure to the static-observer sky gain min(g³, 30), g = 1/√f(r) (P6), keeping
    // a quarter of it (in log) so deeper still looks brighter.
    const radius = Math.max(this.camera.position.length(), 1.0001);
    const skyGain = Math.min(Math.pow(1 / Math.sqrt(1 - 1 / radius), 3), 30);
    this.material.uniforms.uExposure.value = Math.pow(skyGain, -0.75);
    this.material.uniforms.uBeaconPulse.value = beaconPulse(simTime);
    this.material.uniforms.uSkyGrid.value = this.skyGridEnabled;
    if (this.sky) this.material.uniforms.uSky.value = this.sky;
    this.composer.render();
  }

  /** S7-R9: a small low-res second view (e.g. ride-along on a thrown object), drawn
   * directly into a corner viewport after the main composited frame. Not bloomed. */
  renderPIP(
    position: THREE.Vector3,
    forward: THREE.Vector3,
    velocity: THREE.Vector3,
    insideHorizon: boolean,
    killingE: number,
    rDot: number,
    skipObjectIndex = -1,
  ): void {
    // Laid out in CSS pixels (main.ts places the label the same way), converted to the
    // drawing buffer, which is smaller when dynamic resolution is below 1.
    const k = this.renderScale;
    const cssWidth = Math.floor(window.innerWidth * 0.22);
    const cssHeight = Math.floor(cssWidth * (window.innerHeight / window.innerWidth));
    const width = Math.floor(cssWidth * k);
    const height = Math.floor(cssHeight * k);
    const x = Math.floor((window.innerWidth - cssWidth - 16) * k);
    const bottom = Math.floor(16 * k); // bottom-right corner (top-right is covered by the DISK panel)
    const up = Math.abs(forward.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const basis = new THREE.Matrix4().lookAt(new THREE.Vector3(), forward, up);

    const savedPos = this.material.uniforms.uCameraPos.value.clone();
    const savedBasis = this.material.uniforms.uViewBasis.value.clone();
    const savedVel = this.material.uniforms.uCamVelocity.value.clone();
    const savedInside = this.material.uniforms.uInsideHorizon.value;
    const savedE = this.material.uniforms.uKillingE.value;
    const savedRDot = this.material.uniforms.uRDotO.value;

    this.material.uniforms.uCameraPos.value.copy(position);
    this.material.uniforms.uViewBasis.value.setFromMatrix4(basis);
    this.material.uniforms.uCamVelocity.value.copy(velocity);
    this.material.uniforms.uInsideHorizon.value = insideHorizon;
    this.material.uniforms.uKillingE.value = killingE;
    this.material.uniforms.uRDotO.value = rDot;
    // Don't draw the object we are riding on (the camera would sit inside it).
    this.material.uniforms.uSkipObject.value = skipObjectIndex;

    const gl = this.renderer;
    gl.setViewport(x, bottom, width, height);
    gl.setScissor(x, bottom, width, height);
    gl.setScissorTest(true);
    gl.autoClear = false;
    gl.render(this.scene, this.camera);
    gl.autoClear = true;
    gl.setScissorTest(false);
    gl.setViewport(0, 0, this.renderer.domElement.width, this.renderer.domElement.height);

    this.material.uniforms.uCameraPos.value.copy(savedPos);
    this.material.uniforms.uViewBasis.value.copy(savedBasis);
    this.material.uniforms.uCamVelocity.value.copy(savedVel);
    this.material.uniforms.uInsideHorizon.value = savedInside;
    this.material.uniforms.uKillingE.value = savedE;
    this.material.uniforms.uRDotO.value = savedRDot;
    this.material.uniforms.uSkipObject.value = -1;
  }
}
