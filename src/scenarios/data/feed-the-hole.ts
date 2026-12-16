import type { ScenarioDef } from "../types";

export const feedTheHole: ScenarioDef = {
  id: "feed-the-hole",
  title: "Feed the Hole",
  summary: "Drop a sun into a black hole with its spinning accretion disk: it is stretched into a streak before it ever reaches the horizon.",
  start: {
    r: 30,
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
  // Supermassive hole by default: the Sun is small next to its horizon and its tidal radius (~9 rs)
  // lies well outside. Press M to cycle to M87* or Cygnus X-1.
  params: { blackHole: "sgr-a", defaultObjectType: "sun", diskInclinationDeg: 75 },
  briefing: {
    intro:
      "Sagittarius A* is a supermassive hole, about 12.7 million km across its horizon (roughly 18 Suns wide), ringed by a spinning disk of gas. A real Sun is a small dot beside it. Throw one in: tides start stretching it at about 9 rs (its tidal radius), long before the horizon, and by the time it arrives it is a thin streak.",
    tryThis: [
      "Hold left-click to charge, release to throw the sun; aim at the edge of the shadow, not its centre, so the path curves and you see the stretch from the side. Watch the THROW panel for its clock. Throw sideways, not straight in: a radial throw plunges and no flare appears, but a sun with enough angular momentum is torn apart, its debris circularises and the disk flares [APPROX: ring radius from L, fallback t^-5/3 capped at Eddington, months shown as a time-lapse].",
      "Watch the disk: gas on the inside orbits faster than the gas outside, and the side moving toward you is brighter and bluer.",
      "Press M to switch black hole: M87* is too massive to disrupt a Sun outside its horizon (it falls in whole); Cygnus X-1 is stellar-mass, where a real Sun couldn't be drawn to scale.",
      "Press O to ride along: inside the stretch you feel nothing, the tearing is a purely gravitational-gradient effect, not a force on you.",
    ],
    notice: [
      "The sun is drawn at its real radius relative to the selected hole, with a small floor so it stays visible (a stand-in size around Cygnus X-1).",
      "Its stretch follows s = 1 + (r_t/r)³ with r_t = R☉(M/M☉)^(1/3), a visual approximation of tidal disruption; other objects use the K/r³ term in the HUD.",
      "Disk colour is a compressed display scale (the real disk is hotter than a screen can show); brightness follows the exact Novikov-Thorne profile for a non-rotating hole. Spin only changes how fast the drawn gas pattern turns [APPROX]: the geometry is not Kerr (no frame dragging, shifted shadow or jets).",
      "What you see fading and reddening near the horizon is gravitational + Doppler redshift, not the object going dark.",
    ],
  },
};
