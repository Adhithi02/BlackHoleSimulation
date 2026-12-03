import * as THREE from "three";
import { DISK } from "../config";
import { diskAxis } from "../physics/redshift";
import type { ScenarioDef } from "../scenarios/types";

export class DiskControls {
  readonly element: HTMLDivElement;
  private visible = true;
  private enabled = true;
  private inclinationLabel: HTMLSpanElement;
  private inclinationInput: HTMLInputElement;
  private brightnessInput: HTMLInputElement;
  private spinInput: HTMLInputElement;
  private gravInput: HTMLInputElement;
  private dopplerInput: HTMLInputElement;

  constructor(private material: THREE.ShaderMaterial) {
    this.element = document.createElement("div");
    // Starts collapsed (immersion): click the title to show the developer sliders.
    this.element.className = "disk-controls collapsed";
    this.element.innerHTML = `
      <strong title="click to show/hide disk controls">DISK ▸</strong>
      <div class="disk-body">
      <label>inclination <span></span>°<input data-control="inclination" type="range" min="0" max="90" step="1" value="${DISK.inclinationDeg}"></label>
      <label>brightness <input data-control="brightness" type="range" min="0.1" max="4" step="0.1" value="1"></label>
      <label><input data-control="spin" type="checkbox" checked> prograde spin</label>
      <label><input data-control="grav" type="checkbox" checked> gravitational redshift</label>
      <label><input data-control="doppler" type="checkbox" checked> Doppler / beaming</label>
      </div>
    `;
    document.body.appendChild(this.element);
    const title = this.element.querySelector("strong") as HTMLElement;
    title.addEventListener("click", () => {
      const collapsed = this.element.classList.toggle("collapsed");
      title.textContent = collapsed ? "DISK ▸" : "DISK ▾";
    });
    this.inclinationLabel = this.element.querySelector("label span") as HTMLSpanElement;

    const inclination = this.element.querySelector<HTMLInputElement>('[data-control="inclination"]');
    const brightness = this.element.querySelector<HTMLInputElement>('[data-control="brightness"]');
    const spin = this.element.querySelector<HTMLInputElement>('[data-control="spin"]');
    const grav = this.element.querySelector<HTMLInputElement>('[data-control="grav"]');
    const doppler = this.element.querySelector<HTMLInputElement>('[data-control="doppler"]');
    if (!inclination || !brightness || !spin || !grav || !doppler) {
      throw new Error("Disk control markup is incomplete");
    }
    this.inclinationInput = inclination;
    this.brightnessInput = brightness;
    this.spinInput = spin;
    this.gravInput = grav;
    this.dopplerInput = doppler;

    const update = (): void => this.updateUniforms();
    for (const control of [inclination, brightness, spin, grav, doppler]) {
      control.addEventListener("input", update);
      control.addEventListener("change", update);
    }
    update();

    document.addEventListener("keydown", (event) => {
      if (event.code === "KeyH") {
        if (event.repeat) return;
        this.visible = !this.visible;
        this.updateVisibility();
      }
    });
  }

  setScenario(enabled: boolean, params?: ScenarioDef["params"]): void {
    this.enabled = enabled;
    this.visible = true;
    this.inclinationInput.value = String(params?.diskInclinationDeg ?? DISK.inclinationDeg);
    this.spinInput.checked = (params?.diskSpinSign ?? DISK.spinSign) > 0;
    this.brightnessInput.value = "1";
    this.gravInput.checked = true;
    this.dopplerInput.checked = true;
    this.updateUniforms();
    this.updateVisibility();
  }

  private updateUniforms(): void {
    const degrees = Number(this.inclinationInput.value);
    this.inclinationLabel.textContent = degrees.toFixed(0);
    this.material.uniforms.uDiskAxis.value.set(...diskAxis(degrees));
    this.material.uniforms.uDiskBrightness.value = Number(this.brightnessInput.value);
    this.material.uniforms.uDiskSpinSign.value = this.spinInput.checked ? 1 : -1;
    this.material.uniforms.uDiskGrav.value = this.gravInput.checked;
    this.material.uniforms.uDiskDoppler.value = this.dopplerInput.checked;
  }

  private updateVisibility(): void {
    this.element.hidden = !this.visible || !this.enabled;
  }
}
