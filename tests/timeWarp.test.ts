import { describe, expect, it } from "vitest";
import { SimClock, outsideTimeRate } from "../src/sim/clock";
import { beaconFlashCount, beaconPulse, observedBeaconRate } from "../src/sim/beacon";

describe("time warp (outside world fast-forwards for a hovering ship)", () => {
  it("rate is dt/dτ = 1/√(1 − 1/r)", () => {
    expect(outsideTimeRate(10, true, 40)).toBeCloseTo(1 / Math.sqrt(0.9), 12);
    expect(outsideTimeRate(1.1, true, 40)).toBeCloseTo(Math.sqrt(11), 12);
    expect(outsideTimeRate(1e6, true, 40)).toBeCloseTo(1, 5);
  });

  it("is 1 when disabled and capped near the horizon", () => {
    expect(outsideTimeRate(1.1, false, 40)).toBe(1);
    expect(outsideTimeRate(1.0001, true, 40)).toBe(40);
    expect(outsideTimeRate(0.5, true, 40)).toBe(40);
  });

  it("clock advances distant time by rate × real time; ship proper time stays real time", () => {
    const clock = new SimClock(false);
    const r = 1.5;
    const rate = outsideTimeRate(r, true, 40);
    let proper = 0;
    for (let i = 0; i < 100; i++) {
      const tick = clock.update(0.01, rate);
      proper += tick.simDelta * Math.sqrt(1 - 1 / r);
    }
    expect(clock.simTime).toBeCloseTo(rate, 9);
    expect(proper).toBeCloseTo(1, 9);
  });

  it("paused clock does not advance even with time warp", () => {
    const clock = new SimClock(false);
    clock.reset(1, true);
    expect(clock.update(1, 7).simDelta).toBe(0);
  });
});

describe("home beacon", () => {
  it("flashes at the start of each distant-time period and decays", () => {
    expect(beaconPulse(0, 0.5)).toBeCloseTo(1, 12);
    expect(beaconPulse(2, 0.5)).toBeCloseTo(1, 9);
    expect(beaconPulse(1.9, 0.5)).toBeLessThan(0.2);
  });

  it("seen blink rate is sped up by dt/dτ", () => {
    expect(observedBeaconRate(outsideTimeRate(1.1, true, 40), 0.5)).toBeCloseTo(0.5 * Math.sqrt(11), 12);
    expect(beaconFlashCount(9.99, 0.5)).toBe(5);
  });
});
