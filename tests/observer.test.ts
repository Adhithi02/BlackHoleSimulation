import { describe, expect, it } from "vitest";
import { ObserverController } from "../src/sim/observer";
import { length } from "../src/physics/units";

describe("ObserverController", () => {
  it("free-falls from rest and crosses the horizon", () => {
    const observer = new ObserverController([10, 0, 0]);
    observer.enterFreefall([10, 0, 0]);
    let frame = observer.step(0);
    expect(frame.insideHorizon).toBe(false);
    for (let i = 0; i < 4000 && !frame.crossedHorizon; i++) {
      frame = observer.step(0.5);
    }
    expect(frame.crossedHorizon).toBe(true);
    expect(frame.insideHorizon).toBe(true);
  });

  it("refuses orbit below r=1.5 and warns below r=3", () => {
    const observer = new ObserverController([2, 0, 0]);
    expect(observer.enterOrbit([1.2, 0, 0])).toBe(null);
    const warning = observer.enterOrbit([2, 0, 0]);
    expect(warning).toBe("unstable orbit");
  });

  it("keeps a stable orbit radius at r=6", () => {
    const observer = new ObserverController([6, 0, 0]);
    observer.enterOrbit([6, 0, 0], [0, 0, 1]);
    let frame = observer.step(0);
    for (let i = 0; i < 500; i++) {
      frame = observer.step(0.2);
    }
    expect(Math.abs(length(frame.position) - 6)).toBeLessThan(1e-4);
  });
});
