import { backend } from './backend';
import { audio } from './lib/audio';
import { emojiHTML, esc } from './lib/emoji';
import { fx } from './lib/particles';
import { gsap } from './scenes/common';
import { setMe, store } from './store';

const REACTIONS = ['👏', '😂', '🔥', '😱', '😭', '🫡', '❤️', '💀', '🤡', '🐐'];

// ─── Pantalla de entrada: "¿Quién eres?" ───
export function showGate(onDone: () => void) {
  const gate = document.createElement('div');
  gate.className = 'gate';
  document.body.appendChild(gate);
  const render = () => {
    const people = store.active();
    gate.innerHTML = `
      <div class="gate-inner">
        <div class="logo"><span class="logo-the">THE</span><span class="logo-main">MODSCARS</span></div>
        <div class="gate-q">Alfombra roja · ¿Quién eres?</div>
        <div class="gate-grid">
          ${people.map((p) => `<button class="gate-p" data-id="${p.id}"><span class="gp-emo">${emojiHTML(p.emojis)}</span><span class="gp-name">${esc(p.name)}</span></button>`).join('')}
        </div>
        <button class="gate-guest" data-id="guest">🎟️ Soy invitado</button>
        <div class="gate-note">🔊 Sube el volumen: la ceremonia tiene música y efectos.</div>
      </div>`;
    gate.querySelectorAll<HTMLButtonElement>('button[data-id]').forEach((b) => b.addEventListener('click', async () => {
      await audio.unlock();
      audio.play('select');
      setMe({ as: b.dataset.id! });
      backend.setPresence({ as: b.dataset.id!, at: backend.now() });
      gsap.to(gate, { opacity: 0, scale: 1.08, filter: 'blur(10px)', duration: 0.6, ease: 'power2.in', onComplete: () => { gate.remove(); off(); onDone(); } });
    }));
    gsap.fromTo(gate.querySelectorAll('.gate-p, .gate-guest'), { opacity: 0, y: 30 }, { opacity: 1, y: 0, stagger: 0.04, duration: 0.5, ease: 'expo.out' });
  };
  let count = -1;
  const off = store.sub(() => { if (store.active().length !== count) { count = store.active().length; render(); } });
  count = store.active().length; render();
}

/** Para quien ya eligió identidad: un clic para desbloquear el audio. */
export function showResume(onDone: () => void) {
  const me = store.me!;
  const p = store.person(me.as);
  const gate = document.createElement('div');
  gate.className = 'gate';
  gate.innerHTML = `<div class="gate-inner">
      <div class="logo"><span class="logo-the">THE</span><span class="logo-main">MODSCARS</span></div>
      <div class="gate-q">Bienvenido de vuelta${p ? ', ' + esc(p.name) : ''}</div>
      <button class="gate-enter">${p ? emojiHTML(p.emojis) : '🎟️'} ENTRAR A LA CEREMONIA</button>
      <button class="gate-switch">No soy yo · cambiar</button></div>`;
  document.body.appendChild(gate);
  gate.querySelector('.gate-enter')!.addEventListener('click', async () => {
    await audio.unlock(); audio.play('select');
    backend.setPresence({ as: me.as, at: backend.now() });
    gsap.to(gate, { opacity: 0, scale: 1.08, duration: 0.5, onComplete: () => { gate.remove(); onDone(); } });
  });
  gate.querySelector('.gate-switch')!.addEventListener('click', () => { gate.remove(); setMe(null); showGate(onDone); });
}

// ─── Barra superior + reacciones + predicción ───
export function mountHud(admin: boolean) {
  const top = document.createElement('div');
  top.className = 'hud-top';
  top.innerHTML = `
    <div class="live"><span class="dot-live"></span><span class="live-txt">EN VIVO</span><span class="live-ed"></span></div>
    <div class="hud-right">
      <span class="online" title="Conectados"></span>
      ${admin ? '' : '<button class="hud-who" title="Cambiar de usuario"><span class="who-me"></span><span class="who-sw">Cambiar</span></button>'}
      <a href="#/salon" class="hud-link">Salón de la fama</a>
      <span class="hud-sound"><button class="hud-btn mute" title="Silenciar">🔊</button>
      <input class="vol" type="range" min="0" max="1" step="0.05" value="${audio.volume}" aria-label="Volumen"></span>
    </div>`;
  document.body.appendChild(top);
  const mute = top.querySelector('.mute') as HTMLButtonElement;
  mute.textContent = audio.muted ? '🔇' : '🔊';
  mute.onclick = () => { mute.textContent = audio.toggleMute() ? '🔇' : '🔊'; };
  (top.querySelector('.vol') as HTMLInputElement).oninput = (e) => audio.setVolume(Number((e.target as HTMLInputElement).value));
  const who = top.querySelector('.hud-who') as HTMLButtonElement | null;
  if (who) who.onclick = () => { setMe(null); backend.setPresence(null); showGate(() => {}); };

  // reacciones
  const bar = document.createElement('div');
  bar.className = 'reactions';
  bar.innerHTML = REACTIONS.map((e) => `<button data-e="${e}" aria-label="Reaccionar ${e}">${emojiHTML(e)}</button>`).join('');
  document.body.appendChild(bar);
  let lastSent = 0;
  bar.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => {
    if (Date.now() - lastSent < 350) return;
    lastSent = Date.now();
    gsap.fromTo(b, { scale: 1.5 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
    backend.push('reactions', { e: b.dataset.e, at: backend.now() });
  }));
  backend.onAdded('reactions', backend.now() - 2000, (r) => {
    if (!r?.e || !REACTIONS.includes(r.e)) return;
    const x = innerWidth * (0.55 + Math.random() * 0.4);
    fx.floatUp(r.e, x, innerHeight - 90);
    audio.play('pop', { pitch: Math.random() * 400 });
  });

  // predicción
  const vote = document.createElement('div');
  vote.className = 'vote-panel';
  document.body.appendChild(vote);
  let vKey = '';
  const renderVote = () => {
    const show = store.show, ed = store.edition();
    const spec = show && ed && show.index >= 0 ? ed.plan?.[show.index] : null;
    const open = !!(show?.editionId && ed && (show.index < 0 || spec?.type === 'opening' || spec?.type === 'nominees'));
    const myVote = store.votes[backend.uid];
    const k = `${open}|${myVote}|${store.active().map((p) => p.id).join()}|${admin}`;
    vote.classList.toggle('open', open && !admin);
    if (k === vKey) return;
    vKey = k;
    vote.innerHTML = `<div class="vp-title">🔮 ¿Quién gana el 1er lugar?</div>
      <div class="vp-grid">${store.active().map((p) => `<button class="${myVote === p.id ? 'sel' : ''}" data-id="${p.id}" title="${esc(p.name)}">${emojiHTML(p.emojis)}</button>`).join('')}</div>
      <div class="vp-note">${myVote ? 'Tu voto: ' + esc(store.person(myVote)?.name ?? '') + ' · puedes cambiarlo' : 'Tu voto es anónimo'}</div>`;
    vote.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => {
      audio.play('select');
      backend.set(`votes/${store.show!.editionId}/${backend.uid}`, b.dataset.id);
    }));
  };

  const update = () => {
    const ed = store.edition();
    (top.querySelector('.live-ed') as HTMLElement).textContent = store.show?.editionId && ed ? `· EDICIÓN #${ed.number}` : '';
    (top.querySelector('.live-txt') as HTMLElement).textContent = store.show?.editionId ? 'EN VIVO' : 'FUERA DEL AIRE';
    top.classList.toggle('is-live', !!store.show?.editionId);
    const n = store.presence.filter((p) => p.as !== 'admin').length;
    (top.querySelector('.online') as HTMLElement).textContent = `👥 ${n}`;
    if (who) { const p = store.me ? store.person(store.me.as) : null; who.querySelector('.who-me')!.innerHTML = p ? `${emojiHTML(p.emojis)}<b>${esc(p.name)}</b>` : '🎟️<b>Invitado</b>'; }
    renderVote();
  };
  store.sub(update); update();
}
