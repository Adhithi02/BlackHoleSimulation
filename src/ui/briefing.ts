import type { ScenarioDef } from "../scenarios/types";

export class BriefingOverlay {
  private element: HTMLDivElement;
  private onStart: () => void = () => {};

  constructor() {
    this.element = document.createElement("div");
    this.element.className = "scenario-overlay briefing-overlay";
    this.element.hidden = true;
    document.body.appendChild(this.element);
  }

  show(scenario: ScenarioDef, onStart: () => void): void {
    this.onStart = onStart;
    this.element.replaceChildren();

    const card = document.createElement("div");
    card.className = "scenario-card";
    const title = document.createElement("h1");
    title.textContent = scenario.title;
    const summary = document.createElement("p");
    summary.className = "scenario-summary";
    summary.textContent = scenario.summary;
    const intro = document.createElement("p");
    intro.textContent = scenario.briefing.intro;
    card.append(title, summary, intro);
    card.append(this.createList("Try this", scenario.briefing.tryThis));
    card.append(this.createList("Notice this", scenario.briefing.notice));

    const start = document.createElement("button");
    start.type = "button";
    start.className = "scenario-primary";
    start.textContent = "Start experience";
    start.addEventListener("click", () => this.onStart());
    card.appendChild(start);
    this.element.appendChild(card);
    this.element.hidden = false;
  }

  hide(): void {
    this.element.hidden = true;
  }

  get isVisible(): boolean {
    return !this.element.hidden;
  }

  private createList(title: string, items: string[]): HTMLElement {
    const section = document.createElement("div");
    section.className = "scenario-list";
    const heading = document.createElement("h2");
    heading.textContent = title;
    const list = document.createElement("ul");
    for (const item of items) {
      const entry = document.createElement("li");
      entry.textContent = item;
      list.appendChild(entry);
    }
    section.append(heading, list);
    return section;
  }
}
