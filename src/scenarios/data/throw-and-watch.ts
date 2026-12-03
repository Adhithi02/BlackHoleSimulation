import type { ScenarioDef } from "../types";

export const throwAndWatch: ScenarioDef = {
  id: "throw-and-watch",
  title: "Throw and Watch",
  summary: "Throw an astronaut into the hole: watch it stretch, freeze and fade, hear its signal slow, then ride along.",
  start: {
    r: 10,
    viewTowardHole: true,
    observerMode: "HOVER",
    paused: false,
    simSpeed: 1,
  },
  allowedModes: ["FREECAM", "HOVER"],
  features: {
    disk: true,
    avatar: false,
    objects: true,
    panels: ["nav"],
    skyGrid: false,
    hud: "full",
  },
  // Stellar-mass hole so tidal stretching is real and visible (it is negligible for Sgr A*).
  params: { blackHole: "cyg-x1" },
  briefing: {
    intro: "Throw an astronaut toward Cygnus X-1. From where you hover it never crosses the horizon: its image slows, reddens, dims and freezes, its spin stops, its clock stalls and its radio beeps slow and drop in pitch. Tides stretch it head-to-foot on the way. Ride along with it and the story is completely different.",
    tryThis: [
      "Hold left-click to charge, release to throw the astronaut at the hole; watch its clock in the THROW panel.",
      "Listen: each beep is one tick of its own clock. Hear them slow and deepen, then stop (L toggles sound).",
      "Press O to ride along: in the small view its own clock keeps ticking straight through the horizon.",
      "Press 2 (hover at r = 3), throw gently, then strafe sideways (A/D) to watch tides grab it feet-first and stretch it; near Sagittarius A* (Esc, Black hole) it just keeps tumbling.",
    ],
    notice: [
      "Faint ghost images trail behind it: where you saw it earlier. They bunch up at the horizon as the image freezes.",
      "The clock you see stops while its own clock keeps running: both are true, for different observers.",
      "The astronaut is drawn hugely oversized so you can see it; the tidal readout is for a real 2 m body.",
    ],
  },
};
