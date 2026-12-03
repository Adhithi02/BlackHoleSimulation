import { describe, expect, it } from "vitest";
import { axisAngle, multiply, normalize, rotate } from "../src/physics/quaternion";

describe("quaternion look", () => {
  it("rotating 360 degrees returns to the original basis", () => {
    const yaw = axisAngle([0, 1, 0], Math.PI * 2);
    const q = normalize(multiply(yaw, [1, 0, 0, 0]));
    const forward = rotate(q, [0, 0, -1]);
    expect(forward[0]).toBeCloseTo(0, 6);
    expect(forward[1]).toBeCloseTo(0, 6);
    expect(forward[2]).toBeCloseTo(-1, 6);
  });
});
