# CLAUDE.md — agent guide for BHSIM

Interactive first-person Schwarzschild black-hole simulator. TypeScript + Vite + Three.js
(WebGL2 full-screen fragment shader), Vitest for tests. No UI framework (plain DOM + Canvas 2D).

## Read first
- `SPEC.md` — the authoritative spec and **agent protocol (§0)**. Never edit it.
- `PROGRESS.md` — per-stage status, test results, deviations. The agent owns and updates it.
- `CONTROLS.md` — keyboard/mouse bindings as actually wired in code.

## Workflow rules (from SPEC §0)
- Work one stage at a time; don't start stage N+1 until the human writes `APPROVED STAGE N`.
- Current state: Stages 1–3 approved; 4, 4B, 5, 6, 7 and the post-Stage-7 fixes
  (see end of PROGRESS.md) built and **awaiting approval**. Next stage is 8 — do not start it without approval.
- `[EXACT]` physics must match the spec and be tested; `[APPROX]` must stay as written — don't "fix" it.
- If a formula looks wrong or a requirement is ambiguous, ask rather than changing physics.
- End each stage with a Stage Report (format in SPEC §0.8). Earlier tests must keep passing.

## Commands
```
npm install        # deps (already installed)
npm run dev        # Vite dev server, http://localhost:5173 (host 0.0.0.0)
npm test           # vitest run — 15 files / 68 tests, all passing
npm run build      # tsc -b typecheck + vite build -> dist/
npm run make-sky   # regenerate procedural cubemap into public/sky/*.png
```
Expected build warning: main chunk > 500 kB (Three.js). Harmless.
Tests cover only CPU physics/logic; GLSL is only compiled in a browser. To check rendering
without a human: run the dev server, start Chrome headless with `--use-angle=d3d11
--remote-debugging-port=N`, drive it over CDP (click "Start experience", F3 for debug modes),
take screenshots, and watch the console for `THREE.WebGLProgram` errors. Don't use SwiftShader
(`--use-angle=swiftshader`): it renders every ray as escaped. URL hash `#scenario=<id>&bh=<id>` picks the start state.

## Layout
- `src/main.ts` — bootstrap + main loop. `src/config.ts` — all tunable constants (radii, quality tiers, disk, speeds).
- `src/physics/` — pure TS, unit-tested (units, null/timelike geodesics, observer rays, redshift, disk, quaternion).
  `scale.ts` maps the geometric engine onto a real mass (`BLACK_HOLES` in config: Sgr A*, M87*, Cygnus X-1):
  km/AU, rs/c → seconds, tidal g and K, thin-disk T0. Display/inputs only — geodesics stay in rs.
- `src/render/renderer.ts` + `src/render/shaders/*.glsl` — shaders imported as `?raw` strings; GLSL mirrors `src/physics/`.
  Change both sides together.
- `src/sim/` — clock (real vs sim time, `outsideTimeRate` time warp), observer state machine, thrown objects,
  boundary, `beacon.ts` (home-beacon pulse). Anything that should fast-forward with time warp must run on sim time.
- Scenario feature flags `beacon` / `timeWarp` (Time Dilation Lab) switch on the beacon, twinkle, tone mapping and
  the proper-time clock; add new per-scenario behaviour the same way (optional flag + renderer uniform).
- Thrown objects are drawn **inside the ray-tracing shader** (`objects.glsl`), never as Three.js meshes (those
  would not be lensed). Each ray-step segment is tested in the object's local frame; `toFigureLocal`/`figureBasis`
  in `sim/objects.ts` mirror the GLSL and are unit-tested. Render slots = `OBJECT_RENDER_SLOTS` (must equal
  `MAX_OBJECTS` in the shader); real objects come first, trail ghosts after. `src/audio/`: `context.ts` (shared
  AudioContext + master mute), `signal.ts` (beeps), `ambient.ts` (drone/whoosh; artistic, not physics).
- Self-view (See Yourself, feature flag `selfView`): `physics/selfImage.ts` solves the ray that returns
  after n laps (elevation, delay; exact at r=1.5: 3√3π distant, 3π own clock); `sim/selfView.ts` keeps
  the orientation history the shader samples (`avatarBasisAt` in `avatar.glsl` mirrors
  `sampleAvatarHistory`), lamp flashes and the "which side you see" readout. The shader accumulates
  dt/dφ = (1/b)/(f u²) along each ray and draws your pilot figure as it was that long ago. The lap-1
  band is ~R/230 rad thick, so it needs zoom (U); `avatarBandGlow` covers the sub-pixel case.
  `start.levelView` puts the camera on +Y so mouse yaw keeps the horizon level.
- Performance: per-ray object culling (`objectCandidateMask`: a ray's orbit plane must cut the object's
  bound sphere) and phi-window skipping (`objectPhiGap`) in the shader; 3× dPhi where u < 0.15; dynamic
  resolution in `main.ts` (`adaptResolution` → `renderer.setRenderScale`, 0.5–1.0); text panels refresh
  at 10 Hz. Measure GPU time headless with `render(); gl.readPixels(1×1)` — `gl.finish()` does not block
  in Chrome, and rAF fps in headless is meaningless. Dev handle: `window.__bhsim` (dev builds only).
- `src/scenarios/` — registry/validation in `index.ts`, one data-only file per experience in `data/`.
- `src/ui/` — HUD, panels, menus, overlays. `src/input/controls.ts` — key map.
- `tests/*.test.ts` — Vitest. `public/sky/` — cubemap faces. `dist/` — build output (git-ignored).

## Conventions
- Units: G = c = 1, rs = 1; `f(r) = 1 − 1/r`. Horizon r=1, photon sphere 1.5, ISCO 3.
- World frame: hole at origin, right-handed, +Y up. Camera looks down its local **−Z**
  (Three.js convention); shader view rays must use `(x, y, −1)` in camera space.
- Disk inclination: angle between disk axis and the +Z line of sight (0° face-on, 90° edge-on).
- Sim time is in rs/c; convert with `timeUnitSeconds(mass)` before showing seconds to users.
- Headless screenshots of a blinking/periodic effect can alias with the capture cadence: sample at uneven intervals.
  To turn the camera headless, stub `document.pointerLockElement` and dispatch `mousemove` with `movementX`.
- Two clocks: real time drives camera/UI (never paused); sim time drives physics (speed 0–4×).
- Shader is stateless — everything comes from uniforms each frame.
- Not a git repo yet; SPEC asks for one commit per stage (`stage N: <title>`) once it is.
