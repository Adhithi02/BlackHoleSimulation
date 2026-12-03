import { audioOutput, isSoundEnabled } from "./context";

/**
 * "Last signal" of a thrown object: it beeps once per FIGURE.beepPeriod of its OWN clock;
 * you hear a beep each time the clock you see on its delayed image ticks over, at pitch
 * beepHz × g. As it falls the beeps slow down and drop in pitch, then stop — time dilation
 * and redshift you can hear.
 */
export class SignalAudio {
  beep(frequencyHz: number, loudness: number, durationS = 0.12): void {
    if (!isSoundEnabled()) return;
    const audio = audioOutput();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(Math.min(4000, Math.max(30, frequencyHz)), now);
    const peak = 0.18 * Math.min(1, Math.max(0, loudness));
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(1e-4, now + durationS);
    oscillator.connect(gain).connect(out);
    oscillator.start(now);
    oscillator.stop(now + durationS + 0.02);
  }
}
