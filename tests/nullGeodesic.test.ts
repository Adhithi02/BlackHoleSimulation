import { describe, expect, it } from "vitest";
import {
  B_CRIT,
  makeRayBasis,
  shadowHalfAngle,
  traceFromView,
  traceNullRay,
} from "../src/physics/nullGeodesic";
import { staticObserverRay } from "../src/physics/observerRay";

describe("Schwarzschild null geodesics", () => {
  it("keeps a photon-sphere ray constant over one orbit", () => {
    const basis = makeRayBasis([1.5, 0, 0], [0, 1, 0]);
    if (!basis) throw new Error("expected tangential basis");
    const initial = staticObserverRay({ r: 1.5, c: 0 });
    const result = traceNullRay(1.5, 0, initial.w0, basis, {
      dPhi: 0.01,
      maxSteps: Math.ceil((2 * Math.PI) / 0.01),
    });
    expect(result.u).toBeCloseTo(2 / 3, 6);
    expect(result.w).toBeCloseTo(0, 6);
  });

  it("has the analytic shadow half angles", () => {
    expect(Math.sin(shadowHalfAngle(3))).toBeCloseTo(Math.SQRT1_2, 4);
    expect(Math.sin(shadowHalfAngle(1.5))).toBeCloseTo(1, 6);
    expect(Math.sin(shadowHalfAngle(100))).toBeCloseTo(0.02585, 4);
  });

  it("captures below and escapes above the critical impact parameter", () => {
    const inward = traceFromView([10, 0, 0], [-1, 0, 0], { maxSteps: 2000, dPhi: 0.01 });
    expect(inward.outcome).toBe("captured");

    const b = B_CRIT * 1.1;
    const sinPsi = b * Math.sqrt(1 - 1 / 10) / 10;
    const c = -Math.sqrt(1 - sinPsi * sinPsi);
    const direction = [c, sinPsi, 0] as [number, number, number];
    const outwardSide = traceFromView([10, 0, 0], direction, { maxSteps: 2000, dPhi: 0.01 });
    expect(outwardSide.outcome).toBe("escaped");
  });

  it("approaches the weak-field deflection estimate", () => {
    const r = 1000;
    const b = 50;
    const sinPsi = b * Math.sqrt(1 - 1 / r) / r;
    const c = -Math.sqrt(1 - sinPsi * sinPsi);
    const result = traceFromView([r, 0, 0], [c, sinPsi, 0], {
      maxSteps: 20000,
      dPhi: 0.01,
      escapeRadius: 100000,
    });
    const flat = traceFromView([r, 0, 0], [c, sinPsi, 0], {
      maxSteps: 20000,
      dPhi: 0.01,
      escapeRadius: 100000,
      potential: false,
    });
    if (!result.finalDirection) throw new Error("expected escape");
    const finalAngle = Math.atan2(result.finalDirection[1], result.finalDirection[0]);
    if (!flat.finalDirection) throw new Error("expected flat escape");
    const flatAngle = Math.atan2(flat.finalDirection[1], flat.finalDirection[0]);
    const deflection = Math.abs(finalAngle - flatAngle);
    expect(deflection).toBeCloseTo(2 / b, 2);
  });
});
