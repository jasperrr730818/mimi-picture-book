type OscType = OscillatorType;

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;
  unlocked = false;

  async unlock(): Promise<void> {
    const ctx = this.ensure();
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    this.unlocked = true;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.03);
    }
  }

  play(name: string): void {
    if (this.muted) return;
    void this.unlock().then(() => {
      switch (name) {
        case "chime":
        case "ladybug-hop":
          this.chime([784, 988, 1175], 0.12);
          break;
        case "happy":
        case "ear-boing":
          this.chime([523, 659, 784, 1046], 0.1);
          this.boing(420, 180, 0.22);
          break;
        case "leaf-rustle":
          this.rustle(0.45, 1800, 0.18);
          break;
        case "wind-breeze":
        case "whoosh":
          this.whoosh(0.7);
          break;
        case "forest-birds":
        case "tiny-chirp":
          this.birds();
          break;
        case "stream-water":
          this.stream();
          break;
        case "home-cozy":
        case "evening-cozy-fireflies":
          this.chime([392, 494, 587], 0.16);
          break;
        case "classroom-chatter-soft":
        case "playground-soft":
        case "playground-gentle":
          this.chime([440, 554], 0.08);
          break;
        case "crayon-scratch":
          this.rustle(0.28, 2400, 0.12);
          break;
        case "trampoline-boing":
          this.boing(220, 90, 0.38);
          this.chime([659, 784], 0.08);
          break;
        case "bubble-pop":
          this.pop();
          break;
        case "dad-snore-gentle":
          this.snore();
          break;
        case "firefly-twinkle":
        case "nightlight-glow":
          this.sparkle();
          break;
        case "night-lullaby-fireflies":
        case "lullaby":
          this.lullaby();
          break;
        case "page":
          this.whoosh(0.28);
          break;
        default:
          this.chime([659, 784], 0.08);
      }
    });
  }

  private ensure(): AudioContext {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private now(): number {
    return this.ensure().currentTime;
  }

  private envGain(peak: number, attack: number, release: number, start: number): GainNode {
    const ctx = this.ensure();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + release);
    gain.connect(this.master!);
    return gain;
  }

  private tone(freq: number, start: number, dur: number, type: OscType, peak: number): void {
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    const gain = this.envGain(peak, 0.012, dur, start);
    osc.connect(gain);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private chime(freqs: number[], step: number): void {
    const t = this.now();
    freqs.forEach((freq, i) => this.tone(freq, t + i * step, 0.28, "sine", 0.09));
  }

  private boing(from: number, to: number, dur: number): void {
    const ctx = this.ensure();
    const t = this.now();
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
    const gain = this.envGain(0.12, 0.01, dur, t);
    osc.connect(gain);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private noiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ensure();
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private rustle(dur: number, cutoff: number, peak: number): void {
    const ctx = this.ensure();
    const t = this.now();
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(dur);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = cutoff;
    filter.Q.value = 0.7;
    const gain = this.envGain(peak, 0.02, dur, t);
    src.connect(filter);
    filter.connect(gain);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  private whoosh(dur: number): void {
    const ctx = this.ensure();
    const t = this.now();
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(dur);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(400, t);
    filter.frequency.exponentialRampToValueAtTime(1800, t + dur * 0.45);
    filter.frequency.exponentialRampToValueAtTime(300, t + dur);
    const gain = this.envGain(0.1, 0.04, dur, t);
    src.connect(filter);
    filter.connect(gain);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  private birds(): void {
    const t = this.now();
    const notes = [1760, 2093, 1568, 1976, 2349];
    notes.forEach((freq, i) => {
      this.tone(freq, t + i * 0.11, 0.09, "sine", 0.05);
      this.tone(freq * 1.01, t + i * 0.11 + 0.04, 0.07, "triangle", 0.03);
    });
  }

  private stream(): void {
    const ctx = this.ensure();
    const t = this.now();
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(1.1);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 900;
    filter.Q.value = 0.5;
    const gain = this.envGain(0.07, 0.08, 1.0, t);
    src.connect(filter);
    filter.connect(gain);
    src.start(t);
    src.stop(t + 1.15);
    [620, 740, 880, 700].forEach((freq, i) => this.tone(freq, t + 0.12 * i, 0.12, "sine", 0.03));
  }

  private pop(): void {
    const t = this.now();
    const scale = [523, 587, 659, 784, 880, 988, 1175];
    const freq = scale[Math.floor(Math.random() * scale.length)]!;
    this.tone(freq, t, 0.16, "sine", 0.08);
    this.tone(freq * 2, t + 0.02, 0.1, "triangle", 0.03);
  }

  private snore(): void {
    const ctx = this.ensure();
    const t = this.now();
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.linearRampToValueAtTime(78, t + 0.55);
    osc.frequency.linearRampToValueAtTime(110, t + 1.15);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    const gain = this.envGain(0.07, 0.12, 1.15, t);
    osc.connect(filter);
    filter.connect(gain);
    osc.start(t);
    osc.stop(t + 1.3);
  }

  private sparkle(): void {
    const t = this.now();
    [1318, 1568, 1760, 2093].forEach((freq, i) => this.tone(freq, t + i * 0.05, 0.12, "sine", 0.04));
  }

  private lullaby(): void {
    const t = this.now();
    const notes = [523, 659, 784, 659, 587, 523, 494, 523];
    notes.forEach((freq, i) => this.tone(freq, t + i * 0.22, 0.34, "sine", 0.06));
  }
}
