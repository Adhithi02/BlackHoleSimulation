# SPEC.md — Immersive Black Hole Simulator (BHSIM)

Audience: an AI coding agent (GitHub Copilot agent mode). Read this whole file before writing code.
Owner/reviewer: the human student. The human approves each stage before the next one starts.

---

## 0. Agent protocol (MUST follow)

1. Build ONE stage at a time, in this order: 1, 2, 3, 4, 4B, 5, 6, 7, 8, 9. Stage 10 is optional and only on request. (Stage 4B is a real stage and needs its own approval.)
2. Do NOT start stage N+1 until the human writes `APPROVED STAGE N`.
3. Implement only what the current stage lists. Do not add features from later stages "while you're there".
4. Every requirement has an ID (`S3-R2`). Keywords: MUST = mandatory, SHOULD = do unless blocked (explain if skipped), MAY = optional.
5. Tags in the physics reference: `[EXACT]` = implement as written and verify with tests; `[APPROX]` = deliberate simplification, implement as written and do NOT "fix" it into something more complex.
6. If a requirement is ambiguous or a formula seems wrong, stop and ask. Do not silently change physics.
7. Keep a `PROGRESS.md` (you own it). Never edit this SPEC.md.
8. At the end of each stage, output a **Stage Report** and stop:
   - What was built (bullets), files added/changed
   - How to run (`npm run dev`) and how to run tests (`npm test`)
   - Result of every item in the stage's "Automated tests" and "Human verification" lists (PASS/FAIL/NOT DONE + one line)
   - Known issues and any deviations from this spec
9. Commit once per stage with message `stage N: <title>`. Tests from earlier stages must still pass.
10. Prefer small, readable modules. Physics lives in `src/physics/` as pure TypeScript with unit tests; the GLSL mirrors it.

---

## 1. Project summary and hard constraints

An interactive, immersive first-person simulator of a non-spinning (Schwarzschild) black hole, for two labs: astrophysics (concepts shown correctly) and computer graphics (a GPU shader pipeline is the core technical component).

Constraints:
- C1. User interaction and immersion are the top quality criteria. The user is a spacecraft/observer moving freely in 3D, can look around 360°, pause time, fall in, and throw objects in.
- C2. "Physically inspired representation": qualitatively and structurally correct, not research-grade numerics. Where simplified, it is tagged `[APPROX]` and must be disclosed in the in-app credits (Stage 9).
- C3. Simple architecture. One main full-screen fragment shader, one CPU physics module, one HUD layer.
- C4. Real-time on a mid-range GPU (target ≥30 fps at default quality).
- C5. Output on a normal screen with mouse and keyboard. VR is NOT required.
- C6. Not full-time project: keep each stage reviewable in a short session.

Not in scope for Stages 1–9: spinning (Kerr) black holes, VR, networking, mobile touch controls, asset-heavy art.

---

## 2. Tech stack and repo layout

Stack (fixed; ask the human before changing):
- TypeScript + Vite
- Three.js (only as WebGL2 wrapper: renderer, `ShaderMaterial` on a full-screen quad, cubemap texture, `EffectComposer` for bloom). Do NOT use Three.js scene-graph features for the physics.
- GLSL ES 3.00 shaders, imported as raw strings (`?raw`).
- Vitest for unit tests.
- HUD and panels: plain DOM + Canvas 2D. No UI framework.
- Audio (Stage 9): Web Audio API, synthesized (no audio files).

```
bhsim/
  SPEC.md  PROGRESS.md  README.md
  index.html  vite.config.ts  tsconfig.json  package.json
  public/sky/                      # optional user-supplied sky maps (cubemap faces or equirect)
  scripts/make_sky.ts              # procedural placeholder sky generator
  src/
    main.ts                        # bootstrap + main loop
    config.ts                      # ALL tunable constants (see §3.4)
    input/controls.ts              # keyboard, mouse (pointer lock), key map
    sim/clock.ts                   # sim time / real time separation
    sim/observer.ts                # observer state machine (hover/free-fall/orbit/free-cam)
    sim/objects.ts                 # thrown objects (Stage 7)
    physics/units.ts               # constants, f(r), r*, helpers
    physics/nullGeodesic.ts        # CPU reference light-ray integrator
    physics/timelike.ts            # CPU particle/observer geodesics
    physics/observerRay.ts         # camera → ray initial conditions (Path A/B)
    physics/redshift.ts            # g-factor recipe
    physics/kruskal.ts             # Penrose diagram mapping (Stage 8)
    render/renderer.ts             # Three.js setup, uniforms, passes
    render/shaders/common.glsl  ray_init.glsl  integrate.glsl  sky.glsl
                    disk.glsl  objects.glsl  avatar.glsl  post.glsl
    ui/hud.ts  ui/panels/*.ts      # HUD, Penrose, light cone, lensing lab
    ui/menu/*.ts                   # briefing overlay, pause menu, main menu (Stages 4B, 9)
    scenarios/types.ts             # ScenarioDef (see Stage 4B)
    scenarios/index.ts             # registry + loadScenario/restartScenario
    scenarios/<id>.ts              # one data-only file per experience
    audio/audio.ts
  tests/*.test.ts
```

---

## 3. Conventions

### 3.1 Units and coordinates
- Geometric units: `G = c = 1`, Schwarzschild radius `rs = 1`. All distances are in rs. `f(r) = 1 − 1/r`.
- World frame: black hole at origin, right-handed, +Y up, disk default axis = +Y.
- Key radii: horizon `r = 1`; photon sphere `r = 1.5`; ISCO `r = 3`; critical impact parameter `b_crit = 3√3/2 ≈ 2.598076`.
- Static observer local frame: orthonormal axes with radial axis = `r̂ = P/|P|`. Direction vectors are plain Euclidean 3-vectors in this frame (angles are physically real there).

### 3.2 Two clocks (core design rule)
- **Real time**: drives camera, input, UI. Never paused.
- **Sim time**: drives physics (objects, disk phase, ship clock). Has a speed multiplier in `[0, 4]`. Pause = multiplier 0.
- The shader is stateless: it redraws everything every frame from uniforms. A paused scene stays fully explorable.

### 3.3 Controls (defaults; all in `config.ts`)
| Input | Action |
|---|---|
| Click canvas | capture mouse (pointer lock) |
| Esc | release mouse and open the pause menu (Stage 4B onward); sim time is paused while the menu is open |
| Mouse | look (full 360°, no gimbal lock: use a quaternion orientation) |
| W/S, A/D, Q/E | forward/back, left/right, down/up relative to view |
| R / F | move radially away from / toward the hole |
| Shift / Ctrl, mouse wheel | speed boost / slow, adjust base speed (log scale) |
| Space | pause / resume sim time |
| `[` / `]` | sim speed down / up |
| 1–4 | teleport presets (see 3.4) |
| B / V | save bookmark / cycle bookmarks |
| Z / X / C / G | free-cam / free-fall / orbit / hover (Stage 5+) |
| Left mouse (hold/release) | charge / throw object (Stage 7) |
| T | cycle thrown object type (Stage 7) |
| O | toggle ride-along camera on last thrown object (Stage 7) |
| H | toggle HUD, P photo mode, M mute, L lensing lab (Stage 8) |
| N / K | toggle navigation panel / sky reference grid (Stage 4) |

### 3.4 `config.ts` defaults
```
R_PLAY = 100          # playable radius (rs)
R_MIN_FREECAM = 1.02  # closest approach in free-cam/hover
R_ESCAPE = 200        # integrator stops here; ray treated as "at infinity"
PRESETS = [10, 3, 1.5, 1.1]   # keys 1..4, in rs
DISK = { rIn: 3, rOut: 15, inclinationDeg: 75, T0: 12000, spinSign: +1 }
QUALITY = {
  LOW:   { renderScale: 0.5,  maxSteps: 120, dPhi: 0.06 },
  MED:   { renderScale: 0.75, maxSteps: 250, dPhi: 0.04 },
  HIGH:  { renderScale: 1.0,  maxSteps: 500, dPhi: 0.025 },
  PHOTO: { renderScale: 1.0,  maxSteps: 2000, dPhi: 0.01, accumulate: true }
}
AVATAR_RADIUS = 0.06   # visual scale, disclosed as non-physical
OBJECT_MAX = 16
TIDAL_K = 2.0          # slider range [0.01, 20]
DTDTAU_CLAMP = 40
```

---

## 4. Physics reference

All formulas use rs = 1. `u = 1/r`, `f = 1 − u`.

### P1. Light rays in a Schwarzschild plane `[EXACT]`
```
d²u/dφ² = −u + 1.5 u²
(du/dφ)² = 1/b² − u²(1 − u)          # first integral, b = impact parameter
```
- Each camera ray lies in the plane through the hole center, the camera position, and the ray direction. Basis: `e1 = r̂_cam`, `e2 =` unit tangential component of the (static-frame) view direction.
- Point on the path at swept angle φ: `P(φ) = (1/u)(cosφ·e1 + sinφ·e2)`.
- Integrate state `(u, w = du/dφ)` with RK4 in fixed `dΦ` steps (from `QUALITY`). Always trace *backward* from the camera, with φ increasing.
- Termination:
  - `u ≥ 1` while started outside (r0 > 1) → **captured** (black).
  - `u ≤ 1/R_ESCAPE` → **escaped**. Final direction:
    `dr/dφ = −w/u²`, `r̂φ = cosφ·e1 + sinφ·e2`, `φ̂ = −sinφ·e1 + cosφ·e2`,
    `dir = normalize( (dr/dφ)·r̂φ + r·φ̂ )`.
    Use this tangent, NOT the position direction (position-direction is wrong by up to b/r radians).
  - Step cap reached → treat as captured (near-critical rays).
- Radial rays (`sinψ < 1e-4`): inward = captured, outward = escape along `r̂`.
- Do not assume monotonic `u`: rays can turn around (outward rays from inside the photon sphere can fall back in; rays near b_crit wind several times). The integrator must handle sign changes of `w` naturally.

### P2. Camera pixel → ray initial conditions `[EXACT]`
Given pixel view direction `n'` (unit, in the observer's own frame).

**Path A — observer outside the horizon (r > 1.0001).** Observer moves with local velocity `v⃗` (3-vector, |v|<1, γ=1/√(1−v²)) relative to the local static frame (v⃗ = 0 for hover/free-cam).
```
k' = −n'                       # photon propagation direction in observer frame
k'∥ = k'·v̂ ,  v = |v⃗|
E_s = γ(1 + v⃗·k')              # photon energy in static frame (observer-frame energy = 1)
k̂_s = ( k' + [γ(k'∥ + v) − k'∥]·v̂ ) / E_s
n_s = −k̂_s                    # aberrated view direction in static frame
ε = √f · E_s                   # conserved Killing energy per unit observer-frame energy
c_s = n_s·r̂ ,  w0 = −c_s·√f / ( r·√(1 − c_s²) )     # initial du/dφ
```
Sky frequency ratio: `g_sky = ν_obs/ν_sky = 1/ε`.

**Path B — observer inside the horizon (r ≤ 1.0001).** Only radial free-fall is supported inside `[APPROX]` (tangential motion discarded at crossing). Observer has Killing energy `E_o` and radial proper velocity `ṙ_o < 0`. `c = n'·r̂`.
```
ε   = E_o − c·ṙ_o
p^r = ṙ_o − c·E_o              # photon forward radial momentum
ℓ   = r·√(1 − c²)
w0  = p^r / ℓ
g_sky = 1/ε
```
Consistency test: for radial free-fall at r = 1.2, Path A and Path B give the same `ε` and `w0` (tolerance 1e-6).
Note: the orbit equation is regular at u = 1, so rays pass through the horizon in (u, φ) with no special handling.

### P3. Clocks and motion of observers `[EXACT]`
- Static/hover: `dτ/dt = √f`. Proper acceleration to hover: `a = 1/(2 r² √f)`.
- Radial free-fall from rest at `R`: `E = √(1 − 1/R)`, `ṙ = −√(E² − f)`, `dt/dτ = E/f`. Local radial velocity vs static frame: `v_r = ṙ/E`. Proper time R→0: `τ = (π/2)·R^{3/2}`.
- Circular orbit (r > 1.5): `dφ/dt = √(1/(2r³))`, `dτ/dt = √(1 − 1.5/r)`, local speed `v = √(1/(2(r−1)))`, stable only for `r ≥ 3`. At r = 3: v = 0.5.
- Free-fall clock display: `dτ/dt = f/E`.

### P4. Timelike geodesics for objects and ship `[EXACT]`
Per unit mass, constants `E, L`:
```
r̈ = −1/(2r²) + L²/r³ − 1.5 L²/r⁴
φ̇ = L/r² ,   ṫ = E/f ,   ṙ² = E² − f(1 + L²/r²)
```
RK4 in proper time τ: `dτ ≤ 0.01` for r < 5, else `≤ 0.05`. Re-normalize `E` consistency check each 1000 steps (drift < 1e-4).
Initial conditions from a local velocity `(v_r, v_t)` in the static frame at r > 1, `γ = 1/√(1−v²)`:
```
E = γ√f ,  L = r·γ·v_t ,  ṙ = γ·v_r·√f
```
Circular orbit: `L² = 0.5 r²/(r − 1.5)`, `E = (r − 1)/√(r(r − 1.5))`.
Local velocity back from state: `v_r = ṙ/E`, `v_t = L√f/(r·E)`.
Objects move in their own orbital plane (plane through the origin containing initial position and velocity).

### P5. Redshift recipe `[EXACT]` given P1–P4
`g = ν_obs/ν_emit`. For an emitter at radius `r_e > 1` with local velocity `v⃗_e` relative to its static frame (|v|<1, γ_e):
```
k̂_fwd = −normalize( ( (dr/dφ)/√f_e )·r̂φ + r_e·φ̂ )   # photon direction at emitter, static-frame components
g = √f_e / ( ε · γ_e · (1 − v⃗_e·k̂_fwd) )
```
(`dr/dφ`, `r̂φ`, `φ̂` evaluated at the hit point; `ε` from P2.)
Checks: static emitter and static camera → `g = √f_e/√f_c`. Emitter at infinity at rest → `g = 1/ε`.
- Disk gas at radius r: `v⃗_e = √(1/(2(r−1))) · (spinSign · ŷ_d × r̂_hit)` with `ŷ_d` the disk axis.
- Objects: `v_r = ṙ/E`, `v_t = L√f/(rE)` along the object's tangential direction.
Appearance: observed temperature `T_obs = g·T_em`; intensity `I_obs = g⁴·I_em` (bolometric); map T→RGB via a blackbody LUT texture.

### P6. Sky color shift `[APPROX]`
```
tint  = normalize(vec3(g^−0.8, 1.0, g^0.8)) * sqrt(3.0)
gain  = clamp(g^3, 0.02, 30)
sky_rgb' = sky_rgb * tint * gain      # then tone-map
```

### P7. Retarded time (why things appear to freeze) `[APPROX]`
Tortoise coordinate `r* = r + ln|r − 1|` (clamp `|r−1| ≥ 1e-4`).
Apparent emission time for an emitter at `r_e` seen by a camera at `r_c`: `t_emit = t_cam − |r*(r_c) − r*(r_e)|`.
Used for objects' apparent position and disk phase. Sim clock = distant coordinate time `t`; per frame `dt = min(dt/dτ_ship, DTDTAU_CLAMP) · dτ_ship`.
Disk gas azimuth: `φ_gas(r) = Ω(r) · t_emit`, `Ω = √(1/(2r³))`.

### P8. Tidal stretch `[APPROX]`
Visual stretch along `r̂`: `s = 1 + TIDAL_K · (1/r)³`; transverse scale `1/√s`. Slider presets: stellar-mass-like `K = 8`, supermassive-like `K = 0.02`.

### P9. Penrose diagram worldline `[EXACT]`
For radial free-fall use ingoing Eddington–Finkelstein time `v = t + r*`, regular across the horizon:
```
dv/dτ = 1 / (E − ṙ)
V = e^{v/2} ,   U = −(r − 1)·e^{r} / V
ũ = atan(U), ṽ = atan(V)
x = (ṽ − ũ)/2 ,  y = (ṽ + ũ)/2        # plot coordinates
```
Checks: `U = 0` exactly at r = 1 (horizon, 45° line); `U>0` for r<1; the worldline ends on `U·V = 1` (singularity) as r→0.
Light cones in ingoing EF `(v, r)`: ingoing edge `(dv,dr)=(0,−1)`, outgoing edge `(2, f)`; at r=1 outgoing edge is vertical; for r<1 both edges point inward.

### P10. Lensed images of a star at infinity `[EXACT]`
For a static camera at `r0` and a star at sky direction `s`: all images lie in the plane spanned by `r̂_cam` and `s`. Sweep the in-plane view angle `ψ ∈ (−π, π)`, compute the final escape direction angle with P1 (`φ_final(ψ)`), and root-bracket `φ_final(ψ) ≡ Φ_star (mod 2π)`. Branches: primary (same side), secondary (opposite side), higher orders near the shadow edge.
Checks: star directly behind the hole, camera at 100: Einstein ring radius ≈ `√(2/r0)` rad ≈ 0.141 rad ≈ 8.1° (5% tolerance).

---

## 5. Stages

---

### STAGE 1 — Engine shell: sky, camera, free movement, boundary

**Goal:** a running app showing a star sky in which the user flies freely inside a bounded region. No black hole yet.
**Depends on:** nothing.

Requirements
- S1-R1 (MUST) Vite + TS project, `npm run dev`, `npm test` (Vitest), `npm run build`.
- S1-R2 (MUST) Three.js full-screen quad `ShaderMaterial` that renders the sky from a cubemap by view direction. Camera is a quaternion-based free camera (no gimbal lock), pointer-lock mouse look, WASD/QE/RF movement, speed boost/slow, log-scale wheel speed.
- S1-R3 (MUST) `scripts/make_sky.ts` generates a placeholder procedural cubemap (≥1024² per face): many point stars with varied color and brightness, a soft Milky Way band, a few faint galaxies. Config path allows swapping in a real map from `public/sky/` without code changes.
- S1-R4 (MUST) Playable ball of radius `R_PLAY` around the origin. Soft boundary: from 90% of `R_PLAY` the ship decelerates and is pushed back; HUD shows "leaving simulation area". No visible wall.
- S1-R5 (MUST) A marker (small emissive sphere or glowing point) at the origin so the user can orient. It is a placeholder and is removed in Stage 2.
- S1-R6 (MUST) Minimal HUD: FPS, distance from origin in rs, speed. `H` toggles it.
- S1-R7 (MUST) `config.ts` exists with all §3.4 constants; no magic numbers elsewhere.
- S1-R8 (SHOULD) Resize handling and `renderScale` support (from `QUALITY`) via a render target.

Implementation notes
- The sky is at infinity: the cubemap is sampled by direction only, so translation causes no parallax. This is correct and intended.
- Keep camera state as `{ position: Vec3, orientation: Quat }`; build `right/up/forward` each frame and pass to the shader as `mat3`.

Pitfalls
- Equirect pole pinching: use a cubemap.
- Pointer lock must be re-requested after Esc; ignore mouse deltas when not locked.

Automated tests
- T1.1 quaternion look: rotating 360° returns to the original basis (tolerance 1e-6).
- T1.2 boundary: a position update beyond `R_PLAY` is clamped to ≤ `R_PLAY`.

Human verification
- H1.1 Stars visible in all directions, varied colors, a Milky Way band, no seams on cube edges, no pole pinching.
- H1.2 Looking straight up/down and rotating the mouse feels normal (no flip).
- H1.3 Flying toward the boundary slows you and warns; you cannot leave.
- H1.4 Sky does not shift as you translate (no parallax), by design.
- H1.5 ≥60 fps at HIGH on the reviewer's machine.

Out of scope: black hole, lensing, disk, time control.
**STOP and report.**

---

### STAGE 2 — Schwarzschild lensing shader (the core renderer)

**Goal:** a correct black hole shadow and lensed sky for a static camera at any radius.
**Depends on:** Stage 1.

Requirements
- S2-R1 (MUST) Implement `physics/nullGeodesic.ts` (P1) and `physics/observerRay.ts` Path A for a static observer (v⃗ = 0). Pure functions, fully unit-tested.
- S2-R2 (MUST) Mirror P1 and Path A in GLSL (`ray_init.glsl`, `integrate.glsl`): per pixel, build `n'` from the pixel and FOV, build the ray plane, RK4 integrate with `maxSteps`/`dPhi` from the active quality tier, and either output black (captured) or sample the sky with the P1 final direction.
- S2-R3 (MUST) Apply P6 sky color shift using `g_sky = 1/ε` (for a static camera `g_sky = 1/√f_cam`; the sky is bluer when the camera is deep in the well).
- S2-R4 (MUST) Remove the Stage 1 origin marker. The horizon appears as pure black.
- S2-R5 (MUST) Camera minimum radius `R_MIN_FREECAM`. The camera is a static (hover) observer at its position.
- S2-R6 (MUST) Debug modes (key `F3` cycles): 0 = normal, 1 = flat sky without lensing (for comparison), 2 = color by outcome (captured/escaped/step-cap), 3 = color by number of full windings, plus an overlaid circle showing the analytic shadow radius (`sinψ_sh = b_crit·√f/r`).
- S2-R7 (SHOULD) Handle radial rays and `sinψ→0` without NaNs.
- S2-R8 (SHOULD) Adaptive `dΦ`: smaller steps when `u` is large (near the hole).

Pitfalls
- Using the position direction instead of the tangent direction for the escape direction (see P1).
- NaNs when `1 − c_s² → 0` (radial rays) and when `w0` is huge: clamp and special-case.
- Fixed `dΦ` can overshoot at the final escape step; use the last step's tangent.
- Do not compute lensing in screen space; every pixel must trace its own ray.

Automated tests (CPU reference)
- T2.1 Photon sphere: a ray at r0 = 1.5 with local angle 90° has `u` constant (u = 2/3, w = 0) over 2π (drift < 1e-6).
- T2.2 Shadow size: sin of the shadow half-angle for r0 = 3 equals `0.7071` (45°); r0 = 1.5 gives 90° (half the sky); r0 = 100 gives ≈ 1.48° (tolerance 1%).
- T2.3 Weak-field deflection: for r0 = 1000, impact parameter b = 50, deflection ≈ `2/b` = 0.04 rad (tolerance 3%).
- T2.4 Capture/escape: rays with `b < b_crit` looking inward are captured; `b > b_crit` escape.
- T2.5 Flat limit: with the potential term disabled (debug flag), integrator returns straight lines.

Human verification
- H2.1 From r ≈ 10: black circular shadow, thin bright ring hugging its edge made of repeated sky images, stars near the shadow stretched into arcs.
- H2.2 The debug analytic shadow circle matches the shadow edge from r = 100, 10, 3.
- H2.3 At r = 1.5 exactly half the sky is black; at r < 1.5 the sky shrinks into a smaller and smaller bright window.
- H2.4 A star directly behind the hole forms a ring when the camera is aligned (visible as a smeared ring of sky).
- H2.5 Moving the camera: the effect is continuous with no popping.
- H2.6 No NaN speckles at any camera angle (test straight at, away from, and tangential to the hole).
- H2.7 Mode 1 vs normal toggling clearly shows the lensing difference.

Out of scope: disk, objects, time, falling in.
**STOP and report.**

---

### STAGE 3 — Accretion disk with relativistic appearance

**Goal:** the glowing disk bent over and under the hole, with beaming and redshift.
**Depends on:** Stage 2.

Requirements
- S3-R1 (MUST) Thin equatorial disk, axis tilted by `DISK.inclinationDeg` about the world X axis, radii `[rIn, rOut]` (default 3 to 15, the inner edge at the ISCO).
- S3-R2 (MUST) During ray integration, detect crossings of the disk plane (sign change of `P·n_d` between steps), refine the hit point (linear or secant), test radius bounds. Record up to 3 hits per ray (primary, secondary, tertiary image) and composite front-to-back.
- S3-R3 (MUST) Emission: temperature `T_em(r) = T0 · (r/rIn)^(−3/4)`, procedural turbulence texture (polar fbm) rotating with differential rotation `φ_gas(r) = Ω(r)·t` (use sim time for now; retarded time arrives in Stage 5/7).
- S3-R4 (MUST) Apply P5 for gas orbiting in `spinSign` direction: `g` factor, `T_obs = g·T_em`, `I_obs = g⁴·I_em`, blackbody LUT → RGB, then HDR → tone map.
- S3-R5 (MUST) Bloom post-process on bright regions (Three.js `UnrealBloomPass` or equivalent).
- S3-R6 (MUST) UI/dev controls: inclination slider, disk brightness, spin direction toggle, toggles for gravitational redshift and Doppler/beaming separately (debug) to isolate each effect.
- S3-R7 (SHOULD) Soft inner/outer falloff in opacity; disk is semi-transparent so lower images show through.

Pitfalls
- Sign of the photon angular momentum: the backward ray runs opposite to the photon. If beaming looks mirrored (the receding side bright), you have the wrong sign. Verify with H3.2.
- Aliasing of thin disks: refine hits and keep a small thickness/opacity ramp.
- Count hits across the whole path; do not stop at the first.

Automated tests
- T3.1 `g` check: static emitter at r_e = 3, static camera at r_c = 10 → `g = √f(3)/√f(10)` (1e-9).
- T3.2 Orbital speed at ISCO: `v = 0.5` (1e-9).
- T3.3 Disk plane hit finder returns correct radius for a hand-constructed ray.

Human verification
- H3.1 Near edge-on (inclination 75–85°): primary disk plus an arc over the top of the shadow and a lower arc below the shadow (the classic look).
- H3.2 One side of the disk is clearly brighter and bluer (the side moving toward the camera); flipping `spinSign` mirrors the asymmetry.
- H3.3 Turning off Doppler removes the asymmetry; turning off gravitational redshift brightens the inner edge uniformly.
- H3.4 Face-on (inclination 0): a ring with a dark center, no asymmetry, symmetric rotation.
- H3.5 A thin bright photon ring is visible beyond the shadow.
- H3.6 Bloom looks natural, not blown out; tone mapping holds detail.

Out of scope: time pause controls, objects, falling in.
**STOP and report.**

---

### STAGE 4 — Time control, hover flight, presets, bookmarks, HUD

**Goal:** the sim has a proper clock, pause/slow-mo works, and the user can fly anywhere around the hole.
**Depends on:** Stage 3.

Requirements
- S4-R1 (MUST) `sim/clock.ts` implements the two-clock rule (§3.2): speed multiplier `[0, 4]`, Space pauses, `[`/`]` adjust, display multiplier on the HUD.
- S4-R2 (MUST) Hover/free-cam movement uses proper distances: radial step `dr = Δ_proper · √f`, tangential steps unchanged. Speed in the HUD is local proper speed. Clamp at `R_MIN_FREECAM` and `R_PLAY`.
- S4-R3 (MUST) Disk phase and the sim clock advance only with sim time. When paused the disk freezes but the camera remains fully controllable.
- S4-R4 (MUST) Presets (1–4 → r = 10, 3, 1.5, 1.1): teleport instantly, keep the view direction pointing at the hole. Bookmarks: `B` saves `{position, orientation}`, `V` cycles.
- S4-R5 (MUST) HUD: `r` in rs, local speed, sim speed, distant clock `t`, ship proper time `τ`, time-dilation ratio `dτ/dt = √f` (displayed as "1 s here = X s far away"). Togglable with H.
- S4-R6 (MUST) Log-scaled movement speed so control feels right at 100 rs and at 1.1 rs (speed ∝ distance to the horizon, with a floor).
- S4-R7 (SHOULD) Smooth acceleration/damping on movement for a floaty-immersive feel; mouse sensitivity setting.
- S4-R8 (MUST) Navigation panel (`ui/panels/nav.ts`, Canvas 2D, bottom-left, about 220 px wide, collapsible, key `N`, default ON). Purpose: spatial awareness, because lensing makes the view hard to interpret. All data comes from sim state (position, orientation, velocity), never from reading back the render. It contains R9–R11 below.
- S4-R9 (MUST) Compass gizmo (Blender-style view gizmo): project world unit vectors into the camera frame (`x = v·right`, `y = v·up`, `depth = v·forward`) and draw labeled markers: **HOLE** (direction toward the black hole, large dark marker with ring), **AWAY** (opposite), **DISK-UP** (+Y, the disk axis), and ±X/±Z world axes in fixed colors. Markers with `depth < 0` (behind you) are drawn dimmed/smaller. The HOLE marker sits at the gizmo center when you look straight at the hole.
- S4-R10 (MUST) Two mini-maps (top view XZ and side view XY), each with the hole at the center and a **log radial scale**: `ρ(r) = 0.12 + 0.88·ln(r)/ln(R_PLAY)` for `r ≥ 1` (so r = 1 → 0.12, r = R_PLAY → 1), and `ρ = 0.12·r` for `r < 1` (continuous inside the horizon). Draw: horizon (filled black), photon sphere (1.5) and ISCO (3) as dashed circles, the disk (ring in the top view, tilted bar in the side view using `DISK.inclinationDeg`), the playable boundary, and the ship as an arrow showing its heading (projected forward vector), with a short fading trail. Direction is preserved; only radius is log-scaled.
- S4-R11 (MUST) Readouts under the maps: distance `r` in rs; bearing of the hole relative to the view center as "N° left/right, M° up/down" (0° / 0° when looking straight at it); angle above/below the disk plane; and (Stage 5+) radial speed "inward/outward v c".
- S4-R12 (MUST) Off-screen pointer: when the hole direction is outside the current field of view, draw an arrow at the screen edge pointing toward it, with a "HOLE" label and the angle to turn. Hidden when the hole is in view.
- S4-R13 (SHOULD) Sky reference grid (key `K`, default OFF): latitude/longitude lines every 15° drawn inside the sky lookup (so the grid is lensed too), anchored to the world frame with the +Y pole (disk axis) in cyan, +X in red, +Z in blue. The nav panel shows a small legend. Grid lines must be thin and anti-aliased (derivative-based width).
- S4-R14 (MAY) The compass shows the hole direction in the ship's own frame (aberrated when moving, via the inverse boost of P2). Until Stage 5 the static-frame direction is exact.

Automated tests
- T4.1 Clock: pause freezes sim time; real-time delta still advances.
- T4.2 Movement: radial step at r = 1.1 equals `Δ·√f`; at large r ≈ Δ.
- T4.3 Time dilation: at r = 3, `dτ/dt = √(2/3)` (1e-9).
- T4.4 Compass projection: ship at (0,0,10) looking toward the origin → the HOLE marker projects to (0,0) with `depth > 0`; looking the opposite way → `depth < 0` (drawn dimmed). Yawing the view 30° to the right puts the HOLE marker 30° to the left (assert the sign convention in the test and in the readout text).
- T4.5 Log radial map: `ρ(1) = 0.12`, `ρ(R_PLAY) = 1`, strictly increasing, and continuous at `r = 1` (value and no jump when crossing the horizon).
- T4.6 Off-screen test: with FOV 90° the hole at 120° from the view center → pointer shown; at 20° → hidden.

Human verification
- H4.1 Pause: disk stops rotating, you can still fly around, look in all directions, and approach/retreat.
- H4.2 Slow-mo is smooth; speed multiplier shown.
- H4.3 Presets land at expected distances (check HUD), shadow size matches Stage 2 expectations.
- H4.4 The two clocks diverge as you go closer (compare at r = 10 vs 1.1).
- H4.5 Flying feels controllable near the horizon (no jitter/runaway).
- H4.6 Spinning the view makes the HOLE marker move consistently in the compass; looking straight at the shadow centers the marker; looking away puts it behind (dimmed).
- H4.7 Flying toward the hole moves the ship dot inward on the maps, crossing the ISCO and photon-sphere circles at the right moments (compare with the HUD distance).
- H4.8 Turning away so the hole leaves the screen shows the edge arrow, and turning toward the arrow brings the shadow into view.
- H4.9 Sky grid (K): lines are visibly bent around the hole and form arcs/rings near the shadow edge; the cyan pole is the disk axis.
- H4.10 The panel is readable but small and does not hide the scene; N collapses it.

Out of scope: geodesic motion, falling in, objects.
**STOP and report.**

---

### STAGE 4B — Scenario system (experiences) and pause menu

**Goal:** the engine can load self-contained "experiences" (presets of the same engine) so a user can pick and experience each feature separately. Later stages add experiences by adding data files, not engine code.
**Depends on:** Stage 4.

Data format (`scenarios/types.ts`)
```ts
type ObserverModeId = 'FREECAM' | 'HOVER' | 'FREEFALL' | 'ORBIT';
interface ScenarioDef {
  id: string;                       // kebab-case, unique
  title: string;                    // menu card title
  summary: string;                  // one-line card text
  thumbnail?: string;               // path under public/thumbs/, optional
  start: {
    r: number;                      // starting radius in rs
    viewTowardHole: boolean;
    observerMode: ObserverModeId;
    paused: boolean;
    simSpeed: number;               // 0..4
  };
  allowedModes: ObserverModeId[];   // which of Z/G/X/C are enabled
  features: {
    disk: boolean; avatar: boolean; objects: boolean;
    panels: Array<'nav' | 'penrose' | 'lightcone' | 'lensinglab' | 'clocks'>;
    skyGrid: boolean;               // reference grid on the sky (Stage 4, key K)
    hud: 'minimal' | 'full';
  };
  params?: { diskInclinationDeg?: number; tidalK?: number; diskSpinSign?: 1 | -1; skyId?: string };
  briefing: { intro: string; tryThis: string[]; notice: string[] };   // 1 paragraph, 2–4 bullets, 2–4 bullets
}
```

Requirements
- S4B-R1 (MUST) `scenarios/index.ts`: registry (`registerScenario`, `getScenario`, `listScenarios`), `loadScenario(id)`, `restartScenario()`. `loadScenario` deterministically resets: clock, observer, camera, objects, feature flags, parameters, panels, HUD mode, and shows the briefing. Unknown id → falls back to `sandbox`.
- S4B-R2 (MUST) Feature flags gate both rendering (shader uniforms, e.g., `uDiskEnabled`) and UI (panels, HUD). A disabled feature must cost nothing in the shader (branch skipped).
- S4B-R3 (MUST) Briefing overlay (DOM): title, intro paragraph, "Try this" and "Notice this" lists, a Start button. A small `?` in the HUD reopens it. Starting dismisses it and locks the mouse.
- S4B-R4 (MUST) Pause menu (opened by Esc): Resume, Restart experience, Switch experience (temporary plain list of registered scenarios). While it is open the sim clock is paused and the previous speed multiplier is restored on Resume. Must not break pointer lock re-capture.
- S4B-R5 (MUST) Register exactly three scenarios now, as data-only files:
  - `sandbox` — "Free Sandbox": r = 10, HOVER, running, everything enabled so far, full HUD. The `nav` panel is listed in `features.panels` for every scenario by default (a scenario may omit it deliberately); `skyGrid` defaults to false.
  - `time-dilation-lab` — "Time Dilation Lab": HOVER, `clocks` panel (two clocks: ship vs distant) on, presets 1–4 highlighted; briefing: compare the ratio at r = 10, 3, 1.5, 1.1.
  - `disk-viewer` — "Disk Viewer": r = 20, paused, inclination 75°, disk sliders visible, FREECAM.
- S4B-R6 (SHOULD) Deep link: `#scenario=<id>` in the URL loads that scenario at start (useful for demos).
- S4B-R7 (MUST) Scenario files contain data only (no engine logic, no imports from `render/` or `physics/`).

Automated tests
- T4B.1 `loadScenario('sandbox')` and `loadScenario('disk-viewer')` apply the exact feature flags and params from their definitions.
- T4B.2 `restartScenario()` after flying around and pausing returns identical state (camera position/orientation, sim time = 0, observer mode, objects cleared).
- T4B.3 Unknown id falls back to `sandbox` without throwing.
- T4B.4 Every registered scenario validates against the schema (required fields present, `start.r ≥ R_MIN_FREECAM`, `simSpeed ∈ [0,4]`).

Human verification
- H4B.1 Switch between the three experiences from the Esc menu; each starts in the expected state, with the briefing shown.
- H4B.2 In `disk-viewer` the sim starts paused and the disk can be inspected with the free camera; in `time-dilation-lab` the clocks panel appears and presets work.
- H4B.3 Esc → menu: the world freezes, mouse is released; Resume continues with the previous speed.
- H4B.4 Restart returns exactly to the start state every time.
- H4B.5 Opening `...#scenario=disk-viewer` in a new tab loads it directly.

Out of scope: main menu screen, thumbnails, settings screen (Stage 9), any new physics.
**STOP and report.**

---

### STAGE 5 — Pilot modes, falling in, inside the horizon

**Goal:** the user can free-fall or orbit under real gravity and fall through the horizon with correct views.
**Depends on:** Stage 4.

Requirements
- S5-R1 (MUST) Observer modes (state machine in `sim/observer.ts`): `FREECAM` (default when paused), `HOVER` (Stage 4 behavior; user thrust holds position), `FREEFALL`, `ORBIT`. Keys Z/G/X/C.
- S5-R2 (MUST) `FREEFALL`: dropped from rest (local static frame) at the current position with `E = √f`, `L = 0` (and optionally an initial tangential velocity via the move keys before release). Motion integrates with P4 `[EXACT]` in sim time. `ORBIT`: circular-orbit initial conditions from P4 at the current r (r < 1.5: refuse with a message; 1.5 ≤ r < 3: allow but HUD warns "unstable").
- S5-R3 (MUST) Resuming from pause (or switching mode) sets the observer's initial state from the current free-cam position (starts from rest in the static frame).
- S5-R4 (MUST) Camera velocity: Path A with `v⃗` from P4/P3 (local velocity in the static frame) for r > 1. Path B for r ≤ 1. Aberration and the sky color shift follow from `ε` (forward sky bluer/brighter when falling).
- S5-R5 (MUST) Horizon crossing: no special rendering event at the moment of crossing (it is locally uneventful). HUD shows a subtle "horizon crossed" note. Inside: thrust inputs have no effect; HUD shows "no way out".
- S5-R6 (MUST) Inside rendering: rays that return to r > 1 are shaded from the sky and disk; rays that end at the singularity (`u > 50`) are black. Label this view "stylized interior" in the HUD (`[APPROX]`).
- S5-R7 (MUST) Singularity: at `r < 0.02` (or `u > 50`) fade the screen to black with a message and offer `R` to reset to the last preset or bookmark.
- S5-R8 (MUST) Tidal feedback on the viewer: vignette + camera shake with intensity `clamp(TIDAL_K · (1/r)³ · 0.05, 0, 1)`.
- S5-R9 (MUST) HUD adds mode, `E_o`, local speed, proper time to singularity (free-fall), g-force for hover (`a` from P3).
- S5-R10 (SHOULD) World time per P7: sim clock advances by `dt = min(dt/dτ, DTDTAU_CLAMP) · dτ`.
- S5-R11 (MUST) Register two data-only scenarios (Stage 4B format): `fall-in` — "Fall In": r = 10, FREEFALL, `penrose` and `lightcone` panels listed (they render once Stage 8 exists; until then they are ignored), briefing explains blueshift, shrinking sky, crossing the horizon. `orbits-lab` — "Orbits Lab": r = 6, ORBIT, markers/labels for photon sphere (1.5) and ISCO (3), allowedModes ORBIT/FREEFALL/HOVER/FREECAM; briefing: nudge into a plunge or a precessing orbit.
- S5-R12 (MUST) Extend the nav panel: add a **VEL** marker (direction of the ship's local velocity) to the compass, a velocity vector on both mini-maps, the current mode label, and the readout "inward/outward v c". After the horizon crossing the maps show the ship inside the black disc, and a "no outward direction exists inside" note replaces the thrust hint. The edge pointer for the hole stays active but is labeled "singularity (ahead in time)" inside the horizon.

Pitfalls
- Do not integrate the ship in coordinate time near the horizon; use proper time (P4).
- `dt/dτ → ∞` at the horizon: clamp the displayed and world time rate (P7).
- Path A/B must be continuous across r = 1.0001: run the consistency test T5.2.

Automated tests
- T5.1 Radial fall from rest at R = 10: proper time to r→0 ≈ `(π/2)·10^1.5 = 49.67` (tolerance 1e-3); `E` conserved (drift < 1e-6 over the run).
- T5.2 Path A vs Path B at r = 1.2, radial free-fall: equal `ε`, `w0` (1e-6).
- T5.3 Circular orbit at r = 6: `L = 2`, `E² = 25/27`, `r` stays 6 over 10 orbits (drift < 1e-6).
- T5.4 ISCO: circular orbit at r = 3 has `L = √3`; a slight inward kick plunges, a slight outward kick moves away.
- T5.5 Ray from a falling observer looking straight ahead has `ε < √f` (blueshift) and straight behind has `ε > √f`.

Human verification
- H5.1 Free-fall from r = 10: the sky ahead brightens and shifts blue, the world behind is redder; the shadow grows to cover more of the sky; the stars near the shadow rearrange as you fall.
- H5.2 Passing r = 1: nothing dramatic locally, the HUD notes the crossing; after that the view keeps shrinking toward a bright window behind you and darkness elsewhere.
- H5.3 Orbit mode at r = 6 gives a steady circular flight with the disk/sky wheeling past; at r = 2 a warning appears (unstable).
- H5.4 The ship clock runs slower than the distant clock; ratio matches P3.
- H5.5 Hover at r = 1.2 shows a huge g-force reading and clearly slowed ship clock.
- H5.6 Singularity fade-out and reset work.

Out of scope: seeing yourself, objects.
**STOP and report.**

---

### STAGE 6 — Seeing yourself (avatar and self-image)

**Goal:** near the photon sphere, light that circles the hole returns and you see your own ship/avatar.
**Depends on:** Stage 5.

Requirements
- S6-R1 (MUST) Avatar: a small SDF ship/helmet shape in `avatar.glsl`, centered on the camera position, radius `AVATAR_RADIUS` (scaled up for visibility; disclosed as non-physical in the credits).
- S6-R2 (MUST) During integration, after the ray has left the avatar sphere (distance > `AVATAR_RADIUS`), test whether it re-enters it; shade hits with simple lighting (ambient + rim + light from the brightest direction, e.g., the disk) and a recognizable marking (stripe/visor) so the viewer can tell orientation.
- S6-R3 (MUST) Skip the avatar test for the initial segment so you do not see the inside of your own sphere.
- S6-R4 (MUST) Optional toggle `Y` to disable the avatar.
- S6-R5 (SHOULD) The avatar image is affected by g (redshift/brightness) via P5 with static emitter at the camera radius.
- S6-R6 (SHOULD) Raise the effective step cap near the photon sphere so winding rays reach the avatar.
- S6-R7 (MUST) Register data-only scenario `see-yourself` — "See Yourself": r = 1.5, HOVER, avatar on, disk on, minimal HUD; briefing: look tangentially and slightly up/down to find images of your own ship.

Pitfalls
- A ray at exactly the critical angle orbits forever and may not return within the step cap; use the step cap but allow a slightly higher cap in the narrow window near critical.
- The avatar must be big enough in angular size to be hit; scale with config, not physics.

Automated tests
- T6.1 CPU reference: a ray at r0 = 1.5, local angle 90° returns to the starting position after Δφ = 2π (distance < 1e-6).
- T6.2 Sweep the local view angle for a camera at r0 = 3 (and r0 = 1.5) in small steps; at least one ray must return and pass within `AVATAR_RADIUS` of the camera position (verifies that returning rays exist). Do not hard-code the angle; find it by the sweep and record it in PROGRESS.md.

Human verification
- H6.1 At r = 1.5 (hover), looking tangentially shows an image of the avatar; slight angle changes make it appear/disappear in rings around that direction.
- H6.2 At r = 10 or beyond no avatar is visible (expected).
- H6.3 Looking up/down at the photon sphere also shows images because the geometry is spherical.
- H6.4 Toggle `Y` removes the image.

Out of scope: objects, panels.
**STOP and report.**

---

### STAGE 7 — Throwing objects and what the outside world sees

**Goal:** the user can throw objects into the hole and watch accurate fall behavior from outside, or ride along.
**Depends on:** Stage 6.

Requirements
- S7-R1 (MUST) Aim with the view direction, hold left mouse to charge speed (0 to 0.9c in the local static frame, shown on a power bar), release to throw. Thrown velocity: `v_obj = clamp(v_ship + v_throw, 0.95)` `[APPROX]`.
- S7-R2 (MUST) Object types (key `T`): rock (small, gray, low emission), star (hot, bright, larger), probe (blinking light). Radius 0.03–0.15 rs. Up to `OBJECT_MAX = 16` alive at once.
- S7-R3 (MUST) Motion: `sim/objects.ts` uses `physics/timelike.ts` (P4) with its own orbital plane and a stored trajectory history `(τ, t, position)` for retarded-time lookup (P7).
- S7-R4 (MUST) Rendering: pass up to 16 objects to the shader as `{apparentPos, radius, color/T, intensity, stretchVec}`. During ray marching test each path segment against the object sphere/ellipsoid so objects are lensed (multiple images) like the sky.
- S7-R5 (MUST) Appearance from outside: apparent position from the retarded time (P7), color and intensity from P5 (`T_obs = g·T_em`, `I ∝ g⁴`). Result: the object slows toward the horizon, reddens, dims, and fades below a visibility threshold (`g < 0.02` → fully faded). It never visibly crosses.
- S7-R6 (MUST) Tidal stretch (P8) along `r̂` with a slider (preset buttons: stellar / supermassive).
- S7-R7 (MUST) Ride-along (`O`): attach the camera to the last thrown object's geodesic state (reuse Stage 5 observer code). From there the object crosses the horizon in finite proper time with no freeze.
- S7-R8 (MUST) Remove an object when it reaches `r < 0.02` in its own proper time (it keeps fading for the outside viewer until then).
- S7-R9 (SHOULD) Picture-in-picture view: a small low-res second render showing the ride-along camera while the main view stays outside (side-by-side comparison of the two viewpoints).
- S7-R10 (SHOULD) Brief disk brightening when an object crosses the horizon (`MAY` skip).
- S7-R11 (MUST) Register data-only scenario `throw-and-watch` — "Throw and Watch": r = 10, HOVER, objects on, tidal slider visible, PIP enabled; briefing: throw radially (freeze and fade), throw tangentially (orbit/plunge), then press O to ride along.
- S7-R12 (MUST) Show thrown objects on the nav mini-maps as colored dots with fading trails (position from the true state, not the retarded/apparent state, with a hollow marker for the apparent position so the user sees the difference), and in the compass as small markers for the selected object. Objects that reach the singularity are removed from the maps.

Pitfalls
- Do not render objects at their current coordinate position: the freezing effect comes from retarded time.
- Keep the trajectory history bounded (decimate old samples; cap length).
- Near the horizon `t(τ)` grows logarithmically; do not step in coordinate time.
- Objects must also be gravitationally lensed by being part of the ray march, not billboards.

Automated tests
- T7.1 Throw at rest from r = 10 radially: `E`, `L` per P4; time to r = 0 ≈ `(π/2)10^1.5` (1e-3).
- T7.2 Circular orbit throw at r = 6 stays circular over 10 orbits.
- T7.3 Redshift: radially infalling object, static camera at r_c = 10: `g → 0` as `r_e → 1`; monotonic decrease for `r_e` from 10 to 1.01.
- T7.4 Retarded time: for a static camera at r_c = 10 and an object falling radially from r = 10, the apparent displayed radius `r_app(t_cam)` is strictly decreasing in `t_cam`, its rate of change tends to 0 as r_app → 1, and it never reaches r = 1 for any finite `t_cam` in the test range.
- T7.5 Capacity: the 17th object recycles the oldest.

Human verification
- H7.1 Throw radially from r ≈ 10: the object accelerates, then slows visibly near the horizon, goes red, dims, and fades. It does not cross.
- H7.2 Throw with a tangential component: precessing/rosette-like or plunging trajectory depending on speed; a slow tangential throw from r ≈ 6 gives a wobbling orbit.
- H7.3 Ride-along: the same object crosses the horizon smoothly in finite time with no freeze; the outside view (PIP or the other camera) shows the freeze.
- H7.4 Stellar tidal preset: an object stretches into a streak near r ≈ 1.5–3; supermassive preset: barely stretched.
- H7.5 Objects near the shadow edge show doubled/arc images (lensed).
- H7.6 Pause freezes all objects; fly around them while paused.

Out of scope: panels, audio.
**STOP and report.**

---

### STAGE 8 — Educational panels: Penrose diagram, light cones, lensing lab

**Goal:** show the relativity concepts alongside the immersive view.
**Depends on:** Stage 7.

Requirements
- S8-R1 (MUST) Penrose panel (Canvas 2D, toggled with Tab): static diagram (regions I, II and mirror regions greyed), horizon lines at 45°, singularity curve, and the live worldline of the current observer using P9. Marker at the current event. Radial free-fall only; for other modes show the worldline of the equivalent radial drop and label it.
- S8-R2 (MUST) Light-cone panel: plot of ingoing EF `(v, r)`, cones drawn at the observer's current r using P9; show how cones tilt toward the hole and are fully inward for r < 1. Animate with the fall.
- S8-R3 (MUST) Lensing lab (key `L`): a small 2D sky map; click/drag places a "star at infinity" at that direction. In the 3D view, the star is rendered as a glowing point added at the sky lookup (angular Gaussian), so its primary, secondary and higher images appear. A second panel draws the 2D ray paths (top-down in the plane of camera, hole, star) of the primary and secondary images using `nullGeodesic.ts` and P10.
- S8-R4 (MUST) Dragging the star updates images live; placing it directly behind the hole produces an Einstein ring.
- S8-R5 (SHOULD) Panels are small, movable overlays that do not obstruct the main view; `H` hides everything.
- S8-R6 (MUST) Register data-only scenario `lensing-lab` — "Lensing Lab": r = 30, HOVER, `lensinglab` panel on, disk off, minimal HUD; briefing: drag the star behind the hole for an Einstein ring. Verify that `fall-in` now shows its `penrose` and `lightcone` panels.

Automated tests
- T8.1 Penrose mapping: horizon at `U = 0`, `U>0` for r<1, end on `UV = 1` (1e-6).
- T8.2 Einstein ring: camera at r0 = 100, star behind: ring radius ≈ 0.141 rad (5%).
- T8.3 Lens image finder returns exactly 2 images for a generic star direction and a continuous ring when aligned.

Human verification
- H8.1 During a free-fall the Penrose marker moves up and right, crosses the 45° horizon line, then runs into the singularity curve.
- H8.2 The light cones tilt progressively; at the horizon the outgoing edge is vertical; inside both edges point toward smaller r.
- H8.3 Lensing lab: moving the star near the hole creates a brighter second image on the opposite side; aligned = ring.
- H8.4 The 2D ray-path panel shows the two paths bending around opposite sides of the hole and meeting at the camera.

Out of scope: audio and polish.
**STOP and report.**

---

### STAGE 9 — Main menu, experience cards, immersion polish, audio, performance, packaging

**Goal:** a demo-ready build where a visitor starts at a menu, picks an experience, and can switch freely.
**Depends on:** Stage 8.

Requirements
- S9-R1 (MUST) Audio (Web Audio, synthesized): low rumble whose volume and filter rise as r decreases; pitch of any falling object's tone follows its `g` (drops as it redshifts); a soft "whoosh" on throw; `M` mutes.
- S9-R2 (MUST) Quality tiers LOW/MED/HIGH/PHOTO from `QUALITY`; auto-adapt: while moving or time running use a lower tier, when still and paused refine to PHOTO with accumulation/jittered supersampling. A visible indicator while refining.
- S9-R3 (MUST) Auto resolution scaler targeting ≥30 fps; manual override in settings.
- S9-R4 (MUST) Photo mode `P`: hide HUD, accumulate N frames, save PNG with `Enter`.
- S9-R5 (MUST) Intro overlay: controls cheat-sheet and one-paragraph explanation; "Credits & accuracy" screen listing every `[APPROX]` item (P6, P7, P8, Path B interior, throw velocity addition, avatar scale) and what is exact.
- S9-R6 (MUST) Settings: mouse sensitivity, FOV (60–110°), quality, audio volume, disk parameters, tidal preset.
- S9-R7 (MUST) `README.md`: how to run, build, controls, architecture, how to swap the sky, how to run tests.
- S9-R8 (MUST) Main menu (first screen on load, unless a `#scenario=` link is given): an "Experiences" grid of cards generated from the scenario registry (title, summary, thumbnail), plus Free Sandbox, Settings, Controls, Credits. Adding a scenario file must add a card with no menu code changes.
- S9-R9 (MUST) Full pause menu (Esc): Resume, Restart experience, Switch experience (returns to the main menu), Settings, Controls, Quit to main menu. Replaces the temporary Stage 4B list.
- S9-R10 (SHOULD) Thumbnails: a dev script (`npm run thumbs`) loads each scenario, renders one frame at its start state, and saves `public/thumbs/<id>.png`. If a thumbnail is missing, show a gradient placeholder.
- S9-R11 (MUST) The menus are keyboard navigable (arrows/Enter/Esc) and also mouse-clickable.
- S9-R12 (SHOULD) Remember settings and last-played experience in `localStorage`, guarded by try/catch.
- S9-R13 (MAY) "Try this" checklist per experience with simple checkmarks that tick when the user does the action (e.g., crossed the horizon, threw an object).
- S9-R9 (SHOULD) `npm run build` produces a static bundle; test it served locally.

Automated tests
- T9.1 All earlier tests pass.
- T9.2 Quality scaler: given simulated frame times, it lowers/raises tier within bounds.

Human verification
- H9.1 Fresh start → main menu → pick each experience in turn (fly, fall, throw, pause, photo mode) and switch between them via the pause menu, with no errors in the console.
- H9.2 Rumble and pitch audio respond to distance and object fall.
- H9.3 Stable ≥30 fps at the default tier on the lab machine; PHOTO mode converges to a clean image when paused.
- H9.4 Credits screen is accurate and understandable.

**STOP and report. End of core scope.**

---

## 6. Stage 10 — optional modules (only if the human requests; each is independent, behind a flag)

- M1 Special relativity flight: throttle toward c in empty space (aberration via P2's boost, Doppler via `g`, headlight effect), speed-of-light slider, simple Minkowski diagram panel, twin-paradox clocks.
- M2 Wormhole (Ellis): swap the metric in the integrator, second sky on the far side.
- M3 Binary merger: two black holes inspiral on a parametric path with ripples on a grid and a rising chirp (approximate, post-Newtonian-style frequency chirp).
- M4 Embedding diagram (Flamm paraboloid), labeled "pedagogical only".
- M5 Kerr (spin): much larger scope; requires a new spec.

---

## 7. Global acceptance checklist (end of Stage 9)

- [ ] User can fly anywhere in the playable ball, look 360°, pause/slow time (Stages 1, 4).
- [ ] The user always knows where the hole and the "up" axis are: compass gizmo, log-scaled maps, off-screen pointer, optional sky grid (Stage 4; extended in Stages 5 and 7).
- [ ] Correct shadow, photon ring, lensed sky and disk with beaming/redshift (Stages 2–3).
- [ ] User can fall in; sees blueshift/aberration and a stylized interior (Stage 5).
- [ ] User can see their own image near the photon sphere (Stage 6).
- [ ] User can throw objects; outside view shows slowing, reddening, fading; ride-along shows finite-time crossing (Stage 7).
- [ ] Penrose diagram, light cones, lensing lab work (Stage 8).
- [ ] Scenario system: each experience can be loaded, restarted, and switched independently (Stage 4B); main menu and pause menu list all registered experiences with briefings (Stage 9).
- [ ] Audio, quality tiers, photo mode, README, credits (Stage 9).
- [ ] All unit tests pass; every `[APPROX]` item is disclosed.

## 8. Known risks (read before starting)

- Per-pixel integration cost: protect with quality tiers and reduced resolution while moving.
- Near-critical rays can wind many times: step cap plus a higher cap in a narrow window; accept a small amount of noise at the photon ring.
- Floating point near the horizon: work in `u = 1/r` and use RK4; clamp `|r−1| ≥ 1e-4` in `r*`.
- Interior view and world-time handling are stylized; never claim exactness for them.