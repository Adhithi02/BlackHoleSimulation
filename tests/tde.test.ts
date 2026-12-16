import { describe, expect, it } from "vitest";
import { TDE } from "../src/config";
import { ObjectsManager } from "../src/sim/objects";
import { TdeTracker, tdeBoostAt } from "../src/sim/tde";
import { blackHoleScale, findBlackHole } from "../src/physics/scale";

const params = { peakOverQuiet: 86, capOverQuiet: 10 };

describe("TDE boost curve", () => {
  it("rises to t_min, is capped at Eddington, then falls as t^(-5/3)", () => {
    expect(tdeBoostAt(0, params)).toBe(0);
    expect(tdeBoostAt(0.2, params)).toBeCloseTo(86 * 0.04, 9);
    expect(tdeBoostAt(1, params)).toBe(10);
    expect(tdeBoostAt(2, params)).toBe(10);
    const late = tdeBoostAt(20, params);
    expect(late).toBeCloseTo(86 * Math.pow(20, -5 / 3), 9);
    expect(tdeBoostAt(40, params)).toBeCloseTo(late * Math.pow(2, -5 / 3), 9);
  });
});

describe("TdeTracker", () => {
  it("runs on the sim time it is given and ends once faded", () => {
    const t = new TdeTracker();
    t.configure(params);
    expect(t.uniforms(5).boost).toBe(0);
    t.start(100, 7, [0, 0, 1]);
    expect(t.active).toBe(true);
    const u = t.uniforms(100 + TDE.displayTminSim);
    expect(u.boost).toBe(10);
    expect(u.rc).toBe(7);
    expect(u.impactDir).toEqual([0, 0, 1]);
    // Frozen sim time (paused) gives the same state.
    expect(t.uniforms(100 + TDE.displayTminSim).boost).toBe(10);
    t.uniforms(100 + TDE.displayTminSim * 1e6);
    expect(t.active).toBe(false);
    expect(t.uniforms(100 + TDE.displayTminSim * 2).boost).toBe(0);
  });

  it("reset and configure stop the event", () => {
    const t = new TdeTracker();
    t.configure(params);
    t.start(0, 6, [1, 0, 0]);
    t.reset();
    expect(t.active).toBe(false);
    t.start(0, 6, [1, 0, 0]);
    t.configure(params);
    expect(t.active).toBe(false);
  });

  it("Sgr A* preset gives a boost capped near 10x quiet at peak", () => {
    const s = blackHoleScale(findBlackHole("sgr-a")!);
    expect(s.tdeCapOverQuiet).toBeCloseTo(1 / s.preset.eddingtonRatio, 9);
    expect(tdeBoostAt(1, { peakOverQuiet: s.tdePeakOverQuiet, capOverQuiet: s.tdeCapOverQuiet })).toBeGreaterThan(1);
  });
});

describe("sun disruption queue", () => {
  it("queues one event when a sun crosses r_t outside the horizon", () => {
    const m = new ObjectsManager();
    m.setHole(4.3e6);
    const rt = m.sunTidalRadius;
    const o = m.spawn([0, 0, rt + 3], [0, 1, 0], [0, 0, 0], 0.05, "sun");
    expect(m.drainDisruptions()).toHaveLength(0);
    for (let i = 0; i < 400 && !o.disrupted && o.alive; i++) m.step(0.5);
    const events = m.drainDisruptions();
    expect(events).toHaveLength(1);
    expect(events[0].r).toBeLessThanOrEqual(rt);
    expect(events[0].r).toBeGreaterThan(1);
    expect(events[0].L).toBeGreaterThan(0);
    for (let i = 0; i < 50; i++) m.step(0.5);
    expect(m.drainDisruptions()).toHaveLength(0);
    expect(m.drainDisruptions()).toHaveLength(0);
  });

  it("never queues for non-suns or for a hole that swallows the sun whole", () => {
    const a = new ObjectsManager();
    a.setHole(4.3e6);
    a.spawn([0, 0, 12], [0, 0, -1], [0, 0, 0], 0.3, "rock");
    for (let i = 0; i < 100; i++) a.step(0.5);
    expect(a.drainDisruptions()).toHaveLength(0);
    const b = new ObjectsManager();
    b.setHole(6.5e9);
    b.spawn([0, 0, 12], [0, 0, -1], [0, 0, 0], 0.3, "sun");
    for (let i = 0; i < 200; i++) b.step(0.5);
    expect(b.drainDisruptions()).toHaveLength(0);
  });
});
