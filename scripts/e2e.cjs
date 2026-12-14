// Ensayo automático en MODO LOCAL: abre cabina + 2 espectadores, corre una
// ceremonia completa con empate y guarda capturas de cada escena.
// Uso: npm run build && npx vite preview --port 4173 (en otra terminal)
//      npm i --no-save playwright && npx playwright install chromium && node scripts/e2e.cjs

const { chromium } = require('playwright');
const OUT = process.env.OUT || 'e2e-capturas';
require('fs').mkdirSync(OUT, { recursive: true });
const URL = process.env.URL || 'http://localhost:4173/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  const watch = (p, name) => {
    p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${name}] ${m.type()}: ${m.text()}`); });
    p.on('pageerror', (e) => errors.push(`[${name}] pageerror: ${e.message}`));
  };
  const admin = await ctx.newPage(); watch(admin, 'admin');
  await admin.goto(URL + '#/admin');
  await admin.fill('input[type=password]', 'modscars');
  await admin.click('button[type=submit]');
  await sleep(1500);

  const v1 = await ctx.newPage(); watch(v1, 'v1');
  await v1.goto(URL);
  await sleep(1500);
  await v1.screenshot({ path: `${OUT}/01-gate.png` });
  await v1.click('.gate-p:has-text("Iguano")');
  const v2 = await ctx.newPage(); watch(v2, 'v2');
  await v2.goto(URL);
  await sleep(1200);
  if (await v2.$('.gate-switch')) await v2.click('.gate-switch');
  await sleep(500);
  await v2.click('.gate-guest');
  await sleep(1500);
  await v1.screenshot({ path: `${OUT}/02-idle.png` });

  // nueva edición con empate en 1ro
  await admin.click('[data-tab=edition]');
  await sleep(300);
  await admin.click('[data-act=new-ed]');
  await sleep(500);
  const rank = async (name, val) => {
    const sel = admin.locator('.rank-row', { hasText: name }).locator('select');
    await sel.selectOption(String(val));
    await sleep(250);
  };
  await rank('Iguano', 1); await rank('Mr. Crown', 1); await rank('Lucifer', 2); await rank('El Twink', 3);
  await sleep(400);
  await admin.screenshot({ path: `${OUT}/03-admin-edition.png` });
  await admin.click('[data-act=preshow]');
  await sleep(2500);
  await v2.click('.vp-grid button >> nth=2');
  await v1.click('.vp-grid button >> nth=1');
  await sleep(800);
  await v1.screenshot({ path: `${OUT}/04-preshow.png` });

  await admin.click('[data-act=start]');
  const t0 = Date.now();
  const snap = async (name) => { await v2.screenshot({ path: `${OUT}/${name}.png` }); };
  await sleep(4200); await snap('05-opening-logo');
  await sleep(3000); await snap('06-opening-statue');
  // nominados
  const plan = await admin.evaluate(() => JSON.parse(localStorage.getItem('modscars-db')).editions);
  const ed = Object.values(plan).find((e) => e.plan);
  console.log('PLAN', ed.plan.map((s) => s.type + (s.pos || '')).join(' > '));
  console.log('PODIUM', Object.entries(ed.podium).map(([k, v]) => k + ':' + v.name).join(', '));
  await sleep(7000); await snap('07-nominee');
  // esperar escenas y fotografiar cada cambio
  let lastIdx = -2, shots = 0;
  while (Date.now() - t0 < 240000) {
    const st = await admin.evaluate(() => { const d = JSON.parse(localStorage.getItem('modscars-db')); return { show: d.show, ed: d.editions[d.show.editionId] }; });
    const spec = st.ed.plan[st.show.index];
    const key = st.show.index + ':' + st.show.step;
    if (key !== lastIdx) {
      lastIdx = key;
      const label = `${String(10 + shots++).padStart(2, '0')}-${spec.type}${spec.pos || ''}-s${st.show.step}`;
      const wait = { tie: 13000, reveal: spec.pos === 1 ? 15000 : 7500, choice2: 2500, wheel: st.show.step ? 9000 : 2500, votes: 4000, credits: 6000, opening: 0, nominees: 0 }[spec.type];
      if (wait) { await sleep(wait); await snap(label); }
      if (spec.type === 'choice2' && st.show.step === 0) {
        const second = st.ed.podium[2].name;
        const page = second === 'Iguano' ? v1 : admin;
        console.log('2do es', second, '→ elige', second === 'Iguano' ? 'v1' : 'admin');
        await page.click('.prize-card[data-id=snack]');
      }
      if (spec.type === 'wheel' && st.show.step === 0) {
        const who = st.ed.podium[spec.pos].name;
        const page = who === 'Iguano' ? v1 : admin;
        await page.click('.spin-btn', { force: true });
      }
      if (spec.type === 'wheel' && st.show.step === 1 && spec.pos === 1) {
        await v1.click('.reactions button >> nth=2'); await v2.click('.reactions button >> nth=0');
        await sleep(400); await snap(label + '-react');
      }
      if (spec.type === 'credits') { await sleep(4000); await snap('99-credits-final'); await admin.screenshot({ path: `${OUT}/98-admin-show.png` }); break; }
    }
    await sleep(300);
  }
  const salon = await ctx.newPage(); watch(salon, 'salon');
  await salon.goto(URL + '#/salon'); await sleep(2500);
  await salon.screenshot({ path: `${OUT}/100-salon.png`, fullPage: true });
  console.log('ERRORS:\n' + (errors.join('\n') || '(none)'));
  await browser.close();
})();
