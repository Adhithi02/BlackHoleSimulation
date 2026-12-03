import type { ObjectType } from "../sim/objects";

export class ThrowControls {
  readonly element: HTMLDivElement;
  private powerFill: HTMLDivElement;
  private typeLabel: HTMLSpanElement;
  private rideLabel: HTMLSpanElement;
  private readout: HTMLDivElement;
  private soundLabel: HTMLSpanElement;
  private enabled = true;

  /** onTidalPreset(null) = use the selected black hole's mass-derived K. */
  constructor(onTidalPreset: (k: number | null) => void) {
    this.element = document.createElement("div");
    this.element.className = "throw-controls";
    this.element.innerHTML = `
      <strong>THROW</strong>
      <div class="throw-row">type: <span data-role="type">astronaut</span> (T to cycle)</div>
      <div class="throw-power"><div class="throw-power-fill" data-role="power"></div></div>
      <div class="throw-row">hold left-click to charge, release to throw</div>
      <div class="throw-row" data-role="ride">ride-along: off (O to toggle)</div>
      <div class="throw-row"><span data-role="sound">sound: on</span> (L to toggle)</div>
      <div class="throw-readout" data-role="readout"></div>
      <div class="throw-row">tidal preset:
        <button data-preset="hole" type="button">this black hole</button>
        <button data-preset="stellar" type="button">stellar (K=8)</button>
        <button data-preset="super" type="button">supermassive (K=0.02)</button>
      </div>
    `;
    document.body.appendChild(this.element);
    this.powerFill = this.element.querySelector('[data-role="power"]') as HTMLDivElement;
    this.typeLabel = this.element.querySelector('[data-role="type"]') as HTMLSpanElement;
    this.rideLabel = this.element.querySelector('[data-role="ride"]') as HTMLSpanElement;
    this.readout = this.element.querySelector('[data-role="readout"]') as HTMLDivElement;
    this.soundLabel = this.element.querySelector('[data-role="sound"]') as HTMLSpanElement;
    this.element.querySelector('[data-preset="stellar"]')?.addEventListener("click", () => onTidalPreset(8));
    this.element.querySelector('[data-preset="super"]')?.addEventListener("click", () => onTidalPreset(0.02));
    this.element.querySelector('[data-preset="hole"]')?.addEventListener("click", () => onTidalPreset(null));
  }

  setCharge(level: number): void {
    this.powerFill.style.width = `${Math.round(Math.max(0, Math.min(1, level)) * 100)}%`;
  }

  setType(type: ObjectType): void {
    this.typeLabel.textContent = type;
  }

  setRideAlong(active: boolean): void {
    this.rideLabel.textContent = `ride-along: ${active ? "on" : "off"} (O to toggle)`;
  }

  /** Live readout for the last thrown object (clocks, position seen, tides). */
  setReadout(lines: string[]): void {
    const text = lines.join("\n");
    if (this.readout.textContent !== text) this.readout.textContent = text;
  }

  setSound(enabled: boolean): void {
    this.soundLabel.textContent = `sound: ${enabled ? "on" : "off"}`;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.element.hidden = !enabled;
  }

  get isEnabled(): boolean {
    return this.enabled;
  }
}
