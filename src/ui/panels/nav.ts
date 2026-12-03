import { DISK, R_PLAY } from "../../config";
import { dot, length, normalize, Vec3 } from "../../physics/units";
import { CameraBasis, isDirectionInView, logMapRadius, projectDirection } from "./navMath";
import { diskAxis } from "../../physics/redshift";

interface NavState {
  position: Vec3;
  basis: CameraBasis;
  verticalFovDeg: number;
  aspect: number;
  velocity?: Vec3;
  mode?: string;
  insideHorizon?: boolean;
  objects?: Vec3[];
  /** Unlensed direction of the home beacon at infinity, when shown. */
  beacon?: Vec3;
}

interface TrailPoint {
  position: Vec3;
}

const WIDTH = 220;
const HEIGHT = 278;
const COLORS = {
  x: "#ff625d",
  y: "#49e7ee",
  z: "#628cff",
  text: "#d8e5f7",
  dim: "#667488",
  grid: "rgba(133, 157, 190, 0.45)",
  hole: "#e9f1fb",
};

export class NavPanel {
  private root: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private context: CanvasRenderingContext2D;
  private pointer: HTMLDivElement;
  private pointerLabel: HTMLDivElement;
  private trail: TrailPoint[] = [];
  private panelVisible = true;
  private hudHidden = false;
  private enabled = true;
  private sensitivityInput: HTMLInputElement;

  constructor(onSensitivityChange: (value: number) => void, initialSensitivity: number) {
    this.root = document.createElement("div");
    this.root.className = "nav-panel";
    this.canvas = document.createElement("canvas");
    this.canvas.width = WIDTH * window.devicePixelRatio;
    this.canvas.height = HEIGHT * window.devicePixelRatio;
    this.canvas.style.width = `${WIDTH}px`;
    this.canvas.style.height = `${HEIGHT}px`;
    const context = this.canvas.getContext("2d");
    if (!context) throw new Error("Unable to create navigation canvas context");
    this.context = context;
    this.context.scale(window.devicePixelRatio, window.devicePixelRatio);

    const setting = document.createElement("label");
    setting.className = "nav-sensitivity";
    setting.textContent = "mouse sensitivity";
    this.sensitivityInput = document.createElement("input");
    this.sensitivityInput.type = "range";
    this.sensitivityInput.min = "0.0002";
    this.sensitivityInput.max = "0.02";
    this.sensitivityInput.step = "0.0001";
    this.sensitivityInput.value = String(initialSensitivity);
    this.sensitivityInput.addEventListener("input", () => onSensitivityChange(Number(this.sensitivityInput.value)));
    setting.appendChild(this.sensitivityInput);
    this.root.append(this.canvas, setting);
    document.body.appendChild(this.root);

    this.pointer = document.createElement("div");
    this.pointer.className = "hole-pointer";
    this.pointer.innerHTML = "<span class=\"hole-pointer-arrow\">▲</span>";
    this.pointerLabel = document.createElement("div");
    this.pointerLabel.className = "hole-pointer-label";
    this.pointer.appendChild(this.pointerLabel);
    document.body.appendChild(this.pointer);

    document.addEventListener("keydown", (event) => {
      if (event.code === "KeyN") {
        if (event.repeat) return;
        this.panelVisible = !this.panelVisible;
        this.updateVisibility();
      } else if (event.code === "KeyH") {
        if (event.repeat) return;
        this.hudHidden = !this.hudHidden;
        this.updateVisibility();
      }
    });
    window.addEventListener("resize", () => this.resize());
    this.resize();
  }

  private updateVisibility(): void {
    this.root.hidden = this.hudHidden || !this.panelVisible || !this.enabled;
    this.pointer.hidden = this.hudHidden || !this.enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.updateVisibility();
  }

  resetScenario(enabled: boolean): void {
    this.panelVisible = true;
    this.hudHidden = false;
    this.trail = [];
    this.setEnabled(enabled);
  }

  private resize(): void {
    const ratio = window.devicePixelRatio;
    this.canvas.width = WIDTH * ratio;
    this.canvas.height = HEIGHT * ratio;
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const scale = Math.min(1, Math.max(0.55, (window.innerHeight - 52) / (HEIGHT + 42)));
    this.root.style.transform = `scale(${scale})`;
  }

  update(state: NavState): void {
    const { position, basis } = state;
    this.trail.push({ position: [...position] });
    if (this.trail.length > 36) this.trail.shift();

    this.context.clearRect(0, 0, WIDTH, HEIGHT);
    this.context.fillStyle = "rgba(4, 9, 18, 0.78)";
    this.context.fillRect(0, 0, WIDTH, HEIGHT);
    this.context.strokeStyle = "rgba(160, 190, 230, 0.28)";
    this.context.strokeRect(0.5, 0.5, WIDTH - 1, HEIGHT - 1);
    this.drawCompass(position, basis, state.velocity, state.beacon);
    this.drawMaps(position, basis, state.velocity, state.objects);
    this.drawReadouts(position, basis, state.velocity, state.mode, state.insideHorizon);
    this.updatePointer(position, basis, state.verticalFovDeg, state.aspect, state.insideHorizon);
  }

  private drawCompass(position: Vec3, basis: CameraBasis, velocity?: Vec3, beacon?: Vec3): void {
    const c = this.context;
    const cx = WIDTH / 2;
    const cy = 49;
    const radius = 30;
    c.beginPath();
    c.arc(cx, cy, radius, 0, Math.PI * 2);
    c.strokeStyle = COLORS.grid;
    c.lineWidth = 1;
    c.stroke();
    c.beginPath();
    c.moveTo(cx - radius, cy);
    c.lineTo(cx + radius, cy);
    c.moveTo(cx, cy - radius);
    c.lineTo(cx, cy + radius);
    c.stroke();
    c.fillStyle = COLORS.text;
    c.font = "10px monospace";
    c.textAlign = "center";
    c.fillText("VIEW COMPASS", cx, 10);

    const hole = normalize([-position[0], -position[1], -position[2]]);
    const markers: Array<{ label: string; vector: Vec3; color: string; size: number; hole?: boolean }> = [
      { label: "HOLE", vector: hole, color: COLORS.hole, size: 7, hole: true },
      { label: "AWAY", vector: [-hole[0], -hole[1], -hole[2]], color: "#b2becd", size: 5 },
      { label: "+Y", vector: [0, 1, 0], color: COLORS.y, size: 4 },
      { label: "+X", vector: [1, 0, 0], color: COLORS.x, size: 4 },
      { label: "-X", vector: [-1, 0, 0], color: COLORS.x, size: 4 },
      { label: "+Z", vector: [0, 0, 1], color: COLORS.z, size: 4 },
      { label: "-Z", vector: [0, 0, -1], color: COLORS.z, size: 4 },
    ];
    if (beacon) {
      markers.push({ label: "BEACON", vector: normalize(beacon), color: "#ffd27a", size: 5 });
    }
    if (velocity && length(velocity) > 1e-4) {
      markers.push({ label: "VEL", vector: normalize(velocity), color: "#7bffb0", size: 5 });
    }
    markers.sort((a, b) => projectDirection(a.vector, basis).depth - projectDirection(b.vector, basis).depth);
    for (const marker of markers) {
      const projected = projectDirection(marker.vector, basis);
      const dim = projected.depth < 0;
      const scale = dim ? 0.68 : 1;
      const x = cx + projected.x * radius * 0.82;
      const y = cy - projected.y * radius * 0.82;
      c.globalAlpha = dim ? 0.35 : 1;
      if (marker.hole) {
        c.beginPath();
        c.arc(x, y, marker.size * scale, 0, Math.PI * 2);
        c.fillStyle = "#030508";
        c.fill();
        c.strokeStyle = "#bce4ff";
        c.lineWidth = 1.6;
        c.stroke();
      } else {
        c.beginPath();
        c.arc(x, y, marker.size * scale, 0, Math.PI * 2);
        c.fillStyle = marker.color;
        c.fill();
      }
      c.fillStyle = marker.color;
      c.font = marker.hole ? "bold 8px monospace" : "8px monospace";
      c.textAlign = "center";
      c.fillText(marker.label, x, y - marker.size * scale - 2);
      c.globalAlpha = 1;
    }
  }

  private drawMaps(position: Vec3, basis: CameraBasis, velocity?: Vec3, objects?: Vec3[]): void {
    const mapY = 132;
    const centers = [
      { x: 57, y: mapY, title: "TOP XZ", axes: [0, 2] as const },
      { x: 163, y: mapY, title: "SIDE XY", axes: [0, 1] as const },
    ];
    this.context.font = "9px monospace";
    this.context.textAlign = "center";
    for (const map of centers) {
      this.context.fillStyle = COLORS.text;
      this.context.fillText(map.title, map.x, 93);
      this.drawMap(map.x, map.y, 32, map.axes, position, basis, velocity, objects);
    }
  }

  private drawMap(
    cx: number,
    cy: number,
    mapRadius: number,
    axes: readonly [number, number],
    position: Vec3,
    basis: CameraBasis,
    velocity?: Vec3,
    objects?: Vec3[],
  ): void {
    const c = this.context;
    const axis = diskAxis(DISK.inclinationDeg);
    const positionRadius = Math.hypot(position[0], position[1], position[2]);
    const projectedPosition = axes.map((index) => position[index] / Math.max(positionRadius, 1e-8));
    const factor = logMapRadius(positionRadius, R_PLAY) * mapRadius;
    const shipX = cx + projectedPosition[0] * factor;
    const shipY = cy - projectedPosition[1] * factor;

    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1].position;
      const b = this.trail[i].position;
      const alpha = i / this.trail.length * 0.55;
      const ar = Math.hypot(a[0], a[1], a[2]);
      const br = Math.hypot(b[0], b[1], b[2]);
      const af = logMapRadius(ar, R_PLAY) * mapRadius;
      const bf = logMapRadius(br, R_PLAY) * mapRadius;
      c.beginPath();
      c.moveTo(cx + (a[axes[0]] / Math.max(ar, 1e-8)) * af, cy - (a[axes[1]] / Math.max(ar, 1e-8)) * af);
      c.lineTo(cx + (b[axes[0]] / Math.max(br, 1e-8)) * bf, cy - (b[axes[1]] / Math.max(br, 1e-8)) * bf);
      c.strokeStyle = `rgba(125, 193, 255, ${alpha})`;
      c.lineWidth = 1;
      c.stroke();
    }

    c.beginPath();
    c.arc(cx, cy, logMapRadius(1, R_PLAY) * mapRadius, 0, Math.PI * 2);
    c.fillStyle = "#000";
    c.fill();
    c.strokeStyle = "rgba(160, 190, 230, 0.5)";
    c.setLineDash([]);
    c.beginPath();
    c.arc(cx, cy, mapRadius, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([2, 2]);
    for (const r of [1.5, 3]) {
      c.beginPath();
      c.arc(cx, cy, logMapRadius(r, R_PLAY) * mapRadius, 0, Math.PI * 2);
      c.strokeStyle = r === 1.5 ? "#e5aa54" : "#f4e3a1";
      c.stroke();
    }
    c.setLineDash([]);

    const flattening = Math.abs(axis[axes[1] === 2 ? 1 : 2]);
    c.beginPath();
    c.ellipse(cx, cy, logMapRadius(15, R_PLAY) * mapRadius, logMapRadius(15, R_PLAY) * mapRadius * flattening, 0, 0, Math.PI * 2);
    c.strokeStyle = "rgba(255, 166, 74, 0.8)";
    c.lineWidth = 1.2;
    c.stroke();

    const heading = basis.forward;
    const hx = heading[axes[0]];
    const hy = -heading[axes[1]];
    const hlen = Math.hypot(hx, hy) || 1;
    c.beginPath();
    c.moveTo(shipX, shipY);
    c.lineTo(shipX + hx / hlen * 9, shipY + hy / hlen * 9);
    c.strokeStyle = "#fff";
    c.lineWidth = 1.4;
    c.stroke();
    if (objects) {
      for (const objPos of objects) {
        const objR = Math.hypot(objPos[0], objPos[1], objPos[2]);
        const objFactor = logMapRadius(objR, R_PLAY) * mapRadius;
        const ox = cx + (objPos[axes[0]] / Math.max(objR, 1e-8)) * objFactor;
        const oy = cy - (objPos[axes[1]] / Math.max(objR, 1e-8)) * objFactor;
        c.beginPath();
        c.arc(ox, oy, 2, 0, Math.PI * 2);
        c.fillStyle = "#ffb84d";
        c.fill();
      }
    }

    c.beginPath();
    c.arc(shipX, shipY, 3, 0, Math.PI * 2);
    c.fillStyle = "#8ee4ff";
    c.fill();

    if (velocity && length(velocity) > 1e-4) {
      const vLen = Math.min(mapRadius * 0.4, length(velocity) * mapRadius * 0.5);
      const vx = velocity[axes[0]];
      const vy = -velocity[axes[1]];
      const vlen2 = Math.hypot(vx, vy) || 1;
      c.beginPath();
      c.moveTo(shipX, shipY);
      c.lineTo(shipX + (vx / vlen2) * vLen, shipY + (vy / vlen2) * vLen);
      c.strokeStyle = "#7bffb0";
      c.lineWidth = 1.2;
      c.stroke();
    }
  }

  private drawReadouts(position: Vec3, basis: CameraBasis, velocity?: Vec3, mode?: string, insideHorizon?: boolean): void {
    const radius = Math.hypot(position[0], position[1], position[2]);
    const hole = normalize([-position[0], -position[1], -position[2]]);
    const projected = projectDirection(hole, basis);
    const leftRight = Math.atan2(projected.x, projected.depth) * 180 / Math.PI;
    const upDown = Math.atan2(projected.y, Math.hypot(projected.x, projected.depth)) * 180 / Math.PI;
    const diskAngle = Math.asin(Math.max(-1, Math.min(1, dot(normalize(position), diskAxis(DISK.inclinationDeg))))) * 180 / Math.PI;
    const horizontalText = Math.abs(leftRight) < 0.5 ? "0°" : `${Math.abs(leftRight).toFixed(0)}° ${leftRight < 0 ? "left" : "right"}`;
    const verticalText = Math.abs(upDown) < 0.5 ? "0°" : `${Math.abs(upDown).toFixed(0)}° ${upDown > 0 ? "up" : "down"}`;
    const planeText = Math.abs(diskAngle) < 0.5 ? "in disk plane" : `${Math.abs(diskAngle).toFixed(0)}° ${diskAngle > 0 ? "above" : "below"} disk`;
    this.context.textAlign = "left";
    this.context.font = "10px monospace";
    this.context.fillStyle = COLORS.text;
    this.context.fillText(`r ${radius.toFixed(3)} rs${mode ? ` · ${mode}` : ""}`, 10, 180);
    this.context.fillText(`${horizontalText}, ${verticalText}`, 10, 197);
    this.context.fillText(planeText, 10, 214);
    if (velocity && length(velocity) > 1e-4) {
      const radialComponent = dot(velocity, normalize(position));
      const dir = radialComponent >= 0 ? "outward" : "inward";
      this.context.fillStyle = "#7bffb0";
      this.context.fillText(`${dir} ${Math.abs(radialComponent).toFixed(3)} c`, 10, 260);
    } else if (insideHorizon) {
      this.context.fillStyle = COLORS.dim;
      this.context.fillText("no outward direction exists inside", 10, 260);
    }
    this.context.font = "8px monospace";
    this.context.fillStyle = COLORS.dim;
    this.context.fillText("HORIZON • PHOTON • ISCO • DISK", 10, 231);
    this.context.fillStyle = COLORS.y;
    this.context.fillText("+Y DISK AXIS", 10, 246);
    this.context.fillStyle = COLORS.x;
    this.context.fillText("+X", 112, 246);
    this.context.fillStyle = COLORS.z;
    this.context.fillText("+Z", 140, 246);
  }

  private updatePointer(
    position: Vec3,
    basis: CameraBasis,
    verticalFovDeg: number,
    aspect: number,
    insideHorizon?: boolean,
  ): void {
    const hole = normalize([-position[0], -position[1], -position[2]]);
    const projected = projectDirection(hole, basis);
    const inView = isDirectionInView(projected, verticalFovDeg, aspect);
    this.pointer.hidden = this.hudHidden || !this.enabled || inView;
    if (inView) return;

    const tanVertical = Math.tan(verticalFovDeg * Math.PI / 360);
    const tanHorizontal = tanVertical * aspect;
    let dx = projected.x / (projected.depth * tanHorizontal);
    let dy = projected.y / (projected.depth * tanVertical);
    if (projected.depth <= 0) {
      dx = projected.x;
      dy = projected.y;
    }
    if (Math.hypot(dx, dy) < 1e-6) dy = 1;
    const halfWidth = window.innerWidth / 2 - 42;
    const halfHeight = window.innerHeight / 2 - 52;
    const edgeScale = Math.min(halfWidth / Math.max(Math.abs(dx), 1e-6), halfHeight / Math.max(Math.abs(dy), 1e-6));
    const x = window.innerWidth / 2 + dx * edgeScale;
    const y = window.innerHeight / 2 - dy * edgeScale;
    const angle = Math.atan2(dx, -dy) * 180 / Math.PI;
    const horizontal = Math.atan2(projected.x, projected.depth) * 180 / Math.PI;
    const turn = Math.abs(horizontal).toFixed(0);
    const side = horizontal < 0 ? "left" : "right";
    this.pointer.style.left = `${x}px`;
    this.pointer.style.top = `${y}px`;
    const arrow = this.pointer.querySelector<HTMLElement>(".hole-pointer-arrow");
    if (arrow) arrow.style.transform = `rotate(${angle}deg)`;
    this.pointerLabel.textContent = insideHorizon
      ? `SINGULARITY (ahead in time) · ${turn}° ${side}`
      : `HOLE · ${turn}° ${side}`;
  }
}
