import { describe, expect, it } from "vitest";
import { PHOTON_SPHERE_LAP_COORDINATE, PHOTON_SPHERE_LAP_PROPER, selfImageRay } from "../src/physics/selfImage";
import { AvatarHistory, LampFlashes, bodySideSeen, sampleAvatarHistory } from "../src/sim/selfView";
import type { Vec3 } from "../src/physics/units";

describe("self-image rays (photon-sphere self-view)", () => {
  it("at r = 1.5 the first image is horizontal and one lap takes 3√3π (distant) = 3π (own clock)", () => {
    const lap1 = selfImageRay(1.5, 1);
    expect(lap1).not.toBeNull();
    expect(Math.abs(lap1!.elevation)).toBeLessThan(1e-6);
    expect(lap1!.coordinateDelay).toBeCloseTo(PHOTON_SPHERE_LAP_COORDINATE, 3);
    expect(lap1!.properDelay).toBeCloseTo(PHOTON_SPHERE_LAP_PROPER, 3);
    expect(PHOTON_SPHERE_LAP_COORDINATE).toBeCloseTo(16.324, 3);
  });

  it("the second lap takes twice as long at r = 1.5", () => {
    expect(selfImageRay(1.5, 2)!.coordinateDelay).toBeCloseTo(2 * PHOTON_SPHERE_LAP_COORDINATE, 2);
  });

  it("the band is above the horizon inside the photon sphere and below it outside", () => {
    expect(selfImageRay(1.4, 1)!.elevation).toBeGreaterThan(0.05);
    expect(selfImageRay(1.7, 1)!.elevation).toBeLessThan(-0.05);
  });

  it("successive laps are ~e^2π thinner (photon-sphere instability)", () => {
    const one = selfImageRay(1.5, 1)!.halfThickness(1);
    const two = selfImageRay(1.5, 2)!.halfThickness(1);
    expect(one / two).toBeGreaterThan(400);
    expect(one / two).toBeLessThan(700);
  });

  it("returns null inside the horizon", () => {
    expect(selfImageRay(0.9, 1)).toBeNull();
  });
});

describe("avatar history (mirrors avatarBasisAt in avatar.glsl)", () => {
  const north = { forward: [0, 0, -1] as Vec3, up: [0, 1, 0] as Vec3 };
  const east = { forward: [1, 0, 0] as Vec3, up: [0, 1, 0] as Vec3 };

  it("shows the pose from `delay` ago after a turn", () => {
    const history = new AvatarHistory(40, 1);
    for (let t = 0; t <= 20; t += 0.1) history.record(t, t < 10 ? north : east);
    const data = history.data(20);
    const recent = sampleAvatarHistory(data, east, 2);
    const old = sampleAvatarHistory(data, east, 16);
    expect(recent.forward[0]).toBeCloseTo(1, 5);
    expect(old.forward[2]).toBeCloseTo(-1, 5);
  });

  it("clamps to the oldest sample beyond the history", () => {
    const history = new AvatarHistory(5, 1);
    for (let t = 0; t <= 20; t += 0.25) history.record(t, t < 18 ? north : east);
    const pose = sampleAvatarHistory(history.data(20), east, 100);
    expect(pose.forward[2]).toBeCloseTo(-1, 5);
  });
});

describe("self-view helpers", () => {
  const pose = { forward: [0, 0, -1] as Vec3, up: [0, 1, 0] as Vec3 };
  const radial: Vec3 = [0, 1, 0];

  it("looking forward shows your back, looking backward your front", () => {
    expect(bodySideSeen([0, 0, -1], radial, pose)).toBe("back");
    expect(bodySideSeen([0, 0, 1], radial, pose)).toBe("front");
    // Looking right (+x): the light arrives from your left side.
    expect(bodySideSeen([1, 0, 0], radial, pose)).toBe("left side");
    expect(bodySideSeen([-1, 0, 0], radial, pose)).toBe("right side");
  });

  it("lamp flashes report proper time since the flash", () => {
    const flashes = new LampFlashes(4);
    flashes.flash(10);
    const ago = flashes.properAgo(20, 0.5);
    expect(ago[0]).toBeCloseTo(5);
    expect(ago[1]).toBe(1e6);
  });
});
