# BHSIM Controls

Reflects what is actually wired up in the code as of Stage 7 (`src/input/controls.ts`,
`src/main.ts`, `src/render/renderer.ts`, `src/ui/*`).

## Mouse / view

| Input | Action |
|---|---|
| Click the canvas | Capture the mouse (pointer lock) |
| Mouse move (while captured) | Look around, full 360°, no gimbal lock |
| Mouse wheel | Adjust base movement speed (log scale) |
| Esc | Release the mouse and open the pause menu; sim time pauses while it's open |

## Flight (FREECAM / HOVER modes)

| Key | Action |
|---|---|
| W / S | Move forward / backward |
| A / D | Move left / right |
| Q / E | Move down / up |
| R / F | Move radially away from / toward the black hole |
| Shift | Speed boost (×8) |
| Ctrl | Speed slow (×0.25) |
| 1 – 4 | Teleport to preset radius (10, 3, 1.5, 1.1 rs), facing the hole |
| B | Save a bookmark (position + orientation) |
| V | Cycle through saved bookmarks |

## Observer mode

| Key | Mode |
|---|---|
| Z | FREECAM — free flight, no thrust while paused is required |
| G | HOVER — thrusters hold you at a fixed radius; proper-distance movement |
| X | FREEFALL — drop from rest and fall in under gravity; thrust keys do nothing |
| C | ORBIT — circular orbit at the current radius (refused below r=1.5, warns as "unstable" for 1.5 ≤ r < 3) |

Only the modes a scenario's `allowedModes` lists are selectable. Once you've fallen
through the horizon, switching back to FREECAM/HOVER is refused ("no way out").

## Time

| Key | Action |
|---|---|
| Space | Pause / resume simulation time (the camera stays controllable while paused) |
| [ | Decrease simulation speed |
| ] | Increase simulation speed (speed multiplier range: 0–4×) |
| — | ⏩ button next to the HUD's help (?) button: toggles fast-forward (×6 on top of whatever [ ] is set to) — for not waiting real minutes to watch a fall, a tidal disruption, or a white-hole repulsion play out |

## Thrown objects (scenarios with `objects` enabled, e.g. "Throw and Watch")

| Input | Action |
|---|---|
| Hold left mouse button | Charge throw speed (0 → 0.9c) |
| Release left mouse button | Throw the charged object along your view direction |
| T | Cycle object type: astronaut → rock → star → probe |
| O | Toggle ride-along camera (picture-in-picture view riding the last thrown object; that object is not drawn in it) |
| L | Toggle all sound: ambient drone/thruster whoosh and the last object's signal beeps (one beep per tick of its own clock; pitch ∝ g) |
| Esc (in fullscreen) | The browser leaves fullscreen first; that also opens the pause menu |
| Click "DISK ▸" | Expand/collapse the disk developer sliders (collapsed by default) |

**See Yourself (self-view) only**

| Key | Action |
|---|---|
| U | Telescope zoom: 1× → 8× → 32× → 128× → 1× (mouse-look slows with zoom) |
| P | Flash your lamp; the panel counts down until the flash comes back around (lap 1, lap 2) |
| J | Guided turn: one slow full circle along the horizon (again to stop) |
| I | Label images by lap: lap 1 gold, lap 2 cyan, lap 3+ magenta |
| Y | Your body on/off (existing) |
| Radius slider (SELF VIEW panel) | Hover radius 1.40–2.00 rs, keeping your heading |
| Tidal preset buttons (on-screen) | "this black hole" (K from the selected mass), or the fixed "stellar" (K=8) / "supermassive" (K=0.02) presets |

## Display / debug / panels

| Key | Action |
|---|---|
| H | Toggle the HUD, navigation panel, disk controls, and throw controls |
| N | Collapse/expand the navigation panel (compass, mini-maps, readouts) |
| K | Toggle the lensed sky reference grid (lat/long lines, off by default) |
| Y | Toggle your own avatar/self-image (visible near the photon sphere, r≈1.5) |
| F3 | Cycle render debug modes: normal → flat (unlensed) sky → outcome colors → winding colors (the analytic shadow circle is drawn only in the last two) |
| M | Cycle the black hole (Sagittarius A\* → M87\* → Cygnus X-1): sets physical units, tides and disk temperature |
| — | Reaching the singularity (r≈0) is automatic, not a key: after a brief "spacetime collapsing" beat you're thrown clear of a white hole into a new universe (a different random black hole) with an outward drift — free to stop and look, but it never lets you back in |
| R | Only while a white hole is repelling you: give up on it and every universe since, and return to universe 1 (your original black hole) |

## Menus

| Key | Action |
|---|---|
| Esc | Open the pause menu: Resume / Restart experience / Switch experience / Black hole |
| `?` button (HUD) | Reopen the current scenario's briefing overlay |
