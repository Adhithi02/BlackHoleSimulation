/**
 * What happens at r ≈ 0 is not modelled by this engine (Schwarzschild coordinates break down
 * there) and isn't settled physics either way, so this is deliberately presented as one
 * speculative possibility, not a claim: in the maximally-extended Schwarzschild solution the
 * black-hole region borders a time-reversed white-hole region in a causally disconnected part of
 * spacetime ("the other side"). We can't actually simulate that transition, so it's played as a
 * brief scripted beat — collapse, then ejection into a freshly-reset "universe" (new black hole,
 * new vantage point) that the player can't navigate back from, same as they couldn't navigate
 * back from the horizon they just fell through.
 */
export class SingularityOverlay {
  private element: HTMLDivElement;
  private active = false;
  private timers: number[] = [];

  constructor() {
    this.element = document.createElement("div");
    this.element.className = "singularity-overlay";
    document.body.appendChild(this.element);
  }

  /**
   * Starts the collapse beat, then calls onEject and clears itself — onEject is responsible for
   * actually placing the player right at the new white hole so THEY see themselves get thrown
   * clear of it (repelled, drifting, watching it recede) rather than reading a screen that tells
   * them it happened. This overlay only covers the one moment nothing can be rendered: r → 0,
   * where Schwarzschild coordinates break down and there's nothing left to integrate.
   */
  show(onEject: () => void): void {
    if (this.active) return;
    this.active = true;
    this.element.classList.add("visible", "collapsing");
    this.element.innerHTML = "<div>r → 0. Spacetime is collapsing around you&hellip;</div>";

    // "Some randomness of spacetime collapsing" — a non-deterministic beat, not a fixed cutscene.
    const collapseMs = 1200 + Math.random() * 1200;
    this.timers.push(window.setTimeout(() => {
      this.hide();
      onEject();
    }, collapseMs));
  }

  hide(): void {
    this.active = false;
    this.element.classList.remove("visible", "collapsing", "flash");
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
  }

  get isActive(): boolean {
    return this.active;
  }
}
