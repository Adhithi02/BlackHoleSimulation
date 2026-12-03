import { formatDistance, formatDuration, formatMass, type BlackHoleScale } from "../physics/scale";
import { FAST_FORWARD_MULTIPLIER } from "../sim/clock";

export class Hud {
  readonly element: HTMLDivElement;
  private warning: HTMLDivElement;
  private visible = true;
  private readout: HTMLDivElement;
  private helpButton: HTMLButtonElement;
  private fastForwardButton: HTMLButtonElement;
  private status: HTMLDivElement;
  private mode: "minimal" | "full" = "full";
  private onHelp: () => void = () => {};
  private onFastForward: () => void = () => {};
  private scale: BlackHoleScale | null = null;

  setBlackHole(scale: BlackHoleScale): void {
    this.scale = scale;
  }

  constructor() {
    this.element = document.createElement("div");
    this.element.className = "hud";
    this.readout = document.createElement("div");
    this.helpButton = document.createElement("button");
    this.helpButton.type = "button";
    this.helpButton.className = "hud-help";
    this.helpButton.textContent = "?";
    this.helpButton.title = "Open experience briefing";
    this.helpButton.addEventListener("click", () => this.onHelp());
    this.fastForwardButton = document.createElement("button");
    this.fastForwardButton.type = "button";
    this.fastForwardButton.className = "hud-fast-forward";
    this.fastForwardButton.textContent = "⏩";
    this.fastForwardButton.title = `Fast-forward the simulation (${FAST_FORWARD_MULTIPLIER}×) — stop waiting for things to happen`;
    this.fastForwardButton.addEventListener("click", () => this.onFastForward());
    this.element.append(this.readout, this.fastForwardButton, this.helpButton);
    this.status = document.createElement("div");
    this.status.className = "hud-status";
    this.status.hidden = true;
    document.body.appendChild(this.status);
    document.body.appendChild(this.element);

    this.warning = document.createElement("div");
    this.warning.className = "hud-warning";
    this.warning.textContent = "leaving simulation area";
    document.body.appendChild(this.warning);

    document.addEventListener("keydown", (event) => {
      if (event.code === "KeyH") {
        if (event.repeat) return;
        this.visible = !this.visible;
        this.element.hidden = !this.visible;
        this.status.hidden = !this.visible || this.status.textContent === "";
        this.warning.hidden = !this.visible;
      }
    });
  }

  setMode(mode: "minimal" | "full"): void {
    this.mode = mode;
  }

  resetScenario(mode: "minimal" | "full"): void {
    this.mode = mode;
    this.visible = true;
    this.element.hidden = false;
    this.status.hidden = true;
    this.status.textContent = "";
    this.warning.hidden = false;
    this.setFastForward(false);
  }

  setOnHelp(callback: () => void): void {
    this.onHelp = callback;
  }

  setOnFastForward(callback: () => void): void {
    this.onFastForward = callback;
  }

  setFastForward(active: boolean): void {
    this.fastForwardButton.classList.toggle("active", active);
  }

  setStatus(message: string): void {
    this.status.textContent = message;
    this.status.hidden = message.length === 0 || !this.visible;
  }

  update(
    fps: number,
    radius: number,
    speed: number,
    leaving: boolean,
    simSpeed: number,
    simTime: number,
    properTime: number,
    dilation: number,
    extraLines: string[] = [],
  ): void {
    // simTime / properTime are in geometric units (rs/c); convert with the black hole's scale.
    const scale = this.scale;
    const unit = scale?.timeUnitSeconds ?? 1;
    const bhLine = scale
      ? `${scale.preset.name} · ${formatMass(scale.preset.massSolar)} · rs ${formatDistance(scale.rsMeters)}\n`
      : "";
    const physicalR = scale ? ` (${formatDistance(radius * scale.rsMeters)})` : "";
    const minimal =
      `FPS ${fps.toFixed(0)}\n` +
      bhLine +
      `r ${radius.toFixed(3)} rs${physicalR} · ${speed.toFixed(3)} rs/s`;
    const extra = extraLines.length > 0 ? `\n${extraLines.join("\n")}` : "";
    const full =
      `${minimal}\n` +
      `SIM ${simSpeed.toFixed(2)}× (1 s = ${formatDuration(unit)})  t ${formatDuration(simTime * unit)}\n` +
      `SHIP τ ${formatDuration(properTime * unit)} · dτ/dt ${dilation.toFixed(3)}\n` +
      `1 s here = ${(1 / Math.max(dilation, 1e-6)).toFixed(3)} s far away${extra}`;
    this.readout.textContent = this.mode === "minimal" ? minimal : full;
    this.warning.classList.toggle("visible", leaving);
  }
}
