// ═══════════════════════════════════════════════════════════════
//  Pulso al beat: lee el tiempo de la música que se está oyendo y
//  en cada beat bombea las luces del fondo, hace latir títulos,
//  alterna los focos de la ruleta y dispara el glitch del logo en
//  los tiempos fuertes. Si no hay música con tempo, no hace nada.
// ═══════════════════════════════════════════════════════════════
import { audio } from './audio';
import { bg } from './background';

/** Envolvente del beat actual: 1 justo en el golpe, cae a 0 antes del siguiente. */
export const pulse = { env: 0 };

export function startBeat(host: HTMLElement) {
  let last = NaN;
  const tick = () => {
    const p = audio.beatNow();
    if (p === null) {
      pulse.env *= 0.85;
      last = NaN;
    } else {
      const i = Math.floor(p), f = p - i, inBar = ((i % 4) + 4) % 4;
      if (i !== last) {
        last = i;
        host.dataset.beat = String(((i % 2) + 2) % 2);
        // glitch del logo cada 2 compases, en el tiempo fuerte
        if (((i % 8) + 8) % 8 === 0) host.querySelectorAll('.logo-main').forEach((el) => {
          el.classList.remove('glitch'); void (el as HTMLElement).offsetWidth; el.classList.add('glitch');
        });
      }
      pulse.env = Math.exp(-f * 6) * (inBar === 0 ? 1 : 0.55);
    }
    bg.beat = pulse.env;
    host.style.setProperty('--beat', pulse.env.toFixed(3));
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
