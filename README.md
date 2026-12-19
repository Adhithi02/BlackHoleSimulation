# BHSIM - An Immersive Black Hole Simulator

**Fly to a black hole in your web browser and see what general relativity predicts, computed live.**

BHSIM is an interactive, first-person simulator of a non-rotating (Schwarzschild) black hole.
Every pixel on screen is a ray of light traced backwards through curved spacetime on your
graphics card, every frame. You can hover near the horizon, fall through it, orbit, throw
astronauts in, watch time slow down, and even see the back of your own head where light
circles the hole. The black holes are real ones: Sagittarius A\*, M87\* and Cygnus X-1.

- No plugins and no game engine: TypeScript, Three.js and a WebGL2 fragment shader.
- The physics is checked against exact results by an automated test suite (91 tests).
- Runs on any recent laptop or desktop with a WebGL2-capable browser.

![Sagittarius A* and its accretion disk in BHSIM](docs/screenshots/sandbox.jpg)

---

## Contents

1. [What you can do](#what-you-can-do)
2. [The physics in brief](#the-physics-in-brief)
3. [Installation (any PC)](#installation-any-pc)
4. [Running it](#running-it)
5. [Controls](#controls)
6. [Troubleshooting](#troubleshooting)
7. [Project structure](#project-structure)
8. [Development](#development)
9. [Documentation](#documentation)
10. [References](#references)

---

## What you can do

The simulator opens on a short briefing for each **experience**. Press **Esc → Switch experience**
to move between them, or **Esc → Black hole** (or **M**) to change the black hole.

### Free Sandbox
Fly anywhere around the hole and its accretion disk. See the black shadow, the bright photon
ring, and the far side of the disk bent up over the top of the hole by gravitational lensing.

![The accretion disk around Sagittarius A*, seen from 10 rs. The top of the disk is its far side, lensed into view.](docs/screenshots/sandbox.jpg)
<sub>The accretion disk around Sagittarius A*, seen from 10 rs. The top of the disk is its far side, lensed into view.</sub>

### Disk Viewer
Time is paused. Tilt the disk from face-on to edge-on, and switch gravitational redshift and
Doppler beaming on and off to see what each contributes.

![The thin disk around M87*, inclined. The side moving toward you is brighter (Doppler beaming).](docs/screenshots/disk-viewer.jpg)
<sub>The thin disk around M87*, inclined. The side moving toward you is brighter (Doppler beaming).</sub>

### Fall In
Drop from rest at 10 horizon radii and free-fall through the event horizon, with a countdown to
the singularity on your own clock. As you fall, the shadow grows until it fills most of the
sky and the outside universe shrinks to a bright, blue-shifted window overhead. Reaching the
singularity throws you out of a white hole into a new universe (a speculative, clearly marked
ending).

<table><tr>
<td width="50%"><img src="docs/screenshots/fall-in-approach.jpg" alt="Approaching the horizon: the shadow fills the view."><br><sub>Approaching the horizon: the shadow fills the view.</sub></td>
<td width="50%"><img src="docs/screenshots/fall-in-inside.jpg" alt="Inside the horizon: the whole outside universe is a small window."><br><sub>Inside the horizon: the whole outside universe is a small window.</sub></td>
</tr></table>

### Orbits Lab
Ride a circular orbit near the innermost stable orbit (r = 3 rs), then nudge it into a plunge or
let it drift outward.

![Orbiting close to the hole: the shadow and the lensed disk dominate the sky.](docs/screenshots/orbits-lab.jpg)
<sub>Orbiting close to the hole: the shadow and the lensed disk dominate the sky.</sub>

### Throw and Watch
Throw astronauts (or rocks, stars, probes) into the hole. Watch them stretch
(spaghettification), redden, slow down and freeze at the horizon. Hear their signal beeps slow
and drop in pitch, and ride along with one in the picture-in-picture view (bottom right). The
panels compare their clock with yours, and show real tidal stretch for the chosen black hole.

![An astronaut thrown toward Cygnus X-1, sinking into the shadow; the ride-along view is at the bottom right.](docs/screenshots/throw-and-watch.jpg)
<sub>An astronaut thrown toward Cygnus X-1, sinking into the shadow; the ride-along view is at the bottom right.</sub>

### Feed the Hole
Drop a Sun-like star into Sagittarius A\*. Tides stretch it into a streak long before it reaches
the horizon; with enough sideways speed it is torn apart and the disk flares up as the debris
settles in (shown as a time-lapse).

<table><tr>
<td width="50%"><img src="docs/screenshots/feed-the-hole-before.jpg" alt="The star (right) heading toward the hole."><br><sub>The star (right) heading toward the hole.</sub></td>
<td width="50%"><img src="docs/screenshots/feed-the-hole-flare.jpg" alt="After it is torn apart, the disk flares up."><br><sub>After it is torn apart, the disk flares up.</sub></td>
</tr></table>

### Time Dilation Lab
Hover just above the horizon. Your clock runs slow, so the outside universe fast-forwards around
you, and a distant home beacon blinks faster, bluer and brighter. The clocks panel compares your
time with the distant time.

![Hovering at r = 1.1 rs, looking out: the universe is squeezed into a window and the outside world runs fast.](docs/screenshots/time-dilation-lab.jpg)
<sub>Hovering at r = 1.1 rs, looking out: the universe is squeezed into a window and the outside world runs fast.</sub>

### See Yourself
Hover on the photon sphere (r = 1.5 rs), where light can circle the hole. Light leaves you, goes
all the way round and comes back, so the thin bright band along the horizon is your own body,
seen from behind as you were about 9.4 rs/c ago. Use the telescope zoom (U) to see it, flash your
lamp (P) and watch it come back around, and use the radius slider to move the image above or
below the horizon.

<table><tr>
<td width="50%"><img src="docs/screenshots/see-yourself.jpg" alt="On the photon sphere: the shadow fills the lower half of the sky."><br><sub>On the photon sphere: the shadow fills the lower half of the sky.</sub></td>
<td width="50%"><img src="docs/screenshots/see-yourself-zoom.jpg" alt="32× zoom: your own figure on the lensed band."><br><sub>32× zoom: your own figure on the lensed band.</sub></td>
</tr></table>


Also included:

- **Real scale.** Distances in km or AU, times in seconds or minutes, tidal acceleration in g, and disk temperature, all for the selected black hole's real mass.
- **Two clocks.** Your own proper time against the time of a distant observer.
- **Sound.** A synthesised ambient soundscape and redshifted signal beeps (toggle with **L**).
- **Immersion.** Fullscreen play, fading panels, and automatic resolution scaling to keep the frame rate smooth.

---

## The physics in brief

Units are geometric: lengths in **Schwarzschild radii (rs)**, times in **rs/c**, with
f(r) = 1 − 1/r. The code converts to real units using the selected black hole:

| Black hole | Mass | Horizon radius rs |
|---|---|---|
| Sagittarius A\* (centre of the Milky Way) | 4.3 million M☉ | about 12.7 million km (0.085 AU) |
| M87\* (first black hole imaged) | 6.5 billion M☉ | about 130 AU |
| Cygnus X-1 (stellar-mass) | 21.2 M☉ | about 63 km |

Key radii: **horizon r = 1**, **photon sphere r = 1.5**, **innermost stable circular orbit r = 3**.

| Effect | How BHSIM computes it |
|---|---|
| Gravitational lensing | Each pixel's light ray is integrated with RK4 along the exact null geodesic, d²u/dφ² = −u + 1.5u² with u = 1/r. A ray stays in one plane through the hole, which keeps this fast enough for the GPU. |
| Black shadow and photon ring | Rays that cross the horizon are black; rays skimming r = 1.5 wind around the hole and form the bright ring. |
| Accretion disk | A thin disk from r = 3 outward, with temperature T ∝ r^(−3/4) (Shakura–Sunyaev). Its peak temperature is set by the hole's mass. Colour is blackbody; brightness scales as g⁴, where g combines gravitational redshift and Doppler shift from the orbiting gas. |
| Time dilation | A hovering clock runs at √(1 − 1/r) of the distant rate. Free-fall and orbits follow timelike geodesics, so the proper-time readouts are exact for those paths. |
| Tides | Stretching along the radial direction and squeezing across it. Readouts give the real head-to-foot acceleration on a 2 m body (lethal near Cygnus X-1, gentle near Sagittarius A\*). |
| Light delay | The shader accumulates travel time dt/dφ = (1/b)/(f u²) along each ray. At the photon sphere one lap takes 3√3π ≈ 16.32 rs/c of distant time, which is 3π ≈ 9.42 rs/c on your own clock. |

Anything that is a deliberate simplification is marked **[APPROX]** in the code and logged in
`PROGRESS.md`. One example: the astronauts and your own body are drawn far larger than life so
they can be seen at all.

---

## Installation (any PC)

### 1. Check the requirements

| You need | Version | How to check |
|---|---|---|
| **Node.js** (includes npm) | **20.19+ or 22.12+** (Vite 7 requirement) | `node -v` |
| **A modern browser with WebGL2** | Chrome, Edge, Firefox or Safari 15+ | open <https://get.webgl.org/webgl2/> |
| **A GPU** | Integrated graphics works; a dedicated GPU is smoother | — |
| **Git** (optional) | any | `git --version` |

About 250 MB of disk space is needed for the dependencies.

### 2. Install Node.js

- **Windows:** download the **LTS** installer from <https://nodejs.org> and run it, keeping the defaults. Or, in PowerShell: `winget install OpenJS.NodeJS.LTS`.
- **macOS:** the LTS installer from <https://nodejs.org>, or `brew install node`.
- **Linux (Debian/Ubuntu):** the distribution package is often too old. Use nvm instead:
  ```bash
  curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
  # close and reopen the terminal, then:
  nvm install --lts
  ```

Close and reopen your terminal afterwards, then check with `node -v` and `npm -v`.

### 3. Get the code

**With Git:**

```bash
git clone https://github.com/Adhithi02/BlackHoleSimulation.git
cd BlackHoleSimulation
```

**Without Git:** on the GitHub page click **Code → Download ZIP**, extract it, and open a
terminal in the extracted folder (the one containing `package.json`).

> On Windows, an easy way to open a terminal in the folder: open it in File Explorer, click the
> address bar, type `powershell` and press Enter.

### 4. Install the dependencies

```bash
npm install
```

This downloads Three.js, Vite, TypeScript and Vitest into `node_modules/` and takes a minute or two.
Warnings about deprecated packages are harmless; errors are covered in
[Troubleshooting](#troubleshooting).

### 5. (Optional) Check that everything works

```bash
npm test
```

All 18 test files (91 tests) should pass.

---

## Running it

### Development server (recommended)

```bash
npm run dev
```

Vite prints a local address. Open it in your browser:

```
  ➜  Local:   http://localhost:5173/
  ➜  Network: http://192.168.x.x:5173/
```

1. Read the briefing and click **Start experience**. The view goes fullscreen.
2. Click the view if the mouse isn't captured, then look around with the mouse and fly with **W A S D**.
3. Press **Esc** at any time for the pause menu: resume, restart, switch experience or change black hole.

To stop the server, press **Ctrl + C** in the terminal.

**Other devices on your network:** the server also listens on your local network, so another
computer or tablet on the same Wi-Fi can open the **Network** address. Your firewall may ask
for permission the first time.

**Start in a specific experience:** add a hash to the URL, for example
`http://localhost:5173/#scenario=see-yourself&bh=sgr-a`. Experience ids are `sandbox`,
`disk-viewer`, `fall-in`, `orbits-lab`, `throw-and-watch`, `feed-the-hole`,
`time-dilation-lab` and `see-yourself`; black-hole ids are `sgr-a`, `m87` and `cyg-x1`.

### Production build

```bash
npm run build        # type-checks, then builds static files into dist/
npx vite preview     # serves dist/ at http://localhost:4173
```

`dist/` is a plain static website: it can be hosted on any static host (GitHub Pages, Netlify,
an internal web server). A warning that the main chunk is over 500 kB comes from Three.js and is
harmless.

---

## Controls

The essentials are below; the full list is in [`CONTROLS.md`](CONTROLS.md).

**Move and look**

| Input | Action |
|---|---|
| Mouse | Look around (click the view first to capture the mouse) |
| W / A / S / D | Forward / left / back / right |
| Q / E | Down / up |
| R / F | Straight away from / toward the hole |
| Shift / Ctrl | Faster / slower |
| Mouse wheel | Base flying speed |
| 1 – 4 | Jump to r = 10, 3, 1.5, 1.1 rs |

**Modes and time**

| Input | Action |
|---|---|
| G / Z / X / C | Hover / free flight / free-fall / orbit |
| Space | Pause or resume simulation time |
| [ / ] | Slower / faster simulation time (0–4×) |

**Throw and Watch**

| Input | Action |
|---|---|
| Hold and release left mouse | Throw (Throw and Watch, Feed the Hole) |
| T | Cycle what you throw |
| O | Ride along with the last thrown object |

**See Yourself**

| Input | Action |
|---|---|
| U | Telescope zoom |
| P | Flash your lamp |
| J | Guided 360° turn |
| I | Label images by lap |

**Display and menus**

| Input | Action |
|---|---|
| M | Next black hole |
| L | Sound on/off |
| H | Hide/show panels |
| Esc | Pause menu |
| ? (on screen) | Show the briefing again |

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `'npm' is not recognized` / `command not found: npm` | Node.js isn't installed or the terminal was opened before installing. Install Node.js LTS, then **open a new terminal**. |
| PowerShell: *"running scripts is disabled on this system"* | Run once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or use **Command Prompt** instead of PowerShell. |
| `npm install` fails with network or `EACCES` errors | Check your internet or proxy; don't use `sudo` with npm. Delete `node_modules` and `package-lock.json` only as a last resort, then retry. |
| Vite says *"Node.js version … is not supported"* | Update Node.js to 20.19+ or 22.12+ (`node -v` to check). |
| `Port 5173 is in use` | Vite picks the next free port automatically; use the address it prints. Or run `npm run dev -- --port 3000`. |
| Black screen, or *"WebGL2 not supported"* | Open <https://get.webgl.org/webgl2/>. If it fails, update your graphics driver and enable **hardware acceleration** (Chrome: Settings → System → *Use graphics acceleration when available*). |
| Low frame rate | The app lowers resolution automatically (the HUD shows "resolution N% (auto)"). On laptops with two GPUs, force the browser onto the dedicated one: **Windows Settings → System → Display → Graphics →** your browser **→ High performance**, then restart the browser. Plug in the charger; battery saver throttles the GPU. |
| Mouse doesn't turn the view | Click inside the view to capture the mouse. Some browsers refuse capture inside embedded frames; open the page directly. |
| No sound | Browsers allow audio only after a click; click **Start experience** and press **L** to toggle sound. |
| Everything looks like flat sky with no black hole | You may be in a debug view; press **F3** until the normal view returns. |

---

## Project structure

```
├── index.html               Entry page (loads src/main.ts)
├── src/
│   ├── main.ts              Bootstrap and main loop: input → physics → render → UI
│   ├── config.ts            All tunable constants (black holes, disk, quality, avatar, …)
│   ├── physics/             Pure TypeScript physics, unit-tested
│   │   ├── nullGeodesic.ts      light paths (RK4 in u = 1/r vs φ)
│   │   ├── timelike.ts          free-fall and orbits of massive bodies
│   │   ├── observerRay.ts       camera rays in a static / moving observer's frame
│   │   ├── redshift.ts, disk.ts gravitational + Doppler shift, thin-disk model
│   │   ├── scale.ts             geometric units → km, AU, seconds, g, kelvin
│   │   └── selfImage.ts         light that returns to you after n laps
│   ├── render/
│   │   ├── renderer.ts          Three.js setup, uniforms, bloom, dynamic resolution
│   │   └── shaders/*.glsl       GPU ray tracer: sky, disk, objects, your avatar
│   ├── sim/                 Clocks, observer modes, thrown objects, beacon, self-view history
│   ├── scenarios/           Experience registry + one data file per experience
│   ├── ui/                  HUD, panels, briefing, pause menu, overlays
│   ├── input/controls.ts    Keyboard and mouse
│   └── audio/               Web Audio: ambient sound, signal beeps
├── tests/                   Vitest unit tests for the physics and simulation logic
├── public/sky/              Star-field cubemap (6 PNG faces)
└── scripts/make_sky.ts      Regenerates the star-field cubemap
```

How a frame works:

1. The CPU updates the clocks, your position (hover, free-fall or orbit) and any thrown objects.
2. It sends everything to the GPU as uniforms.
3. A single full-screen shader traces one light ray per pixel through curved spacetime. It finds what the ray hits (disk, objects, your own body, or the lensed sky) and shades it with the right redshift.
4. Bloom is added and the frame is shown.

---

## Development

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload at http://localhost:5173 |
| `npm test` | Run all unit tests once (Vitest) |
| `npx vitest` | Tests in watch mode |
| `npm run build` | Type-check (`tsc -b`) and build to `dist/` |
| `npx vite preview` | Serve the production build |
| `npm run make-sky` | Regenerate the procedural star-field in `public/sky/` |

Conventions:

- G = c = rs = 1; the camera looks down its local −Z axis; simulation time is in rs/c.
- The GLSL in `src/render/shaders/` mirrors `src/physics/` and `src/sim/`; change both sides together.
- Thrown objects and your avatar are drawn **inside the ray tracer**, never as ordinary 3D meshes, so they are lensed like everything else.
- The shader only runs in a browser. Tests cover the CPU physics; check rendering by running the app.

---

## Documentation

| File | Contents |
|---|---|
| [`SPEC.md`](SPEC.md) | The full specification and stage plan |
| [`PROGRESS.md`](PROGRESS.md) | What each stage built, test results, and every deviation or [APPROX] choice |
| [`CONTROLS.md`](CONTROLS.md) | Every key and mouse binding as wired in the code |

---

## Team

| Name | USN |
|---|---|
| Adhithi C Iyer | 1RV23CS014 |
| Suprith G B | 1RV23CS255 |
| Surya Narayan M | 1RV23CS258 |
| Sushanth Joshi | 1RV23CS260 |

RV College of Engineering, Bengaluru — Astrophysics Experiential Learning project.

## References

- K. Schwarzschild, "Über das Gravitationsfeld eines Massenpunktes nach der Einsteinschen Theorie," *Sitzungsber. Preuss. Akad. Wiss.*, pp. 189–196, 1916.
- C. W. Misner, K. S. Thorne and J. A. Wheeler, *Gravitation*, W. H. Freeman, 1973.
- S. Chandrasekhar, *The Mathematical Theory of Black Holes*, Oxford University Press, 1983.
- J.-P. Luminet, "Image of a spherical black hole with thin accretion disk," *Astron. Astrophys.* 75, 228–235, 1979.
- N. I. Shakura and R. A. Sunyaev, "Black holes in binary systems. Observational appearance," *Astron. Astrophys.* 24, 337–355, 1973.
- O. James, E. von Tunzelmann, P. Franklin and K. S. Thorne, "Gravitational lensing by spinning black holes in astrophysics, and in the movie Interstellar," *Class. Quantum Grav.* 32, 065001, 2015.
- Event Horizon Telescope Collaboration, "First M87 Event Horizon Telescope Results. I," *ApJL* 875, L1, 2019; "First Sagittarius A\* Event Horizon Telescope Results. I," *ApJL* 930, L12, 2022.
- J. C. A. Miller-Jones et al., "Cygnus X-1 contains a 21–solar mass black hole," *Science* 371, 1046–1049, 2021.
