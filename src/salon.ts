import { emojiHTML, esc } from './lib/emoji';
import { medalTable, posShort, prizeById } from './logic';
import { gsap } from './scenes/common';
import { store } from './store';
import { statueSVG } from './lib/statue';

export function mountSalon(root: HTMLElement) {
  const wrap = document.createElement('div');
  wrap.className = 'salon';
  root.appendChild(wrap);
  let last = '';
  const render = () => {
    if (!store.ready.editions || !store.ready.participants) return;
    const done = store.editions.filter((e) => e.status === 'done');
    const rows = medalTable(store.editions, store.participants).filter((r) => r.gold + r.silver + r.bronze > 0 || store.person(r.id)?.active);
    const html = `
      <a class="btn-ghost back" href="#/">← Volver al escenario</a>
      <header class="salon-head">
        <div class="salon-statue">${statueSVG()}</div>
        <div>
          <div class="kicker">THE MODSCARS</div>
          <h1 class="salon-title">Salón de la Fama</h1>
          <div class="section-sub">${done.length} edicion${done.length === 1 ? '' : 'es'} · ordenado por oros, luego platas, luego bronces</div>
        </div>
      </header>
      <section class="medal-table">
        <div class="mt-row mt-h"><span>#</span><span>Moderador</span><span>🥇</span><span>🥈</span><span>🥉</span></div>
        ${rows.map((r, i) => `<div class="mt-row ${i < 3 && r.gold + r.silver + r.bronze ? 'top top-' + (i + 1) : ''}">
          <span class="mt-i">${i + 1}</span><span class="mt-who"><b>${esc(r.name)}</b>${emojiHTML(r.emojis)}</span>
          <span>${r.gold}</span><span>${r.silver}</span><span>${r.bronze}</span></div>`).join('')}
      </section>
      <h2 class="salon-h2">Ediciones</h2>
      <section class="ed-cards">
        ${done.length ? [...done].reverse().map((e) => {
          const pz = { 1: prizeById(e.firstPrize?.prize, e), 2: prizeById(e.secondChoice?.prize, e), 3: prizeById(e.thirdPrize?.prize, e) } as const;
          return `<article class="ed-card">
            <div class="ed-card-h"><b>#${e.number}</b><span>${esc(new Date(e.date + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }))}</span></div>
            ${([1, 2, 3] as const).filter((p) => e.podium?.[p]).map((p) => `<div class="ec-row ec-${p}">
              <span class="ec-pos">${posShort(p)}</span><span class="ec-who">${esc(e.podium![p]!.name)} ${emojiHTML(e.podium![p]!.emojis)}</span>
              <span class="ec-prize">${p === 1 ? '🏆 ⏱️ ' : ''}${pz[p] ? emojiHTML(pz[p]!.emoji) + ' ' + esc(pz[p]!.short) : ''}</span></div>`).join('')}
          </article>`;
        }).join('') : '<p class="muted">Todavía no hay ediciones terminadas. La historia está por escribirse.</p>'}
      </section>`;
    if (html === last) return;
    const first = !last;
    last = html;
    wrap.innerHTML = html;
    if (first) {
      gsap.fromTo(wrap.querySelectorAll('.salon-head, .mt-row, .ed-card'), { opacity: 0, y: 30 }, { opacity: 1, y: 0, stagger: 0.04, duration: 0.6, ease: 'expo.out' });
      gsap.fromTo(wrap.querySelector('.gloss'), { x: -120 }, { x: 420, duration: 1.6, repeat: -1, repeatDelay: 2.5, ease: 'power2.inOut' });
    }
  };
  store.sub(render);
  render();
}
