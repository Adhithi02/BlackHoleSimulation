import * as THREE from "three";
import type { ObjectRenderData, ObjectType, ThrownObject } from "../sim/objects";

/** One glyph and colour per object type, so thrown objects can be told apart at a glance. */
const MARKER: Record<ObjectType, { glyph: string; color: string }> = {
  astronaut: { glyph: "▲", color: "#7fe0ff" },
  rock: { glyph: "◆", color: "#c9b79c" },
  star: { glyph: "★", color: "#ffd86b" },
  probe: { glyph: "■", color: "#6bffb0" },
  sun: { glyph: "●", color: "#ffb347" },
};

/**
 * Screen markers for thrown objects: a glyph + type label over each object's apparent (delayed)
 * position. [APPROX] The marker uses the straight line of sight to the image, not the lensed
 * direction, so near the hole it can sit off the drawn image; it is a locator, not a physical image.
 */
export class ObjectMarkers {
  private readonly root: HTMLDivElement;
  private pool: HTMLDivElement[] = [];
  private readonly scratch = new THREE.Vector3();

  constructor() {
    this.root = document.createElement("div");
    this.root.className = "object-markers";
    document.body.appendChild(this.root);
  }

  update(data: ObjectRenderData, objects: readonly ThrownObject[], camera: THREE.PerspectiveCamera, enabled: boolean): void {
    const count = enabled ? Math.min(objects.length, data.count) : 0;
    while (this.pool.length < count) {
      const el = document.createElement("div");
      el.className = "object-marker";
      this.root.appendChild(el);
      this.pool.push(el);
    }
    for (let i = 0; i < this.pool.length; i++) {
      const el = this.pool[i];
      if (i >= count) {
        el.hidden = true;
        continue;
      }
      const obj = objects[i];
      this.scratch.set(...data.position[i]);
      // In front of the camera (view-space -z); the camera's far plane is irrelevant to a marker.
      const inFront = this.scratch.clone().applyMatrix4(camera.matrixWorldInverse).z < 0;
      this.scratch.project(camera);
      const onScreen = inFront && Math.abs(this.scratch.x) < 1.05 && Math.abs(this.scratch.y) < 1.05;
      if (!onScreen) {
        el.hidden = true;
        continue;
      }
      const spec = MARKER[obj.type];
      const r = Math.hypot(...data.position[i]);
      const faded = data.intensity[i] <= 0;
      el.hidden = false;
      el.style.left = `${Math.round((this.scratch.x * 0.5 + 0.5) * window.innerWidth)}px`;
      el.style.top = `${Math.round((0.5 - this.scratch.y * 0.5) * window.innerHeight)}px`;
      el.style.color = spec.color;
      el.style.opacity = faded ? "0.45" : "1";
      const label = `${spec.glyph} ${obj.type} · ${r.toFixed(2)} rs${faded ? " (too redshifted to see)" : ""}`;
      if (el.textContent !== label) el.textContent = label;
    }
  }
}
