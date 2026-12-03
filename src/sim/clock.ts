import { f } from "../physics/units";

export interface ClockTick {
  realTime: number;
  realDelta: number;
  simTime: number;
  simDelta: number;
  speed: number;
}

/** How much faster "fast-forward" runs on top of the normal 0–4× speed dial. */
export const FAST_FORWARD_MULTIPLIER = 6;

export class SimClock {
  speed = 1;
  realTime = 0;
  simTime = 0;
  /** A separate on/off multiplier from the speed dial — for skipping ahead to "watch it happen"
   * without losing whatever speed the dial was already set to. */
  fastForward = false;
  private resumeSpeed = 1;
  private keyboardEnabled = true;

  constructor(bindKeyboard = true) {
    if (bindKeyboard && typeof document !== "undefined") {
      document.addEventListener("keydown", (event) => {
        if (!this.keyboardEnabled) return;
        if (event.code === "Space") {
          event.preventDefault();
          if (!event.repeat) this.togglePause();
        } else if (event.code === "BracketLeft") {
          this.adjustSpeed(-0.25);
        } else if (event.code === "BracketRight") {
          this.adjustSpeed(0.25);
        }
      });
    }
  }

  setKeyboardEnabled(enabled: boolean): void {
    this.keyboardEnabled = enabled;
  }

  /**
   * rate scales how much sim (distant/coordinate) time passes per real second. With
   * time warp a real second is a second of ship proper time, so rate = dt/dτ.
   */
  update(realDelta: number, rate = 1): ClockTick {
    const dt = Math.max(0, realDelta);
    this.realTime += dt;
    const effectiveSpeed = this.speed * (this.fastForward ? FAST_FORWARD_MULTIPLIER : 1);
    const simDelta = dt * effectiveSpeed * Math.max(0, rate);
    this.simTime += simDelta;
    return {
      realTime: this.realTime,
      realDelta: dt,
      simTime: this.simTime,
      simDelta,
      speed: effectiveSpeed,
    };
  }

  toggleFastForward(): void {
    this.fastForward = !this.fastForward;
  }

  reset(simSpeed: number, paused: boolean): void {
    const restoredSpeed = Math.min(4, Math.max(0, simSpeed));
    this.simTime = 0;
    this.resumeSpeed = restoredSpeed;
    this.speed = paused ? 0 : restoredSpeed;
    this.fastForward = false;
    this.keyboardEnabled = true;
  }

  pause(): number {
    const previousSpeed = this.speed;
    if (previousSpeed > 0) this.resumeSpeed = previousSpeed;
    this.speed = 0;
    return previousSpeed;
  }

  restoreSpeed(speed: number): void {
    this.speed = Math.min(4, Math.max(0, speed));
    if (this.speed > 0) this.resumeSpeed = this.speed;
  }

  togglePause(): void {
    if (this.speed === 0) {
      this.speed = this.resumeSpeed;
    } else {
      this.resumeSpeed = this.speed;
      this.speed = 0;
    }
  }

  adjustSpeed(delta: number): void {
    this.speed = Math.min(4, Math.max(0, this.speed + delta));
    if (this.speed > 0) this.resumeSpeed = this.speed;
  }
}

export function timeDilation(radius: number): number {
  return Math.sqrt(Math.max(0, f(radius)));
}

/**
 * How many seconds of distant time pass per second of a static (hovering) ship's proper
 * time: dt/dτ = 1/√(1 − 1/r), capped at `max` near the horizon. 1 when disabled.
 */
export function outsideTimeRate(radius: number, enabled: boolean, max: number): number {
  if (!enabled) return 1;
  return Math.min(max, 1 / Math.max(timeDilation(radius), 1 / max));
}
