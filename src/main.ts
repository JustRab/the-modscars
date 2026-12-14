import '@fontsource/unbounded/400.css';
import '@fontsource/unbounded/700.css';
import '@fontsource/unbounded/900.css';
import '@fontsource/chakra-petch/400.css';
import '@fontsource/chakra-petch/600.css';
import './style.css';
import { backend } from './backend';
import { audio } from './lib/audio';
import { startBackground } from './lib/background';
import { startBeat } from './lib/beat';
import { startParticles } from './lib/particles';
import { connectStore, store } from './store';

const route = () => (location.hash.replace(/^#\/?/, '').split('/')[0] || 'stage') as 'stage' | 'admin' | 'salon';
addEventListener('hashchange', () => location.reload());

async function boot() {
  startBackground(document.getElementById('bg') as HTMLCanvasElement);
  startParticles(document.getElementById('fx') as HTMLCanvasElement);
  const stageEl = document.getElementById('stage')!;
  try {
    await backend.init();
  } catch (e) {
    stageEl.innerHTML = `<div class="fatal">No se pudo conectar con el servidor.<br><small>${String(e)}</small></div>`;
    return;
  }
  connectStore();
  await audio.loadConfig();
  const r = route();
  document.body.dataset.route = r;
  if (r === 'salon') {
    const { mountSalon } = await import('./salon');
    mountSalon(stageEl);
    return;
  }
  const [{ mountStage }, { mountHud, showGate, showResume }] = await Promise.all([import('./stage'), import('./hud')]);
  const isAdmin = r === 'admin';
  mountStage(stageEl, isAdmin && backend.isAdmin());
  startBeat(stageEl);
  mountHud(isAdmin);
  import('./chat').then(({ mountChat }) => mountChat(isAdmin));
  if (isAdmin) {
    const { mountAdmin } = await import('./admin');
    mountAdmin();
    return;
  }
  // esperar a que carguen los participantes para la pantalla de entrada
  await new Promise<void>((res) => { const off = store.sub(() => { if (store.ready.participants) { off(); res(); } }); if (store.ready.participants) { off(); res(); } });
  if (store.me && (store.me.as === 'guest' || store.person(store.me.as))) showResume(() => {});
  else showGate(() => {});
}
boot();
