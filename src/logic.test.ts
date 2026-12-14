import { describe, expect, it } from 'vitest';
import { buildShow, cleanText, thirdPool, randInt, FIRST_WHEEL } from './logic';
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
    expect(thirdPool('snack').map((p) => p.id)).toEqual(['break', 'dose', 'silencio']);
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
