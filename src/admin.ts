import { backend, newId } from './backend';
import { isLocalMode, LOCAL_ADMIN_PASSWORD } from './config';
import { audio } from './lib/audio';
import { emojiHTML, esc, graphemes } from './lib/emoji';
import { DEFAULT_PRIZES, defsOf, LABEL_MAX, posShort, PRIZE_LIMITS, prizeById, SEED, SHORT_MAX, type Prize, type PrizeList } from './logic';
import { durationOf, sceneLabel, wheelSVG } from './scenes';
import { gsap } from './scenes/common';
import { elapsedOf, endShow, go, next, openPreshow, pause, prev, repeat, resume, setStageAdmin, startCeremony, startDirector } from './stage';
import { store } from './store';
import type { Edition } from './types';

const FX_PRESETS: [string, string][] = [
  ['', 'Genérico (lluvia de su emoji)'], ['icecream', 'Helado que se derrite'], ['iguana', 'Iguanas corriendo'],
  ['crown', 'Corona y destellos'], ['argentina', 'Lluvia de galletas y banderas'], ['pregnant', 'Panza y biberones'],
  ['shark', 'Tiburón nadando'], ['bunny', 'Conejos rebotando y plátanos'], ['treasure', 'Cofre de monedas'],
  ['star', 'Estrella y rayos'], ['smoke', 'Humo y brasas'],
];

let tab: 'show' | 'edition' | 'people' | 'prizes' | 'history' = 'show';
let workingId: string | null = null;
let drawer: HTMLElement;

export function mountAdmin() {
  if (backend.isAdmin()) return enter();
  const box = document.createElement('div');
  box.className = 'gate';
  box.innerHTML = `<form class="gate-inner login">
    <div class="logo"><span class="logo-the">THE</span><span class="logo-main">MODSCARS</span></div>
    <div class="gate-q">Cabina de control</div>
    <input type="password" placeholder="Contraseña de admin" autocomplete="current-password" required>
    <button class="gate-enter" type="submit">ENTRAR</button>
    <div class="login-err"></div>
    ${isLocalMode ? `<div class="gate-note">Modo local · contraseña: <b>${LOCAL_ADMIN_PASSWORD}</b></div>` : ''}
    <a class="btn-ghost" href="#/">← Volver como espectador</a>
  </form>`;
  document.body.appendChild(box);
  const form = box.querySelector('form')!;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    await audio.unlock();
    const ok = await backend.loginAdmin((form.querySelector('input') as HTMLInputElement).value);
    if (!ok) { (form.querySelector('.login-err') as HTMLElement).textContent = 'Contraseña incorrecta'; audio.play('buzz'); return; }
    box.remove();
    enter();
  });
}

function enter() {
  audio.unlock();
  backend.setPresence({ as: 'admin', at: backend.now() });
  setStageAdmin(true);
  startDirector();
  // primera vez: cargar participantes y premios iniciales
  const seedOnce = store.sub(() => {
    if (!store.ready.participants) return;
    seedOnce();
    if (!store.participants.length) {
      const upd: Record<string, unknown> = {};
      SEED.forEach((p) => { upd[newId()] = p; });
      backend.update('participants', upd);
    }
  });
  const seedPrizes = store.sub(() => {
    if (!store.ready.prizes) return;
    seedPrizes();
    if (!store.prizes) backend.set('prizes', { first: defsOf(DEFAULT_PRIZES.first), second: defsOf(DEFAULT_PRIZES.second) });
  });
  store.emit();

  drawer = document.createElement('aside');
  drawer.className = 'admin';
  document.body.appendChild(drawer);
  const toggle = document.createElement('button');
  toggle.className = 'admin-toggle';
  toggle.textContent = '🎛️';
  toggle.title = 'Mostrar/ocultar cabina (tecla C)';
  const flip = () => { drawer.classList.toggle('closed'); document.body.classList.toggle('adm-open', !drawer.classList.contains('closed')); };
  document.body.classList.add('adm-open');
  toggle.onclick = flip;
  document.body.appendChild(toggle);
  addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).matches('input, select, textarea')) return;
    if (e.key === 'c' || e.key === 'C') flip();
    if (e.key === ' ') { e.preventDefault(); store.show?.paused ? resume() : pause(); }
    if (e.key === 'ArrowRight') next();
    if (e.key === 'ArrowLeft') prev();
  });
  store.sub(render);
  drawer.addEventListener('focusout', () => setTimeout(render, 0));
  setInterval(() => tab === 'show' && renderClock(), 250);
  render();
}

let lastHTML = '';
function render() {
  const focused = document.activeElement;
  if (focused && drawer.contains(focused) && focused.matches('input, select, textarea')) return; // no interrumpir mientras escribe
  const html = `
    <div class="adm-head"><b>CABINA</b>${isLocalMode ? '<span class="tag">MODO LOCAL</span>' : ''}
      <button class="adm-x" data-act="logout" title="Cerrar sesión">⏏</button></div>
    <nav class="adm-tabs">
      ${(['show', 'edition', 'people', 'prizes', 'history'] as const).map((t) => `<button data-tab="${t}" class="${tab === t ? 'on' : ''}">${{ show: 'Show', edition: 'Edición', people: 'Participantes', prizes: 'Premios', history: 'Historial' }[t]}</button>`).join('')}
    </nav>
    <div class="adm-body">${tab === 'show' ? showTab() : tab === 'edition' ? editionTab() : tab === 'people' ? peopleTab() : tab === 'prizes' ? prizesTab() : historyTab()}</div>`;
  if (html === lastHTML) return;
  lastHTML = html;
  drawer.innerHTML = html;
  bind();
  renderClock();
}

// ─── Pestaña Show ───
function showTab() {
  const show = store.show, ed = store.edition();
  if (!show?.editionId || !ed) {
    return `<p class="muted">No hay show en curso. Ve a <b>Edición</b> para preparar una.</p>`;
  }
  const plan = ed.plan ?? [];
  const pod = ed.podium ?? {};
  const cur = show.index;
  return `
    <div class="adm-now">
      <div class="muted">Edición #${ed.number} · ${show.index < 0 ? 'PRE-SHOW' : 'EN CURSO'}</div>
      <div class="adm-scene">${esc(show.index < 0 ? 'Pre-show (predicciones abiertas)' : sceneLabel(plan[cur]))}</div>
      <div class="adm-clock"></div>
    </div>
    ${show.index < 0 ? `<button class="big go" data-act="start">▶ INICIAR CEREMONIA</button><p class="muted">Los empates se sortean al presionar este botón.</p>` : `
    <div class="adm-ctrl">
      <button data-act="prev" title="Escena anterior (←)">⏮</button>
      ${show.paused ? '<button data-act="resume" class="go" title="Reanudar (espacio)">▶</button>' : '<button data-act="pause" title="Pausar (espacio)">⏸</button>'}
      <button data-act="repeat" title="Repetir escena">🔁</button>
      <button data-act="next" title="Siguiente escena (→)">⏭</button>
    </div>
    <ol class="adm-plan">
      ${plan.map((s, i) => `<li class="${i === cur ? 'cur' : i < cur ? 'done' : ''}" data-jump="${i}">${esc(sceneLabel(s))}${s.type === 'tie' ? ` <small>(${s.candidates.map((c) => esc(c.name)).join(' vs ')})</small>` : ''}</li>`).join('')}
    </ol>
    <div class="adm-pod">
      ${([1, 2, 3] as const).filter((p) => pod[p]).map((p) => `<div>${posShort(p)} ${emojiHTML(pod[p]!.emojis)} ${esc(pod[p]!.name)}</div>`).join('')}
      ${ed.secondChoice ? `<div>🎁 2do eligió: ${esc(prizeById(ed.secondChoice.prize, ed)?.short ?? '')}${ed.secondChoice.by === 'admin' ? ' (admin)' : ''}</div>` : ''}
      ${ed.thirdPrize ? `<div>🎰 3ro: ${esc(prizeById(ed.thirdPrize.prize, ed)?.short ?? '')}</div>` : ''}
      ${ed.firstPrize ? `<div>🎰 1ro: ${esc(prizeById(ed.firstPrize.prize, ed)?.short ?? '')}</div>` : ''}
    </div>
    <p class="muted">En las escenas interactivas puedes elegir o girar por el ganador desde el escenario.</p>`}
    <button class="danger" data-act="end">Terminar transmisión</button>`;
}

function renderClock() {
  const c = drawer?.querySelector('.adm-clock');
  const show = store.show, ed = store.edition();
  if (!c || !show || !ed || show.index < 0) { if (c) c.textContent = ''; return; }
  const spec = ed.plan?.[show.index] ?? null;
  const d = durationOf(spec, show.step, ed);
  const t = elapsedOf(show);
  c.textContent = `${show.paused ? '⏸ ' : ''}${t.toFixed(1)}s${d != null ? ' / ' + d.toFixed(0) + 's' : show.step === 0 && spec?.type !== 'credits' ? ' · esperando al ganador' : ''}`;
}

// ─── Pestaña Edición ───
function working(): Edition | undefined {
  if (workingId) { const e = store.edition(workingId); if (e) return e; }
  return store.edition() ?? [...store.editions].reverse().find((e) => e.status !== 'done');
}

function editionTab() {
  const ed = working();
  const nextNum = Math.max(0, ...store.editions.map((e) => e.number)) + 1;
  if (!ed) return `<p class="muted">No hay ediciones abiertas.</p><button class="big go" data-act="new-ed">+ Nueva edición #${nextNum}</button>`;
  const rank = new Map<string, number>();
  (ed.groups ?? []).forEach((g, i) => g.forEach((id) => rank.set(id, i + 1)));
  const people = store.active();
  const max = people.length;
  const isLive = store.show?.editionId === ed.id;
  return `
    <div class="row"><label>Edición #</label><input type="number" min="1" value="${ed.number}" data-ed="number" style="width:80px">
      <label>Fecha</label><input type="date" value="${ed.date}" data-ed="date"></div>
    <p class="muted">Asigna el lugar de cada quien. <b>Mismo número = empate</b> (se sortea en vivo). Deja “—” a quien no quedó en el podio.</p>
    <div class="rank-list">
      ${people.map((p) => `<div class="rank-row ${rank.has(p.id) ? 'has' : ''}">
        <span class="rr-who">${emojiHTML(p.emojis)} ${esc(p.name)}</span>
        <select data-rank="${p.id}"><option value="">—</option>${Array.from({ length: max }, (_, i) => `<option value="${i + 1}" ${rank.get(p.id) === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>
      </div>`).join('')}
    </div>
    <div class="preview">${preview(ed)}</div>
    <div class="adm-actions">
      ${isLive ? '' : '<button class="go" data-act="preshow">📡 Abrir pre-show para todos</button>'}
      ${isLive && store.show!.index >= 0 ? '<button data-act="restart">↺ Reiniciar ceremonia (re-sortea empates)</button>' : ''}
      ${isLive && store.show!.index < 0 ? '<button class="go" data-act="start">▶ Iniciar ceremonia</button>' : ''}
    </div>
    <button class="ghost" data-act="new-ed">+ Nueva edición #${nextNum}</button>`;
}

function preview(ed: Edition) {
  const groups = (ed.groups ?? []).map((g) => g.filter((id) => store.person(id)));
  if (!groups.length) return '<span class="muted">Sin resultados capturados.</span>';
  const out: string[] = [];
  let pos = 1;
  for (const g of groups) {
    if (pos > 3) break;
    const names = g.map((id) => esc(store.person(id)!.name));
    if (g.length === 1) out.push(`<div><b>${posShort(pos)}</b> ${names[0]}</div>`);
    else {
      const spots = [];
      for (let i = pos; i < pos + g.length && i <= 3; i++) spots.push(posShort(i));
      out.push(`<div class="tie-prev">⚠ <b>EMPATE</b> ${names.join(', ')} → sorteo en vivo por ${spots.join(' / ')}${pos + g.length - 1 > 3 ? ` (sólo ${spots.length} lugar${spots.length > 1 ? 'es' : ''})` : ''}</div>`);
    }
    pos += g.length;
  }
  return out.join('');
}

// ─── Pestaña Participantes ───
function peopleTab() {
  return `
    <div class="people">
      ${store.participants.map((p, i) => `<div class="person ${p.active ? '' : 'off'}" data-pid="${p.id}">
        <div class="pp-emo">${emojiHTML(p.emojis)}</div>
        <div class="pp-fields">
          <input value="${esc(p.name)}" data-pf="name" placeholder="Apodo">
          <input value="${esc(p.emojis)}" data-pf="emojis" placeholder="Emojis" class="emo-in">
          <select data-pf="fx">${FX_PRESETS.map(([v, l]) => `<option value="${v}" ${(p.fx ?? '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        </div>
        <div class="pp-btns">
          <button data-pact="up" ${i === 0 ? 'disabled' : ''} title="Subir">↑</button>
          <button data-pact="down" ${i === store.participants.length - 1 ? 'disabled' : ''} title="Bajar">↓</button>
          <button data-pact="toggle" title="${p.active ? 'Desactivar (no compite)' : 'Activar'}">${p.active ? '👁' : '🚫'}</button>
          <button data-pact="del" class="danger" title="Eliminar">✕</button>
        </div>
      </div>`).join('')}
    </div>
    <form class="add-person">
      <input name="name" placeholder="Nuevo apodo" required>
      <input name="emojis" placeholder="Emojis 🦄" required class="emo-in">
      <button class="go">+ Agregar</button>
    </form>
    <p class="muted">Los desactivados no aparecen como nominados ni en la entrada. El historial conserva a quien elimines.</p>`;
}

// ─── Pestaña Premios ───
const prizeLists = () => store.prizes ?? DEFAULT_PRIZES;
function prizeSection(list: PrizeList, title: string, sub: string) {
  const items = prizeLists()[list];
  const [min, max] = PRIZE_LIMITS[list];
  return `<section class="prz" data-list="${list}">
    <div class="prz-h"><b>${title}</b><span class="muted">${sub}</span></div>
    <div class="prz-top">
      <div class="prz-wheel">${wheelSVG(items)}</div>
      <div class="muted">${items.length} premios · cada uno con 1/${items.length} de probabilidad${list === 'second' ? `.<br>El 3ro gira con ${items.length - 1} (todos menos el que eligió el 2do).` : '.'}</div>
    </div>
    ${items.map((p, i) => `<div class="prize-row" data-prid="${p.id}">
      <input value="${esc(p.emoji)}" data-zf="emoji" class="emo-in" aria-label="Emoji" title="Emoji">
      <div class="pz-fields">
        <input value="${esc(p.label)}" data-zf="label" maxlength="${LABEL_MAX}" placeholder="Nombre del premio" aria-label="Nombre del premio">
        <input value="${esc(p.short)}" data-zf="short" maxlength="${SHORT_MAX}" placeholder="Texto corto (ruleta)" aria-label="Texto corto para la ruleta" title="Texto que sale en la ruleta (máx. ${SHORT_MAX})">
      </div>
      <div class="pp-btns">
        <button data-zact="up" ${i === 0 ? 'disabled' : ''} title="Subir">↑</button>
        <button data-zact="down" ${i === items.length - 1 ? 'disabled' : ''} title="Bajar">↓</button>
        <button data-zact="del" class="danger" ${items.length <= min ? `disabled title="Mínimo ${min} premios"` : 'title="Eliminar"'}>✕</button>
      </div>
    </div>`).join('')}
    ${items.length < max ? `<form class="add-prize" data-list="${list}">
      <input name="emoji" placeholder="🎁" required class="emo-in" aria-label="Emoji">
      <input name="label" placeholder="Nuevo premio" required maxlength="${LABEL_MAX}" aria-label="Nombre del premio">
      <input name="short" placeholder="Corto (ruleta)" maxlength="${SHORT_MAX}" aria-label="Texto corto para la ruleta">
      <button class="go">+ Agregar</button>
    </form>` : `<p class="muted">Máximo ${max} premios para que la ruleta se lea bien.</p>`}
  </section>`;
}
function prizesTab() {
  const live = store.show?.editionId && store.show.index >= 0;
  return `
    ${live ? '<p class="prz-warn">Hay una ceremonia en curso: usa los premios con los que arrancó. Lo que cambies aquí aplica a partir de la próxima vez que presiones <b>Iniciar ceremonia</b>.</p>' : ''}
    ${prizeSection('first', '🎰 Ruleta del 1er lugar', 'además de los 15 min de break y el trofeo, que siempre se llevan')}
    ${prizeSection('second', '🎁 Premios del 2do lugar', 'el 2do elige uno; el 3ro gira la ruleta con los demás')}
    <button class="ghost" data-act="prizes-reset">↺ Restaurar premios originales</button>
    <p class="muted">Los cambios se guardan solos. El historial conserva los premios que ya se entregaron aunque los edites o borres.</p>`;
}

// ─── Pestaña Historial ───
function historyTab() {
  const eds = [...store.editions].reverse();
  if (!eds.length) return '<p class="muted">Aún no hay ediciones.</p>';
  return `<div class="hist">${eds.map((e) => `<div class="hist-row" data-eid="${e.id}">
    <div><b>#${e.number}</b> · ${esc(e.date)} · <span class="st st-${e.status}">${{ draft: 'borrador', live: 'en vivo', done: 'terminada' }[e.status]}</span></div>
    <div class="muted">${([1, 2, 3] as const).map((p) => e.podium?.[p] ? `${posShort(p)} ${emojiHTML(e.podium[p]!.emojis)}` : '').join(' ')}</div>
    <div class="pp-btns">
      <button data-hact="edit">Editar</button>
      ${e.status !== 'done' && e.podium ? '<button data-hact="done">Marcar terminada</button>' : ''}
      <button data-hact="del" class="danger">Eliminar</button>
    </div></div>`).join('')}</div>`;
}

// ─── Eventos ───
function bind() {
  drawer.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => b.onclick = () => { tab = b.dataset.tab as typeof tab; lastHTML = ''; render(); });
  drawer.querySelectorAll<HTMLElement>('[data-act]').forEach((b) => b.onclick = () => action(b.dataset.act!));
  drawer.querySelectorAll<HTMLElement>('[data-jump]').forEach((li) => li.onclick = () => go(Number(li.dataset.jump)));

  const ed = working();
  drawer.querySelectorAll<HTMLInputElement>('[data-ed]').forEach((inp) => inp.onchange = () => {
    if (!ed) return;
    inp.blur();
    backend.set(`editions/${ed.id}/${inp.dataset.ed}`, inp.dataset.ed === 'number' ? Number(inp.value) : inp.value);
  });
  drawer.querySelectorAll<HTMLSelectElement>('[data-rank]').forEach((sel) => sel.onchange = () => {
    if (!ed) return;
    const ranks = new Map<string, number>();
    drawer.querySelectorAll<HTMLSelectElement>('[data-rank]').forEach((s) => s.value && ranks.set(s.dataset.rank!, Number(s.value)));
    const values = [...new Set(ranks.values())].sort((a, b) => a - b);
    const groups = values.map((v) => [...ranks].filter(([, r]) => r === v).map(([id]) => id));
    sel.blur();
    backend.set(`editions/${ed.id}/groups`, groups);
  });

  drawer.querySelectorAll<HTMLElement>('[data-pid]').forEach((row) => {
    const id = row.dataset.pid!;
    row.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-pf]').forEach((inp) => inp.onchange = () => {
      const v = inp.value.trim();
      if (inp.dataset.pf !== 'fx' && !v) return;
      if (inp.dataset.pf === 'emojis' && !graphemes(v).length) return;
      inp.blur();
      backend.set(`participants/${id}/${inp.dataset.pf}`, v || null);
    });
    row.querySelectorAll<HTMLButtonElement>('[data-pact]').forEach((b) => b.onclick = async () => {
      const list = store.participants, i = list.findIndex((p) => p.id === id), p = list[i];
      if (b.dataset.pact === 'toggle') backend.set(`participants/${id}/active`, !p.active);
      if (b.dataset.pact === 'del' && confirm(`¿Eliminar a ${p.name}? Su historial se conserva.`)) backend.remove(`participants/${id}`);
      if (b.dataset.pact === 'up' || b.dataset.pact === 'down') {
        const j = b.dataset.pact === 'up' ? i - 1 : i + 1;
        const o = list[j];
        if (!o) return;
        backend.update('participants', { [`${p.id}/order`]: j, [`${o.id}/order`]: i });
      }
    });
  });
  const add = drawer.querySelector<HTMLFormElement>('.add-person');
  if (add) add.onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(add);
    const name = String(fd.get('name')).trim(), emojis = String(fd.get('emojis')).trim();
    if (!name || !graphemes(emojis).length) return;
    backend.set(`participants/${newId()}`, { name, emojis, active: true, order: store.participants.length });
    add.reset();
    (document.activeElement as HTMLElement)?.blur();
  };

  drawer.querySelectorAll<HTMLElement>('.prz').forEach((sec) => {
    const list = sec.dataset.list as PrizeList;
    const save = (items: Prize[]) => backend.set(`prizes/${list}`, defsOf(items));
    sec.querySelectorAll<HTMLElement>('[data-prid]').forEach((row) => {
      const id = row.dataset.prid!;
      row.querySelectorAll<HTMLInputElement>('[data-zf]').forEach((inp) => inp.onchange = () => {
        const f = inp.dataset.zf as 'emoji' | 'label' | 'short';
        const v = inp.value.replace(/\s+/g, ' ').trim();
        if (!v || (f === 'emoji' && !graphemes(v).length)) { inp.value = prizeLists()[list].find((p) => p.id === id)?.[f] ?? ''; return; }
        inp.blur();
        backend.set(`prizes/${list}/${id}/${f}`, f === 'short' ? v.slice(0, SHORT_MAX) : f === 'label' ? v.slice(0, LABEL_MAX) : v);
      });
      row.querySelectorAll<HTMLButtonElement>('[data-zact]').forEach((b) => b.onclick = () => {
        const items = [...prizeLists()[list]], i = items.findIndex((p) => p.id === id);
        if (i < 0) return;
        if (b.dataset.zact === 'del') {
          if (items.length <= PRIZE_LIMITS[list][0] || !confirm(`¿Eliminar "${items[i].label}"?`)) return;
          items.splice(i, 1);
        } else {
          const j = b.dataset.zact === 'up' ? i - 1 : i + 1;
          if (!items[j]) return;
          [items[i], items[j]] = [items[j], items[i]];
        }
        save(items);
      });
    });
    const add = sec.querySelector<HTMLFormElement>('.add-prize');
    if (add) add.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(add);
      const emoji = String(fd.get('emoji')).trim(), label = String(fd.get('label')).replace(/\s+/g, ' ').trim();
      const short = (String(fd.get('short')).replace(/\s+/g, ' ').trim() || label).slice(0, SHORT_MAX);
      const items = prizeLists()[list];
      if (!label || !graphemes(emoji).length || items.length >= PRIZE_LIMITS[list][1]) return;
      save([...items, { id: newId(), label: label.slice(0, LABEL_MAX), short, emoji, fx: '' }]);
      add.reset();
      (document.activeElement as HTMLElement)?.blur();
    };
  });

  drawer.querySelectorAll<HTMLElement>('[data-eid]').forEach((row) => {
    const id = row.dataset.eid!;
    row.querySelectorAll<HTMLButtonElement>('[data-hact]').forEach((b) => b.onclick = () => {
      if (b.dataset.hact === 'edit') { workingId = id; tab = 'edition'; lastHTML = ''; render(); }
      if (b.dataset.hact === 'done') backend.set(`editions/${id}/status`, 'done');
      if (b.dataset.hact === 'del' && confirm('¿Eliminar esta edición del historial? No se puede deshacer.')) {
        if (store.show?.editionId === id) endShow();
        backend.remove(`editions/${id}`); backend.remove(`votes/${id}`);
      }
    });
  });
}

async function action(a: string) {
  const ed = working();
  switch (a) {
    case 'logout': await backend.logoutAdmin(); location.hash = '#/'; location.reload(); break;
    case 'new-ed': {
      const id = newId();
      const number = Math.max(0, ...store.editions.map((e) => e.number)) + 1;
      await backend.set(`editions/${id}`, { number, date: new Date().toISOString().slice(0, 10), groups: [], status: 'draft', createdAt: backend.now() });
      workingId = id; tab = 'edition'; lastHTML = ''; render();
      break;
    }
    case 'preshow':
      if (!ed) return;
      if (!(ed.groups ?? []).length && !confirm('No has capturado resultados. ¿Abrir el pre-show de todas formas?')) return;
      await openPreshow(ed.id); tab = 'show'; lastHTML = ''; render(); break;
    case 'start': {
      const e = store.edition();
      if (!e) return;
      if (!(e.groups ?? []).length) { alert('Primero captura los resultados en la pestaña Edición.'); return; }
      await startCeremony(); tab = 'show'; lastHTML = ''; render(); break;
    }
    case 'restart':
      if (confirm('Se volverán a sortear los empates y se borrarán los premios ya elegidos. ¿Reiniciar?')) await startCeremony();
      break;
    case 'prev': prev(); break;
    case 'next': next(); break;
    case 'pause': pause(); break;
    case 'resume': resume(); break;
    case 'repeat': repeat(); break;
    case 'prizes-reset':
      if (confirm('¿Volver a los premios originales? Se pierden los cambios que hiciste.')) await backend.set('prizes', { first: defsOf(DEFAULT_PRIZES.first), second: defsOf(DEFAULT_PRIZES.second) });
      break;
    case 'end': if (confirm('¿Terminar la transmisión? Todos volverán a la pantalla de espera.')) endShow(); break;
  }
  gsap.fromTo(drawer.querySelector('.adm-body'), { opacity: 0.6 }, { opacity: 1, duration: 0.3 });
}
