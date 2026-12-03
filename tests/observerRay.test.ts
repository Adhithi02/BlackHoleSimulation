import { describe, expect, it } from "vitest";
import { pathARay, pathBRay, staticObserverRay } from "../src/physics/observerRay";

describe("Path A reduces to the static case at v=0", () => {
  it("matches staticObserverRay", () => {
    const r = 5;
    const rHat: [number, number, number] = [1, 0, 0];
    const n: [number, number, number] = [0.6, 0.8, 0];
    const result = pathARay(r, n, rHat, [0, 0, 0]);
    const reference = staticObserverRay({ r, c: result.c });
    expect(result.epsilon).toBeCloseTo(reference.epsilon, 9);
    expect(result.w0).toBeCloseTo(reference.w0, 9);
  });
});

describe("T5.2 Path A vs Path B agree for radial free-fall", () => {
  it("gives the same epsilon and w0 at r=1.2", () => {
    const r = 1.2;
    const R = 10;
    const Eo = Math.sqrt(1 - 1 / R);
    const f12 = 1 - 1 / r;
    const rDotO = -Math.sqrt(Eo * Eo - f12);

    const rHat: [number, number, number] = [1, 0, 0];
    const tHat: [number, number, number] = [0, 1, 0];
    for (const c of [0.9, 0.3, -0.5]) {
      const sinPsi = Math.sqrt(1 - c * c);
      const n: [number, number, number] = [c, sinPsi, 0];
      const velocity: [number, number, number] = [rDotO / Eo, 0, 0];
      const a = pathARay(r, n, rHat, velocity);
      const b = pathBRay(r, c, Eo, rDotO);
      expect(a.epsilon).toBeCloseTo(b.epsilon, 6);
      expect(a.w0).toBeCloseTo(b.w0, 6);
    }
  });
});
