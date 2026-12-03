export class SingularityOverlay {
  private element: HTMLDivElement;
  private onReset: () => void = () => {};
  private active = false;

  constructor() {
    this.element = document.createElement("div");
    this.element.className = "singularity-overlay";
    this.element.innerHTML =
      "<div>The singularity.<br>There is nothing further to simulate here.<br><br>Press R to reset.</div>";
    document.body.appendChild(this.element);
    document.addEventListener("keydown", (event) => {
      if (event.code === "KeyR" && this.active) {
        event.preventDefault();
        this.hide();
        this.onReset();
      }
    });
  }

  show(onReset: () => void): void {
    this.onReset = onReset;
    this.active = true;
    this.element.classList.add("visible");
  }

  hide(): void {
    this.active = false;
    this.element.classList.remove("visible");
  }

  get isActive(): boolean {
    return this.active;
  }
}
