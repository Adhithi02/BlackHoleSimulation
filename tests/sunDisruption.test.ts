import { describe, expect, it } from "vitest";
import { sunDisruption } from "../src/physics/scale";

describe("sunDisruption", () => {
  it("Sgr A*: real-size Sun, tidal radius ~9 rs outside the horizon", () => {
    const s = sunDisruption(4.3e6);
    expect(s.toScale).toBe(true);
    expect(s.tidalRadiusRs).toBeGreaterThan(8);
    expect(s.tidalRadiusRs).toBeLessThan(10);
    expect(s.radiusRs).toBeGreaterThanOrEqual(0.08);
  });
  it("M87*: tidal radius is inside the horizon (swallowed whole)", () => {
    expect(sunDisruption(6.5e9).tidalRadiusRs).toBeLessThan(1);
  });
  it("Cygnus X-1: Sun is far bigger than the hole, so a stand-in is used", () => {
    const s = sunDisruption(21.2);
    expect(s.toScale).toBe(false);
    expect(s.radiusRs).toBe(0.45);
  });
});

import { bodyTidalRadiusRs } from "../src/physics/scale";

describe("bodyTidalRadiusRs", () => {
  it("an astronaut is torn apart well outside a stellar-mass horizon", () => {
    const r = bodyTidalRadiusRs(21.2, 2, 50);
    expect(r).toBeGreaterThan(20);
    expect(r).toBeLessThan(60);
  });
  it("an astronaut survives to the horizon of a supermassive hole", () => {
    expect(bodyTidalRadiusRs(4.3e6, 2, 50)).toBeLessThan(1);
    expect(bodyTidalRadiusRs(6.5e9, 2, 50)).toBeLessThan(1);
  });
});
