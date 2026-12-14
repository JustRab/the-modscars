import { backend } from './backend';
import { audio } from './lib/audio';
import { buildShow, defsOf, DEFAULT_PRIZES, snap } from './logic';
import { buildScene, durationOf } from './scenes';
import { gsap, type Scene, type Track } from './scenes/common';
import { store } from './store';
import type { Edition, SceneSpec, ShowState } from './types';

let current: { key: string; scene: Scene; root: HTMLElement; local0: number; timed: boolean } | null = null;
let host: HTMLElement;
let isAdminView = false;

const specOf = (show: ShowState | null, ed?: Edition): SceneSpec | null =>
  show && ed && show.index >= 0 ? ed.plan?.[show.index] ?? null : null;

export function elapsedOf(show: ShowState) {
  return Math.max(0, (show.paused ? show.pausedElapsed : backend.now() - show.startedAt) / 1000);
}

function keyOf(): string | null {
  const show = store.show;
  if (!store.ready.show || !store.ready.editions) return null;
  if (!show?.editionId) return 'idle';
  const ed = store.edition();
  if (!ed) return 'idle';
  if (show.index < 0) return `pre|${ed.id}`;
  const spec = specOf(show, ed);
  if (!spec) return 'idle';
  const who = `${store.me?.as ?? '-'}|${isAdminView ? 'A' : ''}`;
  return `${ed.id}|${show.index}|${show.step}|${show.rev}|${who}`;
}

function sync() {
  const key = keyOf();
  if (key === null) return;
  if (!current || current.key !== key) rebuild(key);
  else current.scene.refresh?.();
  align();
}

function rebuild(key: string) {
  if (current) {
    const old = current;
    old.scene.tl.kill();
    old.scene.dispose?.();
    gsap.to(old.root, { opacity: 0, duration: 0.35, onComplete: () => old.root.remove() });
  }
  const root = document.createElement('div');
  root.className = 'scene';
  host.appendChild(root);
  const ed = store.edition();
  const show = store.show;
  const spec = specOf(show, ed);
  const scene = buildScene({
    root, ed: show?.editionId ? ed : undefined, spec, step: show?.step ?? 0,
    me: store.me, isAdmin: isAdminView, uid: backend.uid,
  });
  const timed = !!spec;
  current = { key, scene, root, local0: performance.now(), timed };
  const t = timed && show ? elapsedOf(show) : 0;
  // Al beat: si la escena arranca su propia música (un recorte sincronizado o
  // un cambio de pista), sus animaciones se acomodan a los tiempos de la canción.
  const cue0 = scene.music.find(([mt]) => mt === 0);
  const grid = cue0 ? audio.gridOf(cue0[1]) : null;
  if (cue0 && grid && !scene.noSnap && (audio.synced(cue0[1]) || audio.current !== cue0[1])) quantize(scene.tl, grid);
  // música que debería estar sonando en este punto
  const m = cueAt(scene, t);
  if (m) audio.music(m[1], Math.max(0, t - m[0]), audio.synced(m[1]));
  scene.tl.seek(t, true);
  if (!(show?.paused && timed)) scene.tl.play();
}

/**
 * Acomoda la escena al beat: las animaciones se agrupan en "golpes" (las que
 * empiezan a menos de 0.25 s una de otra) y cada golpe se mueve entero al medio
 * beat más cercano (máx. ±0.12 s), así las secuencias rápidas no se aplastan.
 */
function quantize(tl: gsap.core.Timeline, { per, beat0 }: { per: number; beat0: number }) {
  const half = per / 2;
  const kids = tl.getChildren(false, true, true).map((c) => ({ c, st: c.startTime() })).sort((a, b) => a.st - b.st);
  let prev = -Infinity, delta = 0;
  for (const { c, st } of kids) {
    if (st - prev >= 0.25) {
      const q = beat0 + Math.round((st - beat0) / half) * half;
      delta = st < 0.05 || q < 0.05 ? 0 : q - st;
    }
    prev = st;
    if (Math.abs(delta) > 0.002) c.startTime(st + delta);
  }
}

function cueAt(scene: { music: [number, Track][] }, t: number) {
  return [...scene.music].reverse().find(([mt]) => mt <= t + 0.01);
}

function align() {
  if (!current || !current.timed || !store.show) return;
  const show = store.show, tl = current.scene.tl;
  const want = elapsedOf(show);
  // la música sigue a la escena aunque un salto de tiempo se brinque su cue;
  // los recortes de la canción se callan en pausa y al reanudar vuelven a
  // entrar en el punto exacto
  const m = cueAt(current.scene, want);
  if (m) audio.music(show.paused && audio.synced(m[1]) ? null : m[1], Math.max(0, want - m[0]));
  if (show.paused) { tl.pause(); if (Math.abs(tl.time() - want) > 0.05) tl.seek(want, true); return; }
  if (tl.paused()) tl.play();
  if (Math.abs(tl.time() - want) > 0.35 && want < tl.duration() + 1) tl.seek(want, true);
}

export function mountStage(el: HTMLElement, admin: boolean) {
  host = el;
  isAdminView = admin;
  store.sub(sync);
  setInterval(align, 500);
  sync();
}
export function setStageAdmin(admin: boolean) { isAdminView = admin; sync(); }

// ════════════════════════════════════════════════════════════════
//  DIRECTOR (sólo corre en el navegador del admin): avanza escenas,
//  reacciona a elecciones/giros y limpia reacciones viejas.
// ════════════════════════════════════════════════════════════════
let directorOn = false;
export function startDirector() {
  if (directorOn) return;
  directorOn = true;
  let lastClean = 0;
  let rx: Record<string, { at: number }> = {};
  backend.on('reactions', (v) => { rx = v || {}; });
  setInterval(async () => {
    if (!backend.isAdmin()) return;
    const show = store.show, ed = store.edition();
    if (Date.now() - lastClean > 15000) {
      lastClean = Date.now();
      const cutoff = backend.now() - 30000;
      const upd: Record<string, null> = {};
      for (const [k, v] of Object.entries(rx)) if ((v?.at ?? 0) < cutoff) upd[k] = null;
      if (Object.keys(upd).length) backend.update('reactions', upd);
    }
    if (!show?.editionId || !ed || show.index < 0 || show.paused) return;
    const spec = specOf(show, ed);
    if (!spec) return;
    if (spec.type === 'credits' && ed.status !== 'done') backend.set(`editions/${ed.id}/status`, 'done');
    if (show.step === 0 && resolved(spec, ed)) {
      await backend.txn('show', (cur) => (cur && cur.index === show.index && cur.step === 0 ? { ...cur, step: 1, startedAt: backend.now(), rev: (cur.rev ?? 0) + 1 } : undefined));
      return;
    }
    const d = durationOf(spec, show.step, ed);
    if (d != null && elapsedOf(show) >= d) await go(show.index + 1, show.index);
  }, 250);
}

function resolved(spec: SceneSpec, ed: Edition) {
  if (spec.type === 'choice2') return !!ed.secondChoice;
  if (spec.type === 'wheel') return !!(spec.pos === 1 ? ed.firstPrize : ed.thirdPrize);
  return false;
}

// ─── Controles del admin ───
export async function go(index: number, expectFrom?: number) {
  const ed = store.edition();
  if (!ed?.plan) return;
  const i = Math.max(-1, Math.min(index, ed.plan.length - 1));
  const spec = i >= 0 ? ed.plan[i] : null;
  const step = spec && resolved(spec, ed) ? 1 : 0;
  await backend.txn('show', (cur) => {
    if (!cur) return undefined;
    if (expectFrom !== undefined && cur.index !== expectFrom) return undefined;
    if (cur.index === i && expectFrom !== undefined) return undefined;
    return { ...cur, index: i, step, startedAt: backend.now(), paused: false, pausedElapsed: 0, rev: (cur.rev ?? 0) + 1 };
  });
}
export const next = () => store.show && go(store.show.index + 1);
export const prev = () => store.show && go(store.show.index - 1);
export async function repeat() {
  await backend.txn('show', (cur) => cur && { ...cur, startedAt: backend.now(), paused: false, pausedElapsed: 0, rev: (cur.rev ?? 0) + 1 });
}
export async function pause() {
  const s = store.show; if (!s || s.paused) return;
  await backend.update('show', { paused: true, pausedElapsed: backend.now() - s.startedAt });
}
export async function resume() {
  const s = store.show; if (!s || !s.paused) return;
  await backend.update('show', { paused: false, startedAt: backend.now() - s.pausedElapsed });
}

export async function openPreshow(edId: string) {
  await backend.set(`editions/${edId}/status`, 'live');
  await backend.set('show', { editionId: edId, index: -1, step: 0, startedAt: backend.now(), paused: false, pausedElapsed: 0, rev: 0 });
}

/** Resuelve empates al azar AHORA (nadie lo sabe antes) e inicia la ceremonia. */
export async function startCeremony() {
  const ed = store.edition();
  if (!ed) return;
  const people = Object.fromEntries(store.participants.map((p) => [p.id, snap(p)]));
  const nominees = store.active().map(snap);
  const { podium, plan } = buildShow(ed.groups ?? [], people);
  // los premios se congelan aquí: editarlos después no cambia esta ceremonia
  const pz = store.prizes ?? DEFAULT_PRIZES;
  await backend.update(`editions/${ed.id}`, {
    nominees, podium, plan, status: 'live', secondChoice: null, thirdPrize: null, firstPrize: null,
    prizes: { first: defsOf(pz.first), second: defsOf(pz.second) },
  });
  await backend.set('show', { editionId: ed.id, index: 0, step: 0, startedAt: backend.now() + 300, paused: false, pausedElapsed: 0, rev: (store.show?.rev ?? 0) + 1 });
}

export async function endShow() { await backend.set('show', null); }
