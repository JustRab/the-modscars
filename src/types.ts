import type { PrizeDef } from './logic';
export interface Participant {
  id: string;
  name: string;
  /** Uno o más emojis, p. ej. "🍪🇦🇷" */
  emojis: string;
  active: boolean;
  order: number;
  /** Preset de efecto de entrada (ver fx/presets). Vacío = genérico. */
  fx?: string;
}

export interface PersonSnap {
  id: string;
  name: string;
  emojis: string;
  fx?: string;
}

export type SceneSpec =
  | { type: 'opening' }
  | { type: 'nominees' }
  | { type: 'tie'; pos: 1 | 2 | 3; candidates: PersonSnap[]; winner: string }
  | { type: 'reveal'; pos: 1 | 2 | 3 }
  | { type: 'choice2' }
  | { type: 'wheel'; pos: 1 | 3 }
  | { type: 'votes' }
  | { type: 'credits' };

export interface PrizePick {
  prize: string;
  by: string; // uid o 'admin'
  at: number;
}

export interface Edition {
  id: string;
  number: number;
  date: string; // YYYY-MM-DD
  /** Grupos ordenados: [[a],[b,c],[d]] → a 1ro; b y c empatados; d después. */
  groups: string[][];
  status: 'draft' | 'live' | 'done';
  createdAt: number;
  /** Se llena al iniciar el show (aquí se resuelven los empates al azar). */
  nominees?: PersonSnap[];
  podium?: { 1?: PersonSnap; 2?: PersonSnap; 3?: PersonSnap };
  plan?: SceneSpec[];
  secondChoice?: PrizePick;
  thirdPrize?: PrizePick;
  firstPrize?: PrizePick;
  /** Copia de los premios al iniciar la ceremonia. */
  prizes?: { first?: Record<string, PrizeDef>; second?: Record<string, PrizeDef> };
}

export interface ShowState {
  editionId: string | null;
  /** -1 = pre-show; 0..n = índice en edition.plan */
  index: number;
  /** 0 = esperando (escena interactiva) / 1 = resuelta. */
  step: number;
  startedAt: number;
  paused: boolean;
  pausedElapsed: number;
  /** Se incrementa para forzar "repetir escena". */
  rev: number;
}

export interface Presence {
  as: string; // participantId | 'guest' | 'admin'
  at: number;
}

export interface Identity {
  as: string; // participantId | 'guest'
}
