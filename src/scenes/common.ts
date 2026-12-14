import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { audio } from '../lib/audio';
import { bg, hex } from '../lib/background';
import type { Edition, Identity, SceneSpec } from '../types';

gsap.registerPlugin(SplitText, ScrambleTextPlugin);
export { gsap, SplitText };

export type { Track } from '../lib/audio';
import type { Track } from '../lib/audio';

export interface SceneCtx {
  root: HTMLElement;
  ed: Edition | undefined;
  spec: SceneSpec | null;
  step: number;
  me: Identity | null;
  isAdmin: boolean;
  uid: string;
}

export interface Scene {
  tl: gsap.core.Timeline;
  music: [number, Track][];
  dispose?: () => void;
  /** Se llama cuando cambian datos (votos, presencia…) sin reiniciar la escena. */
  refresh?: () => void;
  /** La escena ya acomoda sus tiempos al beat: no la ajustes automáticamente. */
  noSnap?: boolean;
}

export function newScene(): Scene {
  return { tl: gsap.timeline({ paused: true }), music: [] };
}

export function el<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  parent.appendChild(e);
  return e;
}

export const sfx = (s: Scene, t: number, cue: string, opts?: { dur?: number; pitch?: number }) => s.tl.call(() => { audio.play(cue, opts); }, [], t);
export const act = (s: Scene, t: number, f: () => void) => s.tl.call(f, [], t);
export const mus = (s: Scene, t: number, track: Track) => { s.music.push([t, track]); s.tl.call(() => audio.music(track), [], t); };
export const duck = (s: Scene, t: number, amount = 0.2, secs = 3) => s.tl.call(() => audio.duck(amount, secs), [], t);

/** Anima el fondo (luces, láseres, apagón…). */
export function lights(s: Scene, t: number, props: Partial<Pick<typeof bg, 'energy' | 'lasers' | 'focus' | 'dim' | 'flash' | 'speed'>>, dur = 1) {
  s.tl.to(bg, { ...props, duration: dur, ease: 'power2.inOut' }, t);
}
export function flash(s: Scene, t: number, power = 0.9) {
  s.tl.fromTo(bg, { flash: power }, { flash: 0, duration: 0.9, ease: 'power2.out', immediateRender: false }, t);
}
export function palette(s: Scene, t: number, a: string, b: string, c: string, dur = 1.5) {
  s.tl.to(bg.a, { endArray: hex(a), duration: dur }, t);
  s.tl.to(bg.b, { endArray: hex(b), duration: dur }, t);
  s.tl.to(bg.c, { endArray: hex(c), duration: dur }, t);
}

type Pal = readonly [string, string, string];
export const PAL: Record<'night' | 'gold' | 'silver' | 'bronze' | 'alarm' | 'void', Pal> = {
  night: ['#ff2a6d', '#05d9e8', '#ffb000'],
  gold: ['#ffb000', '#ff6a00', '#fff1a8'],
  silver: ['#9fb7ff', '#e8f0ff', '#c9d6e3'],
  bronze: ['#ff7a2f', '#a8452a', '#ffc58a'],
  alarm: ['#ff1e3c', '#00e5ff', '#ffde00'],
  void: ['#3a0ca3', '#7209b7', '#f72585'],
};

/** Colores de cada medalla. */
export const MEDAL = { 1: '#ffcf40', 2: '#dfe8f5', 3: '#e08a4f' } as const;

/** Texto que entra letra por letra desde la profundidad. */
export function splitIn(s: Scene, t: number, target: HTMLElement, o: { stagger?: number; from?: gsap.TweenVars } = {}) {
  const split = new SplitText(target, { type: 'chars', charsClass: 'ch' });
  target.classList.add('is-split');
  s.tl.fromTo(split.chars,
    { opacity: 0, scale: 2.6, z: 200, filter: 'blur(14px)', ...(o.from || {}) },
    { opacity: 1, scale: 1, z: 0, filter: 'blur(0px)', duration: 0.9, ease: 'expo.out', stagger: o.stagger ?? 0.045 }, t);
  return split;
}

export function scramble(s: Scene, t: number, target: HTMLElement, text: string, dur = 1.2) {
  s.tl.to(target, { duration: dur, scrambleText: { text, chars: 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789#$%&*', speed: 0.6 }, ease: 'none' }, t);
}

export function show(s: Scene, t: number, target: gsap.TweenTarget, from: gsap.TweenVars = { opacity: 0, y: 40 }, dur = 0.8) {
  s.tl.fromTo(target, from, { opacity: 1, y: 0, x: 0, scale: 1, rotate: 0, filter: 'blur(0px)', duration: dur, ease: 'expo.out' }, t);
}
export function hide(s: Scene, t: number, target: gsap.TweenTarget, to: gsap.TweenVars = { opacity: 0, y: -30 }, dur = 0.6) {
  s.tl.to(target, { ...to, duration: dur, ease: 'power2.in' }, t);
}
