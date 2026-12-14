// ═══════════════════════════════════════════════════════════════
//  Motor de audio: música y efectos sintetizados en el navegador.
//  Cualquier cue se puede reemplazar por un archivo propio en
//  public/audio/audio.config.json  →  { "drumroll": "mi-redoble.mp3" }
//  Música: { "music-lobby": { "file": "x.mp3", "loop": true, "loopEnd": 60, "gain": 0.8, "beat0": 0 } }
//  "bpm" (arriba) + "beat0" (segundo del clip donde cae un tiempo fuerte) hacen
//  que las luces y animaciones vayan al beat de la canción.
// ═══════════════════════════════════════════════════════════════
export type Track = 'lobby' | 'tension' | 'triumph' | 'credits' | 'opening' | 'reveal' | 'reveal1' | null;
type CueSpec = string | { file: string; loop?: boolean; loopEnd?: number; gain?: number; beat0?: number };
/** Rejilla de tiempos de la música que suena: t0 = momento (reloj de audio) del segundo 0 del clip. */
type Grid = { t0: number; per: number; beat0: number; loopLen: number };

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private verb!: ConvolverNode;
  private verbSend!: GainNode;
  private noiseBuf!: AudioBuffer;
  private custom: Record<string, CueSpec> = {};
  private configLoaded: Promise<void> | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private track: Track = null;
  private trackGain: GainNode | null = null;
  private seqTimer = 0;
  private nextStep = 0;
  private step = 0;
  private customMusic: AudioBufferSourceNode | null = null;
  private bpm = 0;
  private grid: Grid | null = null;
  volume = Number(localStorage.getItem('modscars-vol') ?? 0.8);
  muted = localStorage.getItem('modscars-muted') === '1';

  async unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') await this.ctx.resume(); return; }
    const ctx = new AudioContext();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    comp.connect(this.master).connect(ctx.destination);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0.55; this.musicBus.connect(comp);
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(comp);
    // reverb sintética
    this.verb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.8;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    this.verb.buffer = ir;
    this.verbSend = ctx.createGain(); this.verbSend.gain.value = 0.35;
    this.verbSend.connect(this.verb).connect(comp);
    // ruido blanco reutilizable
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    await this.loadConfig();
    // pre-carga la música para que los golpes caigan a tiempo
    Object.keys(this.custom).filter((k) => k.startsWith('music-')).forEach((k) => this.loadCustom(k));
    if (this.track) { const t = this.track; this.track = null; this.music(t); }
  }

  setVolume(v: number) {
    this.volume = v; localStorage.setItem('modscars-vol', String(v));
    if (this.ctx && !this.muted) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }
  toggleMute() {
    this.muted = !this.muted; localStorage.setItem('modscars-muted', this.muted ? '1' : '0');
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    return this.muted;
  }
  /** Baja la música un momento (para revelaciones). */
  duck(amount = 0.25, seconds = 3) {
    if (!this.ctx) return;
    const g = this.musicBus.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t); g.setTargetAtTime(0.55 * amount, t, 0.08); g.setTargetAtTime(0.55, t + seconds, 0.6);
  }

  /** Lee audio.config.json (se llama al arrancar, antes de armar escenas). */
  loadConfig() {
    this.configLoaded ??= (async () => {
      try {
        const r = await fetch(`${import.meta.env.BASE_URL}audio/audio.config.json`, { cache: 'no-cache' });
        if (r.ok) {
          const raw = await r.json();
          this.bpm = typeof raw.bpm === 'number' ? raw.bpm : 0;
          delete raw.bpm;
          this.custom = raw;
        }
      } catch { /* sin audios propios */ }
    })();
    return this.configLoaded;
  }
  /** ¿Hay un archivo propio para este cue? */
  has(cue: string) { return !!this.custom[cue]; }
  private spec(cue: string) {
    const c = this.custom[cue];
    return typeof c === 'string' ? { file: c } : c;
  }

  // ─── Archivos propios ───
  private async loadCustom(cue: string): Promise<AudioBuffer | null> {
    const file = this.custom[cue] && this.spec(cue).file;
    if (!file || !this.ctx) return null;
    if (this.buffers.has(file)) return this.buffers.get(file)!;
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}audio/${file}`);
      const buf = await this.ctx.decodeAudioData(await r.arrayBuffer());
      this.buffers.set(file, buf); return buf;
    } catch { return null; }
  }

  // ─── Primitivas ───
  private out(g: AudioNode, verb = 0.3) {
    g.connect(this.sfxBus);
    if (verb > 0) { const s = this.ctx!.createGain(); s.gain.value = verb; g.connect(s).connect(this.verbSend); }
  }
  private osc(type: OscillatorType, f: number, t: number, dur: number, vol: number, dest?: AudioNode, verb = 0.2) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); dest ? g.connect(dest) : this.out(g, verb);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  private noise(t: number, dur: number, vol: number, filter: BiquadFilterType, freq: number, q = 1, dest?: AudioNode, verb = 0.3) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true;
    f.type = filter; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g); dest ? g.connect(dest) : this.out(g, verb);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
    return { f, g };
  }
  private kick(t: number, vol = 0.9, dest?: AudioNode) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    o.connect(g); dest ? g.connect(dest) : this.out(g, 0.05); o.start(t); o.stop(t + 0.5);
  }
  private snare(t: number, vol = 0.35, dest?: AudioNode) {
    this.noise(t, 0.18, vol, 'bandpass', 1900, 0.7, dest, 0.4);
    this.osc('triangle', 190, t, 0.1, vol * 0.6, dest);
  }
  private hat(t: number, vol = 0.08, dest?: AudioNode) { this.noise(t, 0.05, vol, 'highpass', 8000, 1, dest, 0.1); }
  private brass(t: number, notes: number[], dur: number, vol = 0.12, dest?: AudioNode) {
    const c = this.ctx!;
    for (const n of notes) for (const det of [-7, 0, 7]) {
      const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = mtof(n); o.detune.value = det;
      f.type = 'lowpass'; f.Q.value = 2;
      f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(3200, t + 0.08); f.frequency.exponentialRampToValueAtTime(1100, t + dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol / 3, t + 0.04);
      g.gain.setValueAtTime(vol / 3, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);
      o.connect(f).connect(g); dest ? g.connect(dest) : this.out(g, 0.5);
      o.start(t); o.stop(t + dur + 0.4);
    }
  }
  private pad(t: number, notes: number[], dur: number, vol: number, dest: AudioNode) {
    const c = this.ctx!;
    for (const n of notes) for (const det of [-12, 12]) {
      const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = mtof(n); o.detune.value = det;
      f.type = 'lowpass'; f.frequency.value = 900;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.35); g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(f).connect(g); g.connect(dest);
      const s = c.createGain(); s.gain.value = 0.6; g.connect(s).connect(this.verbSend);
      o.start(t); o.stop(t + dur + 0.1);
    }
  }
  private pluck(t: number, n: number, vol: number, dest: AudioNode) {
    const c = this.ctx!, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'square'; o.frequency.value = mtof(n);
    f.type = 'lowpass'; f.frequency.setValueAtTime(4000, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.25);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(f).connect(g); g.connect(dest);
    const s = c.createGain(); s.gain.value = 0.5; g.connect(s).connect(this.verbSend);
    o.start(t); o.stop(t + 0.35);
  }

  // ─── Efectos (cues) ───
  async play(cue: string, opts: { dur?: number; pitch?: number } = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.custom[cue]) {
      const buf = await this.loadCustom(cue);
      if (buf) {
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        g.gain.value = this.spec(cue).gain ?? 1;
        s.buffer = buf; s.connect(g).connect(this.sfxBus); s.start(); return;
      }
    }
    const t = this.ctx.currentTime + 0.01;
    const d = opts.dur ?? 3;
    const p = opts.pitch ?? 0;
    switch (cue) {
      case 'whoosh': {
        const { f } = this.noise(t, 0.7, 0.35, 'bandpass', 300, 1.5);
        f.frequency.exponentialRampToValueAtTime(4000, t + 0.35); f.frequency.exponentialRampToValueAtTime(600, t + 0.7);
        break;
      }
      case 'impact':
        this.kick(t, 1); this.noise(t, 1.4, 0.4, 'lowpass', 1800, 0.5, undefined, 0.7);
        this.osc('sine', 55, t, 1.6, 0.6);
        break;
      case 'boom':
        this.kick(t, 1); this.osc('sine', 38, t, 2.5, 0.8, undefined, 0.6); this.noise(t, 2.2, 0.25, 'lowpass', 500, 0.5, undefined, 0.9);
        break;
      case 'crash': this.noise(t, 2.6, 0.32, 'highpass', 4500, 0.4, undefined, 0.6); break;
      case 'drumroll': {
        // redoble con crescendo
        const n = Math.floor(d * 26);
        for (let i = 0; i < n; i++) {
          const k = i / n;
          this.noise(t + i / 26, 0.07, 0.04 + 0.22 * k * k, 'bandpass', 1700 + 600 * k, 0.8, undefined, 0.3);
        }
        break;
      }
      case 'riser': {
        const { f, g } = this.noise(t, d, 0.0001, 'bandpass', 200, 3, undefined, 0.6);
        g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + d); g.gain.linearRampToValueAtTime(0, t + d + 0.05);
        f.frequency.exponentialRampToValueAtTime(7000, t + d);
        const o = this.osc('sawtooth', 110, t, d + 0.05, 0.05);
        o.frequency.exponentialRampToValueAtTime(880, t + d);
        break;
      }
      case 'tick': this.osc('square', 2400 + p, t, 0.025, 0.12, undefined, 0.05); break;
      case 'select': this.osc('sine', 880, t, 0.12, 0.2); this.osc('sine', 1320, t + 0.06, 0.18, 0.18); break;
      case 'pop': { const o = this.osc('sine', 500 + p, t, 0.12, 0.25, undefined, 0.1); o.frequency.exponentialRampToValueAtTime(1400 + p, t + 0.08); break; }
      case 'coin': this.osc('square', 988, t, 0.08, 0.1); this.osc('square', 1319, t + 0.08, 0.35, 0.1); break;
      case 'sparkle': for (let i = 0; i < 8; i++) this.osc('sine', mtof(84 + [0, 4, 7, 11, 12, 16, 19, 24][i]), t + i * 0.05, 0.4, 0.06, undefined, 0.6); break;
      case 'laser': { const o = this.osc('sawtooth', 2200, t, 0.35, 0.08, undefined, 0.4); o.frequency.exponentialRampToValueAtTime(120, t + 0.35); break; }
      case 'glitch': for (let i = 0; i < 6; i++) this.osc('square', 200 + Math.random() * 1800, t + i * 0.035, 0.03, 0.08, undefined, 0); break;
      case 'stamp': this.kick(t, 0.8); this.snare(t, 0.4); break;
      case 'heartbeat': for (let i = 0; i < Math.max(1, Math.round(d / 0.9)); i++) { this.kick(t + i * 0.9, 0.7); this.kick(t + i * 0.9 + 0.22, 0.45); } break;
      case 'applause': {
        for (let i = 0; i < d * 70; i++) {
          const k = i / (d * 70), at = t + Math.random() * d;
          this.noise(at, 0.03, 0.05 * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) * 0.8), 'bandpass', 1200 + Math.random() * 2500, 1.2, undefined, 0.4);
        }
        break;
      }
      case 'fanfare': {
        const seq: [number, number[], number][] = [[0, [60, 64, 67], 0.18], [0.2, [60, 64, 67], 0.18], [0.4, [60, 64, 67], 0.18], [0.6, [65, 69, 72], 0.5], [1.15, [67, 71, 74], 0.5], [1.7, [72, 76, 79, 84], 1.6]];
        for (const [o, n, du] of seq) this.brass(t + o, n.map((x) => x + p), du, 0.16);
        this.kick(t + 1.7, 1); this.noise(t + 1.7, 2.5, 0.3, 'highpass', 4500, 0.4, undefined, 0.6);
        break;
      }
      case 'sting': this.brass(t, [48 + p, 55 + p, 60 + p, 64 + p], 1.2, 0.18); this.kick(t, 0.9); break;
      case 'chime': [72, 76, 79, 84].forEach((n, i) => this.osc('triangle', mtof(n + p), t + i * 0.09, 1.2, 0.12, undefined, 0.7)); break;
      case 'buzz': { const o = this.osc('sawtooth', 110, t, 0.5, 0.15, undefined, 0.1); o.frequency.linearRampToValueAtTime(70, t + 0.5); break; }
      case 'bubble': for (let i = 0; i < 5; i++) { const o = this.osc('sine', 300 + i * 90, t + i * 0.07, 0.1, 0.15); o.frequency.exponentialRampToValueAtTime(900 + i * 150, t + i * 0.07 + 0.08); } break;
      case 'register': this.osc('square', 1568, t, 0.1, 0.12); this.osc('square', 2093, t + 0.1, 0.5, 0.12); this.noise(t + 0.05, 0.15, 0.2, 'highpass', 3000); break;
    }
  }

  // ─── Música generativa ───
  /** offset: segundos ya transcurridos (para quien entra tarde a un clip de una sola vez). */
  /** Pista que suena ahora. */
  get current() { return this.track; }

  /** Rejilla de beats de una pista con archivo propio (segundos desde el inicio del clip). */
  gridOf(track: Track): { per: number; beat0: number } | null {
    const cue = `music-${track}`;
    if (!track || !this.custom[cue] || !this.bpm) return null;
    return { per: 60 / this.bpm, beat0: this.spec(cue).beat0 ?? 0 };
  }

  /** Posición en beats de lo que se OYE ahora (fracción incluida), o null si no hay música con tempo. */
  beatNow(): number | null {
    const c = this.ctx, g = this.grid;
    if (!c || !g || c.state !== 'running') return null;
    const lat = (c as AudioContext & { outputLatency?: number }).outputLatency || c.baseLatency || 0;
    let ct = c.currentTime - lat - g.t0;
    if (ct < 0) return null;
    if (Number.isFinite(g.loopLen)) ct %= g.loopLen;
    return (ct - g.beat0) / g.per;
  }

  /** ¿La pista es un recorte sincronizado (no se repite) con la escena? */
  synced(track: Track) { return !!track && !!this.custom[`music-${track}`] && this.spec(`music-${track}`).loop === false; }

  music(track: Track, offset = 0, restart = false) {
    if (track === this.track && !restart) return;
    this.track = track;
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    if (this.trackGain) { const g = this.trackGain; g.gain.setTargetAtTime(0, t, 0.5); setTimeout(() => g.disconnect(), 3000); }
    if (this.customMusic) { const m = this.customMusic; setTimeout(() => { try { m.stop(); } catch { /**/ } }, 1500); this.customMusic = null; }
    clearInterval(this.seqTimer);
    this.grid = null;
    if (!track) { this.trackGain = null; return; }
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 1.5); g.connect(this.musicBus);
    this.trackGain = g;
    const cue = `music-${track}`;
    if (this.custom[cue]) {
      const sp = this.spec(cue);
      const loop = sp.loop ?? true;
      const t0 = c.currentTime - offset; // momento en que "empezó" el clip
      if (!loop) g.gain.setValueAtTime(1, t); // los clips sincronizados entran sin fade
      this.loadCustom(cue).then((buf) => {
        if (!buf || this.track !== track || this.trackGain !== g) return;
        const s = c.createBufferSource(), cg = c.createGain();
        cg.gain.value = sp.gain ?? 1;
        s.buffer = buf; s.loop = loop;
        if (loop && sp.loopEnd) { s.loopStart = 0; s.loopEnd = Math.min(sp.loopEnd, buf.duration); }
        const len = loop ? (sp.loopEnd ?? buf.duration) : buf.duration;
        let off = c.currentTime - t0;
        if (loop) off %= len; else if (off >= buf.duration) return;
        s.connect(cg).connect(g); s.start(0, Math.max(0, off)); this.customMusic = s;
        if (this.bpm) this.grid = { t0: c.currentTime - Math.max(0, off), per: 60 / this.bpm, beat0: sp.beat0 ?? 0, loopLen: loop ? len : Infinity };
      });
      return;
    }
    if (track === 'opening' || track === 'reveal1') { this.trackGain = g; return; } // sin archivo: silencio (la escena pone su propia música)
    if (track === 'reveal') track = 'tension';
    this.step = 0; this.nextStep = c.currentTime + 0.1;
    this.grid = { t0: this.nextStep, per: 60 / (track === 'tension' ? 72 : track === 'triumph' ? 118 : 100), beat0: 0, loopLen: Infinity };
    this.seqTimer = window.setInterval(() => this.schedule(track, g), 30);
  }

  private schedule(track: Exclude<Track, null>, out: GainNode) {
    const c = this.ctx!;
    const bpm = track === 'tension' ? 72 : track === 'triumph' ? 118 : 100;
    const sixteenth = 60 / bpm / 4;
    while (this.nextStep < c.currentTime + 0.15) {
      const s = this.step, t = this.nextStep, beat = s % 16, bar = Math.floor(s / 16);
      if (track === 'lobby' || track === 'credits') {
        // progresión: lobby (menor, nocturno) / créditos (mayor, luminoso)
        const prog = track === 'lobby' ? [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]] : [[48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60]];
        const ch = prog[bar % 4];
        if (beat % 4 === 0) this.kick(t, 0.55, out);
        if (beat % 8 === 4) this.snare(t, 0.12, out);
        if (beat % 2 === 1) this.hat(t, 0.05, out);
        if (beat === 0) this.pad(t, ch.map((n) => n + 12), sixteenth * 16, 0.035, out);
        if (beat % 2 === 0) this.pluck(t, ch[0] - 12 + (beat % 8 === 6 ? 12 : 0), 0.09, out);
        const arp = [0, 1, 2, 1, 2, 0, 2, 1];
        if (bar % 2 === 1 && beat % 2 === 0) this.pluck(t, ch[arp[(beat / 2) % 8]] + 24, 0.035, out);
      } else if (track === 'tension') {
        if (beat === 0) {
          this.pad(t, [33, 40, bar % 2 ? 44 : 43], sixteenth * 16, 0.05, out);
          this.kick(t, 0.6, out);
        }
        if (beat % 4 === 2) this.hat(t, 0.03, out);
        if (beat % 2 === 0) this.pluck(t, 45 + (beat % 8 === 0 ? 0 : 7), 0.04, out);
      } else {
        const prog = [[60, 64, 67], [65, 69, 72], [67, 71, 74], [64, 67, 72]];
        const ch = prog[bar % 4];
        if (beat % 4 === 0) this.kick(t, 0.8, out);
        if (beat % 8 === 4) this.snare(t, 0.25, out);
        if (beat % 2 === 1) this.hat(t, 0.06, out);
        if (beat === 0 || beat === 10) this.brass(t, ch, sixteenth * (beat === 0 ? 8 : 5), 0.08, out);
        if (beat % 2 === 0) this.pluck(t, ch[0] - 24, 0.1, out);
        if (beat % 1 === 0 && bar % 2) this.pluck(t, ch[beat % 3] + 12, 0.03, out);
      }
      this.step++; this.nextStep += sixteenth;
    }
  }
}

export const audio = new AudioEngine();
