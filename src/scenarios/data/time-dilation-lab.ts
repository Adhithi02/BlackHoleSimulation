import type { ScenarioDef } from "../types";

export const timeDilationLab: ScenarioDef = {
  id: "time-dilation-lab",
  title: "Time Dilation Lab",
  summary: "Hover deep in the well and watch the outside universe fast-forward around a blinking home beacon.",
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
    panels: ["nav", "clocks"],
    skyGrid: false,
    hud: "full",
    beacon: true,
    timeWarp: true,
  },
  briefing: {
    intro:
      "Here your own clock is the one that feels normal: one real second is one second of ship time. A home beacon far away blinks once every two seconds of distant time, back where you came from: turn around to find it (BEACON on the view compass). Hover deeper and the rest of the universe fast-forwards by 1/√(1 − 1/r): the beacon blinks faster, bluer and brighter, the disk spins faster, stars flicker faster and thrown objects race away.",
    tryThis: [
      "Turn around to watch the beacon at r = 10, then press 3 (r = 1.5) and 4 (r = 1.1) and turn around again: count its blinks against your own seconds.",
      "Throw a rock (hold and release left-click) at r = 10, then again at r = 1.1, and compare how fast it falls.",
      "Deep in the well, look away from the hole: the whole sky has shrunk into a bright window, beacon included.",
    ],
    notice: [
      "At r = 1.1 the outside runs about 3.3× faster; at r = 1.02 about 7×. Your controls stay at normal speed.",
      "The beacon's colour and brightness rise with the same blueshift factor that makes the starfield bluer.",
      "The clocks panel shows the outside rate, the beacon's blink rate on your clock and the flashes received.",
    ],
  },
};
