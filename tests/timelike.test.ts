import { describe, expect, it } from "vitest";
import {
  accelerationR,
  circularOrbit,
  dtDtau,
  energyResidual,
  fromLocalVelocity,
  maxProperTimeStep,
  rk4Step,
} from "../src/physics/timelike";
import { f } from "../src/physics/units";

describe("T5.1 radial fall from rest", () => {
  it("reaches r=0 in proper time (pi/2) R^1.5", () => {
    const R = 10;
    const E = Math.sqrt(f(R));
    const L = 0;
    let state = { r: R, rDot: 0, phi: 0 };
    let tau = 0;
    let maxDrift = 0;
    while (state.r > 1e-3) {
      const dTau = Math.min(maxProperTimeStep(state.r), state.r / 50);
      state = rk4Step(state, L, dTau);
      tau += dTau;
      if (state.r > 0.1) {
        const drift = Math.abs(energyResidual(state.r, state.rDot, E, L));
        if (drift > maxDrift) maxDrift = drift;
      }
    }
    const expected = (Math.PI / 2) * Math.pow(R, 1.5);
    expect(Math.abs(tau - expected) / expected).toBeLessThan(1e-3);
    expect(maxDrift).toBeLessThan(1e-4);
  });
});

describe("T5.3 circular orbit stability", () => {
  it("stays at r=6 with L=2 over many orbits", () => {
    const r0 = 6;
    const { E, L } = circularOrbit(r0);
    expect(L).toBeCloseTo(2, 9);
    expect(E * E).toBeCloseTo(25 / 27, 9);
    let state = { r: r0, rDot: 0, phi: 0 };
    const period = (2 * Math.PI) / (L / (r0 * r0));
    const steps = 2000;
    const dTau = (10 * period) / steps;
    for (let i = 0; i < steps; i++) {
      state = rk4Step(state, L, dTau);
    }
    expect(Math.abs(state.r - r0) / r0).toBeLessThan(1e-6);
  });
});

describe("T5.4 ISCO instability", () => {
  it("plunges on an inward kick and recedes on an outward kick", () => {
    const r0 = 3;
    const { E, L } = circularOrbit(r0);
    expect(L).toBeCloseTo(Math.sqrt(3), 9);

    let plunge = { r: r0, rDot: -0.01, phi: 0 };
    let recede = { r: r0, rDot: 0.01, phi: 0 };
    for (let i = 0; i < 200; i++) {
      plunge = rk4Step(plunge, L, 0.01);
      recede = rk4Step(recede, L, 0.01);
    }
    expect(plunge.r).toBeLessThan(r0);
    expect(recede.r).toBeGreaterThan(r0);
  });
});

it("fromLocalVelocity matches circularOrbit at r=6", () => {
  const r = 6;
  const circ = circularOrbit(r);
  const vt = Math.sqrt(1 / (2 * (r - 1)));
  const derived = fromLocalVelocity(r, 0, vt);
  expect(derived.E).toBeCloseTo(circ.E, 6);
  expect(derived.L).toBeCloseTo(circ.L, 6);
});

it("accelerationR vanishes at the circular-orbit radius", () => {
  const r = 6;
  const { L } = circularOrbit(r);
  expect(accelerationR(r, L)).toBeCloseTo(0, 9);
});

it("dtDtau grows as the horizon is approached", () => {
  const E = Math.sqrt(f(10));
  expect(dtDtau(10, E)).toBeLessThan(dtDtau(1.1, E));
});
