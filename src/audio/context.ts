/**
 * One shared Web Audio context and master gain for all synthesised sound (no audio files).
 * Browsers only allow audio after a user gesture, so call `unlockAudio()` from a click/key.
 */
let context: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;

export function audioOutput(): { ctx: AudioContext; out: GainNode } | null {
  if (typeof window === "undefined" || typeof window.AudioContext === "undefined") return null;
  if (!context) {
    context = new window.AudioContext();
    master = context.createGain();
    master.gain.value = enabled ? 1 : 0;
    master.connect(context.destination);
  }
  if (context.state === "suspended") void context.resume();
  return { ctx: context, out: master as GainNode };
}

export function unlockAudio(): void {
  audioOutput();
}

export function isSoundEnabled(): boolean {
  return enabled;
}

export function setSoundEnabled(on: boolean): void {
  enabled = on;
  if (context && master) master.gain.setTargetAtTime(on ? 1 : 0, context.currentTime, 0.05);
}
