import type { Edition, Participant, PersonSnap, SceneSpec } from './types';

// ─── Premios ──────────────────────────────────────────────────
export interface Prize { id: string; label: string; short: string; emoji: string; fx: string }

export const FIRST_WHEEL: Prize[] = [
  { id: 'pizza', label: 'Una pizza de Little Caesars', short: 'Pizza', emoji: '🍕', fx: 'pizza' },
  { id: 'cash', label: '$100 MXN', short: '$100 MXN', emoji: '💵', fx: 'cash' },
  { id: 'cine', label: '2x1 en boletos de cine', short: 'Cine 2x1', emoji: '🎬', fx: 'cine' },
  { id: 'cachibache', label: "'Cachibache' de Olguin", short: 'Cachibache', emoji: '🧸', fx: 'cachibache' },
  { id: 'cafe', label: 'Café + postre', short: 'Café + postre', emoji: '☕', fx: 'cafe' },
  { id: 'lunchbreak', label: 'Juntar lunch y break', short: 'Lunch + break', emoji: '🥪', fx: 'lunchbreak' },
];

export const SECOND_POOL: Prize[] = [
  { id: 'break', label: '15 minutos de break', short: '15 min break', emoji: '⏱️', fx: 'break' },
  { id: 'snack', label: 'Un snack extra', short: 'Snack extra', emoji: '🍫', fx: 'snack' },
  { id: 'dose', label: 'Elegir la fecha y temática del Dose', short: 'Tú armas el Dose', emoji: '🎉', fx: 'dose' },
  { id: 'silencio', label: '10 a 20 min de silencio en la oficina (tú decides cuánto al usarlo)', short: 'Silencio', emoji: '🤫', fx: 'silencio' },
];

// ─── Premios editables ─────────────────────────────────────────
// En la base: prizes/{first|second}/{id} = { label, short, emoji, order }.
// Al iniciar la ceremonia se copia a editions/{id}/prizes, así una ceremonia
// en curso y el historial no cambian aunque después se editen los premios.
export interface PrizeDef { label: string; short: string; emoji: string; order: number }
export type PrizeList = 'first' | 'second';
export interface PrizeLists { first: Prize[]; second: Prize[] }
export const DEFAULT_PRIZES: PrizeLists = { first: FIRST_WHEEL, second: SECOND_POOL };
/** Límites de la cabina (y de las reglas): una ruleta necesita al menos 2. */
export const PRIZE_LIMITS: Record<PrizeList, [number, number]> = { first: [2, 10], second: [2, 8] };
export const SHORT_MAX = 14;
export const LABEL_MAX = 80;

/** Objeto de la base → lista ordenada. */
export function listOf(obj?: Record<string, PrizeDef> | null): Prize[] {
  return Object.entries(obj || {})
    .filter(([, p]) => p && typeof p.label === 'string')
    .sort(([, a], [, b]) => (a.order ?? 0) - (b.order ?? 0))
    .map(([id, p]) => ({ id, label: p.label, short: p.short || p.label, emoji: p.emoji, fx: id }));
}
/** Lista → objeto para la base. */
export function defsOf(list: Prize[]): Record<string, PrizeDef> {
  return Object.fromEntries(list.map((p, i) => [p.id, { label: p.label, short: p.short, emoji: p.emoji, order: i }]));
}
/** Premios de una edición (su copia congelada) o, si no tiene, los originales. */
export function prizesOf(ed?: { prizes?: { first?: Record<string, PrizeDef>; second?: Record<string, PrizeDef> } }): PrizeLists {
  const first = listOf(ed?.prizes?.first), second = listOf(ed?.prizes?.second);
  return { first: first.length ? first : FIRST_WHEEL, second: second.length ? second : SECOND_POOL };
}
export const prizeById = (id?: string, ed?: Parameters<typeof prizesOf>[0]) => {
  const L = prizesOf(ed);
  return [...L.first, ...L.second].find((p) => p.id === id) ?? [...FIRST_WHEEL, ...SECOND_POOL].find((p) => p.id === id);
};
export const thirdPool = (second: Prize[], secondChoice?: string) => second.filter((p) => p.id !== secondChoice);

// ─── Participantes iniciales ───────────────────────────────────
export const SEED: Omit<Participant, 'id'>[] = [
  { name: 'El Pelafustan', emojis: '🍦', fx: 'icecream' },
  { name: 'Iguano', emojis: '🦎', fx: 'iguana' },
  { name: 'Mr. Crown', emojis: '👑', fx: 'crown' },
  { name: 'Pastiseta', emojis: '🍪🇦🇷', fx: 'argentina' },
  { name: 'Ivanobitch', emojis: '🫃', fx: 'pregnant' },
  { name: 'El Twink', emojis: '🦈', fx: 'shark' },
  { name: 'An OrfAnita', emojis: '🐰🍌', fx: 'bunny' },
  { name: 'Golden Rocha', emojis: '🧰🪙', fx: 'treasure' },
  { name: 'El Isreali', emojis: '🇮🇱✡️', fx: 'star' },
  { name: 'Lucifer', emojis: '🚬♋', fx: 'smoke' },
].map((p, i) => ({ ...p, active: true, order: i }));

// ─── Azar criptográfico (probabilidades exactamente iguales) ───
export function randInt(n: number): number {
  if (n <= 1) return 0;
  const max = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= max);
  return buf[0] % n;
}
export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const snap = (p: Participant): PersonSnap => ({ id: p.id, name: p.name, emojis: p.emojis, ...(p.fx ? { fx: p.fx } : {}) });

/**
 * Resuelve empates al azar y arma el guion de la ceremonia.
 * groups: grupos ordenados (un grupo con 2+ = empate). Los que vienen detrás
 * de un empate se recorren: [[A,B],[C]] → A/B ocupan 1ro y 2do, C queda 3ro.
 */
export function buildShow(groups: string[][], people: Record<string, PersonSnap>, rand: <T>(a: T[]) => T[] = shuffle) {
  const clean = groups.map((g) => g.filter((id) => people[id])).filter((g) => g.length);
  const ranking: { id: string; group: number }[] = [];
  clean.forEach((g, gi) => rand(g).forEach((id) => ranking.push({ id, group: gi })));
  const podiumIds = ranking.slice(0, 3);
  const podium: Edition['podium'] = {};
  podiumIds.forEach((r, i) => { podium[(i + 1) as 1 | 2 | 3] = people[r.id]; });

  const plan: SceneSpec[] = [{ type: 'opening' }, { type: 'nominees' }];
  const revealed = new Set<string>();
  const order = ([3, 2, 1] as const).filter((p) => podium[p]);
  for (const pos of order) {
    const who = podiumIds[pos - 1];
    const group = clean[who.group];
    const contenders = group.filter((id) => !revealed.has(id));
    if (contenders.length > 1) {
      plan.push({ type: 'tie', pos, candidates: contenders.map((id) => people[id]), winner: who.id });
    }
    revealed.add(who.id);
    plan.push({ type: 'reveal', pos });
    if (pos === 2) plan.push({ type: 'choice2' });
    if (pos === 3 && !podium[2]) { /* sin 2do no hay ruleta del 3ro dependiente; se gira con el pool completo */ }
    if (pos === 2 && podium[3]) plan.push({ type: 'wheel', pos: 3 });
    if (pos === 1) plan.push({ type: 'wheel', pos: 1 });
  }
  if (podium[3] && !podium[2]) {
    const i = plan.findIndex((s) => s.type === 'reveal' && s.pos === 3);
    plan.splice(i + 1, 0, { type: 'wheel', pos: 3 });
  }
  plan.push({ type: 'votes' }, { type: 'credits' });
  return { podium, plan, ranking: ranking.map((r) => r.id) };
}

// ─── Medallero ──────────────────────────────────────────────
export interface MedalRow { id: string; name: string; emojis: string; gold: number; silver: number; bronze: number }
export function medalTable(editions: Edition[], participants: Participant[]): MedalRow[] {
  const rows = new Map<string, MedalRow>();
  for (const p of participants) rows.set(p.id, { id: p.id, name: p.name, emojis: p.emojis, gold: 0, silver: 0, bronze: 0 });
  for (const e of editions) {
    if (e.status !== 'done' || !e.podium) continue;
    ([[1, 'gold'], [2, 'silver'], [3, 'bronze']] as const).forEach(([pos, k]) => {
      const p = e.podium![pos];
      if (!p) return;
      if (!rows.has(p.id)) rows.set(p.id, { id: p.id, name: p.name, emojis: p.emojis, gold: 0, silver: 0, bronze: 0 });
      rows.get(p.id)![k]++;
    });
  }
  return [...rows.values()].sort((a, b) => b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze || a.name.localeCompare(b.name));
}

export const posLabel = (p: number) => (p === 1 ? '1er lugar' : p === 2 ? '2do lugar' : '3er lugar');
export const posShort = (p: number) => (p === 1 ? '1RO' : p === 2 ? '2DO' : '3RO');

/** Texto de chat/apodo: sin saltos de línea ni espacios repetidos, recortado a `max`. */
export const cleanText = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().slice(0, max).trim();
