import type { ScenarioDef } from "../types";

export const fallIn: ScenarioDef = {
  id: "fall-in",
  title: "Fall In",
  summary: "Drop from rest at r=10 and ride a free-fall all the way through the horizon.",
  start: {
    r: 10,
    viewTowardHole: true,
    observerMode: "FREEFALL",
    paused: false,
    simSpeed: 1,
  },
  allowedModes: ["FREECAM", "HOVER", "FREEFALL"],
  features: {
    disk: true,
    avatar: false,
    objects: false,
    panels: ["nav", "penrose", "lightcone"],
    skyGrid: false,
    hud: "full",
  },
  briefing: {
    intro: "Falling toward a black hole is not dramatic until it is: the sky ahead blueshifts and brightens, the shadow swallows more and more of your view, and crossing the horizon itself feels like nothing at all.",
    tryThis: [
      "Watch the HUD as r drops below 3, 1.5, then 1.",
      "Notice the sky ahead growing brighter and bluer as you fall.",
      "After crossing, keep looking around at the shrinking bright window behind you.",
    ],
    notice: [
      "There is no flash or jolt at the horizon — it is a coordinate line, not a wall.",
      "Once inside, there is no way back out; thrust keys do nothing.",
      "The Penrose and light-cone panels (Stage 8) will show this worldline once built.",
    ],
  },
};
