import { describe, expect, it } from "vitest";
import { BLACK_HOLES } from "../src/config";
import {
  blackHoleOrDefault,
  formatDuration,
  rsMeters,
  thinDiskPeakTemperature,
  tidalG,
  tidalStretchK,
  timeUnitSeconds,
} from "../src/physics/scale";

describe("black hole physical scale", () => {
  it("Schwarzschild radius is 2.953 km per solar mass", () => {
    expect(rsMeters(1) / 1000).toBeCloseTo(2.953, 2);
    expect(rsMeters(4.3e6) / 1e9).toBeCloseTo(12.7, 1); // Sgr A*: ~0.085 AU
  });

  it("time unit rs/c matches known values", () => {
    expect(timeUnitSeconds(4.3e6)).toBeCloseTo(42.4, 0);
    expect(timeUnitSeconds(6.5e9) / 3600).toBeCloseTo(17.8, 0); // M87*: ~18 h
  });

  it("tidal acceleration scales as 1/M² at fixed r/rs", () => {
    const ratio = tidalG(1, 10) / tidalG(1, 1e6);
    expect(ratio).toBeCloseTo(1e10, -6);
    expect(tidalG(1, 4.3e6)).toBeLessThan(1e-3); // crossing Sgr A*'s horizon is gentle
    expect(tidalG(1, 21.2)).toBeGreaterThan(1e5); // Cygnus X-1 spaghettifies
  });

  it("tidal K reproduces the spec's stellar preset and vanishes for supermassive holes", () => {
    expect(tidalStretchK(10)).toBeCloseTo(8, 6);
    expect(tidalStretchK(4.3e6)).toBeLessThan(1e-9);
  });

  it("thin-disk temperature: ~1e7 K for stellar mass, ~1e5 K for Sgr A*, scales as M^-1/4", () => {
    expect(thinDiskPeakTemperature(10, 1)).toBeGreaterThan(5e6);
    expect(thinDiskPeakTemperature(10, 1)).toBeLessThan(2e7);
    const sgr = thinDiskPeakTemperature(4.3e6, 0.1);
    expect(sgr).toBeGreaterThan(1e5);
    expect(sgr).toBeLessThan(5e5);
    expect(thinDiskPeakTemperature(1e4, 0.1) / thinDiskPeakTemperature(1e8, 0.1)).toBeCloseTo(10, 6);
  });

  it("presets are valid and default falls back to Sgr A*", () => {
    for (const bh of BLACK_HOLES) {
      expect(bh.massSolar).toBeGreaterThan(0);
      expect(bh.eddingtonRatio).toBeGreaterThan(0);
    }
    expect(blackHoleOrDefault("nope").id).toBe("sgr-a");
    expect(blackHoleOrDefault("m87").name).toBe("M87*");
  });

  it("formats durations with sensible units", () => {
    expect(formatDuration(42.4)).toBe("42.4 s");
    expect(formatDuration(64000)).toBe("17.8 h");
    expect(formatDuration(2.09e-4)).toBe("209 µs");
  });
});
