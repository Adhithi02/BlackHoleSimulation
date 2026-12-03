import { describe, expect, it } from "vitest";
import { FIGURE, OBJECT_MAX, OBJECT_RENDER_SLOTS } from "../src/config";
import { KIND_ASTRONAUT, KIND_GHOST, ObjectsManager, figureBasis, tidalAlignment, toFigureLocal } from "../src/sim/objects";
import { tidalStretchK } from "../src/physics/scale";
import { cross, dot, length, type Vec3 } from "../src/physics/units";

const rHat: Vec3 = [0, 0, 1];
const phiHat: Vec3 = [1, 0, 0];

function det3(m: number[][]): number {
  return (
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
  );
}

describe("astronaut local frame (mirrors objects.glsl toLocal)", () => {
  it("is orthonormal and right-handed for any tumble and alignment", () => {
    for (const tumble of [0, 0.7, 2.5, -3]) {
      for (const alignment of [0, 0.4, 1]) {
        const b = figureBasis(rHat, phiHat, tumble, alignment);
        expect(length(b.up)).toBeCloseTo(1, 12);
        expect(length(b.side)).toBeCloseTo(1, 12);
        expect(dot(b.side, b.up)).toBeCloseTo(0, 12);
        expect(dot(cross(b.side, b.up), b.forward)).toBeCloseTo(1, 12);
        expect(dot(b.side, rHat)).toBeCloseTo(0, 12); // cartwheels about an axis ⊥ radial
      }
    }
  });

  it("tides lock it feet-first: full alignment gives up = radial for any tumble", () => {
    for (const tumble of [0.3, 1.9, 3.0]) {
      expect(figureBasis(rHat, phiHat, tumble, 1).up).toEqual([0, 0, 1]);
    }
    const upright = figureBasis(rHat, phiHat, Math.PI / 2, 0);
    expect(dot(upright.up, rHat)).toBeCloseTo(0, 12);
    expect(dot(upright.forward, rHat)).toBeCloseTo(1, 12); // faces back toward the thrower
    expect(tidalAlignment(tidalStretchK(21.2), 1.5)).toBe(1); // Cygnus X-1
    expect(tidalAlignment(tidalStretchK(21.2), 10)).toBe(0);
    expect(tidalAlignment(tidalStretchK(4.3e6), 1.05)).toBe(0); // Sgr A*: keeps tumbling
  });

  it("maps head and feet to local y = ±1 when aligned and unstretched", () => {
    const b = figureBasis(rHat, phiHat, 0, 1);
    const center: Vec3 = [0, 0, 5];
    expect(toFigureLocal([0, 0, 5.2], center, b, 1, 0.2, rHat)[1]).toBeCloseTo(1, 12);
    expect(toFigureLocal([0, 0, 4.8], center, b, 1, 0.2, rHat)[1]).toBeCloseTo(-1, 12);
  });

  it("stretch is radial in world space (×s along, ×1/√s across) and preserves volume", () => {
    const center: Vec3 = [0, 0, 2];
    const s = 4;
    const R = 0.2;
    // Aligned: head is at radial offset s·R.
    const aligned = figureBasis(rHat, phiHat, 0, 1);
    expect(toFigureLocal([0, 0, 2 + s * R], center, aligned, s, R, rHat)[1]).toBeCloseTo(1, 12);
    // Upright (body ⊥ radial): the body is squeezed, so its head is at offset R/√s along up.
    const upright = figureBasis(rHat, phiHat, Math.PI / 2, 0);
    const head: Vec3 = [upright.up[0] * R / Math.sqrt(s), upright.up[1] * R / Math.sqrt(s), 2 + upright.up[2] * R / Math.sqrt(s)];
    expect(toFigureLocal(head, center, upright, s, R, rHat)[1]).toBeCloseTo(1, 12);
    // Jacobian determinant of world→local is 1/R³ for any s and orientation.
    for (const b of [aligned, upright, figureBasis(rHat, phiHat, 0.9, 0.3)]) {
      const e = 1e-3;
      const o = toFigureLocal(center, center, b, s, R, rHat);
      const axes: Vec3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      const columns = axes.map((axis) =>
        toFigureLocal([center[0] + axis[0] * e, center[1] + axis[1] * e, center[2] + axis[2] * e], center, b, s, R, rHat)
          .map((v, i) => (v - o[i]) / e));
      expect(Math.abs(det3(columns)) * R ** 3).toBeCloseTo(1, 9);
    }
  });
});

describe("thrown astronaut: seen clock freezes, own clock keeps running", () => {
  it("seen proper time saturates while the true proper time continues", () => {
    const manager = new ObjectsManager();
    const obj = manager.spawn([10, 0, 0], [-1, 0, 0], [0, 0, 0], 0, "astronaut");
    const camera: Vec3 = [10, 0, 0];
    let camT = 0;
    const seen: number[] = [];
    for (let i = 0; i < 200; i++) {
      manager.step(0.5);
      camT += 0.5;
      if (i % 20 === 19) seen.push(manager.apparentInfo(obj, camera, camT).tauSeen);
    }
    const fallTime = (Math.PI / 2) * Math.pow(10, 1.5); // ≈ 49.7: proper time to reach r = 0
    expect(obj.alive).toBe(false);
    expect(obj.tau).toBeGreaterThan(0.95 * fallTime);
    const lastSeen = seen.at(-1) as number;
    expect(lastSeen).toBeLessThan(obj.tau);
    // Late increments shrink toward zero (the image freezes).
    const early = seen[1] - seen[0];
    const late = (seen.at(-1) as number) - (seen.at(-2) as number);
    expect(late).toBeLessThan(early * 0.2);
  });

  it("renders as an astronaut kind with an orthonormal frame, and adds a trail after real objects", () => {
    const manager = new ObjectsManager();
    // Released 2 rs below the camera: ghosts closer than 1 rs to the camera are skipped.
    manager.spawn([8, 0, 0], [-1, 0, 0], [0, 0, 0], 0, "astronaut");
    const camera: Vec3 = [10, 0, 0];
    let camT = 0;
    for (let i = 0; i < 30; i++) {
      manager.step(0.5);
      camT += 0.5;
    }
    const data = manager.computeRenderData(camera, camT);
    expect(data.kind[0]).toBe(KIND_ASTRONAUT);
    expect(length(data.up[0])).toBeCloseTo(1, 9);
    expect(dot(data.up[0], data.side[0])).toBeCloseTo(0, 9);
    expect(data.count).toBeGreaterThan(1);
    expect(data.count).toBeLessThanOrEqual(1 + FIGURE.trailLength);
    for (let i = 1; i < data.count; i++) expect(data.kind[i]).toBe(KIND_GHOST);
    // Earlier ghosts are farther out (the object was seen higher up before).
    expect(length(data.position[data.count - 1])).toBeGreaterThan(length(data.position[0]));
  });

  it("never exceeds the shader slot count", () => {
    const manager = new ObjectsManager();
    for (let i = 0; i < OBJECT_MAX + 3; i++) manager.spawn([10, 0, 0], [-1, 0, 0], [0, 0, 0], 0.2, "astronaut");
    for (let i = 0; i < 20; i++) manager.step(0.5);
    expect(manager.computeRenderData([10, 0, 0], 10).count).toBeLessThanOrEqual(OBJECT_RENDER_SLOTS);
  });
});
