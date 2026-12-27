// Auditoria por perfil: triângulos por objeto/passe, memória de GPU, tempos e captura determinística.
// Uso:  npm i --no-save playwright && npx playwright install --with-deps chromium
//       npm run build && node tools/audit.mjs dist saida [baixa,media,alta,ultra]
// Sem GPU o Chromium renderiza por software: os tempos servem só para comparar versões entre si.
import { createRequire } from 'module';
import fs from 'fs';
import { serve } from './serve.mjs';
const require = createRequire(process.env.PW_FROM || import.meta.url);
const { chromium } = require('playwright');

const root = process.argv[2] || 'dist', out = process.argv[3] || '/tmp/audit';
const tiers = (process.argv[4] || 'baixa,media,alta,ultra').split(',');
const char = process.argv[5] || 0; // índice do rosto (11, 12, 13 e 18 têm barba)
const port = 8800 + Math.floor(Math.random() * 90);
fs.mkdirSync(out, { recursive: true });
const server = await serve(root, port);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const desk = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 };
const mob = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

// roda antes do jogo: aleatoriedade fixa, sem laço automático e contagem das alocações de GPU
const init = () => {
  self.__TEST = 1;
  let a = 12345; self.__seed = (s) => { a = s; }; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  self.requestAnimationFrame = () => 0;
  const P = WebGL2RenderingContext.prototype, tex = new Map(), rb = new Map(), bound = {}; let brb = null, unit = 0;
  const bpp = (f) => ({ 0x881A: 8, 0x8814: 16, 0x822F: 4, 0x8229: 1, 0x822D: 2, 0x1903: 1, 0x81A5: 2, 0x822B: 2 }[f] || 4);
  const hook = (n, fn) => { const o = P[n]; P[n] = function (...x) { fn.apply(this, x); return o.apply(this, x); }; };
  hook('activeTexture', (u) => { unit = u; });
  hook('bindTexture', (t, o) => { bound[unit + ':' + (t >= 0x8515 && t <= 0x851A ? 0x8513 : t)] = o; });
  const cur = (t) => bound[unit + ':' + (t >= 0x8515 && t <= 0x851A ? 0x8513 : t)];
  const set = (o, k, v) => { if (!o) return; let m = tex.get(o); if (!m) tex.set(o, m = {}); m[k] = v; };
  hook('texStorage2D', (t, lv, f, w, h) => set(cur(t), 's', w * h * bpp(f) * (lv > 1 ? 4 / 3 : 1) * (t === 0x8513 ? 6 : 1)));
  hook('texStorage3D', (t, lv, f, w, h, d) => set(cur(t), 's', w * h * d * bpp(f)));
  hook('texImage2D', (...x) => { if (x[1] !== 0) return; const s = x[x.length - 1], w = x.length > 6 ? x[3] : s.width, h = x.length > 6 ? x[4] : s.height; set(cur(x[0]), x[0], w * h * bpp(x[2])); });
  hook('deleteTexture', (o) => tex.delete(o));
  hook('bindRenderbuffer', (t, o) => { brb = o; });
  hook('renderbufferStorage', (t, f, w, h) => rb.set(brb, w * h * bpp(f)));
  hook('renderbufferStorageMultisample', (t, s, f, w, h) => rb.set(brb, w * h * bpp(f) * Math.max(1, s)));
  hook('deleteRenderbuffer', (o) => rb.delete(o));
  self.__mem = () => { let t = 0; for (const m of tex.values()) for (const v of Object.values(m)) t += v; for (const v of rb.values()) t += v; return +(t / 1048576).toFixed(1); };
};

for (const tier of tiers) {
  const ctx = await browser.newContext(tier === 'ultra' ? desk : mob), page = await ctx.newPage(), errs = [];
  page.setDefaultTimeout(600000);
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || /THREE\.|GL_|WARNING: 0:/.test(m.text())) errs.push(m.text().slice(0, 400)); });
  await page.route(/fonts\.g/, (r) => r.abort());
  await page.addInitScript(init);
  const t0 = Date.now();
  await page.goto(`http://localhost:${port}/?q=${tier}&char=${char}`);
  await page.waitForFunction(() => self.G && G.ready, null, { timeout: 500000, polling: 250 });
  const loadMs = Date.now() - t0;
  const res = await page.evaluate(async () => {
    const R = G.R, gl = R.getContext(), px = new Uint8Array(4);
    let by = {}, calls = 0, tris = 0;
    const draw0 = R.renderBufferDirect;
    R.renderBufferDirect = function (cam, scene, geo, mat, obj, group) {
      const a = R.info.render.triangles, c = R.info.render.calls; draw0.call(this, cam, scene, geo, mat, obj, group);
      const d = R.info.render.triangles - a; if (R.info.render.calls === c) return;
      const at = geo.attributes, n = at.position?.count;
      let name = at.aFA && !obj.material.uniforms ? 'pele' : at.iP ? 'pelos' : n === 301 * 35 || obj.userData.lod === 'cap' ? (obj.material.transparent ? 'touca' : 'cabeloTouca')
        : geo.parameters?.widthSegments === 60 || obj.userData.lod === 'cama' ? 'cama' : at.color && at.uv && n > 1500 && obj.material.sheen !== undefined ? 'pano' : obj.isInstancedMesh ? 'gotas' : obj.isPoints ? 'névoa' : `outros:${geo.type.replace('Geometry', '')}:${(geo.index?.count || n) / 3}`;
      if (mat.isMeshDepthMaterial) name += '/sombra'; else if (cam.isPerspectiveCamera && cam.fov < 20) name += '/lupa';
      by[name] = (by[name] || 0) + d; calls++; tris += d;
    };
    const frame = () => { const a = performance.now(); G.tick(1 / 60); const b = performance.now(); G.draw(); R.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [b - a, performance.now() - b]; };
    // mesma semente logo antes de gerar o rosto (o three consome Math.random em UUIDs, o que varia entre versões)
    const who = +new URLSearchParams(location.search).get('char') || 0; self.__seed(777); await G.loadChar(who); G.home?.(true);
    frame(); frame();
    const run = (n) => {
      by = {}; calls = tris = 0; const c = [], d = [];
      for (let i = 0; i < n; i++) { const [a, b] = frame(); c.push(a); d.push(b); }
      const med = (x) => +[...x].sort((p, q) => p - q)[x.length >> 1].toFixed(1);
      return { cpuMs: med(c), frameMs: med(d), calls: Math.round(calls / n), tris: Math.round(tris / n), by: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, Math.round(v / n)])) };
    };
    const full = run(3);
    return { full, buffer: [G.post.w, G.post.h], texMB: self.__mem(), geo: R.info.memory.geometries, tex: R.info.memory.textures, heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576) };
  });
  await page.screenshot({ path: `${out}/${tier}.png` });
  const zoom = await page.evaluate(() => { G.V.td = 14; G.V.d = 14; for (let i = 0; i < 3; i++) { G.tick(1 / 60); G.draw(); } return 1; });
  if (zoom) await page.screenshot({ path: `${out}/${tier}-zoom.png` });
  const r = { tier, loadMs, ...res, errs: errs.slice(0, 6) };
  fs.writeFileSync(`${out}/${tier}.json`, JSON.stringify(r, null, 1));
  console.log(JSON.stringify(r));
  await ctx.close();
}
await browser.close(); server.close();
