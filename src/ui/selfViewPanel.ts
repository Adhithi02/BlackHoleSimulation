import { SELF_VIEW } from "../config";

/**
 * SELF VIEW panel (See Yourself): radius slider, live readouts about your returning image,
 * key hints, and edge markers showing where the lap-1 band crosses the screen.
 */
export class SelfViewPanel {
  readonly element: HTMLDivElement;
  private slider: HTMLInputElement;
  private radiusLabel: HTMLSpanElement;
  private readout: HTMLDivElement;
  private markers: HTMLDivElement;
  private enabled = false;

  constructor(onRadius: (r: number) => void) {
    this.element = document.createElement("div");
    this.element.className = "self-view-panel";
    this.element.innerHTML = `
      <strong>SELF VIEW</strong>
      <label class="self-view-slider">hover radius <span data-role="r"></span> rs
        <input type="range" min="${SELF_VIEW.rMin}" max="${SELF_VIEW.rMax}" step="0.005" value="1.5">
      </label>
      <div class="self-view-ticks"><span>${SELF_VIEW.rMin}</span><span>photon sphere 1.5</span><span>${SELF_VIEW.rMax}</span></div>
      <div class="self-view-readout" data-role="readout"></div>
      <div class="self-view-keys">P flash your lamp · U telescope zoom · J guided turn<br>I label laps · Y body on/off · mouse to look</div>
    `;
    document.body.appendChild(this.element);
    this.slider = this.element.querySelector("input") as HTMLInputElement;
    this.radiusLabel = this.element.querySelector('[data-role="r"]') as HTMLSpanElement;
    this.readout = this.element.querySelector('[data-role="readout"]') as HTMLDivElement;
    this.slider.addEventListener("input", () => {
      const r = Number(this.slider.value);
      this.radiusLabel.textContent = r.toFixed(3);
      onRadius(r);
    });
    // Arrow keys on a focused slider would also steer the clock/keys; release focus after use.
    this.slider.addEventListener("change", () => this.slider.blur());

    this.markers = document.createElement("div");
    this.markers.className = "self-band-markers";
    this.markers.innerHTML = `<span class="left">▶ lap 1</span><span class="right">lap 1 ◀</span>`;
    document.body.appendChild(this.markers);
    this.setEnabled(false);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.element.hidden = !enabled;
    this.markers.hidden = true;
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  setRadius(r: number): void {
    if (document.activeElement !== this.slider) this.slider.value = String(r);
    this.radiusLabel.textContent = r.toFixed(3);
  }

  setReadout(lines: string[]): void {
    const text = lines.join("\n");
    if (this.readout.textContent !== text) this.readout.textContent = text;
  }

  /** Screen y (CSS px) of the band, or null if off-screen. */
  setBandMarker(y: number | null): void {
    if (!this.enabled || y === null || y < 8 || y > window.innerHeight - 8) {
      this.markers.hidden = true;
      return;
    }
    this.markers.hidden = false;
    this.markers.style.top = `${Math.round(y)}px`;
  }
}
