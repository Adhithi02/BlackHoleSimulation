import { BEACON, PRESETS } from "../../config";
import { formatDuration } from "../../physics/scale";

export interface TimeWarpReadout {
  timeWarp: boolean;
  outsideRate: number;
  beacon: boolean;
  beaconHz: number;
  beaconFlashes: number;
}

const PRESET_LABELS = ["10 rs", "3 rs", "1.5 rs", "1.1 rs"];

export class ClocksPanel {
  readonly element: HTMLDivElement;
  private distant: HTMLSpanElement;
  private ship: HTMLSpanElement;
  private ratio: HTMLSpanElement;
  private warp: HTMLDivElement;
  private presets: HTMLButtonElement[] = [];
  private enabled = false;
  private hudVisible = true;

  constructor(onPreset: (radius: number) => void) {
    this.element = document.createElement("div");
    this.element.className = "clocks-panel";
    const title = document.createElement("strong");
    title.textContent = "CLOCKS · HOVER";
    const distantRow = document.createElement("div");
    distantRow.textContent = "DISTANT t ";
    this.distant = document.createElement("span");
    distantRow.appendChild(this.distant);
    const shipRow = document.createElement("div");
    shipRow.textContent = "SHIP τ ";
    this.ship = document.createElement("span");
    shipRow.appendChild(this.ship);
    this.ratio = document.createElement("div");
    this.ratio.className = "clock-ratio";
    this.ratio.textContent = "dτ/dt 1.000";
    this.warp = document.createElement("div");
    this.warp.className = "clock-warp";
    this.warp.hidden = true;
    const presetRow = document.createElement("div");
    presetRow.className = "clock-presets";
    PRESETS.forEach((radius, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `${index + 1} · ${PRESET_LABELS[index]}`;
      button.addEventListener("click", () => onPreset(radius));
      this.presets.push(button);
      presetRow.appendChild(button);
    });
    this.element.append(title, distantRow, shipRow, this.ratio, this.warp, presetRow);
    document.body.appendChild(this.element);
    document.addEventListener("keydown", (event) => {
      if (event.code === "KeyH" && !event.repeat) {
        this.hudVisible = !this.hudVisible;
        this.updateVisibility();
      }
    });
    this.updateVisibility();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.updateVisibility();
  }

  resetScenario(enabled: boolean): void {
    this.hudVisible = true;
    this.setEnabled(enabled);
  }

  /** Times are in geometric units (rs/c); timeUnitSeconds converts them to real seconds. */
  update(
    simTime: number,
    properTime: number,
    dilation: number,
    radius: number,
    timeUnitSeconds: number,
    warp?: TimeWarpReadout,
  ): void {
    this.warp.hidden = !warp || (!warp.timeWarp && !warp.beacon);
    if (warp && !this.warp.hidden) {
      const lines: string[] = [];
      if (warp.timeWarp) lines.push(`OUTSIDE runs ×${warp.outsideRate.toFixed(2)}`);
      if (warp.beacon) {
        lines.push(`BEACON ${warp.beaconHz.toFixed(2)} blinks per ship-second (${BEACON.rateHz.toFixed(2)} far away)`);
        lines.push(`flashes received ${warp.beaconFlashes}`);
      }
      this.warp.textContent = lines.join("\n");
    }
    this.distant.textContent = formatDuration(simTime * timeUnitSeconds);
    this.ship.textContent = formatDuration(properTime * timeUnitSeconds);
    this.ratio.textContent = `dτ/dt ${dilation.toFixed(3)}`;
    this.presets.forEach((button, index) => {
      button.classList.toggle("active", Math.abs(radius - PRESETS[index]) < 0.02);
    });
  }

  private updateVisibility(): void {
    this.element.hidden = !this.enabled || !this.hudVisible;
  }
}
