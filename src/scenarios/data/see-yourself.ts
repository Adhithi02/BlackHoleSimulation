import type { ScenarioDef } from "../types";

export const seeYourself: ScenarioDef = {
  id: "see-yourself",
  title: "See Yourself",
  summary: "Hover on the photon sphere, where light circles the hole — and you are behind yourself in every direction.",
  start: {
    r: 1.5,
    viewTowardHole: false,
    levelView: true,
    observerMode: "HOVER",
    paused: false,
    simSpeed: 1,
  },
  allowedModes: ["FREECAM", "HOVER"],
  features: {
    // On by default: with nothing else in the sky, it's easy to lose track of which way the
    // hole even is (especially after flying out in FREECAM) — the lensed disk ring gives a
    // visible reference. Toggle it off from the DISK panel (bottom left) if it's distracting.
    disk: true,
    avatar: true,
    objects: false,
    panels: ["nav"],
    skyGrid: false,
    hud: "minimal",
    selfView: true,
  },
  briefing: {
    intro:
      "You hover at r = 1.5 rs, the photon sphere. Light sent out exactly horizontally goes all the way around the hole and comes back to you, so in every horizontal direction you see your own body from behind. The black shadow fills exactly the lower half of the sky; your image is a thin band on its edge. That light took one lap — 16.3 rs/c of distant time, 9.4 rs/c on your own clock — so you see yourself as you were, not as you are.",
    tryThis: [
      "The image of you is a thin band whose true size is about 0.06° tall, so at 1× you see only a sliver of it. Zoom in (U: 32× or 128×) and your full body resolves at its real angular size; press I to label the laps, which also adds the second-lap image beside it. Press U twice for the 32× telescope (a third press selects 128×) to inspect the ray-traced band. Turn slowly: back (amber backpack strip), left side (red light), front (gold visor), right side (green light).",
      "Press J for a guided full turn. Then turn around fast and watch: the band keeps your old pose until light from the new one has gone round (~16 s at 1×; ] speeds time up).",
      "Press P to flash your lamp and wait for the flash to come back around — the panel counts it down.",
      "Drag the radius slider: inside 1.5 the band rises above the horizon, outside it drops below; at exactly 1.5 it sits on the horizon.",
    ],
    notice: [
      "The helmet light blinks once per unit of YOUR proper time; the image blinks with the same rhythm but from 9.4 rs/c ago.",
      "The physical lap-2 image is 537× thinner; it only becomes visible at all with lap labels on and a large zoom.",
      "Hovering here takes enormous thrust (see the HUD: hundreds of thousands of g even for Sgr A*). Your figure is drawn hugely oversized (0.15 rs) so it can be seen at all.",
      "The portrait is drawn at its true angular size (its width:height ratio is a visual approximation); ray paths and the underlying lensing remain unchanged. The accretion disk is on by default for reference (inner edge 3 rs, outside the photon sphere, so it's a distant lensed ring from here) — click DISK bottom-left to turn it off.",
    ],
  },
};
