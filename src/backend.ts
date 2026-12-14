import { firebaseConfig, isLocalMode, ADMIN_EMAIL, LOCAL_ADMIN_PASSWORD } from './config';
import type { Presence } from './types';

type Cb = (val: any) => void;

export interface Backend {
  mode: 'local' | 'firebase';
  uid: string;
  init(): Promise<void>;
  on(path: string, cb: Cb): () => void;
  onAdded(path: string, since: number, cb: Cb): () => void;
  set(path: string, val: unknown): Promise<void>;
  update(path: string, val: Record<string, unknown>): Promise<void>;
  push(path: string, val: unknown): Promise<string>;
  remove(path: string): Promise<void>;
  /** Escribe sólo si el lugar está vacío. true = lo escribimos nosotros. */
  claim(path: string, val: unknown): Promise<boolean>;
  /** Transacción: fn recibe el valor actual y devuelve el nuevo (undefined = cancelar). */
  txn(path: string, fn: (cur: any) => any): Promise<boolean>;
  /** Hora del servidor (ms) corregida. */
  now(): number;
  setPresence(p: Presence | null): void;
  onPresence(cb: (list: (Presence & { uid: string })[]) => void): () => void;
  loginAdmin(password: string): Promise<boolean>;
  logoutAdmin(): Promise<void>;
  isAdmin(): boolean;
  onAuthChange(cb: () => void): void;
}

const split = (p: string) => p.split('/').filter(Boolean);
const clone = <T,>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
export const newId = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

// ════════════════════════════════════════════════════════════════
//  MODO LOCAL: localStorage + BroadcastChannel (pestañas del mismo navegador)
// ════════════════════════════════════════════════════════════════
class LocalBackend implements Backend {
  mode = 'local' as const;
  uid = '';
  private key = 'modscars-db';
  private chan = new BroadcastChannel('modscars');
  private subs = new Set<() => void>();
  private admin = false;
  private authCbs: (() => void)[] = [];
  private presenceTimer = 0;

  async init() {
    this.uid = sessionStorage.getItem('modscars-uid') || 'u' + newId();
    sessionStorage.setItem('modscars-uid', this.uid);
    this.admin = sessionStorage.getItem('modscars-admin') === '1';
    this.chan.onmessage = () => this.fire();
    window.addEventListener('storage', (e) => e.key === this.key && this.fire());
  }
  private read(): any {
    try { return JSON.parse(localStorage.getItem(this.key) || '{}'); } catch { return {}; }
  }
  private write(root: any) {
    localStorage.setItem(this.key, JSON.stringify(root));
    this.chan.postMessage(1);
    queueMicrotask(() => this.fire());
  }
  private fire() { this.subs.forEach((f) => f()); }
  private get(root: any, path: string) {
    let n = root;
    for (const k of split(path)) { if (n == null) return null; n = n[k]; }
    return n ?? null;
  }
  private put(root: any, path: string, val: unknown) {
    const ks = split(path);
    let n = root;
    for (let i = 0; i < ks.length - 1; i++) { n[ks[i]] ??= {}; n = n[ks[i]]; }
    if (val === null || val === undefined) delete n[ks[ks.length - 1]];
    else n[ks[ks.length - 1]] = clone(val);
  }
  on(path: string, cb: Cb) {
    let last = '\u0000';
    const f = () => {
      const v = this.get(this.read(), path);
      const s = JSON.stringify(v);
      if (s !== last) { last = s; cb(clone(v)); }
    };
    this.subs.add(f); f();
    return () => this.subs.delete(f);
  }
  onAdded(path: string, since: number, cb: Cb) {
    const seen = new Set<string>();
    const f = () => {
      const v = this.get(this.read(), path) || {};
      for (const k of Object.keys(v)) {
        if (seen.has(k)) continue;
        seen.add(k);
        if ((v[k]?.at ?? 0) >= since) cb(v[k]);
      }
    };
    this.subs.add(f); f();
    return () => this.subs.delete(f);
  }
  async set(path: string, val: unknown) { const r = this.read(); this.put(r, path, val); this.write(r); }
  async update(path: string, val: Record<string, unknown>) {
    const r = this.read();
    for (const [k, v] of Object.entries(val)) this.put(r, `${path}/${k}`, v);
    this.write(r);
  }
  async push(path: string, val: unknown) { const id = newId(); await this.set(`${path}/${id}`, val); return id; }
  async remove(path: string) { await this.set(path, null); }
  async claim(path: string, val: unknown) {
    const r = this.read();
    if (this.get(r, path) != null) return false;
    this.put(r, path, val); this.write(r); return true;
  }
  async txn(path: string, fn: (cur: any) => any) {
    const r = this.read();
    const next = fn(clone(this.get(r, path)));
    if (next === undefined) return false;
    this.put(r, path, next); this.write(r); return true;
  }
  now() { return Date.now(); }
  setPresence(p: Presence | null) {
    clearInterval(this.presenceTimer);
    const path = `presence/${this.uid}`;
    if (!p) { this.remove(path); return; }
    const beat = () => this.set(path, { ...p, at: Date.now() });
    beat();
    this.presenceTimer = window.setInterval(beat, 5000);
    window.addEventListener('pagehide', () => {
      const r = this.read(); this.put(r, path, null); localStorage.setItem(this.key, JSON.stringify(r)); this.chan.postMessage(1);
    });
  }
  onPresence(cb: (l: (Presence & { uid: string })[]) => void) {
    const emit = (v: any) => {
      const now = Date.now();
      cb(Object.entries(v || {}).map(([uid, p]: any) => ({ uid, ...p })).filter((p) => now - p.at < 15000));
    };
    let cur: any = null;
    const off = this.on('presence', (v) => { cur = v; emit(v); });
    const t = window.setInterval(() => emit(cur), 5000);
    return () => { off(); clearInterval(t); };
  }
  async loginAdmin(pw: string) {
    this.admin = pw === LOCAL_ADMIN_PASSWORD;
    if (this.admin) sessionStorage.setItem('modscars-admin', '1');
    this.authCbs.forEach((f) => f());
    return this.admin;
  }
  async logoutAdmin() { this.admin = false; sessionStorage.removeItem('modscars-admin'); this.authCbs.forEach((f) => f()); }
  isAdmin() { return this.admin; }
  onAuthChange(cb: () => void) { this.authCbs.push(cb); }
}

// ════════════════════════════════════════════════════════════════
//  FIREBASE: Realtime Database + Auth (anónima para el público, email para admin)
// ════════════════════════════════════════════════════════════════
class FirebaseBackend implements Backend {
  mode = 'firebase' as const;
  uid = '';
  private db: any;
  private auth: any;
  private m: any; // módulo database
  private a: any; // módulo auth
  private offset = 0;
  private admin = false;
  private authCbs: (() => void)[] = [];
  private presence: Presence | null = null;
  private presenceRef: any = null;
  private connOff: (() => void) | null = null;

  async init() {
    const [{ initializeApp }, m, a] = await Promise.all([
      import('firebase/app'), import('firebase/database'), import('firebase/auth'),
    ]);
    this.m = m; this.a = a;
    const app = initializeApp(firebaseConfig);
    this.db = m.getDatabase(app);
    this.auth = a.getAuth(app);
    // Sólo para pruebas locales con el emulador de Firebase (VITE_FIREBASE_EMULATOR=1 npm run build)
    if (import.meta.env.VITE_FIREBASE_EMULATOR) {
      m.connectDatabaseEmulator(this.db, '127.0.0.1', 9000);
      a.connectAuthEmulator(this.auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    }
    m.onValue(m.ref(this.db, '.info/serverTimeOffset'), (s: any) => { this.offset = s.val() || 0; });
    await new Promise<void>((resolve) => {
      a.onAuthStateChanged(this.auth, async (user: any) => {
        if (!user) { await a.signInAnonymously(this.auth); return; }
        this.uid = user.uid;
        this.admin = user.email === ADMIN_EMAIL;
        if (this.presence) this.setPresence(this.presence);
        this.authCbs.forEach((f) => f());
        resolve();
      });
    });
  }
  private r(p: string) { return this.m.ref(this.db, p); }
  on(path: string, cb: Cb) { return this.m.onValue(this.r(path), (s: any) => cb(s.val())); }
  onAdded(path: string, since: number, cb: Cb) {
    const q = this.m.query(this.r(path), this.m.orderByChild('at'), this.m.startAt(since));
    return this.m.onChildAdded(q, (s: any) => cb(s.val()));
  }
  async set(path: string, val: unknown) { await this.m.set(this.r(path), val ?? null); }
  async update(path: string, val: Record<string, unknown>) { await this.m.update(this.r(path), val); }
  async push(path: string, val: unknown) { const ref = this.m.push(this.r(path)); await this.m.set(ref, val); return ref.key as string; }
  async remove(path: string) { await this.m.remove(this.r(path)); }
  async claim(path: string, val: unknown) {
    const res = await this.m.runTransaction(this.r(path), (cur: unknown) => (cur == null ? val : undefined));
    return res.committed;
  }
  async txn(path: string, fn: (cur: any) => any) {
    const res = await this.m.runTransaction(this.r(path), (cur: any) => fn(cur));
    return res.committed;
  }
  now() { return Date.now() + this.offset; }
  setPresence(p: Presence | null) {
    this.connOff?.(); this.connOff = null;
    if (this.presenceRef) { this.m.onDisconnect(this.presenceRef).cancel(); this.m.remove(this.presenceRef); this.presenceRef = null; }
    this.presence = p;
    if (!p || !this.uid) return;
    this.presenceRef = this.r(`presence/${this.uid}`);
    const conn = this.r('.info/connected');
    this.connOff = this.m.onValue(conn, (s: any) => {
      if (!s.val() || !this.presenceRef) return;
      this.m.onDisconnect(this.presenceRef).remove();
      this.m.set(this.presenceRef, { ...p, at: this.now() });
    });
  }
  onPresence(cb: (l: (Presence & { uid: string })[]) => void) {
    return this.on('presence', (v) => cb(Object.entries(v || {}).map(([uid, p]: any) => ({ uid, ...p }))));
  }
  async loginAdmin(pw: string) {
    try { await this.a.signInWithEmailAndPassword(this.auth, ADMIN_EMAIL, pw); return true; }
    catch { return false; }
  }
  async logoutAdmin() { await this.a.signOut(this.auth); }
  isAdmin() { return this.admin; }
  onAuthChange(cb: () => void) { this.authCbs.push(cb); }
}

export const backend: Backend = isLocalMode ? new LocalBackend() : new FirebaseBackend();
