import { describe, expect, it } from "vitest";
import {
  NT_PEAK_R,
  NT_SHAPE_MAX,
  circularizationRadius,
  diskOmega,
  kerrIscoRs,
  novikovThorneQ,
  novikovThorneS,
  novikovThorneShape,
  pericenterRs,
} from "../src/physics/accretion";
import { circularOrbit, fromLocalVelocity } from "../src/physics/timelike";

/** Page-Thorne Q from the defining integral (Schwarzschild, M = 1, r in M, ISCO at 6), by Simpson's rule. */
function pageThorneQ(rho: number): number {
  const r = 2 * rho;
  const E = (x: number) => (1 - 2 / x) / Math.sqrt(1 - 3 / x);
  const L = (x: number) => Math.sqrt(x) / Math.sqrt(1 - 3 / x);
  const Lr = (x: number) => {
    const h = 1e-6 * x;
    return (L(x + h) - L(x - h)) / (2 * h);
  };
  const Om = (x: number) => Math.pow(x, -1.5);
  const integrand = (x: number) => (E(x) - Om(x) * L(x)) * Lr(x);
  const n = 20000;
  const h = (r - 6) / n;
  let sum = integrand(6) + integrand(r);
  for (let i = 1; i < n; i++) sum += integrand(6 + i * h) * (i % 2 === 0 ? 2 : 4);
  const integral = (sum * h) / 3;
  const dOm = -1.5 * Math.pow(r, -2.5);
  return ((2 * r * r) / 3) * (-dOm / Math.pow(E(r) - Om(r) * L(r), 2)) * integral;
}

describe("Novikov-Thorne flux", () => {
  it("closed form matches the Page-Thorne integral", () => {
    for (const rho of [3.5, 4, 4.775, 6, 10, 25]) {
      expect(Math.abs(novikovThorneQ(rho) - pageThorneQ(rho))).toBeLessThan(1e-6);
    }
  });

  it("vanishes at and inside the ISCO and peaks at 4.7755", () => {
    expect(novikovThorneShape(3)).toBe(0);
    expect(novikovThorneShape(2)).toBe(0);
    expect(novikovThorneShape(NT_PEAK_R)).toBeCloseTo(1, 6);
    let best = 0;
    let bestR = 0;
    for (let r = 3.01; r < 10; r += 0.0005) {
      const s = novikovThorneS(r);
      if (s > best) {
        best = s;
        bestR = r;
      }
    }
    expect(bestR).toBeCloseTo(4.7755, 3);
    expect(best).toBeCloseTo(NT_SHAPE_MAX, 9);
  });

  it("Q tends to 1 far out", () => {
    expect(novikovThorneQ(1e6)).toBeCloseTo(1, 2);
    expect(novikovThorneQ(1e10)).toBeGreaterThan(0.999);
  });

  it("efficiency 1 - E_isco = 1 - sqrt(8/9)", () => {
    expect(1 - circularOrbit(3).E).toBeCloseTo(1 - Math.sqrt(8 / 9), 12);
  });
});

describe("spin and Kerr ISCO", () => {
  it("Kerr ISCO: a = 0 -> 3 rs, a = 1 -> 0.5 rs", () => {
    expect(kerrIscoRs(0)).toBeCloseTo(3, 9);
    expect(kerrIscoRs(1)).toBeCloseTo(0.5, 6);
    expect(kerrIscoRs(0.9)).toBeCloseTo(2.32 / 2, 2);
  });

  it("pattern omega at a* = 0 is the Keplerian sqrt(1 / (2 rho^3))", () => {
    for (const rho of [3, 5, 12, 40]) {
      expect(diskOmega(rho, 0)).toBeCloseTo(Math.sqrt(1 / (2 * rho ** 3)), 12);
    }
    expect(diskOmega(5, 0.9, 1)).toBeLessThan(diskOmega(5, 0, 1));
    expect(diskOmega(5, 0.9, -1)).toBeGreaterThan(diskOmega(5, 0, 1));
  });
});

describe("debris circularisation", () => {
  it("round trip: the circular orbit at r_c has the angular momentum L", () => {
    for (const rc of [3, 4, 6, 20]) {
      const L = circularOrbit(rc).L;
      expect(circularizationRadius(L)).toBeCloseTo(rc, 6);
    }
  });

  it("no circularisation below L^2 = 3", () => {
    expect(circularizationRadius(1.5)).toBeNull();
    expect(circularizationRadius(0)).toBeNull();
  });

  it("pericenter: sideways infall turns around, a radial one plunges", () => {
    const sideways = fromLocalVelocity(9, -0.1, 0.4);
    const peri = pericenterRs(sideways.E, sideways.L, 9);
    expect(peri).not.toBeNull();
    expect(peri as number).toBeGreaterThan(1);
    expect(peri as number).toBeLessThan(9);
    const radial = fromLocalVelocity(9, -0.2, 0);
    expect(pericenterRs(radial.E, radial.L, 9)).toBeNull();
  });
});
