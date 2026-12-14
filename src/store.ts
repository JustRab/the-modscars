import { backend } from './backend';
import { listOf, type PrizeLists } from './logic';
import type { Edition, Identity, Participant, Presence, ShowState } from './types';

type Listener = () => void;

export const store = {
  participants: [] as Participant[],
  editions: [] as Edition[],
  show: null as ShowState | null,
  presence: [] as (Presence & { uid: string })[],
  votes: {} as Record<string, string>,
  /** Premios vigentes (los que usará la próxima ceremonia); null = aún no se cargan en la base. */
  prizes: null as PrizeLists | null,
  me: null as Identity | null,
  ready: { participants: false, editions: false, show: false, prizes: false },
  listeners: new Set<Listener>(),

  edition(id?: string | null): Edition | undefined {
    return this.editions.find((e) => e.id === (id ?? this.show?.editionId));
  },
  person(id: string) { return this.participants.find((p) => p.id === id); },
  active() { return this.participants.filter((p) => p.active).sort((a, b) => a.order - b.order); },
  sub(f: Listener) { this.listeners.add(f); return () => this.listeners.delete(f); },
  emit() { this.listeners.forEach((f) => f()); },
};

let votesOff: (() => void) | null = null;
let votesFor: string | null = null;

export function connectStore() {
  backend.on('participants', (v) => {
    store.participants = Object.entries(v || {}).map(([id, p]: any) => ({ ...p, id })).sort((a, b) => a.order - b.order);
    store.ready.participants = true; store.emit();
  });
  backend.on('editions', (v) => {
    store.editions = Object.entries(v || {}).map(([id, e]: any) => ({ groups: [], ...e, id })).sort((a, b) => a.number - b.number);
    store.ready.editions = true; store.emit();
  });
  backend.on('prizes', (v) => {
    store.prizes = v ? { first: listOf(v.first), second: listOf(v.second) } : null;
    store.ready.prizes = true; store.emit();
  });
  backend.on('show', (v) => {
    store.show = v ? { rev: 0, ...v } : null;
    store.ready.show = true;
    const ed = store.show?.editionId ?? null;
    if (ed !== votesFor) {
      votesOff?.(); votesFor = ed; store.votes = {};
      if (ed) votesOff = backend.on(`votes/${ed}`, (vv) => { store.votes = vv || {}; store.emit(); });
    }
    store.emit();
  });
  backend.onPresence((l) => { store.presence = l; store.emit(); });
  try { store.me = JSON.parse(localStorage.getItem('modscars-me') || 'null'); } catch { store.me = null; }
}

export function setMe(me: Identity | null) {
  store.me = me;
  if (me) localStorage.setItem('modscars-me', JSON.stringify(me)); else localStorage.removeItem('modscars-me');
  store.emit();
}
