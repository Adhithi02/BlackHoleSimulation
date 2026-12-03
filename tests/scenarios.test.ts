import { describe, expect, it } from "vitest";
import {
  listScenarios,
  ScenarioManager,
  validateScenario,
} from "../src/scenarios";
import type { ScenarioDef, ScenarioHost } from "../src/scenarios/types";

describe("Stage 4B scenarios", () => {
  it("applies the exact sandbox and disk-viewer feature definitions", () => {
    const applied: ScenarioDef[] = [];
    const manager = new ScenarioManager({
      applyScenario(scenario) {
        applied.push(scenario);
      },
    });

    manager.loadScenario("sandbox");
    expect(applied.at(-1)?.features).toEqual({
      disk: true,
      avatar: false,
      objects: false,
      panels: ["nav"],
      skyGrid: false,
      hud: "full",
    });

    manager.loadScenario("disk-viewer");
    expect(applied.at(-1)?.start).toEqual({
      r: 20,
      viewTowardHole: true,
      observerMode: "FREECAM",
      paused: true,
      simSpeed: 1,
    });
    expect(applied.at(-1)?.params).toEqual({ diskInclinationDeg: 75, diskSpinSign: 1 });
    expect(applied.at(-1)?.features.panels).toEqual(["nav"]);
  });

  it("restarts the current scenario in the same initial state", () => {
    const state = {
      position: [0, 0, 0],
      orientation: "changed",
      simTime: 123,
      simSpeed: 0,
      observerMode: "FREECAM",
      objects: ["temporary"],
      features: null as ScenarioDef["features"] | null,
    };
    const host: ScenarioHost = {
      applyScenario(scenario) {
        state.position = [0, 0, scenario.start.r];
        state.orientation = scenario.start.viewTowardHole ? "toward-hole" : "away";
        state.simTime = 0;
        state.simSpeed = scenario.start.paused ? 0 : scenario.start.simSpeed;
        state.observerMode = scenario.start.observerMode;
        state.objects = [];
        state.features = {
          ...scenario.features,
          panels: [...scenario.features.panels],
        };
      },
    };
    const manager = new ScenarioManager(host);

    manager.loadScenario("sandbox");
    const initial = JSON.stringify(state);
    state.position = [4, 5, 6];
    state.orientation = "rotated";
    state.simTime = 33;
    state.simSpeed = 0;
    state.observerMode = "ORBIT";
    state.objects.push("thrown");

    manager.restartScenario();
    expect(JSON.stringify(state)).toBe(initial);
  });

  it("falls back to sandbox for an unknown scenario", () => {
    let appliedId = "";
    const manager = new ScenarioManager({
      applyScenario(scenario) {
        appliedId = scenario.id;
      },
    });
    expect(manager.loadScenario("missing-scenario").id).toBe("sandbox");
    expect(appliedId).toBe("sandbox");
  });

  it("registers the Stage 4B scenarios plus the Stage 5 additions", () => {
    const scenarios = listScenarios();
    expect(scenarios.map(({ id }) => id)).toEqual([
      "sandbox",
      "time-dilation-lab",
      "disk-viewer",
      "fall-in",
      "orbits-lab",
      "see-yourself",
      "throw-and-watch",
      "feed-the-hole",
    ]);
    for (const scenario of scenarios) {
      expect(validateScenario(scenario), scenario.id).toEqual([]);
    }
  });
});
