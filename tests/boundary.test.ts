import { describe, expect, it } from "vitest";
import { clampToPlayableBall } from "../src/sim/boundary";
import { R_PLAY } from "../src/config";

describe("playable boundary", () => {
  it("clamps a position beyond R_PLAY", () => {
    const result = clampToPlayableBall([150, 0, 0]);
    expect(result.position[0]).toBe(R_PLAY);
  });

  it("warns from 90 percent of R_PLAY", () => {
    expect(clampToPlayableBall([91, 0, 0]).leaving).toBe(true);
  });
});
