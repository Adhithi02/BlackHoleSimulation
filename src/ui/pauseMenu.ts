import { BLACK_HOLES } from "../config";
import { formatMass } from "../physics/scale";
import type { ScenarioDef } from "../scenarios/types";

export interface PauseMenuActions {
  resume(): void;
  restart(): void;
  switchScenario(id: string): void;
  selectBlackHole(id: string): void;
}

export class PauseMenu {
  private element: HTMLDivElement;
  private content: HTMLDivElement;
  private actions: PauseMenuActions;

  constructor(actions: PauseMenuActions) {
    this.actions = actions;
    this.element = document.createElement("div");
    this.element.className = "scenario-overlay pause-overlay";
    this.element.hidden = true;
    this.content = document.createElement("div");
    this.content.className = "pause-card";
    this.element.appendChild(this.content);
    document.body.appendChild(this.element);
  }

  private blackHoleName = "";

  show(scenarios: ScenarioDef[], currentTitle: string, blackHoleName: string): void {
    this.blackHoleName = blackHoleName;
    this.renderMain(scenarios, currentTitle);
    this.element.hidden = false;
  }

  hide(): void {
    this.element.hidden = true;
  }

  get isVisible(): boolean {
    return !this.element.hidden;
  }

  private renderMain(scenarios: ScenarioDef[], currentTitle: string): void {
    this.content.replaceChildren();
    const title = document.createElement("h1");
    title.textContent = "Paused";
    const current = document.createElement("p");
    current.className = "scenario-summary";
    current.textContent = currentTitle;
    this.content.append(title, current);
    this.addButton("Resume", () => this.actions.resume(), true);
    this.addButton("Restart experience", () => this.actions.restart());
    this.addButton("Switch experience", () => this.renderScenarios(scenarios));
    this.addButton(`Black hole: ${this.blackHoleName}`, () => this.renderBlackHoles(scenarios, currentTitle));
  }

  private renderBlackHoles(scenarios: ScenarioDef[], currentTitle: string): void {
    this.content.replaceChildren();
    const title = document.createElement("h1");
    title.textContent = "Choose a black hole";
    const hint = document.createElement("p");
    hint.className = "scenario-summary";
    hint.textContent =
      "Mass sets the physical scale: distances, times, tidal forces and disk temperature. Press M in flight to cycle.";
    this.content.append(title, hint);
    for (const bh of BLACK_HOLES) {
      this.addButton(`${bh.name} — ${formatMass(bh.massSolar)}, ${bh.note}`, () => {
        this.actions.selectBlackHole(bh.id);
        this.blackHoleName = bh.name;
        this.renderMain(scenarios, currentTitle);
      });
    }
    this.addButton("Back", () => this.renderMain(scenarios, currentTitle));
  }

  private renderScenarios(scenarios: ScenarioDef[]): void {
    this.content.replaceChildren();
    const title = document.createElement("h1");
    title.textContent = "Switch experience";
    this.content.appendChild(title);
    for (const scenario of scenarios) {
      this.addButton(`${scenario.title} — ${scenario.summary}`, () => this.actions.switchScenario(scenario.id));
    }
    this.addButton("Back", () => this.renderMain(scenarios, "Choose an experience"));
  }

  private addButton(label: string, callback: () => void, primary = false): void {
    const button = document.createElement("button");
    button.type = "button";
    button.className = primary ? "scenario-primary" : "scenario-choice";
    button.textContent = label;
    button.addEventListener("click", callback);
    this.content.appendChild(button);
  }
}
