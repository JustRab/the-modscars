import { backend } from '../backend';
import { audio } from '../lib/audio';
import { emojiHTML, esc, graphemes, preloadEmojis } from '../lib/emoji';
import { fx, personFx, prizeFx } from '../lib/particles';
import { statueSVG } from '../lib/statue';
import { medalTable, posLabel, posShort, prizeById, prizesOf, randInt, thirdPool, type Prize } from '../logic';
import { store } from '../store';
import type { Edition, PersonSnap, SceneSpec } from '../types';
import {
  act, duck, el, flash, gsap, hide, lights, MEDAL, mus, newScene, PAL, palette, scramble, sfx, show, splitIn,
  type Scene, type SceneCtx,
} from './common';

const W2 = () => innerWidth / 2;
const H2 = () => innerHeight / 2;

/** Tiempo por nominado: 2 compases de la canción si hay música con tempo. */
export const nomineeT = () => { const g = audio.gridOf('lobby'); return g ? g.per * 8 : 3.2; };
/** Inicio del primer nominado (también en compás). */
export const nomineeStart = () => { const g = audio.gridOf('lobby'); return g ? g.per * 8 : 3.2; };

/** Duración (s) de una escena; null = espera interacción o se queda fija. */
export function durationOf(spec: SceneSpec | null, step: number, ed?: Edition): number | null {
  if (!spec) return null;
  switch (spec.type) {
    case 'opening': return 13;
    case 'nominees': return nomineeStart() + nomineeT() * (ed?.nominees?.length ?? 0) + 4.5;
    case 'tie': return 15;
    case 'reveal': return spec.pos === 1 ? 21 : 12.5;
    case 'choice2': return step ? 8.5 : null;
    case 'wheel': return step ? 14 : null;
    case 'votes': return 11;
    case 'credits': return null;
  }
}

export function sceneLabel(spec: SceneSpec | null): string {
  if (!spec) return 'Pre-show';
  switch (spec.type) {
    case 'opening': return 'Apertura';
    case 'nominees': return 'Nominados';
    case 'tie': return `Desempate (${posShort(spec.pos)})`;
    case 'reveal': return `Revelación ${posShort(spec.pos)}`;
    case 'choice2': return 'El 2do elige premio';
    case 'wheel': return `Ruleta del ${posShort(spec.pos)}`;
    case 'votes': return 'El público votó';
    case 'credits': return 'Créditos';
  }
}

const nameHTML = (p: PersonSnap | undefined) => (p ? `${emojiHTML(p.emojis)} ${esc(p.name)}` : '');
const logoHTML = (cls = '') => `<div class="logo ${cls}"><span class="logo-the">THE</span><span class="logo-main" data-text="MODSCARS">MODSCARS</span></div>`;
const fmtDate = (d: string) => {
  try { return new Date(d + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return d; }
};

// ════════════════════════ IDLE (sin show) ════════════════════════
export function idleScene(c: SceneCtx): Scene {
  const s = newScene();
  const wrap = el(c.root, 'div', 'idle');
  const statue = el(wrap, 'div', 'idle-statue', statueSVG());
  const logo = el(wrap, 'div', '', logoHTML('logo-xl'));
  const next = el(wrap, 'div', 'idle-next', 'La próxima edición llega muy pronto');
  const link = el(wrap, 'a', 'btn-ghost', 'Ver el Salón de la Fama →');
  link.href = '#/salon';
  mus(s, 0, 'lobby');
  palette(s, 0, ...PAL.night, 0.1);
  lights(s, 0, { energy: 0.35, lasers: 0.3, focus: 0, dim: 0 }, 1.5);
  show(s, 0.2, statue, { opacity: 0, y: 120, filter: 'blur(10px)' }, 1.6);
  show(s, 0.6, logo, { opacity: 0, scale: 0.8 }, 1.4);
  show(s, 1.3, [next, link]);
  s.tl.fromTo(statue.querySelector('.gloss'), { x: -120 }, { x: 420, duration: 2.2, repeat: -1, repeatDelay: 3, ease: 'power2.inOut' }, 1.5);
  return s;
}

// ════════════════════════ PRE-SHOW ════════════════════════
export function preshowScene(c: SceneCtx): Scene {
  const s = newScene();
  const ed = c.ed!;
  const wrap = el(c.root, 'div', 'preshow');
  const logo = el(wrap, 'div', '', logoHTML());
  const ednum = el(wrap, 'div', 'ed-tag', `EDICIÓN #${ed.number} · ${fmtDate(ed.date)}`);
  const soon = el(wrap, 'div', 'soon', '<span class="dot-live"></span> La ceremonia comienza en breve');
  const seats = el(wrap, 'div', 'seats');
  const hint = el(wrap, 'div', 'preshow-hint', 'Mientras tanto: haz tu predicción de quién se lleva el 1er lugar ↘');
  const renderSeats = () => {
    const online = new Set(store.presence.map((p) => p.as));
    const guests = store.presence.filter((p) => p.as === 'guest').length;
    seats.innerHTML = store.active().map((p) => `
      <div class="seat ${online.has(p.id) ? 'on' : ''}" title="${esc(p.name)}">
        <div class="seat-emo">${emojiHTML(p.emojis)}</div><div class="seat-name">${esc(p.name)}</div>
      </div>`).join('') + `<div class="seat guests on"><div class="seat-emo">🎟️</div><div class="seat-name">${guests} invitado${guests === 1 ? '' : 's'}</div></div>`;
  };
  renderSeats();
  s.refresh = renderSeats;
  mus(s, 0, 'lobby');
  palette(s, 0, ...PAL.night);
  lights(s, 0, { energy: 0.45, lasers: 0.5, focus: 0, dim: 0 }, 1.5);
  show(s, 0.2, logo, { opacity: 0, scale: 0.85, filter: 'blur(8px)' }, 1.4);
  show(s, 0.8, [ednum, soon]);
  show(s, 1.2, seats, { opacity: 0, y: 60 }, 1);
  show(s, 1.6, hint);
  return s;
}

// ════════════════════════ APERTURA ════════════════════════
function openingScene(c: SceneCtx): Scene {
  const s = newScene();
  const ed = c.ed!;
  const wrap = el(c.root, 'div', 'opening');
  const pre = el(wrap, 'div', 'kicker', 'MODERADORES · TRABAJO · GLORIA');
  const logoBox = el(wrap, 'div', '', logoHTML('logo-xl'));
  const the = logoBox.querySelector('.logo-the') as HTMLElement;
  const main = logoBox.querySelector('.logo-main') as HTMLElement;
  const statue = el(wrap, 'div', 'opening-statue', statueSVG());
  const ednum = el(wrap, 'div', 'ed-tag big', '');
  const date = el(wrap, 'div', 'ed-date', fmtDate(ed.date));

  const song = audio.has('music-opening');
  mus(s, 0, song ? 'opening' : null);
  palette(s, 0, ...PAL.void, 0.2);
  lights(s, 0, { dim: 0.92, energy: 0.2, lasers: 0, focus: 0 }, 0.4);
  sfx(s, 0.3, 'riser', { dur: 3 });
  show(s, 0.5, pre, { opacity: 0, letterSpacing: '1.2em' }, 2.2);
  lights(s, 0.6, { dim: 0.35, lasers: 1, energy: 0.8 }, 2.6);
  hide(s, 2.9, pre, { opacity: 0, scale: 1.3 }, 0.3);
  // golpe
  sfx(s, 3.3, 'impact');
  flash(s, 3.3, 1);
  if (!song) mus(s, 3.3, 'triumph');
  palette(s, 3.3, ...PAL.night, 0.6);
  lights(s, 3.3, { dim: 0, energy: 1, focus: 0.2 }, 0.3);
  show(s, 3.3, the, { opacity: 0, y: -40 }, 0.6);
  splitIn(s, 3.35, main, { stagger: 0.05 });
  s.tl.fromTo(main, { '--shine': '-30%' }, { '--shine': '130%', duration: 1.6, ease: 'power2.inOut' }, 4.2);
  sfx(s, 4.6, 'sparkle');
  s.tl.fromTo(statue, { opacity: 0, y: 220, scale: 0.8 }, { opacity: 1, y: 0, scale: 1, duration: 1.8, ease: 'expo.out' }, 4.8);
  s.tl.fromTo(statue.querySelector('.gloss'), { x: -120 }, { x: 420, duration: 1.4, ease: 'power2.inOut' }, 5.8);
  sfx(s, 6.6, 'glitch');
  scramble(s, 6.6, ednum, `EDICIÓN #${ed.number}`, 1);
  show(s, 7.4, date);
  act(s, 7.6, () => fx.confetti(['#ff2a6d', '#05d9e8', '#ffd319', '#ffffff'], 120, { from: 'center' }));
  sfx(s, 11.6, 'whoosh');
  hide(s, 11.8, [logoBox, statue, ednum, date], { opacity: 0, scale: 1.15, filter: 'blur(12px)' }, 0.8);
  return s;
}

// ════════════════════════ NOMINADOS ════════════════════════
function nomineesScene(c: SceneCtx): Scene {
  const s = newScene();
  const list = c.ed?.nominees ?? [];
  list.forEach((p) => preloadEmojis(p.emojis));
  const wrap = el(c.root, 'div', 'nominees');
  const title = el(wrap, 'div', 'section-title', 'LOS NOMINADOS');
  const sub = el(wrap, 'div', 'section-sub', `${list.length} moderadores compiten esta edición`);
  mus(s, 0, 'lobby');
  palette(s, 0, ...PAL.night);
  lights(s, 0, { dim: 0, energy: 0.6, lasers: 0.6, focus: 0 }, 1);
  sfx(s, 0.2, 'whoosh');
  splitIn(s, 0.2, title, { stagger: 0.04 });
  show(s, 0.9, sub);
  const NT = nomineeT(), T0 = nomineeStart();
  hide(s, T0 - 0.5, [title, sub], { opacity: 0, y: -60 }, 0.5);
  const stage = el(wrap, 'div', 'nominee-stage');
  const hues = ['#ff2a6d', '#05d9e8', '#ffb000', '#c6ff00', '#b388ff', '#ff6a00'];
  list.forEach((p, i) => {
    const t = T0 + i * NT;
    const card = el(stage, 'div', 'nominee-card');
    card.style.setProperty('--hue', hues[i % hues.length]);
    card.innerHTML = `
      <div class="nc-index">NOMINADO ${String(i + 1).padStart(2, '0')}</div>
      <div class="nc-emo">${emojiHTML(p.emojis)}</div>
      <div class="nc-name">${esc(p.name)}</div>
      <div class="nc-bar"></div>`;
    const emos = card.querySelectorAll('.nc-emo img');
    s.tl.fromTo(card, { opacity: 0, x: innerWidth * 0.6, rotateY: -60, scale: 0.8 }, { opacity: 1, x: 0, rotateY: 0, scale: 1, duration: 0.7, ease: 'expo.out' }, t);
    sfx(s, t, 'whoosh');
    s.tl.fromTo(emos, { scale: 0, rotate: -30 }, { scale: 1, rotate: 0, duration: 0.8, ease: 'back.out(3)', stagger: 0.1 }, t + 0.25);
    sfx(s, t + 0.35, 'stamp');
    act(s, t + 0.35, () => personFx(p.fx, p.emojis));
    s.tl.fromTo(card.querySelector('.nc-bar'), { scaleX: 0 }, { scaleX: 1, duration: NT - 0.8, ease: 'none' }, t + 0.4);
    scramble(s, t + 0.3, card.querySelector('.nc-name') as HTMLElement, p.name, 0.7);
    s.tl.to(card, { opacity: 0, x: -innerWidth * 0.5, rotateY: 50, scale: 0.85, duration: 0.5, ease: 'power2.in' }, t + NT - 0.5);
  });
  const tEnd = T0 + list.length * NT;
  const grid = el(wrap, 'div', 'nominee-grid');
  grid.innerHTML = list.map((p) => `<div class="ng-item">${emojiHTML(p.emojis)}<span>${esc(p.name)}</span></div>`).join('');
  const closed = el(wrap, 'div', 'section-sub warn', '🔒 Predicciones cerradas');
  s.tl.fromTo(grid.children, { opacity: 0, y: 40, scale: 0.6 }, { opacity: 1, y: 0, scale: 1, stagger: 0.06, duration: 0.6, ease: 'back.out(2)' }, tEnd);
  sfx(s, tEnd, 'sparkle');
  show(s, tEnd + 1.2, closed);
  sfx(s, tEnd + 1.2, 'select');
  return s;
}

// ════════════════════════ DESEMPATE ════════════════════════
function tieScene(c: SceneCtx, spec: Extract<SceneSpec, { type: 'tie' }>): Scene {
  const s = newScene();
  const wrap = el(c.root, 'div', 'tie');
  const tape = el(wrap, 'div', 'hazard', '<div class="hazard-track">' + '<span>⚠ EMPATE ⚠</span>'.repeat(12) + '</div>');
  const big = el(wrap, 'div', 'tie-big', 'EMPATE');
  const q = el(wrap, 'div', 'tie-q', '');
  const row = el(wrap, 'div', 'tie-row');
  spec.candidates.forEach((p) => el(row, 'div', 'tie-cand', `<div class="tc-emo">${emojiHTML(p.emojis)}</div><div class="tc-name">${esc(p.name)}</div>`));
  const cands = [...row.children] as HTMLElement[];
  const ring = el(row, 'div', 'tie-ring');
  const verdict = el(wrap, 'div', 'tie-verdict', 'EL DESTINO HA HABLADO');

  mus(s, 0, 'tension');
  palette(s, 0, ...PAL.alarm, 0.3);
  lights(s, 0, { dim: 0.1, energy: 0.9, lasers: 1, focus: 0 }, 0.3);
  sfx(s, 0.1, 'buzz'); sfx(s, 0.7, 'buzz');
  s.tl.fromTo(tape, { scaleY: 0 }, { scaleY: 1, duration: 0.4, ease: 'expo.out' }, 0);
  s.tl.fromTo(big, { opacity: 0, scale: 3 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'expo.out' }, 0.1);
  s.tl.to(big, { x: 'random(-12,12)', y: 'random(-8,8)', duration: 0.05, repeat: 14, yoyo: true }, 0.6);
  flash(s, 0.1, 0.5);
  s.tl.to(big, { opacity: 0, scale: 0.6, y: -140, duration: 0.6, ease: 'power2.in' }, 2.2);
  sfx(s, 2.4, 'glitch');
  scramble(s, 2.4, q, `¿QUIÉN SE QUEDA CON EL ${posLabel(spec.pos).toUpperCase()}?`, 1.1);
  s.tl.fromTo(cands, { opacity: 0, y: 80, scale: 0.5 }, { opacity: 1, y: 0, scale: 1, stagger: 0.12, duration: 0.6, ease: 'back.out(2)' }, 3);
  // Salto del aro entre candidatos, desacelerando hasta el elegido (determinista)
  const n = cands.length;
  const winIdx = Math.max(0, spec.candidates.findIndex((p) => p.id === spec.winner));
  const hops = n * 5 + ((winIdx - (n * 5) % n) + n) % n;
  // Con música, el aro arranca y aterriza justo en un beat: los saltos se
  // estiran un poco para que el último caiga en el tiempo.
  const g = audio.gridOf('tension');
  if (g) s.noSnap = true;
  const gap = (i: number) => 0.06 + Math.pow(i / hops, 3) * 0.55;
  let natural = 0;
  for (let i = 0; i < hops; i++) natural += gap(i);
  const t0 = g ? g.beat0 + Math.ceil((4.4 - g.beat0) / g.per) * g.per : 4.4;
  const stretch = g ? Math.max(g.per, Math.round(natural / g.per) * g.per) / natural : 1;
  let t = t0;
  s.tl.set(ring, { opacity: 1 }, t);
  for (let i = 0; i <= hops; i++) {
    const k = i / hops;
    const target = cands[i % n];
    s.tl.set(ring, { left: () => target.offsetLeft, top: () => target.offsetTop, width: () => target.offsetWidth, height: () => target.offsetHeight }, t);
    sfx(s, t, 'tick', { pitch: -k * 1600 });
    if (i < hops) t += gap(i) * stretch;
  }
  // aterrizaje
  const winner = cands[winIdx];
  sfx(s, t, 'impact'); flash(s, t, 0.8);
  lights(s, t, { focus: 1, lasers: 0.3 }, 0.6);
  s.tl.to(cands.filter((x) => x !== winner), { opacity: 0.2, scale: 0.85, filter: 'grayscale(1)', duration: 0.5 }, t);
  s.tl.to([winner, ring], { scale: 1.25, duration: 0.6, ease: 'back.out(3)' }, t);
  s.tl.to(ring, { borderColor: '#ffde00', boxShadow: '0 0 40px #ffde00, 0 0 90px #ff1e3c', duration: 0.3 }, t);
  act(s, t, () => { const p = spec.candidates[winIdx]; fx.burst(graphemes(p.emojis), W2(), H2() + 40, 30); });
  show(s, t + (g ? g.per : 0.6), verdict, { opacity: 0, scale: 1.6 }, 0.6);
  return s;
}

// ════════════════════════ REVELACIÓN ════════════════════════
function revealScene(c: SceneCtx, spec: Extract<SceneSpec, { type: 'reveal' }>): Scene {
  const s = newScene();
  const ed = c.ed!;
  const p = ed.podium?.[spec.pos];
  if (!p) return s;
  preloadEmojis(p.emojis);
  const medal = MEDAL[spec.pos];
  const wrap = el(c.root, 'div', `reveal reveal-${spec.pos}`);
  wrap.style.setProperty('--medal', medal);
  const pool = (ed.nominees ?? []).map((x) => x.emojis);

  if (spec.pos === 1) {
    const intro = el(wrap, 'div', 'reveal-intro', 'Y el Modscar es para…');
    const statue = el(wrap, 'div', 'reveal-statue', statueSVG());
    const lab = el(wrap, 'div', 'reveal-label', '1ER LUGAR');
    const slot = el(wrap, 'div', 'reveal-slot');
    const name = el(wrap, 'div', 'reveal-name', '');
    const stamps = el(wrap, 'div', 'stamps', `
      <div class="stamp">🏆 TROFEO MODSCAR</div>
      <div class="stamp">⏱️ +15 MIN DE BREAK</div>`);
    const next = el(wrap, 'div', 'reveal-next', '…y todavía falta la ruleta 🎰');
    const song = audio.has('music-reveal1');
    mus(s, 0, song ? 'reveal1' : null);
    lights(s, 0, { dim: 1, energy: 0.2, lasers: 0, focus: 1 }, 1);
    palette(s, 0, ...PAL.gold, 0.5);
    show(s, 1, intro, { opacity: 0, letterSpacing: '0.6em' }, 2);
    sfx(s, 1, 'heartbeat', { dur: 7 });
    lights(s, 3, { dim: 0.55 }, 3);
    sfx(s, 3.8, 'riser', { dur: 6 });
    sfx(s, 4, 'drumroll', { dur: 6 });
    hide(s, 3.6, intro, { opacity: 0, y: -80, scale: 0.8 }, 0.6);
    show(s, 4, slot, { opacity: 0, scale: 0.6 }, 0.4);
    s.tl.to({ k: 0 }, {
      k: 1, duration: 6, ease: 'power1.in',
      onUpdate() { const i = Math.floor(this.progress() * 40); if (slot.dataset.i !== String(i)) { slot.dataset.i = String(i); slot.innerHTML = emojiHTML(pool[i % pool.length] || '❓'); } },
    }, 4);
    // ¡REVELACIÓN!
    const T = 10;
    act(s, T, () => { slot.innerHTML = emojiHTML(p.emojis); });
    sfx(s, T, 'boom'); sfx(s, T + 0.05, 'fanfare'); sfx(s, T + 0.5, 'applause', { dur: 5 });
    flash(s, T, 1.2);
    if (!song) mus(s, T + 2, 'triumph');
    lights(s, T, { dim: 0, energy: 1, lasers: 1, focus: 0.6 }, 0.4);
    s.tl.to(slot, { scale: 1.1, duration: 0.6, ease: 'back.out(3)' }, T);
    s.tl.fromTo(statue, { opacity: 0, y: 260 }, { opacity: 1, y: 0, duration: 1.6, ease: 'expo.out' }, T + 0.2);
    s.tl.fromTo(statue.querySelector('.gloss'), { x: -120 }, { x: 420, duration: 1.4, repeat: -1, repeatDelay: 1.6, ease: 'power2.inOut' }, T + 1.2);
    show(s, T + 0.1, lab, { opacity: 0, scale: 2.4 }, 0.5);
    act(s, T + 0.1, () => {
      personFx(p.fx, p.emojis, true);
      fx.confetti(['#ffcf40', '#fff1a8', '#ff9d00', '#ffffff'], 220, { from: 'center' });
      fx.sparks(W2(), H2(), 120);
    });
    name.innerHTML = esc(p.name);
    splitIn(s, T + 0.4, name, { stagger: 0.05 });
    act(s, T + 2.5, () => fx.confetti(['#ffcf40', '#fff1a8', '#ff9d00'], 160));
    const st = stamps.querySelectorAll('.stamp');
    st.forEach((x, i) => {
      s.tl.fromTo(x, { opacity: 0, scale: 3, rotate: -14 }, { opacity: 1, scale: 1, rotate: i ? 4 : -4, duration: 0.35, ease: 'power4.in' }, T + 4 + i * 0.9);
      sfx(s, T + 4.33 + i * 0.9, 'stamp');
    });
    show(s, T + 7.5, next);
    return s;
  }

  // 2do y 3er lugar
  const lab = el(wrap, 'div', 'reveal-label', posLabel(spec.pos).toUpperCase());
  const slot = el(wrap, 'div', 'reveal-slot');
  const name = el(wrap, 'div', 'reveal-name', '');
  const next = el(wrap, 'div', 'reveal-next', spec.pos === 2 ? 'Ahora elegirá su premio 🎁' : 'Su premio lo decidirá la ruleta 🎰');
  const song = audio.has('music-reveal');
  mus(s, 0, song ? 'reveal' : 'tension');
  palette(s, 0, ...(spec.pos === 2 ? PAL.silver : PAL.bronze), 1);
  lights(s, 0, { dim: 0.55, energy: 0.4, lasers: 0.2, focus: 1 }, 1);
  sfx(s, 0.2, 'sting', { pitch: spec.pos === 2 ? 2 : 0 });
  s.tl.fromTo(lab, { opacity: 0, scale: 0.4, letterSpacing: '1em' }, { opacity: 1, scale: 1, letterSpacing: '0.12em', duration: 1.2, ease: 'expo.out' }, 0.2);
  sfx(s, 1.4, 'drumroll', { dur: 3.8 });
  show(s, 1.4, slot, { opacity: 0, scale: 0.5 }, 0.4);
  s.tl.to({ k: 0 }, {
    k: 1, duration: 3.8, ease: 'power1.in',
    onUpdate() { const i = Math.floor(this.progress() * 28); if (slot.dataset.i !== String(i)) { slot.dataset.i = String(i); slot.innerHTML = emojiHTML(pool[i % pool.length] || '❓'); } },
  }, 1.4);
  const T = 5.3;
  act(s, T, () => { slot.innerHTML = emojiHTML(p.emojis); });
  sfx(s, T, 'impact'); sfx(s, T, 'crash'); sfx(s, T + 0.3, 'applause', { dur: 3.5 });
  if (!song) duck(s, T, 0.3, 4);
  flash(s, T, 0.9);
  lights(s, T, { dim: 0, energy: 0.85, lasers: 0.8, focus: 0.5 }, 0.4);
  s.tl.fromTo(slot, { scale: 0.6 }, { scale: 1.08, duration: 0.7, ease: 'back.out(4)' }, T);
  act(s, T + 0.05, () => {
    personFx(p.fx, p.emojis);
    fx.confetti(spec.pos === 2 ? ['#dfe8f5', '#9fb7ff', '#ffffff'] : ['#e08a4f', '#ffc58a', '#a8452a'], 140, { from: 'center' });
  });
  name.innerHTML = esc(p.name);
  splitIn(s, T + 0.2, name, { stagger: 0.04 });
  show(s, T + 3, next);
  return s;
}

// ════════════════════════ EL 2DO ELIGE ════════════════════════
function prizeCard(p: Prize, extra = '') {
  return `<div class="prize-card" data-id="${p.id}" ${extra}>
    <div class="pc-emo">${emojiHTML(p.emoji)}</div><div class="pc-label">${esc(p.label)}</div></div>`;
}

function choiceScene(c: SceneCtx): Scene {
  const s = newScene();
  const ed = c.ed!;
  const p = ed.podium?.[2];
  const mine = !!p && c.me?.as === p.id;
  const can = mine || c.isAdmin;
  const wrap = el(c.root, 'div', 'choice');
  const head = el(wrap, 'div', 'choice-head', `${nameHTML(p)}<span>elige su premio</span>`);
  const pool = prizesOf(ed).second;
  const grid = el(wrap, 'div', `prize-grid n${pool.length}`, pool.map((x) => prizeCard(x)).join(''));
  const cards = [...grid.children] as HTMLElement[];
  const note = el(wrap, 'div', 'choice-note', '');
  palette(s, 0, ...PAL.silver, 0.6);
  mus(s, 0, 'lobby');

  if (c.step === 0) {
    lights(s, 0, { dim: 0.15, energy: 0.5, lasers: 0.4, focus: 0.3 }, 0.8);
    show(s, 0, head);
    s.tl.fromTo(cards, { opacity: 0, y: 80, rotateX: -50 }, { opacity: 1, y: 0, rotateX: 0, stagger: 0.12, duration: 0.8, ease: 'expo.out' }, 0.3);
    if (can) {
      note.innerHTML = mine ? '¡Es tu momento! Toca el premio que quieres.' : `Modo admin: estás eligiendo en nombre de ${esc(p?.name ?? '')}.`;
      grid.classList.add('can');
      cards.forEach((card) => card.addEventListener('click', async () => {
        if (grid.dataset.sent) return;
        grid.dataset.sent = '1';
        audio.play('select');
        card.classList.add('picked');
        await backend.claim(`editions/${ed.id}/secondChoice`, { prize: card.dataset.id, by: mine ? backend.uid : 'admin', at: backend.now() });
      }));
    } else note.innerHTML = `<span class="dot-live"></span> Esperando a que ${esc(p?.name ?? '')} decida…`;
    show(s, 1, note);
    return s;
  }
  // elegido
  const choice = prizeById(ed.secondChoice?.prize, ed);
  const chosen = cards.find((x) => x.dataset.id === choice?.id);
  lights(s, 0, { dim: 0, energy: 0.9, focus: 0.7 }, 0.4);
  s.tl.set(cards, { opacity: 1 }, 0);
  s.tl.set(head, { opacity: 1 }, 0);
  s.tl.to(cards.filter((x) => x !== chosen), { opacity: 0, y: 200, rotate: 'random(-25,25)', duration: 0.7, ease: 'power3.in', stagger: 0.06 }, 0.2);
  if (chosen) {
    chosen.classList.add('picked');
    s.tl.to(chosen, {
      x: () => grid.getBoundingClientRect().left + grid.offsetWidth / 2 - (chosen.getBoundingClientRect().left + chosen.offsetWidth / 2),
      scale: 1.3, duration: 0.8, ease: 'back.out(2)',
    }, 0.8);
  }
  s.tl.to(head.querySelector('span'), { opacity: 0, duration: 0.3 }, 0.2);
  note.classList.add('after');
  sfx(s, 0.8, 'sting', { pitch: 4 });
  sfx(s, 1, 'applause', { dur: 3 });
  flash(s, 0.8, 0.6);
  act(s, 0.9, () => choice && prizeFx(choice));
  note.innerHTML = `${esc(p?.name ?? '')} se lleva: <b>${esc(choice?.label ?? '')}</b>`;
  show(s, 1.5, note);
  return s;
}

// ════════════════════════ RULETA ════════════════════════
const WHEEL_COLORS = ['#ff2a6d', '#7b2ff7', '#05d9e8', '#ffb000', '#c6ff00', '#ff6a00', '#00c48c', '#ff4fd8', '#3d7bff', '#ffd319'];

export function wheelSVG(items: Prize[]): string {
  const n = items.length, R = 200, C = 220, seg = 360 / n;
  const pt = (deg: number, r: number) => { const a = ((deg - 90) * Math.PI) / 180; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
  let out = `<svg viewBox="0 0 440 440" class="wheel-svg"><defs>
    <radialGradient id="wsh"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
    <linearGradient id="wrim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2b0"/><stop offset=".5" stop-color="#d99a12"/><stop offset="1" stop-color="#5a3a00"/></linearGradient>
  </defs><circle cx="${C}" cy="${C}" r="${R + 16}" fill="url(#wrim)"/><g class="wheel-rot">`;
  items.forEach((it, i) => {
    const [x1, y1] = pt(i * seg, R), [x2, y2] = pt((i + 1) * seg, R);
    out += `<path d="M${C} ${C} L${x1} ${y1} A${R} ${R} 0 ${seg > 180 ? 1 : 0} 1 ${x2} ${y2} Z" fill="${WHEEL_COLORS[i % WHEEL_COLORS.length]}" stroke="#0a0612" stroke-width="3"/>`;
    const mid = (i + 0.5) * seg;
    const [ex, ey] = pt(mid, R * 0.68);
    const [tx, ty] = pt(mid, R * 0.38);
    out += `<image href="${(emojiHTML(it.emoji).match(/src="([^"]+)"/) || [])[1]}" x="${ex - 30}" y="${ey - 30}" width="60" height="60" transform="rotate(${mid} ${ex} ${ey})"/>`;
    const rot = mid <= 180 ? mid - 90 : mid + 90;
    out += `<text x="${tx}" y="${ty}" transform="rotate(${rot} ${tx} ${ty})" text-anchor="middle" dominant-baseline="middle" class="wheel-txt">${esc(it.short)}</text>`;
  });
  out += `<circle cx="${C}" cy="${C}" r="${R}" fill="url(#wsh)"/></g>`;
  for (let i = 0; i < 24; i++) { const [bx, by] = pt(i * 15, R + 8); out += `<circle class="bulb ${i % 2 ? 'b2' : ''}" cx="${bx}" cy="${by}" r="4.5"/>`; }
  out += `<circle cx="${C}" cy="${C}" r="34" fill="url(#wrim)"/><text x="${C}" y="${C + 1}" text-anchor="middle" dominant-baseline="middle" class="wheel-hub">MOD</text></svg>`;
  return out;
}

function wheelScene(c: SceneCtx, spec: Extract<SceneSpec, { type: 'wheel' }>): Scene {
  const s = newScene();
  const ed = c.ed!;
  const p = ed.podium?.[spec.pos];
  const L = prizesOf(ed);
  const items = spec.pos === 1 ? L.first : ed.podium?.[2] ? thirdPool(L.second, ed.secondChoice?.prize) : L.second;
  const key = spec.pos === 1 ? 'firstPrize' : 'thirdPrize';
  const result = ed[key];
  const mine = !!p && c.me?.as === p.id;
  const can = mine || c.isAdmin;
  const wrap = el(c.root, 'div', 'wheel');
  wrap.style.setProperty('--medal', MEDAL[spec.pos]);
  const head = el(wrap, 'div', 'choice-head', `${nameHTML(p)}<span>${spec.pos === 1 ? 'gira la ruleta del campeón' : 'gira la ruleta'}</span>`);
  const box = el(wrap, 'div', 'wheel-box', `<div class="wheel-pointer"></div>${wheelSVG(items)}`);
  const rot = box.querySelector('.wheel-rot') as SVGGElement;
  // gira sobre el centro exacto de la ruleta (coordenadas del SVG), no sobre su caja
  gsap.set(rot, { svgOrigin: '220 220' });
  const note = el(wrap, 'div', 'choice-note', '');
  const odds = el(wrap, 'div', 'wheel-odds', `${items.length} premios · cada uno con 1/${items.length} de probabilidad`);
  palette(s, 0, ...(spec.pos === 1 ? PAL.gold : PAL.bronze), 0.6);

  if (c.step === 0) {
    mus(s, 0, spec.pos === 1 ? 'triumph' : 'lobby');
    lights(s, 0, { dim: 0.1, energy: 0.6, lasers: 0.5, focus: 0.4 }, 0.8);
    show(s, 0, head);
    s.tl.fromTo(box, { opacity: 0, scale: 0.3, rotate: -180 }, { opacity: 1, scale: 1, rotate: 0, duration: 1.2, ease: 'expo.out' }, 0.2);
    sfx(s, 0.2, 'whoosh');
    show(s, 1, odds);
    const idle = gsap.to(rot, { rotate: 360, duration: 24, repeat: -1, ease: 'none' });
    s.dispose = () => { idle.kill(); };
    if (can) {
      const btn = el(wrap, 'button', 'spin-btn', mine ? '¡GIRAR!' : 'GIRAR (admin)');
      show(s, 1.2, btn, { opacity: 0, scale: 0.5 }, 0.6);
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        btn.disabled = true; btn.textContent = 'GIRANDO…';
        audio.play('select');
        const prize = items[randInt(items.length)];
        await backend.claim(`editions/${ed.id}/${key}`, { prize: prize.id, by: mine ? backend.uid : 'admin', at: backend.now() });
      });
    } else {
      note.innerHTML = `<span class="dot-live"></span> Esperando a que ${esc(p?.name ?? '')} gire…`;
      show(s, 1.2, note);
    }
    return s;
  }

  // ¡gira!
  mus(s, 0, 'tension');
  const prize = prizeById(result?.prize, ed);
  const idx = Math.max(0, items.findIndex((x) => x.id === prize?.id));
  const seg = 360 / items.length;
  const jitter = (((result?.at ?? 0) % 1000) / 1000 - 0.5) * seg * 0.6;
  const target = 360 * 7 - (idx + 0.5) * seg + jitter;
  s.tl.set([head, box, odds], { opacity: 1 }, 0);
  lights(s, 0, { dim: 0.25, energy: 0.7, focus: 0.8 }, 0.5);
  let lastSeg = -1;
  s.tl.fromTo(rot, { rotate: 0 }, {
    rotate: target, duration: 6.5, ease: 'power4.out',
    onUpdate() {
      const r = gsap.getProperty(rot, 'rotate') as number;
      const cur = Math.floor((((360 - (r % 360)) % 360) / seg));
      if (cur !== lastSeg) { lastSeg = cur; if (this.isActive()) audio.play('tick'); }
    },
  }, 0.1);
  sfx(s, 0.1, 'whoosh');
  const T = 6.7;
  sfx(s, T, 'impact'); sfx(s, T + 0.1, 'fanfare', { pitch: spec.pos === 1 ? 0 : -3 }); sfx(s, T + 0.6, 'applause', { dur: 4 });
  flash(s, T, 1);
  mus(s, T + 1, 'triumph');
  lights(s, T, { dim: 0, energy: 1, lasers: 1, focus: 0.3 }, 0.4);
  s.tl.to(box, { scale: 0.45, y: -innerHeight * 0.2, opacity: 0.18, duration: 0.8, ease: 'expo.inOut' }, T + 0.3);
  s.tl.to([odds, head.querySelector('span')], { opacity: 0, duration: 0.4 }, T + 0.3);
  const res = el(wrap, 'div', 'wheel-result', prize ? `<div class="pc-emo">${emojiHTML(prize.emoji)}</div><div class="wr-label">${esc(prize.label)}</div>` : '');
  s.tl.fromTo(res, { opacity: 0, scale: 3, filter: 'blur(20px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.7, ease: 'expo.out' }, T + 0.5);
  act(s, T + 0.5, () => prize && prizeFx(prize));
  return s;
}

// ════════════════════════ VOTOS DEL PÚBLICO ════════════════════════
function votesScene(c: SceneCtx): Scene {
  const s = newScene();
  const ed = c.ed!;
  const counts = new Map<string, number>();
  Object.values(store.votes).forEach((pid) => counts.set(pid, (counts.get(pid) ?? 0) + 1));
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  const winner = ed.podium?.[1]?.id;
  const rows = (ed.nominees ?? []).map((p) => ({ p, n: counts.get(p.id) ?? 0 })).sort((a, b) => b.n - a.n).filter((r) => r.n > 0 || r.p.id === winner);
  const wrap = el(c.root, 'div', 'votes');
  const title = el(wrap, 'div', 'section-title sm', 'EL PÚBLICO OPINABA…');
  const sub = el(wrap, 'div', 'section-sub', total ? `${total} predicci${total === 1 ? 'ón' : 'ones'} para el 1er lugar` : 'Nadie se animó a apostar esta vez 👀');
  const list = el(wrap, 'div', 'vote-list');
  rows.forEach((r) => {
    const pct = total ? Math.round((r.n / total) * 100) : 0;
    const row = el(list, 'div', `vote-row ${r.p.id === winner ? 'win' : ''}`,
      `<div class="vr-who">${emojiHTML(r.p.emojis)}<span>${esc(r.p.name)}</span>${r.p.id === winner ? '<em>GANADOR</em>' : ''}</div>
       <div class="vr-bar"><i style="--w:${pct}%"></i></div><div class="vr-pct">${pct}%</div>`);
    row.dataset.pct = String(pct);
  });
  mus(s, 0, 'lobby');
  palette(s, 0, ...PAL.night);
  lights(s, 0, { dim: 0, energy: 0.5, lasers: 0.4, focus: 0 }, 1);
  splitIn(s, 0.2, title);
  show(s, 0.9, sub);
  sfx(s, 1.2, 'sparkle');
  s.tl.fromTo(list.children, { opacity: 0, x: -80 }, { opacity: 1, x: 0, stagger: 0.12, duration: 0.5, ease: 'expo.out' }, 1.3);
  s.tl.fromTo(list.querySelectorAll('.vr-bar i'), { scaleX: 0 }, { scaleX: 1, stagger: 0.12, duration: 1.2, ease: 'expo.out' }, 1.6);
  return s;
}

// ════════════════════════ CRÉDITOS ════════════════════════
function creditsScene(c: SceneCtx): Scene {
  const s = newScene();
  const ed = c.ed!;
  const pod = ed.podium ?? {};
  const first = prizeById(ed.firstPrize?.prize, ed), second = prizeById(ed.secondChoice?.prize, ed), third = prizeById(ed.thirdPrize?.prize, ed);
  const wrap = el(c.root, 'div', 'credits');
  const roll = el(wrap, 'div', 'credits-roll');
  const medal = medalTable(store.editions.map((e) => (e.id === ed.id ? { ...e, status: 'done' as const } : e)), store.participants).filter((r) => r.gold + r.silver + r.bronze > 0).slice(0, 6);
  roll.innerHTML = `
    ${logoHTML()}
    <div class="ed-tag">EDICIÓN #${ed.number} · ${fmtDate(ed.date)}</div>
    <div class="podium">
      ${pod[2] ? `<div class="pod pod-2"><div class="pod-emo">${emojiHTML(pod[2].emojis)}</div><div class="pod-name">${esc(pod[2].name)}</div><div class="pod-block">2</div><div class="pod-prize">${second ? emojiHTML(second.emoji) + ' ' + esc(second.short) : ''}</div></div>` : ''}
      ${pod[1] ? `<div class="pod pod-1"><div class="pod-emo">${emojiHTML(pod[1].emojis)}</div><div class="pod-name">${esc(pod[1].name)}</div><div class="pod-block">1</div><div class="pod-prize">🏆 Trofeo · ⏱️ +15 min${first ? '<br>' + emojiHTML(first.emoji) + ' ' + esc(first.short) : ''}</div></div>` : ''}
      ${pod[3] ? `<div class="pod pod-3"><div class="pod-emo">${emojiHTML(pod[3].emojis)}</div><div class="pod-name">${esc(pod[3].name)}</div><div class="pod-block">3</div><div class="pod-prize">${third ? emojiHTML(third.emoji) + ' ' + esc(third.short) : ''}</div></div>` : ''}
    </div>
    ${medal.length ? `<div class="credits-medal"><div class="cm-title">MEDALLERO HISTÓRICO</div>${medal.map((r, i) => `<div class="cm-row"><span class="cm-i">${i + 1}</span><span class="cm-e">${emojiHTML(r.emojis)}</span><span class="cm-n">${esc(r.name)}</span><span>🥇${r.gold}</span><span>🥈${r.silver}</span><span>🥉${r.bronze}</span></div>`).join('')}</div>` : ''}
    <div class="credits-end">Gracias por moderar con estilo.<br>Nos vemos en la próxima edición.</div>`;
  mus(s, 0, 'credits');
  palette(s, 0, ...PAL.night, 2);
  lights(s, 0, { dim: 0, energy: 0.45, lasers: 0.5, focus: 0 }, 2);
  const kids = [...roll.children];
  s.tl.fromTo(kids, { opacity: 0, y: 60 }, { opacity: 1, y: 0, stagger: 0.7, duration: 1, ease: 'expo.out' }, 0.3);
  s.tl.fromTo(roll.querySelectorAll('.pod'), { y: 200, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.3, duration: 1, ease: 'back.out(1.6)' }, 1.8);
  act(s, 2.5, () => fx.confetti(['#ff2a6d', '#05d9e8', '#ffd319', '#ffffff'], 120));
  s.tl.fromTo(wrap.querySelector('.logo-main'), { '--shine': '-30%' }, { '--shine': '130%', duration: 2, repeat: -1, repeatDelay: 3, ease: 'power2.inOut' }, 1);
  return s;
}

export function buildScene(c: SceneCtx): Scene {
  const spec = c.spec;
  if (!spec) return c.ed ? preshowScene(c) : idleScene(c);
  switch (spec.type) {
    case 'opening': return openingScene(c);
    case 'nominees': return nomineesScene(c);
    case 'tie': return tieScene(c, spec);
    case 'reveal': return revealScene(c, spec);
    case 'choice2': return choiceScene(c);
    case 'wheel': return wheelScene(c, spec);
    case 'votes': return votesScene(c);
    case 'credits': return creditsScene(c);
  }
}
