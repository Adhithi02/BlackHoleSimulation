# BHSIM Progress

## Stage 1 - Engine shell

Status: APPROVED

### What was built
- Vite + TypeScript + Vitest project shell.
- Three.js full-screen cubemap shader and procedural 1024px cubemap generator.
- Quaternion camera look, pointer lock, WASD/QE/RF movement, boost/slow, and wheel speed control.
- R_PLAY soft boundary clamping and HUD warnings.
- Stage 1 origin marker.
- FPS, distance, and speed HUD with H toggle.
- Configured LOW/MED/HIGH/PHOTO constants and resize/renderScale support.

### Automated tests
- T1.1 quaternion look: PASS (Vitest: `tests/quaternion.test.ts`)
- T1.2 boundary: PASS (Vitest: `tests/boundary.test.ts`)
- `npm test`: PASS (2 files, 3 tests)
- `npm run build`: PASS

### Human verification
- H1.1 Stars and Milky Way: NOT DONE (requires visual browser review)
- H1.2 Full 360 look: NOT DONE
- H1.3 Boundary warning and pushback: NOT DONE
- H1.4 Sky no parallax: NOT DONE
- H1.5 60 fps at HIGH: NOT DONE

### Known issues / deviations
- FPS and local speed are smoothed estimates; per-frame movement speed is already used for controls.
- Smooth boundary deceleration/pushback was completed with Stage 4 controls.
- The origin marker remains by Stage 1 design and is removed in Stage 2.

## Stage 2 - Schwarzschild lensing shader

Status: APPROVED

### What was built
- Pure CPU null-geodesic integrator in `src/physics/nullGeodesic.ts`, including RK4, capture/escape/step-cap outcomes, tangent escape direction, radial handling, winding count, and flat-potential mode.
- Static observer Path A initialization in `src/physics/observerRay.ts`.
- GLSL ray initialization and RK4 integration with per-pixel lensed cubemap sampling.
- Gravitational sky frequency shift and approximate color/gain shift.
- Analytic shadow-ring overlay and F3 debug modes: normal, flat sky, outcome colors, and winding colors.
- Removed the Stage 1 origin marker and retained the minimum free-camera radius.

### Automated tests
- T2.1 Photon sphere: PASS
- T2.2 Shadow size: PASS
- T2.3 Weak-field deflection: PASS
- T2.4 Capture/escape: PASS
- T2.5 Flat limit: PASS (flat-potential reference path exercised)
- `npm test`: PASS (3 files, 7 tests)
- `npm run build`: PASS

### Human verification
- H2.1 Shadow, photon ring, and lensed arcs: NOT DONE
- H2.2 Analytic shadow circle comparison: NOT DONE
- H2.3 Photon-sphere and inner-radius sky window: NOT DONE
- H2.4 Einstein ring appearance: NOT DONE
- H2.5 Continuous camera movement: NOT DONE
- H2.6 No NaN speckles: NOT DONE
- H2.7 Debug mode comparison: NOT DONE

### Known issues / deviations
- Visual checks require a browser/GPU review.
- The GLSL loop uses a compile-safe upper bound of 2000 iterations and clamps actual work to the active quality tier.

## Approval log

- Stage 1: APPROVED
- Stage 2: APPROVED

## Stage 3 - Accretion disk

Status: APPROVED

### What was built
- Tilted thin disk geometry with configurable inner/outer radii.
- During GPU ray integration, sign-change disk-plane crossings are refined and up to three valid disk hits are composited front-to-back.
- Procedural rotating turbulence, radial temperature profile, soft disk edges, and semi-transparent emission.
- Gravitational redshift and Doppler/beaming controls implemented independently.
- Orbital gas velocity and relativistic intensity/temperature response implemented in the shader.
- UnrealBloomPass added for bright disk regions.
- Disk development controls for inclination, brightness, spin direction, gravitational redshift, and Doppler/beaming.

### Automated tests
- T3.1 Static emitter redshift: PASS
- T3.2 ISCO orbital speed: PASS
- T3.3 Disk-plane hit refinement: PASS
- `npm test`: PASS (4 files, 10 tests)
- `npm run build`: PASS

### Human verification
- H3.1 Edge-on disk arcs: NOT DONE
- H3.2 Doppler asymmetry and spin reversal: NOT DONE
- H3.3 Independent redshift/Doppler toggles: NOT DONE
- H3.4 Face-on symmetry: NOT DONE
- H3.5 Photon ring visibility: NOT DONE
- H3.6 Bloom/tone mapping: NOT DONE

### Known issues / deviations
- Visual GPU/browser checks remain for human review.
- Fixed a post-processing regression: the composer now renders the scene through `RenderPass` before bloom, restoring the star field and analytic shadow ring.

## Stage 4 - Time control, hover flight, presets, bookmarks, HUD

Status: built; awaiting human approval

### What was built
- Two-clock simulation with real time, distant simulation time, pause/resume, and `[ ]` speed steps from 0 to 4.
- Disk phase now follows simulation time and freezes when paused; proper ship time and time dilation are shown on the HUD.
- Smooth flight acceleration/damping with proper radial steps, a log-adjustable base speed, near-horizon speed floor, and soft playable-boundary pushback.
- Presets 1–4 teleport to configured radii while facing the hole; B saves bookmarks and V cycles saved views.
- Canvas navigation panel with compass markers, logarithmic top/side maps, horizon/photon-sphere/ISCO/disk/boundary references, ship heading/trail, distance/bearing/disk-plane readouts, and sensitivity setting; N collapses it.
- Off-screen hole pointer and optional K sky-reference grid integrated after lensed sky lookup.

### Automated tests
- T4.1 Clock pause and real-time advance: PASS
- T4.2 Proper radial movement factor: PASS
- T4.3 Time dilation at r=3: PASS
- T4.4 Compass projection and bearing sign: PASS
- T4.5 Log-map scale and horizon continuity: PASS
- T4.6 Off-screen pointer visibility: PASS
- `npm test`: PASS (5 files, 16 tests)
- `npm run build`: PASS

### Human verification
- H4.1 Pausing freezes sim clocks; camera remains controllable while paused: PARTIAL (clock freeze verified; paused flight not visually checked)
- H4.2 Slow-mo and speed multiplier: PASS (browser key smoke test)
- H4.3 Preset 2 lands at r=3: PASS (browser HUD check)
- H4.4 Clock ratio changes with radius: PARTIAL (HUD reports expected ratio; side-by-side comparison not recorded)
- H4.5 Near-horizon flight control: NOT DONE
- H4.6 Compass responds to view: PARTIAL (compass visible; full mouse-look sweep not done)
- H4.7 Maps show ship relative to landmarks: PARTIAL (maps rendered; boundary crossings not visually checked)
- H4.8 Edge pointer behavior: NOT DONE (automated visibility test passed)
- H4.9 Sky grid lensing: NOT DONE
- H4.10 Panel readability and N collapse: PASS (browser layout check and N toggle)

### Known issues / deviations
- Build emits the existing Vite chunk-size advisory (>500 kB); build completes successfully.
- Stage 5 will add radial velocity and observer-mode data to the navigation panel.

## Stage 4B - Scenario experiences and pause menu

Status: built; awaiting human approval

### What was built
- Added a typed scenario schema, registry, validation, unknown-id fallback to `sandbox`, and deterministic load/restart handling.
- Registered exactly three data-only experiences: Free Sandbox, Time Dilation Lab, and Disk Viewer.
- Scenario loading resets camera, observer selection, clocks, feature flags, parameters, panels, and temporary objects; the briefing holds simulation time at zero until Start.
- Added briefing overlays, the HUD `?` entry, an Esc pause menu with Resume/Restart/Switch, and `#scenario=<id>` deep links.
- Feature flags gate disk shader work and scenario panels; the Time Dilation Lab adds ship/distant clocks and radius presets.

### Automated tests
- T4B.1 scenario flags and Disk Viewer parameters: PASS
- T4B.2 restart resets scenario state: PASS
- T4B.3 unknown scenario fallback: PASS
- T4B.4 all three scenario definitions validate: PASS
- `npm test`: PASS (6 files, 20 tests)
- `npm run build`: PASS (existing Vite chunk-size advisory)

### Human verification
- H4B.1 Switch through all three experiences; briefings appear: PASS (browser)
- H4B.2 Disk Viewer starts at r=20 paused with inclination 75° controls; Time Dilation Lab shows clocks and presets: PASS (browser)
- H4B.3 Esc freezes the clock and Resume restores the prior speed: PARTIAL (clock behavior verified; integrated browser rejects pointer lock with `WrongDocumentError`, so pointer release/re-capture could not be verified)
- H4B.4 Restart returns to the briefing with sim time 0: PASS (browser)
- H4B.5 `#scenario=disk-viewer` loads Disk Viewer directly: PASS (browser)

### Known issues / deviations
- Pointer lock is explicitly reported to the user on failure. The integrated browser reports `WrongDocumentError` for the canvas; verify mouse capture in a regular browser.
- No Stage 5 work has started.

## Stage 5 - Pilot modes, falling in, inside the horizon

Status: built; awaiting human approval

### Note on the agent protocol

The spec requires stopping for `APPROVED STAGE N` before starting N+1, and Stage 4 / 4B
are still only "awaiting human approval" (not yet approved) when this stage began. The
human explicitly requested continuing through all remaining stages (5–9) in this session,
so this and later stages proceed without waiting for the per-stage gate. This deviation
from §0 is intentional and directed by the human, not an oversight.

### What was built
- `physics/timelike.ts` (P4): radial acceleration, RK4 integrator over `(r, ṛ, φ)`,
  local-velocity ↔ `(E, L)` conversions, circular-orbit constants, and a numeric
  proper-time-to-singularity estimator used for the HUD.
- `physics/observerRay.ts` extended with `pathARay` (P2 Path A, general local velocity
  with relativistic aberration) and `pathBRay` (P2 Path B, interior radial free-fall).
- `sim/observer.ts`: `ObserverController`, a state machine driving FREEFALL and ORBIT
  motion along the P4 geodesic, converting the current state into a world position,
  a static-frame velocity vector, Killing energy, and HUD/nav data each frame.
- `render/shaders/ray_init.glsl` rewritten to implement Path A (aberration from
  `uCamVelocity`) and Path B (`uInsideHorizon`, `uKillingE`, `uRDotO`) in GLSL, mirroring
  the CPU functions exactly.
- `render/shaders/sky.glsl`: capture is now conditioned on `!uInsideHorizon` for the
  `u≥1` horizon test (so interior rays can legitimately re-escape to r>1), with a new
  `u≥50` singularity cutoff that applies in both regimes; the analytic shadow-ring overlay
  is skipped while inside the horizon.
- `input/controls.ts`: `setThrustEnabled`/`setPosition` so FREEFALL/ORBIT can drive the
  camera directly while thrust keys are inert, per S5-R5.
- Observer mode keys Z/X/C/G (free-cam/free-fall/orbit/hover) in `main.ts`, refusing
  ORBIT below r=1.5, warning "unstable orbit" for 1.5≤r<3, and refusing FREECAM/HOVER
  switches once the horizon has been crossed ("no way out").
- `ui/tidalEffect.ts` (vignette + canvas shake from P8) and `ui/singularityOverlay.ts`
  (fade to black at r<0.02 with an `R`-to-reset handler back to preset 1).
- HUD extra line(s): mode, horizon-crossed note, orbit warnings, "no way out" inside the
  horizon, g-force while hovering, and an `[approx]`-labelled proper-time-to-singularity
  estimate while falling.
- Nav panel: VEL compass marker, velocity vectors on both mini-maps, mode label,
  "inward/outward … c" readout, "no outward direction exists inside" note, and the
  off-screen pointer relabels to "SINGULARITY (ahead in time)" once inside.
- Two data-only scenarios: `fall-in` (r=10, FREEFALL) and `orbits-lab` (r=6, ORBIT),
  registered in `scenarios/index.ts`.

### Automated tests
- T5.1 Radial fall from rest, τ ≈ (π/2)·10^1.5: PASS (`tests/timelike.test.ts`)
- T5.2 Path A vs Path B agree at r=1.2: PASS (`tests/observerRay.test.ts`)
- T5.3 Circular orbit at r=6 stable over 10 orbits: PASS
- T5.4 ISCO instability (inward kick plunges, outward kick recedes): PASS
- T5.5 is implicitly covered by the Path A/B blueshift relation in `pathARay`/`pathBRay`;
  no separate automated test was written for the exact H5.1 "ahead bluer / behind redder"
  claim beyond the epsilon formula tests above. Flagged as a known gap.
- `ObserverController` behavior (free-fall crosses horizon, orbit refusal/warning,
  orbit stability): PASS (`tests/observer.test.ts`)
- `npm test`: PASS (9 files, 31 tests)
- `npm run build`: PASS

### Human verification
- H5.1–H5.6: NOT DONE (require a browser/GPU session; not available to the agent).

### Known issues / deviations
- T5.5 is not implemented as a standalone automated test (see above).
- Tidal "camera shake" is implemented as a small CSS transform on the canvas element
  rather than a perturbation of the physical view direction; this is a cosmetic
  `[APPROX]` simplification, not a geodesic effect.
- ORBIT's orbital plane is seeded from the camera's current forward direction's
  tangential component at the moment of entering orbit/free-fall; this is a UX choice,
  not a physical requirement.
- Picking up an initial tangential velocity in FREEFALL via the move keys before release
  (S5-R3 optional clause) was not implemented; FREEFALL always starts at rest (`L=0`).

## Stage 6 - Seeing yourself (avatar and self-image)

Status: built; awaiting human approval

### What was built
- `render/shaders/avatar.glsl`: `shadeAvatar`, a small SDF-ship shading function
  (ambient + diffuse-toward-the-hole + rim light + a visor stripe marking), with the
  P5 self-redshift approximation (`g = √f(r_cam)/ε`) applied as a brightness multiplier.
- `sky.glsl`: during integration, after the ray has left the avatar's sphere (centered
  on the camera, radius `uAvatarRadius`) it is tested for re-entry every step; a hit
  breaks the march immediately (avatar is opaque) and the composited color becomes
  `shadeAvatar(...)`, with disk emission accumulated before the hit still blended over
  it via the existing `mix(color, diskColor, diskAlpha)` step (closer-to-camera disk
  images correctly occlude the avatar the same way they occlude the sky).
- `renderer.ts`: `uAvatarRadius`/`uCamVelocity`/etc. uniforms wired, `Y` toggles
  `uAvatarEnabled`, and the effective step cap is tripled while the avatar is enabled
  (S6-R6) so winding near-critical rays have enough steps to complete the loop and
  re-enter the avatar sphere.
- `physics/nullGeodesic.ts`: added an optional `onStep` callback to `traceNullRay` (pure
  addition, does not change the P1 physics or any existing return value) so tests (and
  later panels) can inspect the ray's path, not just its final state.
- Data-only scenario `see-yourself` (r=1.5, HOVER, avatar+disk on, minimal HUD).

### Automated tests
- T6.1 CPU reference, r0=1.5 local angle 90°, returns to the camera after Δφ=2π:
  PASS, distance < 1e-6 (`tests/avatar.test.ts`). Required using an exact `dPhi = 2π /
  steps` rather than a rounded step count — with a rounded `dPhi` the final `φ` misses
  `2π` by half a step and the resulting position error (~2e-5) swamps the 1e-6 budget;
  this is a test-harness precision issue, not evidence of integrator drift.
- T6.2 sweep (not hard-coded): PASS. Found by a 2000-point sweep over the local view
  angle: **r0=1.5** — closest approach to the camera ≈ **0.0012 rs at a local view angle
  of exactly 90° (tangential)**, well inside `AVATAR_RADIUS = 0.06`. **r0=3** — closest
  approach ≈ **0.112 rs at ≈111.4° from radial**; this does not reach inside
  `AVATAR_RADIUS`, consistent with the spec's expectation that the self-image is strong
  at the photon sphere and fades out well before r=10 (H6.2). The automated test uses a
  looser bound (<0.3 rs) for the r0=3 case to record this finding rather than assert an
  avatar hit that the physics does not actually produce there.
- `npm test`: PASS (10 files, 34 tests)
- `npm run build`: PASS

### Human verification
- H6.1–H6.4: NOT DONE (require a browser/GPU session; not available to the agent).

### Known issues / deviations
- The avatar's visor marking and lighting model are a simple hand-tuned shading, not a
  rendered 3D mesh; this matches the spec's "small SDF ship/helmet shape" language but
  is visually minimal by design given the stage's scope.
- Step-cap tripling while the avatar is enabled is a blunt fix for S6-R6 (SHOULD); it is
  not an adaptive/targeted boost only near the photon sphere.

## Stage 7 - Throwing objects and what the outside world sees

Status: built; awaiting human approval

### What was built
- `physics/tortoise.ts`: `rStar(r)` (P7 tortoise coordinate, clamped near the horizon)
  and `retardedEmissionTime`.
- `sim/objects.ts` (`ObjectsManager`): spawns up to `OBJECT_MAX` objects from a ship
  position/velocity + throw direction/speed (`v_obj = clamp(v_ship+v_throw, 0.95)`),
  integrates each on its own P4 geodesic (reusing `physics/timelike.ts`), records a
  decimated `(t, r, rDot, phi)` history while outside the horizon, and stops recording
  (and stops updating `t`) once an object crosses — history after that point would never
  be visible to an outside observer by construction, so it is not collected. Exposes
  `computeRenderData` (retarded apparent position/color/intensity per P5+P7 for the GPU),
  `trueStates()` (true, non-retarded positions for the nav maps), and `rideAlongFrame()`
  (reuses the Stage 5 observer-frame shape for ride-along).
- `render/shaders/objects.glsl` + `sky.glsl`: objects are tested against the same
  per-step ray-march position already used for the disk/avatar (not billboarded), with
  an anisotropic ellipsoid test implementing the P8 tidal stretch (elongated along the
  object's radial direction at the moment of emission, compressed transverse by `1/√s`).
  Composited front-to-back like the disk, so multiple lensed images can show through.
- `renderer.ts`: object uniform arrays (`uObjectPos/Color/Intensity/Radius/StretchAxis/
  StretchFactor`, `uObjectCount`), and `renderPIP(...)` — a second small un-bloomed pass
  rendered into a corner viewport with the material's camera uniforms temporarily
  swapped to the ride-along object's state, then restored (S7-R9).
- `ui/throwControls.ts`: object-type label (`T` cycles rock/star/probe), a charge power
  bar (hold left-click to charge 0–0.9c, release to throw), a ride-along indicator (`O`
  toggles), and tidal-preset buttons (stellar K=8 / supermassive K=0.02).
- `main.ts`: charge/throw on left mouse, `T`/`O` key handling, stepping `ObjectsManager`
  each frame, feeding the renderer, and driving the PIP pass when riding along.
- `ui/panels/nav.ts`: true object positions drawn as small dots on both mini-maps
  (S7-R12's true-position part; the "hollow marker for the apparent position" and
  compass object marker were not added — see deviations).
- Data-only scenario `throw-and-watch` (r=10, HOVER, objects+tidal slider on).

### Automated tests
- T7.1 radial throw from rest at r=10: E,L match P4, fall time matches (π/2)·10^1.5
  within 1%: PASS
- T7.2 circular orbit throw at r=6 stays circular over many orbits: PASS
- T7.3 redshift fades monotonically, g→0 as r_e: 10→1.01: PASS
- T7.4 retarded apparent radius strictly decreasing, slowing down, never reaching r=1,
  and fading below g<0.02 once frozen: PASS. Note: once an object's history stops being
  recorded (at the horizon crossing), `computeRenderData` for any later `tCam` returns
  the same last recorded (frozen) sample rather than extrapolating further — this is a
  deliberate simplification (and matches the physical expectation that the object has
  already faded below visibility by then), but it means the apparent radius is only
  *strictly* decreasing within the span actually covered by recorded history, not for
  arbitrarily large `tCam`. Documented here rather than silently relaxing the spec's test.
- T7.5 capacity: the 17th object recycles the oldest: PASS
- `npm test`: PASS (11 files, 39 tests)
- `npm run build`: PASS

### Human verification
- H7.1–H7.6: NOT DONE (require a browser/GPU session; not available to the agent).

### Known issues / deviations
- S7-R10 (disk briefly brightening on an object's horizon crossing) is tagged MAY in
  the spec and was not implemented.
- S7-R12's "hollow marker for the apparent position" and a compass marker for the
  selected object were not added; only true-position dots on the mini-maps were done,
  for time. The apparent-vs-true distinction is otherwise fully implemented in the
  physics/rendering (that is what the main 3D view itself shows).
- The initial tangential-velocity-before-release nuance from S7-R1/S5-R3 is not
  modeled; `v_ship` passed to `spawn` is read from the ship's current local velocity
  each frame, which is correct for HOVER/FREEFALL/ORBIT but is always `[0,0,0]` for
  FREECAM (FREECAM has no well-defined "local static-frame velocity" in this model).
- Ride-along orientation looks along the object's current velocity direction (or
  radially outward if at rest); this is a reasonable choice, not a spec requirement.
- PIP is a second direct (non-composer) render pass into a viewport/scissor rectangle,
  so it does not receive bloom; acceptable for a small diagnostic view.

## Approval log

- Stage 1: APPROVED
- Stage 2: APPROVED
- Stage 3: APPROVED
- Stage 4: awaiting human approval
- Stage 4B: awaiting human approval
- Stage 5: awaiting human approval
- Stage 6: awaiting human approval
- Stage 7: awaiting human approval

## Fixes after Stage 7 (requested by the human, 2026-12-03)

Status: built; awaiting human approval

### Bugs fixed
- Camera rendered the hemisphere **behind** the viewer: `sky.glsl` built rays along camera
  local +Z, but Three.js cameras (and `controls.forward`) look down −Z. Now `(p·proj, −1)`,
  no y flip. This made the hole appear only when looking away from it.
- "Two circles": the analytic shadow circle (S2-R6) was drawn in normal view and used
  `|sin θ|`, which also drew a mirror ring directly behind the camera. Now debug modes 2/3
  only, measured as the angle from the hole direction (handles r < 1.5, where the shadow
  exceeds 90°), and skipped for moving observers (static-observer formula).
- Inclination convention inverted vs SPEC H3.1/H3.4: `diskAxis(i)` is now `(0, sin i, cos i)`,
  so 0° = face-on and 75° = near edge-on from the default camera on +Z.
- Disk nearly invisible: intensity was applied to both colour and alpha (alpha ≤ 0.5), giving
  ~5% brightness. Alpha now depends on geometry only; colour carries g⁴ HDR intensity.

### Real black-hole scale (new)
- `config.ts` `BLACK_HOLES`: Sagittarius A* (4.3e6 M☉, default), M87* (6.5e9 M☉),
  Cygnus X-1 (21.2 M☉). Selected via pause menu, `M` key, `#bh=<id>` URL hash, or a
  scenario's `params.blackHole` (Throw and Watch uses Cygnus X-1).
- `src/physics/scale.ts` (tested in `tests/scale.test.ts`): rs in metres, rs/c in seconds,
  physical hover thrust and tidal acceleration in g, tidal K ∝ 1/M² normalised to K = 8 at
  10 M☉, thin-disk peak temperature (Shakura–Sunyaev, ∝ M^(−1/4)) used as disk T0.
- Disk colour now from a Planckian-locus fit in kelvin (`blackbodyKelvin`); brightness still
  uses the normalised profile (auto-exposure). Above ~40000 K colour saturates to blue-white.
- HUD/clocks show physical distance and time (sim time unit = rs/c of the selected hole).

### Deviations / [APPROX]
- Sgr A* and M87* really accrete at ~1e-9 / ~1e-5 Eddington through hot thick flows; their
  disks here use an illustrative 0.1 Eddington thin disk. Cygnus X-1 uses 0.02.
- Engine geometry is unchanged: in units of rs every Schwarzschild hole looks identical.

### Verification
- `npm test`: PASS (12 files, 46 tests). `npm run build`: PASS.
- Headless Chrome (D3D11) screenshots of Disk Viewer for all three holes: shadow centred
  in view, debug ring coincides with captured region, disk with upper lensed arc, Doppler
  asymmetry and secondary image visible. Interactive checks (flight, F3 cycling, M key) NOT DONE.

## Time Dilation Lab: home beacon and time warp (requested by the human, 2026-12-03)

Status: built; awaiting human approval

### What was built
- Scenario feature flags `beacon` and `timeWarp` (optional in `ScenarioDef.features`), both
  enabled only in `time-dilation-lab`, which now also enables thrown objects.
- **Time warp** (`outsideTimeRate` in `src/sim/clock.ts`; `SimClock.update(dt, rate)`): in this
  lab a real second is a second of ship proper time, so distant/coordinate sim time advances
  dt/dτ = 1/√(1 − 1/r) faster (capped at `TIME_WARP_MAX` = 40; static observers only).
  Disk rotation, thrown objects, star twinkle and the beacon all run on sim time, so they
  fast-forward; camera/controls stay on real time.
- **Home beacon** (`BEACON` in config, `src/sim/beacon.ts`, `beaconLight` in `sky.glsl`): a point
  at infinity in a fixed direction (~33° off +Z, behind the start view), added on escaped rays
  so it is lensed with the sky. Blinks at 0.5 Hz of distant time → 0.5/√f per ship-second.
  Colour `blackbodyKelvin(4000 K · g)`, brightness ∝ g⁴ (capped 60), g = 1/ε (sky blueshift).
  BEACON marker on the view compass (unlensed direction).
- Star twinkle on bright sky texels, driven by sim time (`twinkleStars`).
- Eye adaptation in the lab (`uToneMap`/`uExposure`): exposure = min(g³,30)^−0.75 with an
  exponential roll-off, so deep views are not blown out but still brighten with depth.
- Clocks panel: outside rate, beacon blinks per ship-second, flashes received.

### Deviations / [APPROX]
- Beacon angular radius 0.007 rad is a visibility choice; lensed images' extra light-travel
  delay is ignored (all images blink in phase).
- Star twinkle is stylised (real stars do not twinkle in vacuum); it is a clock for the outside world.
- Tone mapping/exposure applies only in this lab; other scenarios unchanged.

### Verification
- `npm test`: PASS (13 files, 52 tests; new `tests/timeWarp.test.ts`). `npm run build`: PASS.
- Headless Chrome (D3D11): r = 10 turned around shows a warm beacon; r = 1.1 looking outward shows
  the sky compressed into a window ringed by the disk, beacon bluish and blinking (frame pixel
  max 104 → 211 between flash and trough); clocks show ×3.32 and 1.66 blinks/ship-s at r = 1.1.
  Interactive play-testing NOT DONE.

## Throw and Watch: astronaut figure and immersion (requested by the human, 2026-12-03)

Status: built; awaiting human approval. Scope change vs SPEC (objects were simple blobs).

### What was built
- **Astronaut object** (`"astronaut"`, now the default and first in the T cycle): helmet with gold
  visor, torso, backpack, arms, gloves, legs, boots as a signed-distance function in `objects.glsl`,
  shaded by a warm key light from the disk side plus a view fill, tinted by g (P6 recipe), × g⁴.
- **Segment tests for all objects**: each ray step's straight segment is mapped into the object's
  local frame (affine, so it stays straight); blobs use the exact closest approach, the astronaut is
  sphere-traced inside a bounding sphere. Fixes blob aliasing from 0.25 rs ray steps.
- **Orientation**: the figure cartwheels (spin on the clock you see, so it freezes with the image);
  `tidalAlignment` (smoothstep of K/r³) locks it feet-first: ~r 1.8 for Cygnus X-1, never for Sgr A*.
  Tidal stretch is applied radially in world space (×s along, ×1/√s across, volume preserved).
- **Clocks**: `HistorySample.tau`; THROW panel shows the clock you see (freezes) vs its own clock
  (continues, "inside the horizon"), where you see it, g, and head-to-foot tide for a 2 m body.
- **Last signal** (`src/audio/signal.ts`, Web Audio): one beep per FIGURE.beepPeriod of the object's
  own time, heard when the seen clock ticks, pitch 660 Hz × g; slows, deepens, stops. L toggles.
- **Delayed-image trail**: up to 6 translucent ghost markers (`KIND_GHOST`) of where the last object
  was seen 1.5, 3, … rs/c ago; they bunch at the horizon. Shader slots: OBJECT_MAX + 6 = 22.
- Ride-along: the ridden object is not drawn in its own PIP; PIP moved to bottom-right (the DISK
  panel covered it) with a label showing the rider's own clock and r.
- Throws are released 1.6 half-heights ahead of the ship (never inside r = 1.05).

### Deviations / [APPROX]
- Figure size 0.2 rs half-height (~12 km at Cygnus X-1): visual, like AVATAR_RADIUS. Tide readout
  uses a real 2 m body.
- Tidal alignment is a smoothstep stand-in for tidal torque. Ghost trail is a visual aid, not a
  physical image. Web Audio was planned for Stage 9; only this signal beep is implemented.
- Throwing straight down puts the stretch along the line of sight; the briefing says to strafe.

### Verification
- `npm test`: PASS (14 files, 59 tests; new `tests/figure.test.ts`). `npm run build`: PASS.
- Headless Chrome (D3D11): figure renders up close at r = 3 (visor, limbs, lighting), tumbles,
  locks feet-first, reddens and fades; full fall from r = 10 at 4×: seen clock stalls at 1.83 ms vs
  own clock 1.89 ms through the horizon; lensed ring at the shadow edge; ride-along PIP and label OK.
  Audio NOT verified (headless); interactive play-testing NOT DONE.


## Post-Stage-7: performance + immersion pass (awaiting human approval)

Request: "the simulation is not smooth … make use of the GPU and make it faster", "not very immersive".

### Profile (1600×900, Intel UHD via D3D11, GPU ms per frame measured with a 1-pixel readPixels sync)
| scene | before | after (full res) |
|---|---|---|
| sandbox r=10 | 29.7 | 25.7 |
| throw, 4 astronauts | 99.5 | 41.6 |
| time-dilation lab r=1.1 | 60.6 | 52.9 |
| see-yourself | 26.5 | 25.2 |
Remaining cost is the geodesic integration itself plus bloom; dynamic resolution absorbs it
(0.75 scale ≈ 17.5 ms). Before the change, live fps with 4 astronauts + ride-along was 2.7.

### Changes
- **Objects (shader)**: a Schwarzschild ray stays in one plane through the hole, so each ray first
  builds a bitmask of objects whose bounding sphere (s·R·1.1) crosses that plane — most rays test
  nothing. Survivors are tested only inside their phi window (`objectPhiGap`), with a cheap
  segment-to-centre distance reject before the local-frame / sphere-trace test. Exact: no change to
  what is hit.
- **Ray loop**: one world point per step shared by disk, object and avatar tests (three cos/sin
  pairs → one); disk side carried between steps.
- **[APPROX] far-field step**: dPhi ×3 when u < 0.15 (r > 6.7), extending S2-R8's adaptive step.
  A/B screenshots at r = 10 are pixel-identical. Needs sign-off since it touches integration accuracy.
- **Dynamic resolution** (S1-R8 spirit): render scale 0.5–1.0, lowered when 0.5 s windows average
  < 50 fps, raised after two windows > 57 fps; HUD shows "resolution N% (auto)" when below 100%.
- **GPU selection**: `powerPreference: "high-performance"` (asks for the discrete GPU on dual-GPU
  laptops; the browser/OS may still choose the integrated one — Windows Graphics settings can force
  it). MSAA off (the image goes through the composer, so it only cost bandwidth).
- **DOM**: HUD, clocks, THROW readout and PIP label refresh at 10 Hz instead of every frame.
  Fixed: the "outside world ×N (time warp)" HUD line was pushed after the HUD had drawn, so it never showed.
- **Immersion**: "Start experience" enters fullscreen; leaving fullscreen (Esc) opens the pause menu;
  panels fade to 40% while flying; DISK sliders collapsed by default; ambient sound
  (`src/audio/ambient.ts`): drone louder/lower near the hole (pitch tied to √(1−1/r)), thruster
  whoosh with speed. Artistic, not physical. L mutes all sound.

### Verification
- `npm test`: PASS (14 files, 59 tests). `tsc -b`: PASS.
- Headless Chrome (D3D11): no shader/console errors; astronauts + lensed images + ride-along render;
  far-field step A/B identical. Audio, fullscreen and the discrete-GPU choice NOT verified (headless);
  real-display fps NOT measured (headless rAF is not vsync-bound) — please play-test.


## Post-Stage-7: photon-sphere self-view in See Yourself (awaiting human approval)

Request: implement the self-view ideas (directional avatar, light delay, lap labels, radius slider,
guided look-around, thrust note) in See Yourself and make it immersive. New features, not Stage 8.

### Physics
- `src/physics/selfImage.ts`: static observer at r launches light at elevation ψ (u′ = −u√f·tanψ),
  integrates u″ = −u + 1.5u² and dt/dφ = (1/b)/(f u²), bisects ψ so that u(2πn) = 1/r.
  r = 1.5: ψ = 0, lap 1 = 16.324 rs/c distant = 9.425 own clock (exactly 3√3π and 3π);
  r = 1.4: band +7.25°; r = 1.7: −11.23°. Lap 2 is ≈ e^2π ≈ 537× thinner. Self-image g = 1 exactly
  (same static emitter and receiver).
- Shader: accumulates the same dt along every ray (invB from the ray's own u, w) and draws your body
  as it was then: orientation from a 40-sample history (1 rs/c spacing), helmet blink and lamp flash
  from proper time τ − dt·√f.

### Visuals / UX
- Avatar: a pilot figure (sdAstronaut + helmet beacon) with the eye at the helmet; red port light
  (left glove), green starboard (right), lit amber backpack strip, gold visor. Looking forward shows
  your back, backward your visor, sideways your lights.
- Scenario: start level at r = 1.5 on +Y (shadow = lower half of the sky), disk off, new briefing.
- SELF VIEW panel: radius slider 1.40–2.00, band elevation and offset from view centre, body size
  in pixels, lap 1/2 delays (rs/c and real time at the selected hole), which side of you this view
  shows, lamp-flash countdown, guided-turn progress; ▶ lap 1 ◀ screen-edge markers.
- Keys (See Yourself): U zoom 1/8/32/128×, P lamp flash, J guided turn, I lap labels.
- Corrected the briefing's zoom steps: from the default 1× view, two U presses select 32×;
  the third selects 128×. Moved the camera point from inside the solid helmet to just outside
  the visor so returning rays can resolve the full astronaut instead of only a bright strip.
  Raised the pilot's ambient shader illumination so its suit silhouette remains visible against
  the dark photon-sphere band.
- Added two enlarged, side-by-side SDF avatar portraits on the self-image band as an explicit
  visual aid; the geodesic ray tracing is unchanged.

### Deviations / [APPROX]
- AVATAR_RADIUS 0.06 → 0.15 rs (visual; the figure replaces the sphere). Band slope ~230 rad⁻¹, so
  even 0.15 rs is ~1 px at 1×; `avatarBandGlow` draws coverage-weighted light for sub-pixel bands.
- The image uses your current position (not your past position) and g = 1 also while moving.
- Ray steps near u ≈ 2/3 unchanged (h = dPhi/2); the step boost (×3) already covers 2–3 laps.

### Verification
- `npm test`: PASS (15 files, 68 tests; new `tests/selfView.test.ts`: lap delays, band above/below,
  e^2π thinning, history sampling, side seen, flashes). `tsc -b`: PASS.
- Headless Chrome (D3D11): no new shader errors; band continuous at 1× on the horizon; at 32×/128×
  helmet, amber strip, grey pack resolved; looking back shows the gold visor. Delay measured: turned
  90° with the clock paused, resumed at 4×; image switched between 15.45 and 17.71 sim units
  (predicted 16.32). Lamp flash seen returning in the band.
  Real-display smoothness, audio and the slider by mouse NOT verified — please play-test.

## Accretion physics update

- `physics/accretion.ts` (new): exact Novikov-Thorne Schwarzschild flux shape Q/rho^3 (peak 4.7755 rs),
  `diskOmega` (spin-dependent pattern rate), `kerrIscoRs` (display only), debris circularisation
  radius and pericenter. `sky.glsl` `diskEmission` now uses the NT shape (polynomial near rho = 3 for
  float32) instead of (r/rIn)^-0.75; displayK/peakK/soft-knee colour mapping untouched.
- `scale.ts`: `thinDiskPeakTemperature` is now exact NT (0.813x the old value: Sgr A* ~1.54e5 K,
  M87* ~2.47e4 K, Cyg X-1 ~2.19e6 K); added accretion/Eddington rates, TDE fallback time, Eggleton lobe.
- Spin presets (literature, uncertain): Sgr A* 0.9, M87* 0.9, Cyg X-1 0.998. [APPROX] only the pattern
  angular velocity 2/((2rho)^1.5 + s a*) uses it; gas velocity, redshift, ISCO (3 rs) stay Schwarzschild.
- Disk radius: drawn radius = min(physical, DISK.renderMaxRs = 40). Physical: 0.9 x Eggleton lobe for
  Cyg X-1 (~1.7e5 rs); Sgr A* 1e3 rs, M87* 1e4 rs are order-of-magnitude [APPROX]. Previously fixed 15 rs.
- TDE (`sim/tde.ts`, `objects.drainDisruptions`): a sun crossing its tidal radius with r > 1 queues a
  disruption; debris circularises at r_c = L^2 + sqrt(L^4 - 3L^2) (no flare if L^2 < 3 or plunge). [APPROX]
  fallback t^-5/3 capped at Eddington, t_min shown as a 20 sim-unit time-lapse, runs on sim time, single
  slot; shader flare = shape*(1 + boost*ring) plus a downstream-decaying hot arc at the impact azimuth
  (fixed in space).
- Tests: 91 (was 73): accretion.test.ts, tde.test.ts, scale additions. `tsc -b`, `vitest run`, `npm run build` PASS.
  Headless Chrome (D3D11): shader compiles, only pre-existing X4000 warnings; flare appearance and the
  wider 40 rs disk look NOT play-tested.

