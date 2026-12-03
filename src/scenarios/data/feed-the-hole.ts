import type { ScenarioDef } from "../types";

export const feedTheHole: ScenarioDef = {
  id: "feed-the-hole",
  title: "Feed the Hole",
  summary: "No disk, nothing to hide behind: drop a sun at a naked black hole and watch it get torn apart and swallowed.",
  start: {
    r: 10,
    viewTowardHole: true,
    observerMode: "HOVER",
    paused: false,
    simSpeed: 1,
  },
  allowedModes: ["FREECAM", "HOVER"],
  features: {
    disk: false,
    avatar: false,
    objects: true,
    panels: ["nav"],
    skyGrid: false,
    hud: "full",
  },
  // Stellar-mass hole: tidal disruption is dramatic and fast here, negligible for Sgr A*.
  params: { blackHole: "cyg-x1", defaultObjectType: "sun" },
  briefing: {
    intro:
      "A bare Schwarzschild hole with no accretion disk to light it up — just the lensed starfield and the shadow. Throw a sun at it and watch tides do the work a disk usually hides: the closer it falls, the harder it's stretched along the radial line, until it's a thin streak falling into the dark.",
    tryThis: [
      "Hold left-click to charge, release to throw the sun at the hole; watch the THROW panel for its clock and position.",
      "Press T to cycle object type if you want to compare against a rock, probe or astronaut — the tidal stretch is the same physics on every one of them, just more visible on something this big.",
      "Press O to ride along: inside the stretch you feel nothing, the tearing is a purely gravitational-gradient effect, not a force on you.",
      "Switch tidal preset to \"stellar (K=8)\" or \"supermassive (K=0.02)\" to see the same drop survive intact around a supermassive hole instead.",
    ],
    notice: [
      "The sun is drawn as a visual stand-in, not to scale: a real Sun here would be ~2000× wider than the hole itself.",
      "What you see fading and reddening as it nears the horizon is gravitational + Doppler redshift, not the object actually going dark.",
      "The stretch (spaghettification) comes from the tidal term K/r³ in the HUD; it is real physics, not an animation.",
      "No disk means no light source near the hole — the shadow itself is only visible against the lensed sky behind it.",
    ],
  },
};
