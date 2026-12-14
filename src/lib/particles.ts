import { emojiImg, graphemes } from './emoji';

interface P {
  img?: HTMLImageElement; color?: string; shape?: 'rect' | 'dot' | 'smoke';
  x: number; y: number; vx: number; vy: number; g: number; drag: number;
  r: number; vr: number; s: number; ds: number; life: number; max: number;
  a: number; fadeIn: number; bounce: number; wob: number; wobF: number; t: number;
}

const ps: P[] = [];
let ctx: CanvasRenderingContext2D;
let W = 0, H = 0, dpr = 1;
const MAX = 900;

export function startParticles(canvas: HTMLCanvasElement) {
  ctx = canvas.getContext('2d')!;
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize(); addEventListener('resize', resize);
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    ctx.clearRect(0, 0, W, H);
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.t += dt; p.life -= dt;
      if (p.life <= 0 || p.y > H + 200 || p.x < -300 || p.x > W + 300) { ps.splice(i, 1); continue; }
      p.vy += p.g * dt; p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt;
      p.x += (p.vx + Math.sin(p.t * p.wobF) * p.wob) * dt; p.y += p.vy * dt;
      if (p.bounce && p.y > H - p.s / 2) { p.y = H - p.s / 2; p.vy *= -p.bounce; p.vr *= 0.8; }
      p.r += p.vr * dt; p.s = Math.max(0, p.s + p.ds * dt);
      const fade = Math.min(1, p.life / Math.min(0.6, p.max * 0.4), p.fadeIn ? p.t / p.fadeIn : 1);
      ctx.globalAlpha = Math.max(0, p.a * fade);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      if (p.img) { if (p.img.complete && p.img.naturalWidth) ctx.drawImage(p.img, -p.s / 2, -p.s / 2, p.s, p.s); }
      else if (p.shape === 'rect') { ctx.fillStyle = p.color!; ctx.scale(1, Math.cos(p.t * p.wobF * 1.7)); ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); }
      else if (p.shape === 'smoke') {
        const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, p.s);
        gr.addColorStop(0, p.color!); gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, p.s, 0, 7); ctx.fill();
      } else { ctx.fillStyle = p.color!; ctx.shadowColor = p.color!; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(0, 0, p.s / 2, 0, 7); ctx.fill(); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
function add(o: Partial<P>) {
  if (ps.length > MAX) ps.shift();
  ps.push({ x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, r: 0, vr: 0, s: 40, ds: 0, life: 4, max: 4, a: 1, fadeIn: 0, bounce: 0, wob: 0, wobF: 2, t: 0, ...o, ...(o.life ? { max: o.life } : {}) } as P);
}
const imgs = (e: string | string[]) => (Array.isArray(e) ? e : graphemes(e)).map(emojiImg);
const vw = () => W || innerWidth, vh = () => H || innerHeight;

/** Utilidades de efectos con partículas. Coordenadas en píxeles de ventana. */
export const fx = {
  rain(e: string | string[], n = 60, o: { size?: [number, number]; speed?: [number, number]; spread?: number; spin?: number } = {}) {
    const I = imgs(e), [s0, s1] = o.size ?? [28, 64], [v0, v1] = o.speed ?? [180, 380];
    for (let i = 0; i < n; i++) add({ img: pick(I), x: rnd(0, vw()), y: rnd(-vh() * (o.spread ?? 0.5), -40), vy: rnd(v0, v1), s: rnd(s0, s1), r: rnd(0, 6), vr: rnd(-1, 1) * (o.spin ?? 2), wob: rnd(10, 50), wobF: rnd(1, 3), life: 9 });
  },
  burst(e: string | string[], x: number, y: number, n = 40, o: { speed?: number; size?: [number, number]; gravity?: number; life?: number } = {}) {
    const I = imgs(e), sp = o.speed ?? 700, [s0, s1] = o.size ?? [26, 70];
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), v = rnd(0.25, 1) * sp;
      add({ img: pick(I), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.6, g: o.gravity ?? 260, s: rnd(s0, s1), r: rnd(0, 6), vr: rnd(-6, 6), life: o.life ?? rnd(2, 3.5) });
    }
  },
  fountain(e: string | string[], x: number, y: number, n = 50, o: { power?: number; size?: [number, number]; bounce?: number } = {}) {
    const I = imgs(e), pw = o.power ?? 1, [s0, s1] = o.size ?? [24, 54];
    for (let i = 0; i < n; i++) add({ img: pick(I), x: x + rnd(-20, 20), y, vx: rnd(-260, 260) * pw, vy: rnd(-1100, -600) * pw, g: 1100, s: rnd(s0, s1), r: rnd(0, 6), vr: rnd(-8, 8), life: rnd(2.5, 4), bounce: o.bounce ?? 0 });
  },
  bounce(e: string | string[], n = 18, o: { size?: [number, number] } = {}) {
    const I = imgs(e), [s0, s1] = o.size ?? [40, 90];
    for (let i = 0; i < n; i++) add({ img: pick(I), x: rnd(0, vw()), y: rnd(-300, -40), vx: rnd(-150, 150), vy: rnd(0, 200), g: 1400, bounce: rnd(0.6, 0.85), s: rnd(s0, s1), vr: rnd(-12, 12), life: rnd(4, 6) });
  },
  swim(e: string, y: number, o: { size?: number; dir?: 1 | -1; speed?: number } = {}) {
    const dir = o.dir ?? 1, s = o.size ?? 180;
    add({ img: emojiImg(e), x: dir > 0 ? -s : vw() + s, y, vx: dir * (o.speed ?? 650), s, wob: 0, life: 6, r: 0 });
  },
  scurry(e: string, n = 6, y = vh() - 50) {
    for (let i = 0; i < n; i++) {
      const dir = Math.random() > 0.5 ? 1 : -1;
      add({ img: emojiImg(e), x: dir > 0 ? rnd(-400, -60) : vw() + rnd(60, 400), y: y - rnd(0, 120), vx: dir * rnd(380, 700), s: rnd(50, 90), wob: 0, vr: 0, r: dir > 0 ? 0 : 0, life: 5 });
    }
  },
  floatUp(e: string, x: number, y: number, o: { size?: number; life?: number; speed?: number } = {}) {
    add({ img: emojiImg(e), x, y, vy: -(o.speed ?? rnd(120, 200)), s: o.size ?? rnd(36, 52), wob: rnd(20, 50), wobF: rnd(2, 4), vr: rnd(-0.5, 0.5), life: o.life ?? rnd(3, 4.5), fadeIn: 0.15, ds: 4 });
  },
  confetti(colors: string[], n = 160, o: { from?: 'top' | 'center' } = {}) {
    for (let i = 0; i < n; i++) {
      if (o.from === 'center') {
        const a = rnd(-Math.PI, 0), v = rnd(300, 1100);
        add({ shape: 'rect', color: pick(colors), x: vw() / 2, y: vh() * 0.55, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 500, drag: 1.4, s: rnd(8, 16), r: rnd(0, 6), vr: rnd(-10, 10), wob: rnd(20, 60), wobF: rnd(3, 7), life: rnd(4, 6) });
      } else add({ shape: 'rect', color: pick(colors), x: rnd(0, vw()), y: rnd(-vh(), -10), vy: rnd(120, 260), s: rnd(8, 16), r: rnd(0, 6), vr: rnd(-8, 8), wob: rnd(30, 80), wobF: rnd(2, 5), life: 9 });
    }
  },
  sparks(x: number, y: number, n = 40, colors = ['#ffd36b', '#fff2c0', '#ff9a3c']) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), v = rnd(200, 900);
      add({ shape: 'dot', color: pick(colors), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3, g: 300, s: rnd(3, 7), life: rnd(0.6, 1.4) });
    }
  },
  embers(n = 50) {
    for (let i = 0; i < n; i++) add({ shape: 'dot', color: pick(['#ff5a1f', '#ffb347', '#ff2d2d']), x: rnd(0, vw()), y: vh() + rnd(0, 200), vy: rnd(-260, -90), wob: rnd(20, 60), wobF: rnd(1, 3), s: rnd(2, 6), life: rnd(4, 8), fadeIn: 0.5 });
  },
  smoke(x: number, y: number, n = 30, color = 'rgba(190,190,210,0.18)') {
    for (let i = 0; i < n; i++) add({ shape: 'smoke', color, x: x + rnd(-40, 40), y: y + rnd(-20, 20), vx: rnd(-30, 30), vy: rnd(-120, -40), wob: rnd(10, 40), wobF: rnd(0.5, 1.5), s: rnd(30, 60), ds: rnd(30, 70), life: rnd(3, 6), fadeIn: 0.6 });
  },
  /** Dos corrientes que chocan en el centro. */
  collide(left: string, right: string, n = 24) {
    const cx = vw() / 2, cy = vh() / 2;
    for (let i = 0; i < n; i++) {
      const d = i * 0.03;
      add({ img: emojiImg(left), x: -60 - i * 40, y: cy + rnd(-120, 120), vx: 900, s: rnd(40, 70), vr: 3, life: (cx + 60 + i * 40) / 900 + d });
      add({ img: emojiImg(right), x: vw() + 60 + i * 40, y: cy + rnd(-120, 120), vx: -900, s: rnd(40, 70), vr: -3, life: (cx + 60 + i * 40) / 900 + d });
    }
  },
  clear() { ps.length = 0; },
  get count() { return ps.length; },
};

const W2 = () => vw() / 2, H2 = () => vh() / 2;

/** Efecto característico de cada participante. */
export function personFx(preset: string | undefined, emojis: string, big = false) {
  const g = graphemes(emojis);
  const k = big ? 1.6 : 1;
  switch (preset) {
    case 'icecream': fx.rain('🍦', 40 * k, { speed: [90, 200], size: [30, 70] }); fx.burst('🍦', W2(), H2(), 18 * k); break;
    case 'iguana': fx.scurry('🦎', 8 * k); fx.scurry('🦎', 4 * k, vh() * 0.25); fx.burst('🦎', W2(), H2(), 12 * k); break;
    case 'crown': fx.burst(['👑', '✨'], W2(), H2() - 80, 30 * k, { gravity: 500 }); fx.sparks(W2(), H2() - 80, 60 * k); break;
    case 'argentina': fx.rain(['🍪', '🍪', '🇦🇷'], 60 * k); fx.fountain('🍪', W2(), vh() + 20, 20 * k); break;
    case 'pregnant': fx.burst(['🫃', '🍼'], W2(), H2(), 26 * k); fx.rain('🍼', 16 * k, { size: [24, 40] }); break;
    case 'shark': fx.swim('🦈', vh() * 0.55, { size: big ? 280 : 200 }); setTimeout(() => fx.swim('🦈', vh() * 0.3, { dir: -1, size: 120, speed: 900 }), 700); break;
    case 'bunny': fx.bounce(['🐰', '🐰', '🍌'], 16 * k); fx.rain('🍌', 24 * k); break;
    case 'treasure': fx.fountain(['🪙', '🪙', '✨'], W2(), H2() + 60, 60 * k, { bounce: 0.4 }); fx.sparks(W2(), H2() + 40, 50); break;
    case 'star': fx.burst(['✡️', '🇮🇱'], W2(), H2(), 34 * k, { gravity: 80 }); fx.sparks(W2(), H2(), 70, ['#ffffff', '#4aa3ff', '#0038b8']); break;
    case 'smoke': fx.smoke(W2(), H2() + 80, 40 * k); fx.embers(50 * k); fx.burst(['🚬', '♋'], W2(), H2(), 14 * k, { gravity: -60 }); break;
    default: fx.burst(g, W2(), H2(), 36 * k); fx.rain(g, 30 * k);
  }
}

/** Animación de cada premio. */
/** Efecto del premio: los originales tienen el suyo; los nuevos llueven su emoji. */
export function prizeFx(p: { id: string; emoji: string }) {
  switch (p.id) {
    case 'pizza': fx.rain('🍕', 70, { spin: 5 }); fx.burst('🍕', W2(), H2(), 20); break;
    case 'cash': fx.rain(['💵', '💵', '💸'], 90, { speed: [220, 380], spin: 1, spread: 0.3 }); fx.burst('💰', W2(), H2(), 12); break;
    case 'cine': fx.fountain(['🍿', '🍿', '🎟️'], W2(), vh(), 70); fx.burst('🎬', W2(), H2(), 10); break;
    case 'cachibache': fx.bounce(['🪀', '🌀', '🧩', '🎲', '🧸'], 34, { size: [40, 80] }); break;
    case 'cafe': fx.fountain(['☕'], W2(), vh(), 16); fx.rain(['🍰', '🍩', '🧁'], 45); fx.smoke(W2(), H2(), 12, 'rgba(255,240,220,0.15)'); break;
    case 'lunchbreak': fx.collide('🥪', '⏰'); setTimeout(() => fx.burst(['🥪', '⏰', '🍔', '🌮'], W2(), H2(), 40), 700); break;
    case 'break': fx.rain(['⏱️', '🛋️', '😴'], 40); break;
    case 'snack': fx.rain(['🍫', '🥨', '🍪', '🍬'], 60, { spin: 4 }); break;
    case 'dose': fx.burst(['🎉', '🎊', '🪩'], W2(), H2(), 40); fx.confetti(['#ff2a6d', '#05d9e8', '#ffd319', '#c6ff00', '#ffffff'], 160, { from: 'center' }); break;
    case 'silencio': for (let i = 0; i < 14; i++) setTimeout(() => fx.floatUp(pick(['🤫', '🔇', '🤐']), rnd(0, vw()), vh() + 40, { size: rnd(40, 80), life: 6, speed: 90 }), i * 180); break;
    default: { const e = graphemes(p.emoji); if (!e.length) break; fx.rain(e, 60, { spin: 3 }); fx.burst(e, W2(), H2(), 24); }
  }
}
