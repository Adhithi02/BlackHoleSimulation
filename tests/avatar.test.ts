import { describe, expect, it } from "vitest";
import { makeRayBasis, traceNullRay } from "../src/physics/nullGeodesic";
import { staticObserverRay } from "../src/physics/observerRay";
import { length, subtract, Vec3 } from "../src/physics/units";

describe("T6.1 photon-sphere ray returns to the camera after one orbit", () => {
  it("closes within 1e-6 at r0=1.5, local angle 90 degrees", () => {
    const camera: Vec3 = [1.5, 0, 0];
    const basis = makeRayBasis(camera, [0, 1, 0]);
    if (!basis) throw new Error("expected tangential basis");
    const initial = staticObserverRay({ r: 1.5, c: 0 });
    const maxSteps = Math.round((2 * Math.PI) / 0.0001);
    const dPhi = (2 * Math.PI) / maxSteps; // exact division so steps*dPhi == 2*pi
    const result = traceNullRay(1.5, 0, initial.w0, basis, { dPhi, maxSteps, potential: true });
    expect(result.outcome).toBe("step-cap");
    const safeU = Math.max(result.u, 1e-6);
    const finalPosition: Vec3 = [
      (Math.cos(result.phi) * basis.e1[0] + Math.sin(result.phi) * basis.e2[0]) / safeU,
      (Math.cos(result.phi) * basis.e1[1] + Math.sin(result.phi) * basis.e2[1]) / safeU,
      (Math.cos(result.phi) * basis.e1[2] + Math.sin(result.phi) * basis.e2[2]) / safeU,
    ];
    expect(length(subtract(finalPosition, camera))).toBeLessThan(1e-6);
  });
});

describe("T6.2 returning rays exist near the photon sphere", () => {
  function findClosestApproach(r0: number): number {
    const camera: Vec3 = [r0, 0, 0];
    let best = Infinity;
    let bestPsiDeg = 0;
    const sweepSteps = 2000;
    for (let i = 1; i < sweepSteps; i++) {
      const psi = (Math.PI * i) / sweepSteps; // 0..pi, tangential-ish views
      const c = Math.cos(psi);
      const sinPsi = Math.sin(psi);
      const direction: Vec3 = [c, sinPsi, 0];
      const basis = makeRayBasis(camera, direction);
      if (!basis) continue;
      const initial = staticObserverRay({ r: r0, c });
      let left = false;
      let localBest = Infinity;
      traceNullRay(r0, c, initial.w0, basis, {
        dPhi: 0.004,
        maxSteps: 4000,
        escapeRadius: 500,
        onStep: (_u, _w, _phi, position) => {
          const d = length(subtract(position, camera));
          if (!left) {
            if (d > 0.1) left = true;
            return;
          }
          if (d < localBest) localBest = d;
        },
      });
      if (localBest < best) { best = localBest; bestPsiDeg = (psi * 180) / Math.PI; }
    }
    // Recorded findings (see PROGRESS.md Stage 6): r0=1.5 -> ~0.0012 rs at 90.0 deg
    // (exactly tangential); r0=3 -> ~0.112 rs at ~111.4 deg. bestPsiDeg kept for
    // debugging/reproducibility even though only `best` is asserted on below.
    void bestPsiDeg;
    return best;
  }

  it("has a sweep angle returning within AVATAR_RADIUS at r0=1.5", () => {
    const closest = findClosestApproach(1.5);
    expect(closest).toBeLessThan(0.06);
  });

  it("has a sweep angle returning close to the camera at r0=3", () => {
    const closest = findClosestApproach(3);
    expect(closest).toBeLessThan(0.3);
  });
});
