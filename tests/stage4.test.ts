import { describe, expect, it } from "vitest";
import { SimClock, timeDilation } from "../src/sim/clock";
import {
  CameraBasis,
  isDirectionInView,
  logMapRadius,
  projectDirection,
  properRadialStep,
} from "../src/ui/panels/navMath";

const facingOrigin: CameraBasis = {
  right: [1, 0, 0],
  up: [0, 1, 0],
  forward: [0, 0, -1],
};

describe("Stage 4 clock and navigation", () => {
  it("pause freezes simulation time while real time continues", () => {
    const clock = new SimClock(false);
    clock.update(1);
    clock.togglePause();
    const tick = clock.update(2);
    expect(tick.realTime).toBe(3);
    expect(tick.simTime).toBe(1);
    expect(tick.simDelta).toBe(0);
  });

  it("scales radial displacement by the proper-distance factor", () => {
    expect(properRadialStep(1, 1.1)).toBeCloseTo(Math.sqrt(1 / 11), 9);
    expect(Math.abs(properRadialStep(1, 100) - 1)).toBeLessThan(0.01);
  });

  it("has the expected time dilation at r=3", () => {
    expect(timeDilation(3)).toBeCloseTo(Math.sqrt(2 / 3), 9);
  });

  it("projects the hole forward, behind, and left after yawing right", () => {
    const hole = [0, 0, -1] as [number, number, number];
    expect(projectDirection(hole, facingOrigin)).toEqual({ x: 0, y: 0, depth: 1 });
    expect(projectDirection(hole, { ...facingOrigin, forward: [0, 0, 1] }).depth).toBe(-1);

    const angle = Math.PI / 6;
    const yawRight: CameraBasis = {
      right: [Math.cos(angle), 0, Math.sin(angle)],
      up: [0, 1, 0],
      forward: [Math.sin(angle), 0, -Math.cos(angle)],
    };
    const bearing = projectDirection(hole, yawRight);
    expect(Math.atan2(bearing.x, bearing.depth) * 180 / Math.PI).toBeCloseTo(-30, 9);
  });

  it("maps radii logarithmically and continuously through the horizon", () => {
    expect(logMapRadius(1, 100)).toBeCloseTo(0.12, 12);
    expect(logMapRadius(100, 100)).toBeCloseTo(1, 12);
    expect(logMapRadius(0.999999, 100)).toBeCloseTo(logMapRadius(1, 100), 5);
    expect(logMapRadius(10, 100)).toBeGreaterThan(logMapRadius(2, 100));
  });

  it("shows the edge pointer only when the hole direction is outside the view", () => {
    const at120 = { x: Math.sin(2 * Math.PI / 3), y: 0, depth: Math.cos(2 * Math.PI / 3) };
    const at20 = { x: Math.sin(Math.PI / 9), y: 0, depth: Math.cos(Math.PI / 9) };
    expect(isDirectionInView(at120, 90, 1)).toBe(false);
    expect(isDirectionInView(at20, 90, 1)).toBe(true);
  });
});
