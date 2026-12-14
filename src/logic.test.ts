import { describe, expect, it } from 'vitest';
import { buildShow, cleanText, thirdPool, randInt, FIRST_WHEEL, SECOND_POOL, listOf, defsOf, prizesOf, prizeById } from './logic';
import type { PersonSnap } from './types';

const people: Record<string, PersonSnap> = Object.fromEntries(
  'abcdefg'.split('').map((id) => [id, { id, name: id.toUpperCase(), emojis: '⭐' }]),
);
const identity = <T,>(a: T[]) => [...a];
const reversed = <T,>(a: T[]) => [...a].reverse();
const types = (plan: any[]) => plan.map((s) => (s.type === 'reveal' || s.type === 'tie' || s.type === 'wheel' ? `${s.type}${s.pos}` : s.type));

describe('buildShow', () => {
  it('sin empates', () => {
    const r = buildShow([['a'], ['b'], ['c'], ['d']], people, identity);
    expect(r.podium![1]!.id).toBe('a');
    expect(r.podium![3]!.id).toBe('c');
    expect(types(r.plan)).toEqual(['opening', 'nominees', 'reveal3', 'reveal2', 'choice2', 'wheel3', 'reveal1', 'wheel1', 'votes', 'credits']);
  });

  it('empate de 2 en 1ro: el siguiente baja a 3ro', () => {
    const r = buildShow([['a', 'b'], ['c']], people, reversed);
    expect(r.podium![1]!.id).toBe('b');
    expect(r.podium![2]!.id).toBe('a');
    expect(r.podium![3]!.id).toBe('c');
    expect(types(r.plan)).toEqual(['opening', 'nominees', 'reveal3', 'tie2', 'reveal2', 'choice2', 'wheel3', 'reveal1', 'wheel1', 'votes', 'credits']);
    const tie: any = r.plan.find((s) => s.type === 'tie');
    expect(tie.winner).toBe('a');
    expect(tie.candidates.map((c: any) => c.id)).toEqual(['a', 'b']);
  });

  it('empate de 3 en 1ro: dos desempates', () => {
    const r = buildShow([['a', 'b', 'c'], ['d']], people, identity);
    expect(types(r.plan)).toEqual(['opening', 'nominees', 'tie3', 'reveal3', 'tie2', 'reveal2', 'choice2', 'wheel3', 'reveal1', 'wheel1', 'votes', 'credits']);
    const ties: any[] = r.plan.filter((s) => s.type === 'tie');
    expect(ties[0].candidates).toHaveLength(3);
    expect(ties[0].winner).toBe('c');
    expect(ties[1].candidates.map((c: any) => c.id)).toEqual(['a', 'b']);
  });

  it('4 empatados en 3ro: sólo uno se lleva el puesto', () => {
    const r = buildShow([['a'], ['b'], ['c', 'd', 'e', 'f']], people, identity);
    const tie: any = r.plan.find((s) => s.type === 'tie');
    expect(tie.pos).toBe(3);
    expect(tie.candidates).toHaveLength(4);
    expect(r.podium![3]!.id).toBe('c');
  });

  it('menos de 3 participantes', () => {
    const r = buildShow([['a']], people, identity);
    expect(types(r.plan)).toEqual(['opening', 'nominees', 'reveal1', 'wheel1', 'votes', 'credits']);
  });

  it('ignora ids borrados', () => {
    const r = buildShow([['zz'], ['a'], ['b']], people, identity);
    expect(r.podium![1]!.id).toBe('a');
  });
});

describe('premios', () => {
  it('el 3ro no puede sacar lo que eligió el 2do', () => {
    expect(thirdPool(SECOND_POOL, 'snack').map((p) => p.id)).toEqual(['break', 'dose', 'silencio']);
  });
  it('ruleta del 1ro: 6 premios con probabilidad uniforme', () => {
    const n = FIRST_WHEEL.length;
    const counts = new Array(n).fill(0);
    for (let i = 0; i < 60000; i++) counts[randInt(n)]++;
    for (const c of counts) expect(Math.abs(c - 10000)).toBeLessThan(600);
  });
});

describe('cleanText (chat)', () => {
  it('junta espacios y saltos de línea y quita los de las orillas', () => {
    expect(cleanText('  hola\n\n   equipo\t ', 280)).toBe('hola equipo');
  });
  it('recorta al máximo sin dejar espacio al final', () => {
    expect(cleanText('Juanito el del café', 11)).toBe('Juanito el');
    expect(cleanText('x'.repeat(500), 280)).toHaveLength(280);
  });
  it('un mensaje de puros espacios queda vacío (no se envía)', () => {
    expect(cleanText('   \n  ', 280)).toBe('');
  });
});

describe('premios editables', () => {
  const custom = { first: defsOf([{ id: 'tacos', label: 'Orden de tacos', short: 'Tacos', emoji: '🌮', fx: 'tacos' }, ...FIRST_WHEEL.slice(0, 2)]), second: defsOf(SECOND_POOL.slice(1)) };
  it('guardar y leer conserva el orden y los datos', () => {
    expect(listOf(defsOf(FIRST_WHEEL)).map((p) => p.id)).toEqual(FIRST_WHEEL.map((p) => p.id));
    expect(listOf(custom.first)[0]).toMatchObject({ id: 'tacos', label: 'Orden de tacos', short: 'Tacos', emoji: '🌮' });
  });
  it('una edición usa su copia congelada; sin copia, los originales', () => {
    expect(prizesOf({ prizes: custom }).first.map((p) => p.id)).toEqual(['tacos', 'pizza', 'cash']);
    expect(prizesOf({}).first).toEqual(FIRST_WHEEL);
    expect(prizesOf({ prizes: { first: {} } }).second).toEqual(SECOND_POOL);
  });
  it('el historial encuentra premios nuevos y viejos', () => {
    expect(prizeById('tacos', { prizes: custom })?.label).toBe('Orden de tacos');
    expect(prizeById('cine', {})?.short).toBe('Cine 2x1');
    expect(prizeById('break', { prizes: custom })?.short).toBe('15 min break'); // borrado después: sigue saliendo
  });
  it('el 3ro nunca saca lo que eligió el 2do, con premios propios', () => {
    const second = prizesOf({ prizes: custom }).second;
    expect(thirdPool(second, 'dose').map((p) => p.id)).toEqual(['snack', 'silencio']);
  });
});
