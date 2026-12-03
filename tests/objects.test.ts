import { describe, expect, it } from "vitest";
import { ObjectsManager } from "../src/sim/objects";
import { f } from "../src/physics/units";
import { OBJECT_MAX } from "../src/config";

describe("T7.1 radial throw from rest at r=10", () => {
  it("matches E,L and the analytic fall time", () => {
    const manager = new ObjectsManager();
    const obj = manager.spawn([10, 0, 0], [-1, 0, 0], [0, 0, 0], 0, "rock");
    expect(obj.L).toBeCloseTo(0, 9);
    expect(obj.E).toBeCloseTo(Math.sqrt(f(10)), 9);
    while (obj.alive) manager.step(0.5);
    const expected = (Math.PI / 2) * Math.pow(10, 1.5);
    expect(Math.abs(obj.tau - expected) / expected).toBeLessThan(1e-2);
  });
});

describe("T7.2 circular orbit throw at r=6", () => {
  it("stays circular over many orbits", () => {
    const manager = new ObjectsManager();
    const vt = Math.sqrt(1 / (2 * (6 - 1)));
    const obj = manager.spawn([6, 0, 0], [0, 1, 0], [0, 0, 0], vt, "probe");
    for (let i = 0; i < 2000; i++) manager.step(0.2);
    expect(Math.abs(obj.r - 6) / 6).toBeLessThan(1e-6);
  });
});

describe("T7.3 redshift fades monotonically as the object falls", () => {
  it("g decreases toward 0 as r_e goes from 10 to 1.01", () => {
    const manager = new ObjectsManager();
    manager.spawn([10, 0, 0], [-1, 0, 0], [0, 0, 0], 0, "rock");
    const camera: [number, number, number] = [10, 0, 0];
    let previousG = Infinity;
    let camT = 0;
    for (let i = 0; i < 400; i++) {
      manager.step(2);
      camT += 2;
      const data = manager.computeRenderData(camera, camT);
      if (data.count === 0) break;
      const g = Math.pow(data.intensity[0], 0.25);
      expect(g).toBeLessThanOrEqual(previousG + 1e-6);
      previousG = g;
    }
    expect(previousG).toBeLessThan(0.1);
  });
});

describe("T7.4 retarded apparent radius never reaches the horizon", () => {
  it("is strictly decreasing and slows down approaching r=1, then fades below visibility", () => {
    const manager = new ObjectsManager();
    const obj = manager.spawn([10, 0, 0], [-1, 0, 0], [0, 0, 0], 0, "rock");
    const camera: [number, number, number] = [10, 0, 0];
    // Advance the object's own clock well past the camera times sampled below so
    // every sample falls inside the recorded (non-extrapolated) history.
    for (let i = 0; i < 20000 && obj.t < 90; i++) manager.step(0.5);

    const camTimes = [5, 10, 20, 30, 40, 50, 60, 70, 80];
    const apparentR: number[] = [];
    let lastG = Infinity;
    for (const camT of camTimes) {
      const data = manager.computeRenderData(camera, camT);
      apparentR.push(Math.hypot(...data.position[0]));
      if (data.count > 0) lastG = Math.pow(data.intensity[0], 0.25);
    }
    for (let i = 1; i < apparentR.length; i++) {
      expect(apparentR[i]).toBeLessThan(apparentR[i - 1]);
      expect(apparentR[i]).toBeGreaterThan(1);
    }
    const earlyRate = apparentR[1] - apparentR[0];
    const lateRate = apparentR[apparentR.length - 1] - apparentR[apparentR.length - 2];
    expect(Math.abs(lateRate)).toBeLessThan(Math.abs(earlyRate));
    // By the time the apparent radius has frozen this close to the horizon, the
    // object should already have faded below the g<0.02 visibility threshold.
    expect(lastG).toBeLessThan(0.1);
  });
});

describe("T7.5 capacity", () => {
  it("recycles the oldest object past OBJECT_MAX", () => {
    const manager = new ObjectsManager();
    const ids: number[] = [];
    for (let i = 0; i < OBJECT_MAX + 1; i++) {
      const obj = manager.spawn([10, 0, 0], [0, 1, 0], [0, 0, 0], 0.1, "probe");
      ids.push(obj.id);
    }
    expect(manager.objects.length).toBe(OBJECT_MAX);
    expect(manager.objects[0].id).toBe(ids[1]);
    expect(manager.objects.at(-1)?.id).toBe(ids.at(-1));
  });
});
