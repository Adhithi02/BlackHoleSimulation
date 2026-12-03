import type { ScenarioDef } from "../types";

export const orbitsLab: ScenarioDef = {
  id: "orbits-lab",
  title: "Orbits Lab",
  summary: "Hold a circular orbit near the ISCO, then nudge it into a plunge or let it drift outward.",
  start: {
    r: 6,
    viewTowardHole: true,
    observerMode: "ORBIT",
    paused: false,
    simSpeed: 1,
  },
  allowedModes: ["ORBIT", "FREEFALL", "HOVER", "FREECAM"],
  features: {
    disk: true,
    avatar: false,
    objects: false,
    panels: ["nav"],
    skyGrid: false,
    hud: "full",
  },
  briefing: {
    intro: "At r=6 a circular orbit is comfortably stable. The photon sphere at r=1.5 and the innermost stable circular orbit (ISCO) at r=3 mark where that stability runs out.",
    tryThis: [
      "Switch to ORBIT (key C) and let the view wheel around the hole.",
      "Teleport closer to r=3 and try orbit mode again — notice the 'unstable' warning.",
      "Switch to FREEFALL near the ISCO to see a plunge begin.",
    ],
    notice: [
      "Orbits below r=1.5 are refused — no circular orbit exists there.",
      "Between r=1.5 and r=3 a circular orbit exists but is unstable.",
      "The disk's inner edge sits exactly at the ISCO for the same reason.",
    ],
  },
};
