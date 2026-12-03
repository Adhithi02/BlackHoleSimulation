import type { ScenarioDef } from "../types";

export const diskViewer: ScenarioDef = {
  id: "disk-viewer",
  title: "Disk Viewer",
  summary: "Inspect the relativistic accretion disk with time paused.",
  start: {
    r: 20,
    viewTowardHole: true,
    observerMode: "FREECAM",
    paused: true,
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
  params: {
    diskInclinationDeg: 75,
    diskSpinSign: 1,
  },
  briefing: {
    intro: "Study the bent, glowing accretion disk from a safe distance with its phase frozen for inspection.",
    tryThis: [
      "Adjust the disk inclination and spin direction.",
      "Move around the hole to compare the primary and lensed disk arcs.",
    ],
    notice: [
      "The approaching side is brighter because of relativistic beaming.",
      "Disk color and brightness include simplified redshift effects.",
    ],
  },
};
