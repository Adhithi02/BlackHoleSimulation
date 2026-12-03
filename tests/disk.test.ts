import { describe, expect, it } from "vitest";
import { diskPlaneHit } from "../src/physics/disk";
import { redshiftFactor, orbitalSpeed } from "../src/physics/redshift";

describe("accretion disk physics", () => {
  it("matches the static gravitational redshift recipe", () => {
    const g = redshiftFactor(3, Math.sqrt(1 - 1 / 10));
    expect(g).toBeCloseTo(Math.sqrt((1 - 1 / 3) / (1 - 1 / 10)), 9);
  });

  it("has local orbital speed 0.5 at the ISCO", () => {
    expect(orbitalSpeed(3)).toBeCloseTo(0.5, 9);
  });

  it("refines a disk-plane crossing to the correct radius", () => {
    const hit = diskPlaneHit(
      [4, 1, 0],
      [4, -1, 0],
      [0, 1, 0],
      3,
      5,
    );
    expect(hit).not.toBeNull();
    expect(hit?.radius).toBeCloseTo(4, 9);
    expect(hit?.position[1]).toBeCloseTo(0, 9);
  });
});
