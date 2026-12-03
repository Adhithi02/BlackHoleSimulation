import { TIDAL_K } from "../config";

export class TidalEffect {
  private element: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private shakeTime = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.element = document.createElement("div");
    this.element.className = "tidal-vignette";
    document.body.appendChild(this.element);
  }

  update(r: number, dt: number, tidalK: number = TIDAL_K): number {
    const intensity = Math.min(1, Math.max(0, tidalK * Math.pow(1 / Math.max(r, 1e-3), 3) * 0.05));
    this.element.style.opacity = String(intensity);
    this.shakeTime += dt;
    if (intensity > 0.001) {
      const amplitude = intensity * 6;
      const x = Math.sin(this.shakeTime * 47) * amplitude;
      const y = Math.cos(this.shakeTime * 53) * amplitude;
      this.canvas.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
    } else {
      this.canvas.style.transform = "";
    }
    return intensity;
  }
}
