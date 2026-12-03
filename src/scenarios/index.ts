import { BLACK_HOLES, R_MIN_FREECAM } from "../config";
import { diskViewer } from "./data/disk-viewer";
import { fallIn } from "./data/fall-in";
import { feedTheHole } from "./data/feed-the-hole";
import { orbitsLab } from "./data/orbits-lab";
import { sandbox } from "./data/sandbox";
import { seeYourself } from "./data/see-yourself";
import { throwAndWatch } from "./data/throw-and-watch";
import { timeDilationLab } from "./data/time-dilation-lab";
import type { ScenarioDef, ScenarioHost } from "./types";

const registry = new Map<string, ScenarioDef>();

export function registerScenario(scenario: ScenarioDef): void {
  if (registry.has(scenario.id)) {
    throw new Error(`Scenario id is already registered: ${scenario.id}`);
  }
  registry.set(scenario.id, scenario);
}

export function getScenario(id: string): ScenarioDef | undefined {
  return registry.get(id);
}

export function listScenarios(): ScenarioDef[] {
  return [...registry.values()];
}

export function validateScenario(scenario: ScenarioDef): string[] {
  const errors: string[] = [];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(scenario.id)) errors.push("id must be kebab-case");
  if (!scenario.title.trim()) errors.push("title is required");
  if (!scenario.summary.trim()) errors.push("summary is required");
  if (!Number.isFinite(scenario.start.r) || scenario.start.r < R_MIN_FREECAM) {
    errors.push(`start.r must be at least ${R_MIN_FREECAM}`);
  }
  if (!Number.isFinite(scenario.start.simSpeed) || scenario.start.simSpeed < 0 || scenario.start.simSpeed > 4) {
    errors.push("start.simSpeed must be in [0, 4]");
  }
  if (!scenario.allowedModes.includes(scenario.start.observerMode)) {
    errors.push("start.observerMode must be listed in allowedModes");
  }
  const validModes = new Set(["FREECAM", "HOVER", "FREEFALL", "ORBIT"]);
  if (scenario.allowedModes.length === 0 || scenario.allowedModes.some((mode) => !validModes.has(mode))) {
    errors.push("allowedModes must contain valid observer modes");
  }
  if (["disk", "avatar", "objects", "skyGrid"].some((key) => typeof scenario.features[key as keyof typeof scenario.features] !== "boolean")) {
    errors.push("feature flags must be booleans");
  }
  const validPanels = new Set(["nav", "penrose", "lightcone", "lensinglab", "clocks"]);
  if (!Array.isArray(scenario.features.panels) || scenario.features.panels.some((panel) => !validPanels.has(panel))) {
    errors.push("features.panels contains an unknown panel");
  }
  if (scenario.features.hud !== "minimal" && scenario.features.hud !== "full") {
    errors.push("features.hud must be minimal or full");
  }
  if (scenario.params?.blackHole !== undefined && !BLACK_HOLES.some((bh) => bh.id === scenario.params?.blackHole)) {
    errors.push("params.blackHole must be an id from BLACK_HOLES");
  }
  if (scenario.briefing.intro.trim().length === 0) errors.push("briefing intro is required");
  if (scenario.briefing.tryThis.length < 2 || scenario.briefing.tryThis.length > 4) {
    errors.push("briefing tryThis must contain 2–4 bullets");
  }
  if (scenario.briefing.notice.length < 2 || scenario.briefing.notice.length > 4) {
    errors.push("briefing notice must contain 2–4 bullets");
  }
  return errors;
}

registerScenario(sandbox);
registerScenario(timeDilationLab);
registerScenario(diskViewer);
registerScenario(fallIn);
registerScenario(orbitsLab);
registerScenario(seeYourself);
registerScenario(throwAndWatch);
registerScenario(feedTheHole);

export class ScenarioManager {
  private currentId = "sandbox";

  constructor(private host: ScenarioHost | null = null) {}

  setHost(host: ScenarioHost): void {
    this.host = host;
  }

  get currentScenario(): ScenarioDef {
    return getScenario(this.currentId) ?? sandbox;
  }

  loadScenario(id: string): ScenarioDef {
    const scenario = getScenario(id) ?? sandbox;
    this.currentId = scenario.id;
    this.host?.applyScenario(scenario);
    return scenario;
  }

  restartScenario(): ScenarioDef {
    return this.loadScenario(this.currentId);
  }
}

const defaultManager = new ScenarioManager();

export function configureScenarioHost(host: ScenarioHost): void {
  defaultManager.setHost(host);
}

export function loadScenario(id: string): ScenarioDef {
  return defaultManager.loadScenario(id);
}

export function restartScenario(): ScenarioDef {
  return defaultManager.restartScenario();
}

export function currentScenario(): ScenarioDef {
  return defaultManager.currentScenario;
}
