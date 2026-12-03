import type { ScenarioDef } from "../types";

export const sandbox: ScenarioDef = {
  id: "sandbox",
  title: "Free Sandbox",
  summary: "Explore the black hole and accretion disk freely.",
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
    objects: false,
    panels: ["nav"],
    skyGrid: false,
    hud: "full",
  },
  briefing: {
    intro: "A free-flight workspace for exploring the lensed sky and the glowing disk around a Schwarzschild black hole.",
    tryThis: [
      "Fly around the hole and watch the shadow change size.",
      "Pause time, then keep moving and looking around.",
    ],
    notice: [
      "The bright ring is lensed light from the sky.",
      "Distances are measured in Schwarzschild radii.",
    ],
  },
};
