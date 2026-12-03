import { audioOutput } from "./context";

/**
 * Ambient soundscape (synthesised, artistic rather than physical — space is silent):
 * - a deep two-oscillator drone that gets louder and lower as you approach the hole
 *   (pitch scaled by √(1 − 1/r), the same factor that slows your clock);
 * - a filtered-noise "thruster" whoosh proportional to how fast you are flying.
 */
export class AmbientAudio {
  private started = false;
  private droneGain: GainNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private whooshGain: GainNode | null = null;
  private whooshFilter: BiquadFilterNode | null = null;

  /** Build the graph; call after a user gesture. Safe to call repeatedly. */
  start(): void {
    if (this.started) return;
    const audio = audioOutput();
    if (!audio) return;
    const { ctx, out } = audio;
    this.started = true;

    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 220;
    this.droneGain.connect(droneFilter).connect(out);
    for (const [freq, type] of [[55, "sine"], [55.6, "sine"], [27.5, "triangle"]] as const) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.connect(this.droneGain);
      osc.start();
      this.oscillators.push(osc);
    }

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    this.whooshFilter = ctx.createBiquadFilter();
    this.whooshFilter.type = "bandpass";
    this.whooshFilter.frequency.value = 300;
    this.whooshFilter.Q.value = 0.8;
    this.whooshGain = ctx.createGain();
    this.whooshGain.gain.value = 0;
    source.connect(this.whooshFilter).connect(this.whooshGain).connect(out);
    source.start();
  }

  /**
   * @param r          distance from the hole (rs)
   * @param speedRs    camera speed (rs per real second)
   * @param dilation   dτ/dt for the ship (√(1 − 1/r) when hovering), 0 inside the horizon
   */
  update(r: number, speedRs: number, dilation: number): void {
    const audio = audioOutput();
    if (!this.started || !audio || !this.droneGain || !this.whooshGain || !this.whooshFilter) return;
    const now = audio.ctx.currentTime;
    const closeness = Math.min(1, 2 / Math.max(r, 1));
    this.droneGain.gain.setTargetAtTime(0.05 + 0.22 * closeness * closeness, now, 0.3);
    const pitch = 0.55 + 0.45 * Math.min(1, Math.max(0, dilation));
    this.oscillators[0].frequency.setTargetAtTime(55 * pitch, now, 0.3);
    this.oscillators[1].frequency.setTargetAtTime(55.6 * pitch, now, 0.3);
    this.oscillators[2].frequency.setTargetAtTime(27.5 * pitch, now, 0.3);
    const motion = Math.min(1, speedRs / 6);
    this.whooshGain.gain.setTargetAtTime(0.12 * motion, now, 0.08);
    this.whooshFilter.frequency.setTargetAtTime(220 + 900 * motion, now, 0.1);
  }
}
