import * as THREE from "three";
import { BASE_SPEED_RS, MOUSE_SENSITIVITY, PRESETS, R_MIN_FREECAM, R_PLAY } from "../config";
import { clampToPlayableBall } from "../sim/boundary";
import { properRadialStep } from "../ui/panels/navMath";

interface Bookmark {
  position: THREE.Vector3;
  orientation: THREE.Quaternion;
}

export class Controls {
  private keys = new Set<string>();
  private velocity = new THREE.Vector3();
  private bookmarks: Bookmark[] = [];
  private bookmarkIndex = -1;
  private baseSpeed = BASE_SPEED_RS;
  private mouseSensitivity = MOUSE_SENSITIVITY;
  private inputEnabled = true;
  private thrustEnabled = true;
  private pointerLockFailureHandler: (error: unknown) => void = () => {};
  speed = 0;
  leaving = false;
  /** Multiplies mouse-look sensitivity (1/zoom while the telescope is zoomed). */
  lookScale = 1;
  /** [APPROX] White-hole universes push back instead of pulling in; see main.ts ejectThroughWhiteHole. */
  repelHorizon = false;

  constructor(private canvas: HTMLCanvasElement, private camera: THREE.Camera) {
    canvas.addEventListener("click", () => this.requestPointerLock());
    document.addEventListener("keydown", (event) => {
      if (!this.inputEnabled) return;
      this.keys.add(event.code);
      if (event.repeat) return;
      if (/^Digit[1-4]$/.test(event.code)) {
        this.teleport(PRESETS[Number(event.code.slice(-1)) - 1]);
      } else if (event.code === "KeyB") {
        this.saveBookmark();
      } else if (event.code === "KeyV") {
        this.cycleBookmark();
      }
    });
    document.addEventListener("keyup", (event) => this.keys.delete(event.code));
    document.addEventListener("mousemove", (event) => {
      if (document.pointerLockElement !== canvas) return;
      this.look(event.movementX, event.movementY);
    });
    canvas.addEventListener("wheel", (event) => {
      event.preventDefault();
      this.baseSpeed = THREE.MathUtils.clamp(this.baseSpeed * Math.exp(-event.deltaY * 0.001), 0.001, 2);
    }, { passive: false });
  }

  get forward(): THREE.Vector3 {
    return new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
  }

  get right(): THREE.Vector3 {
    return new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
  }

  /**
   * No static or freely-cruising observer can sit at or inside the horizon — FREECAM/HOVER are
   * clamped to R_MIN_FREECAM as a result. Reaching that clamp means there is nothing left for
   * this flight model to do: whatever happens next has to be a free-fall (see main.ts), the same
   * way it is for every other way of crossing the horizon.
   */
  get atHorizon(): boolean {
    return this.camera.position.length() <= R_MIN_FREECAM + 1e-4;
  }

  get up(): THREE.Vector3 {
    return new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
  }

  get sensitivity(): number {
    return this.mouseSensitivity;
  }

  set sensitivity(value: number) {
    this.mouseSensitivity = THREE.MathUtils.clamp(value, 0.0002, 0.02);
  }

  setInputEnabled(enabled: boolean): void {
    this.inputEnabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.velocity.set(0, 0, 0);
      this.speed = 0;
    }
  }

  setPointerLockFailureHandler(handler: (error: unknown) => void): void {
    this.pointerLockFailureHandler = handler;
  }

  /** Thrust (WASD/QE/RF) has no effect while a geodesic observer mode drives position. */
  setThrustEnabled(enabled: boolean): void {
    this.thrustEnabled = enabled;
    if (!enabled) this.velocity.set(0, 0, 0);
  }

  /** Directly places the camera (used by FREEFALL/ORBIT geodesic integration). */
  setPosition(position: readonly [number, number, number]): void {
    this.camera.position.set(position[0], position[1], position[2]);
    this.velocity.set(0, 0, 0);
    this.speed = 0;
  }

  requestPointerLock(): void {
    try {
      const request = this.canvas.requestPointerLock();
      if (request instanceof Promise) {
        void request.catch((error: unknown) => this.pointerLockFailureHandler(error));
      }
    } catch (error) {
      this.pointerLockFailureHandler(error);
    }
  }

  resetScenario(radius: number, viewTowardHole: boolean): void {
    this.keys.clear();
    this.velocity.set(0, 0, 0);
    this.bookmarks = [];
    this.bookmarkIndex = -1;
    this.baseSpeed = BASE_SPEED_RS;
    this.camera.position.set(0, 0, radius);
    const targetZ = viewTowardHole ? 0 : radius * 2;
    this.camera.lookAt(0, 0, targetZ);
    this.speed = 0;
    this.leaving = false;
  }

  /** Place the camera at radius r on +Y, looking level along −Z (radial = up). */
  placeLevel(radius: number): void {
    this.camera.position.set(0, radius, 0);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(0, radius, -1);
  }

  /** Move to radius r along the current radial line, keeping the orientation. */
  setRadius(radius: number): void {
    const radial = this.camera.position.clone();
    if (radial.lengthSq() < 1e-12) radial.set(0, 1, 0);
    this.camera.position.copy(radial.normalize().multiplyScalar(radius));
    this.velocity.set(0, 0, 0);
  }

  /** Turn about the local vertical (the radial direction): a level look-around. */
  yawAboutRadial(angle: number): void {
    const radial = this.camera.position.clone().normalize();
    const yaw = new THREE.Quaternion().setFromAxisAngle(radial, angle);
    this.camera.quaternion.premultiply(yaw).normalize();
  }

  private look(dx: number, dy: number): void {
    const k = this.mouseSensitivity * this.lookScale;
    const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -dx * k);
    const pitch = new THREE.Quaternion().setFromAxisAngle(this.right, -dy * k);
    this.camera.quaternion.premultiply(yaw).premultiply(pitch).normalize();
  }

  teleport(radius: number): void {
    let radial = this.camera.position.clone();
    if (radial.lengthSq() < 1e-12) radial.set(0, 0, 1);
    radial.normalize();
    this.camera.position.copy(radial.multiplyScalar(radius));
    this.camera.lookAt(0, 0, 0);
    this.velocity.set(0, 0, 0);
  }

  /** Give the ship an instantaneous velocity (e.g. drift from a white-hole ejection) — decays
   * at the normal flight-model rate, and any key press takes over immediately, so it reads as
   * "thrown, but free to stop and look" rather than a cutscene the player can't interrupt. */
  kick(velocity: THREE.Vector3): void {
    this.velocity.copy(velocity);
  }

  saveBookmark(): void {
    this.bookmarks.push({
      position: this.camera.position.clone(),
      orientation: this.camera.quaternion.clone(),
    });
    this.bookmarkIndex = this.bookmarks.length - 1;
  }

  cycleBookmark(): void {
    if (this.bookmarks.length === 0) return;
    this.bookmarkIndex = (this.bookmarkIndex + 1) % this.bookmarks.length;
    const bookmark = this.bookmarks[this.bookmarkIndex];
    this.camera.position.copy(bookmark.position);
    this.camera.quaternion.copy(bookmark.orientation);
    this.velocity.set(0, 0, 0);
  }

  update(dt: number): THREE.Vector3 {
    const forward = this.forward;
    const right = this.right;
    const up = this.up;
    const direction = new THREE.Vector3();
    const radial = this.camera.position.clone().normalize();
    if (this.thrustEnabled) {
      if (this.keys.has("KeyW")) direction.add(forward);
      if (this.keys.has("KeyS")) direction.sub(forward);
      if (this.keys.has("KeyA")) direction.sub(right);
      if (this.keys.has("KeyD")) direction.add(right);
      if (this.keys.has("KeyQ")) direction.sub(up);
      if (this.keys.has("KeyE")) direction.add(up);
      // R is repurposed as "return to the home universe" while a white hole is repelling you
      // (see main.ts) — suppressed here so it doesn't also fire outward thrust at the same time.
      if (this.keys.has("KeyR") && !this.repelHorizon) direction.add(radial);
      if (this.keys.has("KeyF")) direction.sub(radial);
    }

    const radius = Math.max(R_MIN_FREECAM, this.camera.position.length());
    const targetSpeed = Math.max(0.05, this.baseSpeed * Math.max(1, radius - 1));
    if (direction.lengthSq() > 0) {
      direction.normalize();
      let boost = 1;
      if (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight")) boost = 8;
      if (this.keys.has("ControlLeft") || this.keys.has("ControlRight")) boost = 0.25;
      direction.multiplyScalar(targetSpeed * boost);
    }

    const response = 1 - Math.exp(-8 * dt);
    this.velocity.lerp(direction, response);

    const currentRadius = this.camera.position.length();
    const boundaryStart = R_PLAY * 0.9;
    if (currentRadius > boundaryStart) {
      const factor = THREE.MathUtils.clamp((currentRadius - boundaryStart) / (R_PLAY - boundaryStart), 0, 1);
      const radialSpeed = this.velocity.dot(radial);
      if (radialSpeed > 0) this.velocity.addScaledVector(radial, -radialSpeed * factor);
      this.velocity.addScaledVector(radial, -factor * targetSpeed * dt * 2);
    }

    // Mirrors the outer play-boundary push-back above, but inward-facing and reversed: a white
    // hole repels rather than pulling you past R_MIN_FREECAM, growing stronger as you approach.
    const innerBoundaryEnd = 4;
    if (this.repelHorizon && currentRadius < innerBoundaryEnd) {
      const factor = THREE.MathUtils.clamp(
        (innerBoundaryEnd - currentRadius) / (innerBoundaryEnd - R_MIN_FREECAM),
        0,
        1,
      );
      const radialSpeed = this.velocity.dot(radial);
      if (radialSpeed < 0) this.velocity.addScaledVector(radial, -radialSpeed * factor);
      this.velocity.addScaledVector(radial, factor * targetSpeed * dt * 2);
    }

    const radialVelocity = this.velocity.dot(radial);
    const tangentVelocity = this.velocity.clone().addScaledVector(radial, -radialVelocity);
    const properDisplacement = tangentVelocity.addScaledVector(
      radial,
      properRadialStep(radialVelocity, radius),
    );
    this.camera.position.addScaledVector(properDisplacement, dt);

    const tuple: [number, number, number] = [
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
    ];
    const clamped = clampToPlayableBall(tuple);
    this.leaving = clamped.leaving;
    this.camera.position.set(clamped.position[0], clamped.position[1], clamped.position[2]);

    const distance = this.camera.position.length();
    const correctedRadial = this.camera.position.clone().normalize();
    if (distance < R_MIN_FREECAM) {
      this.camera.position.copy(correctedRadial.multiplyScalar(R_MIN_FREECAM));
      const inward = this.velocity.dot(correctedRadial);
      if (inward < 0) this.velocity.addScaledVector(correctedRadial, -inward);
    }
    if (this.camera.position.length() >= R_PLAY && this.velocity.dot(correctedRadial) > 0) {
      const outward = this.velocity.dot(correctedRadial);
      this.velocity.addScaledVector(correctedRadial, -outward);
    }

    this.speed = this.velocity.length();
    return this.camera.position.clone();
  }
}
