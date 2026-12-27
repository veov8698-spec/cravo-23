// Tempo separado (sombra, cena, paint/fade, ícones) e capturas determinísticas, para comparar antes × depois.
// Uso:  PW_FROM=/caminho/com/playwright/x.js node tools/perfsplit.mjs dist saida [baixa,media,alta,ultra]
// Sem GPU o Chromium renderiza por software: os tempos servem só para comparar versões entre si.
import { createRequire } from 'module';
import fs from 'fs';
import { serve } from './serve.mjs';
const require = createRequire(process.env.PW_FROM || import.meta.url);
const { chromium } = require('playwright');

const root = process.argv[2] || 'dist', out = process.argv[3] || '/tmp/perf';
const tiers = (process.argv[4] || 'baixa,ultra').split(',');
fs.mkdirSync(out, { recursive: true });
const port = 8900 + Math.floor(Math.random() * 90), server = await serve(root, port);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const desk = { viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 };
const mob = { viewport: { width: 360, height: 680 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true };
const init = () => {
  self.__TEST = 1;
  let a = 12345; self.__seed = (s) => { a = s; }; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  self.requestAnimationFrame = () => 0;
  self.__n = { link: 0, sync: 0 };
  const P = WebGL2RenderingContext.prototype, lk = P.linkProgram, rp = P.readPixels;
  P.linkProgram = function (p) { self.__n.link++; return lk.call(this, p); };
  P.readPixels = function (...x) { if (typeof x[6] !== 'number' && x[2] > 1) self.__n.sync++; return rp.apply(this, x); };
};

for (const tier of tiers) {
  const ctx = await browser.newContext(tier === 'ultra' ? desk : mob), page = await ctx.newPage(), errs = [];
  page.setDefaultTimeout(900000);
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || /THREE\.|GL_|WARNING: 0:/.test(m.text())) errs.push(m.text().slice(0, 1500)); });
  await page.route(/fonts\.g/, (r) => r.abort());
  await page.addInitScript(init);
  await page.goto(`http://localhost:${port}/?q=${tier}&char=0`);
  await page.waitForFunction(() => self.G && G.ready, null, { timeout: 800000, polling: 250 });
  await page.evaluate(async () => {
    const R = G.R, gl = R.getContext(), px = new Uint8Array(4);
    self.__fin = () => { const t = R.getRenderTarget(); R.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); R.setRenderTarget(t); };
    const sm = R.shadowMap.render.bind(R.shadowMap); self.__sh = [];
    R.shadowMap.render = (...x) => { const on = x[0].length && R.shadowMap.enabled && (R.shadowMap.autoUpdate || R.shadowMap.needsUpdate); if (!on) return sm(...x); __fin(); const a = performance.now(); sm(...x); __fin(); __sh.push(performance.now() - a); };
    R.info.autoReset = false; self.__frame = () => { R.info.reset(); G.tick(1 / 60); G.draw(); };
    self.__seed(777); await G.loadChar(0); G.home?.(true); __frame(); __frame();
  });
  await page.addStyleTag({ content: 'body>*:not(#gl){visibility:hidden!important}#gl{filter:none!important;transform:none!important}' });
  // mesma resolução nas duas versões, para o custo por pixel ser comparável
  if (tier !== 'ultra') await page.evaluate(() => { G.R.setSize(360, 680, false); G.post.size(360, 680); G.U.uPx.value = 2 * Math.tan(G.cam.fov * Math.PI / 360) / 680; });
  const shot = async (name) => { await page.evaluate(() => { __frame(); __fin(); }); await page.screenshot({ path: `${out}/${tier}-${name}.png` }); };
  const time = (n = 5) => page.evaluate((n) => { const d = []; __sh.length = 0; for (let i = 0; i < n; i++) { __fin(); const a = performance.now(); __frame(); __fin(); d.push(performance.now() - a); } const med = (x) => x.length ? +[...x].sort((p, q) => p - q)[x.length >> 1].toFixed(1) : 0; const i = G.R.info.render; return { total: med(d), sombra: med(__sh), sombras: __sh.length + '/' + n, draws: i.calls, tris: i.triangles }; }, n);
  const zoom = (d) => page.evaluate((d) => { G.V.td = G.V.d = d; for (let i = 0; i < 4; i++) __frame(); }, d);

  const r = { tier };
  await shot('rosto'); r.rosto = await time();
  await zoom(14); await shot('zoom'); r.zoom = await time();
  // pasta, água, sangue e espuma sobre o rosto
  await page.evaluate(() => {
    const at = (x, y, z) => { const p = new G.T.Vector3(x, y, z), n = new G.T.Vector3(); G.H.snap(p, n); return [p, n]; };
    const [a, n] = at(-1.6, -.2, 6), [b] = at(1.6, -.2, 6), [c, m] = at(-1.2, -2.2, 6), [d] = at(1.2, -2.2, 6);
    G.paint.apply(a, b, n, .8, [.45, .55, .42], .35, 1, 3); G.paint.foam(c, d, m, .8, [.95, .97, 1], 1, 5);
    G.paint.add(a, a, n, .5, [0, 1, 0], 1); G.paint.add(b, b, n, .6, [1, 0, 0], 1);
  });
  await zoom(20); await shot('zoom-pasta'); r.pasta = await time();
  await page.evaluate(() => { G.V.tyy += 2.2; G.V.y = G.V.tyy; }); await zoom(9); await shot('pele');
  await page.evaluate(() => { G.V.ty = G.V.yaw = .55; }); await zoom(16); await shot('lado');
  r.res = await page.evaluate(() => [G.post.w, G.post.h]);
  r.fade = await page.evaluate(() => { const d = []; for (let i = 0; i < 5; i++) { __fin(); const a = performance.now(); G.paint.fade(G.paint.wet, [.012, 0, 0, 0]); G.R.setRenderTarget(G.paint.wet); const gl = G.R.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, G.paint.wet.texture.type === 1009 ? gl.UNSIGNED_BYTE : gl.FLOAT, G.paint.wet.texture.type === 1009 ? new Uint8Array(4) : new Float32Array(4)); d.push(performance.now() - a); G.R.setRenderTarget(null); } return +d.sort((a, b) => a - b)[2].toFixed(1); });
  r.icones = await page.evaluate(async () => {
    const ids = Object.keys(G.TOOLS).slice(0, 8), res = { n: ids.length }; for (const k in G.icons) delete G.icons[k];
    const l = __n.link, s = __n.sync, d = [];
    for (const id of ids) { __fin(); const a = performance.now(); await G.makeIcon(id); d.push(performance.now() - a); }
    res.piorMs = +Math.max(...d).toFixed(0); res.mediaMs = +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(0); res.shaders = __n.link - l; res.readbackSincrono = __n.sync - s; return res;
  });
  r.errs = errs.slice(0, 4);
  fs.writeFileSync(`${out}/${tier}.json`, JSON.stringify(r, null, 1));
  console.log(JSON.stringify(r));
  await ctx.close();
}
await browser.close(); server.close();
