// ═══════════════════════════════════════════════════════════════
//  Chat en vivo: botón 💬 que abre un panel lateral. Los mensajes
//  nuevos asoman unos segundos aunque el panel esté cerrado.
//  Participantes salen con nombre y emoji; los invitados escriben
//  un apodo. El admin puede borrar mensajes o vaciar el chat.
// ═══════════════════════════════════════════════════════════════
import { backend } from './backend';
import { audio } from './lib/audio';
import { emojiHTML, esc } from './lib/emoji';
import { cleanText } from './logic';
import { store } from './store';

export interface ChatMsg { uid: string; who?: string; admin?: boolean; name: string; text: string; at: number }

export const CHAT_MAX = 280;
export const NICK_MAX = 24;
const KEEP = 120; // mensajes que se guardan (el admin borra los más viejos)
const NICK_KEY = 'modscars-nick';


export function mountChat(admin: boolean) {
  const root = document.createElement('div');
  root.className = 'chat';
  root.innerHTML = `
    <div class="chat-peeks" aria-hidden="true"></div>
    <section class="chat-panel" aria-label="Chat" hidden>
      <header class="chat-head">
        <b>Chat</b><span class="chat-count"></span>
        ${admin ? '<button type="button" class="chat-clear" title="Borrar todos los mensajes">Vaciar</button>' : ''}
        <button type="button" class="chat-x" aria-label="Cerrar chat">✕</button>
      </header>
      <div class="chat-list" role="log" aria-live="polite"></div>
      <form class="chat-form" autocomplete="off">
        <div class="chat-as"></div>
        <div class="chat-row">
          <input class="chat-in" maxlength="${CHAT_MAX}" placeholder="Escribe algo…" aria-label="Mensaje">
          <button class="chat-send" aria-label="Enviar">➤</button>
        </div>
      </form>
    </section>
    <button type="button" class="chat-fab" aria-label="Abrir chat"><span class="chat-fab-ico">💬</span><span class="chat-fab-txt">Chat</span><span class="chat-badge" hidden></span></button>`;
  document.body.appendChild(root);

  const $ = <T extends HTMLElement>(s: string) => root.querySelector(s) as T;
  const panel = $<HTMLElement>('.chat-panel'), list = $<HTMLElement>('.chat-list'), peeks = $<HTMLElement>('.chat-peeks');
  const fab = $<HTMLButtonElement>('.chat-fab'), badge = $<HTMLElement>('.chat-badge');
  const form = $<HTMLFormElement>('.chat-form'), input = $<HTMLInputElement>('.chat-in'), asEl = $<HTMLElement>('.chat-as');

  let open = false, unread = 0, msgs: (ChatMsg & { id: string })[] = [], seen = new Set<string>(), first = true, lastSent = 0;

  const isGuest = () => !store.me || store.me.as === 'guest' || !store.person(store.me.as);
  const nick = () => cleanText(localStorage.getItem(NICK_KEY) || '', NICK_MAX);

  const renderAs = () => {
    if (admin) { asEl.innerHTML = 'Escribes como <b>Cabina</b>'; return; }
    if (!isGuest()) {
      const p = store.person(store.me!.as)!;
      asEl.innerHTML = `Escribes como ${emojiHTML(p.emojis)} <b>${esc(p.name)}</b>`;
    } else if (nick()) {
      asEl.innerHTML = `Escribes como <b>${esc(nick())}</b> <i>invitado</i> · <button type="button" class="chat-nick-edit">cambiar apodo</button>`;
      asEl.querySelector('.chat-nick-edit')!.addEventListener('click', () => { localStorage.removeItem(NICK_KEY); renderAs(); });
    } else {
      asEl.innerHTML = `<label class="chat-nick-l">Tu apodo de invitado <input class="chat-nick" maxlength="${NICK_MAX}" placeholder="p. ej. Juan" required></label>`;
    }
  };

  const who = (m: ChatMsg) => {
    const p = m.who ? store.person(m.who) : undefined;
    if (p) return `<span class="m-who">${emojiHTML(p.emojis)}<b>${esc(p.name)}</b></span>`;
    if (m.admin) return `<span class="m-who m-admin"><b>🎬 Cabina</b></span>`;
    return `<span class="m-who"><b>${esc(m.name)}</b><i>invitado</i></span>`;
  };
  const time = (at: number) => new Date(at).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
  const msgHTML = (m: ChatMsg & { id: string }) =>
    `<div class="msg${m.uid === backend.uid ? ' me' : ''}" data-id="${esc(m.id)}">
      <div class="m-top">${who(m)}<span class="m-time">${time(m.at)}</span>${admin ? '<button type="button" class="m-del" title="Borrar mensaje" aria-label="Borrar mensaje">✕</button>' : ''}</div>
      <div class="m-txt">${esc(m.text)}</div></div>`;

  const renderList = () => {
    const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
    list.innerHTML = msgs.length ? msgs.map(msgHTML).join('') : '<p class="chat-empty">Nadie ha escrito todavía. ¡Rompe el hielo! 🧊</p>';
    $<HTMLElement>('.chat-count').textContent = msgs.length ? String(msgs.length) : '';
    if (nearBottom || first) list.scrollTop = list.scrollHeight;
  };

  const peek = (m: ChatMsg & { id: string }) => {
    const el = document.createElement('div');
    el.className = 'chat-peek';
    el.innerHTML = `${who(m)}<span class="m-txt">${esc(m.text)}</span>`;
    peeks.appendChild(el);
    while (peeks.children.length > 3) peeks.firstElementChild!.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 5000);
  };

  const setOpen = (v: boolean) => {
    open = v;
    panel.hidden = !v;
    root.classList.toggle('open', v);
    fab.setAttribute('aria-label', v ? 'Cerrar chat' : 'Abrir chat');
    if (v) {
      unread = 0; badge.hidden = true; peeks.innerHTML = '';
      renderAs(); renderList();
      list.scrollTop = list.scrollHeight;
      (asEl.querySelector('.chat-nick') as HTMLInputElement | null ?? input).focus();
    }
  };
  fab.addEventListener('click', () => { audio.play('select'); setOpen(!open); });
  $<HTMLButtonElement>('.chat-x').addEventListener('click', () => setOpen(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) setOpen(false); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nickIn = asEl.querySelector('.chat-nick') as HTMLInputElement | null;
    if (nickIn) {
      const n = cleanText(nickIn.value, NICK_MAX);
      if (!n) { nickIn.focus(); return; }
      localStorage.setItem(NICK_KEY, n); renderAs();
    }
    const text = cleanText(input.value, CHAT_MAX);
    if (!text) { input.focus(); return; }
    if (Date.now() - lastSent < 1200) { root.classList.remove('slow'); void root.offsetWidth; root.classList.add('slow'); return; }
    lastSent = Date.now();
    const guest = isGuest(), cabina = admin && backend.isAdmin();
    if (!cabina && guest && !nick()) { renderAs(); return; }
    const msg: ChatMsg = {
      uid: backend.uid,
      name: cabina ? 'Cabina' : guest ? nick() : store.person(store.me!.as)!.name,
      text, at: backend.now(),
      ...(cabina ? { admin: true } : !guest ? { who: store.me!.as } : {}),
    };
    input.value = '';
    try { await backend.push('chat', msg); } catch { input.value = text; }
    input.focus();
  });

  list.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('.m-del');
    if (!b) return;
    const id = (b.closest('.msg') as HTMLElement).dataset.id!;
    backend.remove(`chat/${id}`);
  });
  root.querySelector('.chat-clear')?.addEventListener('click', () => {
    if (confirm('¿Borrar todos los mensajes del chat?')) backend.remove('chat');
  });

  backend.on('chat', (v) => {
    const all = Object.entries((v || {}) as Record<string, ChatMsg>)
      .filter(([, m]) => m && typeof m.text === 'string' && typeof m.at === 'number')
      .map(([id, m]) => ({ ...m, id }))
      .sort((a, b) => a.at - b.at);
    msgs = all.slice(-KEEP);
    const fresh = msgs.filter((m) => !seen.has(m.id));
    fresh.forEach((m) => seen.add(m.id));
    if (!first) {
      const others = fresh.filter((m) => m.uid !== backend.uid);
      if (others.length && !open) {
        unread += others.length;
        badge.textContent = unread > 9 ? '9+' : String(unread);
        badge.hidden = false;
        others.slice(-3).forEach(peek);
      }
      if (others.length) audio.play('pop', { pitch: 900 });
    }
    renderList();
    first = false;
    // el admin mantiene el chat corto
    if (admin && backend.isAdmin() && all.length > KEEP + 20) {
      const upd: Record<string, null> = {};
      all.slice(0, all.length - KEEP).forEach((m) => { upd[m.id] = null; });
      backend.update('chat', upd);
    }
  });
  store.sub(() => { if (open) renderAs(); });
}
