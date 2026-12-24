type OscType = OscillatorType;

/**
 * Warm, scene-matched Web Audio foley & chimes for 《小耳朵聽見風》.
 * Every sound is synthesized (no audio files), tuned so children can tell
 * which story moment it belongs to.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private white: AudioBuffer | null = null;
  private pink: AudioBuffer | null = null;
  muted = false;
  unlocked = false;

  async unlock(): Promise<void> {
    const ctx = this.ensure();
    if (ctx.state !== "running") {
      try {
        await ctx.resume();
      } catch {
        /* iPad Safari may defer until the next gesture */
      }
    }
    if (ctx.state === "running") this.unlocked = true;
  }

  /** Call synchronously inside a user gesture (pointerdown / touchstart). */
  unlockSync(): void {
    const ctx = this.ensure();
    if (ctx.state !== "running") {
      void ctx.resume().then(() => {
        if (ctx.state === "running") this.unlocked = true;
      }).catch(() => undefined);
      // Play a 1-sample silent buffer: the classic iOS Safari unlock trick.
      try {
        const src = ctx.createBufferSource();
        src.buffer = ctx.createBuffer(1, 1, 22050);
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        /* ignore */
      }
    } else {
      this.unlocked = true;
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.03);
    }
  }

  play(name: string): void {
    if (this.muted) return;
    const run = () => this.dispatch(name);
    const ctx = this.ensure();
    if (ctx.state === "running") {
      this.unlocked = true;
      run();
    } else {
      void this.unlock().then(run);
    }
  }

  private dispatch(name: string): void {
    switch (name) {
      case "page":
      case "page-turn":
        this.pageTurn();
        break;
      case "wind-breeze":
      case "whoosh":
      case "wind":
      case "breeze":
      case "forest":
        this.wind(name === "forest");
        break;
      case "forest-birds":
      case "tiny-chirp":
      case "birds":
        this.birds(name === "tiny-chirp");
        break;
      case "stream-water":
      case "river":
      case "water":
      case "fish":
        this.water();
        break;
      case "leaf-rustle":
      case "leaf":
      case "rustle":
        this.leafRustle();
        break;
      case "crayon-scratch":
        this.crayon();
        break;
      case "trampoline-boing":
      case "trampoline":
      case "bounce":
        this.boing();
        break;
      case "cloud":
        this.cloud();
        break;
      case "bubble-pop":
      case "bubble":
      case "pop":
      case "playground-gentle": // P15: animals blowing bubbles
        this.bubblePop();
        break;
      case "classroom-chatter-soft":
      case "playground-soft":
      case "crowd":
      case "busy":
        this.crowd();
        break;
      case "dad-snore-gentle":
      case "snore":
        this.snore();
        break;
      case "firefly-twinkle":
      case "nightlight-glow":
      case "firefly":
      case "sparkle":
      case "chime":
        this.sparkle();
        break;
      case "ear-boing":
      case "ear-wiggle":
        this.earWiggle();
        break;
      case "happy":
        this.happy();
        break;
      case "home-cozy":
        this.cozyHome();
        break;
      case "evening-cozy-fireflies":
        this.evening();
        break;
      case "night-lullaby-fireflies":
      case "lullaby":
        this.lullaby();
        break;
      case "ladybug-hop":
        this.ladybugHop();
        break;
      default:
        this.sparkle();
    }
  }

  // ---------- infrastructure ----------

  private ensure(): AudioContext {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      // Gentle limiter so layered sounds never clip harshly.
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.ratio.value = 4;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private now(): number {
    return this.ensure().currentTime + 0.01;
  }

  private noise(kind: "white" | "pink", seconds: number): AudioBuffer {
    const ctx = this.ensure();
    const length = Math.floor(ctx.sampleRate * Math.max(seconds, 0.05));
    const cached = kind === "white" ? this.white : this.pink;
    if (cached && cached.length >= length) return cached;
    const size = Math.max(length, Math.floor(ctx.sampleRate * 3));
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const d = buffer.getChannelData(0);
    if (kind === "white") {
      for (let i = 0; i < size; i += 1) d[i] = Math.random() * 2 - 1;
    } else {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < size; i += 1) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    }
    if (kind === "white") this.white = buffer;
    else this.pink = buffer;
    return buffer;
  }

  private out(): AudioNode {
    return this.master!;
  }

  private gainEnv(points: Array<[number, number]>, start: number): GainNode {
    const g = this.ensure().createGain();
    g.gain.setValueAtTime(0.0001, start);
    for (const [t, v] of points) {
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v), start + t);
    }
    return g;
  }

  private noiseBurst(opts: {
    start: number;
    dur: number;
    kind?: "white" | "pink";
    type?: BiquadFilterType;
    from: number;
    to?: number;
    q?: number;
    peak: number;
    attack?: number;
    offset?: number;
  }): void {
    const ctx = this.ensure();
    const src = ctx.createBufferSource();
    src.buffer = this.noise(opts.kind ?? "white", opts.dur + 0.1);
    const f = ctx.createBiquadFilter();
    f.type = opts.type ?? "bandpass";
    f.frequency.setValueAtTime(opts.from, opts.start);
    if (opts.to) f.frequency.exponentialRampToValueAtTime(opts.to, opts.start + opts.dur);
    f.Q.value = opts.q ?? 0.8;
    const atk = opts.attack ?? Math.min(0.05, opts.dur * 0.25);
    const g = this.gainEnv([[atk, opts.peak], [opts.dur, 0.0001]], opts.start);
    src.connect(f);
    f.connect(g);
    g.connect(this.out());
    src.start(opts.start, opts.offset ?? Math.random() * 1.5);
    src.stop(opts.start + opts.dur + 0.05);
  }

  private tone(opts: {
    freq: number;
    start: number;
    dur: number;
    type?: OscType;
    peak: number;
    to?: number;
    attack?: number;
    vibrato?: { rate: number; depth: number };
    lowpass?: number;
    curve?: Array<[number, number]>; // [time offset, freq]
  }): void {
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? "sine";
    osc.frequency.setValueAtTime(opts.freq, opts.start);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, opts.start + opts.dur);
    if (opts.curve) {
      for (const [t, f] of opts.curve) osc.frequency.exponentialRampToValueAtTime(f, opts.start + t);
    }
    let node: AudioNode = osc;
    if (opts.lowpass) {
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = opts.lowpass;
      node.connect(lp);
      node = lp;
    }
    const atk = opts.attack ?? 0.01;
    const g = this.gainEnv([[atk, opts.peak], [opts.dur, 0.0001]], opts.start);
    node.connect(g);
    g.connect(this.out());
    if (opts.vibrato) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = opts.vibrato.rate;
      const lg = ctx.createGain();
      lg.gain.value = opts.vibrato.depth;
      lfo.connect(lg);
      lg.connect(osc.frequency);
      lfo.start(opts.start);
      lfo.stop(opts.start + opts.dur + 0.05);
    }
    osc.start(opts.start);
    osc.stop(opts.start + opts.dur + 0.05);
  }

  /** Bell / celesta / music-box partials. */
  private bell(freq: number, start: number, dur: number, peak: number, musicBox = false): void {
    this.tone({ freq, start, dur, type: "sine", peak, attack: 0.004 });
    this.tone({ freq: freq * (musicBox ? 3.01 : 2.0), start, dur: dur * 0.45, type: "sine", peak: peak * 0.28, attack: 0.003 });
    this.tone({ freq: freq * 4.2, start, dur: dur * 0.2, type: "sine", peak: peak * 0.08, attack: 0.002 });
  }

  private flute(freq: number, start: number, dur: number, peak: number): void {
    this.tone({ freq, start, dur, type: "sine", peak, attack: dur * 0.3, vibrato: { rate: 5, depth: freq * 0.012 } });
    this.tone({ freq: freq * 2, start, dur, type: "sine", peak: peak * 0.12, attack: dur * 0.3 });
    this.noiseBurst({ start, dur, kind: "white", type: "bandpass", from: freq * 2, q: 2, peak: peak * 0.25, attack: dur * 0.3 });
  }

  // ---------- sounds ----------

  /** 翻頁：軟軟的紙張沙沙聲 */
  private pageTurn(): void {
    const t = this.now();
    this.noiseBurst({ start: t, dur: 0.34, kind: "pink", type: "bandpass", from: 700, to: 3200, q: 0.6, peak: 0.22, attack: 0.06 });
    this.noiseBurst({ start: t + 0.14, dur: 0.2, kind: "white", type: "highpass", from: 2500, peak: 0.06, attack: 0.03 });
    for (let i = 0; i < 4; i += 1) {
      this.noiseBurst({ start: t + 0.08 + i * 0.055, dur: 0.035, type: "bandpass", from: 2800 + i * 400, q: 1.5, peak: 0.05, attack: 0.005 });
    }
  }

  /** 風 / 森林微風：飄動的風聲 + 遠處笛聲 */
  private wind(forest = false): void {
    const ctx = this.ensure();
    const t = this.now();
    const dur = 2.4;
    const src = ctx.createBufferSource();
    src.buffer = this.noise("pink", dur + 0.2);
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 1.1;
    f.frequency.setValueAtTime(380, t);
    f.frequency.linearRampToValueAtTime(900, t + 0.8);
    f.frequency.linearRampToValueAtTime(520, t + 1.6);
    f.frequency.linearRampToValueAtTime(1100, t + dur);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.45;
    const lg = ctx.createGain();
    lg.gain.value = 180;
    lfo.connect(lg);
    lg.connect(f.frequency);
    const g = this.gainEnv([[0.7, 0.3], [1.5, 0.2], [dur, 0.0001]], t);
    src.connect(f);
    f.connect(g);
    g.connect(this.out());
    src.start(t);
    src.stop(t + dur + 0.1);
    lfo.start(t);
    lfo.stop(t + dur + 0.1);
    // soft distant flute phrase
    const phrase = forest ? [1174.7, 1318.5, 1568, 1318.5] : [880, 1046.5, 1174.7];
    phrase.forEach((fr, i) => this.flute(fr, t + 0.35 + i * 0.42, 0.5, 0.035));
    if (forest) this.birds(true, t + 0.2);
  }

  /** 小鳥啾啾：清脆的兩三聲鳥鳴 */
  private birds(short = false, at?: number): void {
    const t = at ?? this.now();
    const chirp = (start: number, a: number, b: number, c: number, dur: number) => {
      const ctx = this.ensure();
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(a, start);
      osc.frequency.exponentialRampToValueAtTime(b, start + dur * 0.35);
      osc.frequency.exponentialRampToValueAtTime(c, start + dur);
      // rapid FM trill
      const mod = ctx.createOscillator();
      mod.frequency.value = 38;
      const mg = ctx.createGain();
      mg.gain.value = 160;
      mod.connect(mg);
      mg.connect(osc.frequency);
      const g = this.gainEnv([[0.012, 0.11], [dur * 0.8, 0.08], [dur, 0.0001]], start);
      osc.connect(g);
      g.connect(this.out());
      osc.start(start);
      osc.stop(start + dur + 0.02);
      mod.start(start);
      mod.stop(start + dur + 0.02);
    };
    chirp(t, 2200, 3400, 2600, 0.13);
    chirp(t + 0.19, 2600, 3600, 2400, 0.11);
    if (!short) {
      chirp(t + 0.36, 1900, 3100, 2700, 0.16);
      chirp(t + 0.75, 2400, 3500, 2200, 0.12);
      chirp(t + 0.92, 2100, 3300, 2800, 0.14);
    }
  }

  /** 小河 / 小魚：潺潺水聲 + 水滴噗通 */
  private water(): void {
    const ctx = this.ensure();
    const t = this.now();
    const dur = 2.2;
    const src = ctx.createBufferSource();
    src.buffer = this.noise("pink", dur + 0.2);
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 1100;
    f.Q.value = 0.5;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 500;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 3.2;
    const lg = ctx.createGain();
    lg.gain.value = 350;
    lfo.connect(lg);
    lg.connect(f.frequency);
    const g = this.gainEnv([[0.35, 0.22], [1.6, 0.18], [dur, 0.0001]], t);
    src.connect(hp);
    hp.connect(f);
    f.connect(g);
    g.connect(this.out());
    src.start(t);
    src.stop(t + dur + 0.1);
    lfo.start(t);
    lfo.stop(t + dur + 0.1);
    // shimmer
    this.noiseBurst({ start: t + 0.1, dur: 1.8, type: "bandpass", from: 4200, to: 5200, q: 3, peak: 0.03, attack: 0.5 });
    // droplets: quick upward chirps
    [0.25, 0.62, 0.95, 1.35, 1.7].forEach((off, i) => {
      const base = [900, 1200, 1000, 1400, 1100][i]!;
      this.tone({ freq: base, to: base * 2.1, start: t + off, dur: 0.07, type: "sine", peak: 0.09, attack: 0.004 });
    });
  }

  /** 葉子沙沙：兩段乾脆的沙沙聲 */
  private leafRustle(): void {
    const t = this.now();
    const burst = (start: number, peak: number) => {
      for (let i = 0; i < 5; i += 1) {
        this.noiseBurst({ start: start + i * 0.045, dur: 0.06, kind: "white", type: "bandpass", from: 3200 + Math.random() * 2500, q: 1.2, peak: peak * (0.6 + Math.random() * 0.4), attack: 0.008 });
      }
      this.noiseBurst({ start, dur: 0.26, kind: "white", type: "highpass", from: 3000, peak: peak * 0.35, attack: 0.04 });
    };
    burst(t, 0.16);
    burst(t + 0.32, 0.12);
  }

  /** 蠟筆沙沙：規律的短刮擦 */
  private crayon(): void {
    const t = this.now();
    for (let i = 0; i < 4; i += 1) {
      const s = t + i * 0.17;
      this.noiseBurst({ start: s, dur: 0.12, kind: "pink", type: "bandpass", from: i % 2 ? 2600 : 1800, to: i % 2 ? 1700 : 2700, q: 1.4, peak: 0.13, attack: 0.03 });
    }
  }

  /** 跳跳床：彈簧 boing */
  private boing(): void {
    const ctx = this.ensure();
    [0, 0.42].forEach((off, k) => {
      const t = this.now() + off;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      const base = k === 0 ? 160 : 190;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 3.2, t + 0.09);
      osc.frequency.exponentialRampToValueAtTime(base * 1.3, t + 0.32);
      const lfo = ctx.createOscillator();
      lfo.frequency.setValueAtTime(22, t);
      lfo.frequency.exponentialRampToValueAtTime(9, t + 0.32);
      const lg = ctx.createGain();
      lg.gain.setValueAtTime(60, t);
      lg.gain.exponentialRampToValueAtTime(5, t + 0.32);
      lfo.connect(lg);
      lg.connect(osc.frequency);
      const g = this.gainEnv([[0.01, 0.2], [0.34, 0.0001]], t);
      osc.connect(g);
      g.connect(this.out());
      osc.start(t);
      osc.stop(t + 0.36);
      lfo.start(t);
      lfo.stop(t + 0.36);
      // soft landing thump
      this.tone({ freq: 110, to: 60, start: t, dur: 0.12, type: "sine", peak: 0.16, attack: 0.004 });
    });
  }

  /** 雲朵：輕柔的噗呼 + 暖暖鈴聲 */
  private cloud(): void {
    const t = this.now();
    this.noiseBurst({ start: t, dur: 0.8, kind: "pink", type: "lowpass", from: 500, to: 1400, peak: 0.2, attack: 0.25 });
    this.bell(1046.5, t + 0.3, 0.9, 0.08);
    this.bell(1318.5, t + 0.5, 0.9, 0.06);
  }

  /** 泡泡啵：肥皂泡泡破裂聲 */
  private bubblePop(): void {
    const t = this.now();
    [0, 0.16, 0.3].forEach((off, i) => {
      const f = [520, 700, 620][i]! * (0.95 + Math.random() * 0.1);
      this.tone({ freq: f, to: f * 2.6, start: t + off, dur: 0.055, type: "sine", peak: 0.2, attack: 0.003 });
      this.noiseBurst({ start: t + off, dur: 0.02, type: "highpass", from: 3000, peak: 0.08, attack: 0.002 });
    });
  }

  /** 熱鬧 / 加油聲：柔和悶悶的節奏低語（不刺耳） */
  private crowd(): void {
    const t = this.now();
    const voices = [230, 290, 340, 260, 310];
    for (let i = 0; i < 14; i += 1) {
      const s = t + i * 0.11 + Math.random() * 0.03;
      const v = voices[i % voices.length]! * (0.9 + Math.random() * 0.2);
      // vowel-ish formant pulse
      this.tone({ freq: v, to: v * (i % 3 === 0 ? 1.25 : 0.9), start: s, dur: 0.13, type: "sawtooth", peak: 0.045, attack: 0.04, lowpass: 700 });
      this.noiseBurst({ start: s, dur: 0.1, kind: "pink", type: "bandpass", from: 600 + Math.random() * 500, q: 1.5, peak: 0.03, attack: 0.03 });
    }
    // rhythmic claps, very soft
    [0.0, 0.44, 0.88, 1.32].forEach((off) => {
      this.noiseBurst({ start: t + off, dur: 0.07, type: "bandpass", from: 1400, q: 0.9, peak: 0.07, attack: 0.004 });
    });
  }

  /** 爸爸打呼：呼——嚕—— */
  private snore(): void {
    const ctx = this.ensure();
    const cycle = (t: number) => {
      // inhale 呼—— : breathy rising rumble
      const src = ctx.createBufferSource();
      src.buffer = this.noise("pink", 1.0);
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = 2.2;
      f.frequency.setValueAtTime(260, t);
      f.frequency.linearRampToValueAtTime(420, t + 0.75);
      const g = this.gainEnv([[0.45, 0.22], [0.75, 0.0001]], t);
      src.connect(f);
      f.connect(g);
      g.connect(this.out());
      src.start(t, Math.random());
      src.stop(t + 0.85);
      this.tone({ freq: 95, to: 120, start: t, dur: 0.75, type: "sawtooth", peak: 0.05, attack: 0.4, lowpass: 300 });
      // exhale 嚕—— : fluttering low rumble
      const e = t + 0.85;
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(82, e);
      osc.frequency.linearRampToValueAtTime(68, e + 0.9);
      const flutter = ctx.createOscillator();
      flutter.frequency.value = 24;
      const fg = ctx.createGain();
      fg.gain.value = 0.5;
      const amp = ctx.createGain();
      amp.gain.value = 0.5;
      flutter.connect(fg);
      fg.connect(amp.gain);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 380;
      const eg = this.gainEnv([[0.08, 0.2], [0.6, 0.16], [0.95, 0.0001]], e);
      osc.connect(lp);
      lp.connect(amp);
      amp.connect(eg);
      eg.connect(this.out());
      osc.start(e);
      osc.stop(e + 1.0);
      flutter.start(e);
      flutter.stop(e + 1.0);
    };
    const t = this.now();
    cycle(t);
    cycle(t + 2.0);
  }

  /** 螢火蟲 / 閃亮：五聲音階鋼片琴閃爍 */
  private sparkle(): void {
    const t = this.now();
    const penta = [1046.5, 1174.7, 1318.5, 1568, 1760, 2093, 2349.3, 2637];
    const order = [0, 2, 4, 3, 5, 7, 6];
    order.forEach((idx, i) => this.bell(penta[idx]!, t + i * 0.075 + Math.random() * 0.02, 0.7, 0.07));
  }

  /** 大耳朵晃晃：俏皮的彈跳 + 閃亮 */
  private earWiggle(): void {
    const t = this.now();
    this.tone({ freq: 420, start: t, dur: 0.22, type: "triangle", peak: 0.12, curve: [[0.08, 760], [0.22, 520]] });
    this.tone({ freq: 520, start: t + 0.24, dur: 0.2, type: "triangle", peak: 0.1, curve: [[0.07, 880], [0.2, 600]] });
    [1568, 1976, 2349].forEach((f, i) => this.bell(f, t + 0.42 + i * 0.07, 0.6, 0.06));
  }

  private happy(): void {
    const t = this.now();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.bell(f, t + i * 0.09, 0.6, 0.09, true));
  }

  /** 樹洞裡溫暖的家：柔和木琴 + 小鳥 */
  private cozyHome(): void {
    const t = this.now();
    [392, 493.88, 587.33, 783.99].forEach((f, i) => this.bell(f, t + i * 0.18, 0.9, 0.09, true));
    this.birds(true, t + 0.8);
  }

  /** 傍晚的樹洞：暖暖音樂盒 + 螢火蟲閃爍 */
  private evening(): void {
    const t = this.now();
    [659.25, 587.33, 523.25, 659.25].forEach((f, i) => this.bell(f, t + i * 0.24, 0.8, 0.08, true));
    [2093, 2637, 2349].forEach((f, i) => this.bell(f, t + 0.9 + i * 0.09, 0.6, 0.04));
  }

  /** 晚安搖籃曲：音樂盒四個音 */
  private lullaby(): void {
    const t = this.now();
    const notes = [659.25, 587.33, 523.25, 392.0, 440.0, 523.25];
    notes.forEach((f, i) => {
      this.bell(f, t + i * 0.36, 1.1, 0.1, true);
      this.tone({ freq: f, start: t + i * 0.36, dur: 0.9, type: "triangle", peak: 0.025, attack: 0.02, lowpass: 1800 });
    });
  }

  /** 小瓢蟲：可愛的小小「啵啾！」+ 翅膀噗噗 */
  private ladybugHop(): void {
    const t = this.now();
    this.tone({ freq: 700, to: 1500, start: t, dur: 0.09, type: "sine", peak: 0.2, attack: 0.004 });
    this.tone({ freq: 1300, to: 2300, start: t + 0.1, dur: 0.1, type: "sine", peak: 0.18, attack: 0.004 });
    this.bell(2637, t + 0.2, 0.4, 0.06);
    // wing flutter buzz
    const ctx = this.ensure();
    const s = t + 0.2;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(180, s);
    osc.frequency.linearRampToValueAtTime(230, s + 0.3);
    const trem = ctx.createOscillator();
    trem.frequency.value = 30;
    const tg = ctx.createGain();
    tg.gain.value = 0.5;
    const amp = ctx.createGain();
    amp.gain.value = 0.5;
    trem.connect(tg);
    tg.connect(amp.gain);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1200;
    const g = this.gainEnv([[0.05, 0.035], [0.32, 0.0001]], s);
    osc.connect(lp);
    lp.connect(amp);
    amp.connect(g);
    g.connect(this.out());
    osc.start(s);
    osc.stop(s + 0.35);
    trem.start(s);
    trem.stop(s + 0.35);
  }
}
