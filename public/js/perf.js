// Ritmo de quadros, resolução dinâmica e painel de desempenho (?perf na URL).
import { Q, TIER, AUTO, TOUCH, GPU, BOOT, demote } from './device.js';

// Celular: degraus fixos, janela curta e média aparada. Picos longos contam (só acima de 3,5 s é pausa).
const MOBILE = TOUCH || BOOT.lite > 0;
const steps = () => { const a = [1, .8, .65, .55].filter(s => s >= Q.minScale - .001); if (a[a.length - 1] > Q.minScale + .001) a.push(Q.minScale); return a; };

// Ajusta a escala de resolução pelo tempo real entre quadros.
// Desce rápido, sobe devagar e espera mais a cada tentativa de subida que não se sustenta.
export class Governor {
  constructor() { this.level = 1; this.win = []; this.locked = 0; this.downs = 0; this.from30 = 0; this.scale = MOBILE ? steps()[1] ?? 1 : 1; this.lensExtra = 0; this.shadowExtra = 0; this.wait = 3; this.reset(1500); this.probe = false; this.floorBad = 0; this.from = null; this.idle = 0; }
  // escala cheia de novo (troca de qualidade)
  restart() { this.level = 0; this.scale = 1; this.lensExtra = this.shadowExtra = 0; this.downs = 0; this.locked = 0; this.reset(); }
  reset(skip = 500) { this.win.length = 0; this.t = 0; this.n = 0; this.good = 0; this.skip = skip; }
  // devolve true quando a resolução precisa ser refeita
  sample(ms, zoom) {
    if (MOBILE) return this.fast(ms, zoom);
    if (ms > 3500) return false; // pausa, troca de aba ou carregamento: não representa o desempenho
    if (this.skip > 0) { this.skip -= ms; return false; }
    this.t += ms; this.n++;
    if (this.t < 1500) return false;
    const avg = this.t / this.n; this.t = 0; this.n = 0;
    if (this.idle > 0) { this.idle--; return false; }
    if (avg > 22.5) {
      this.good = 0;
      // reduzimos duas vezes e nada melhorou: o limite não é a GPU (economia de energia a 30 Hz, CPU ocupada...)
      if (this.from && this.from.steps >= 2) {
        const { scale, avg: before } = this.from; this.from = null;
        if (avg > before * .92) { this.scale = scale; this.idle = 20; this.skip = 400; return true; }
      }
      if (this.probe) { this.wait = Math.min(24, this.wait * 2); this.probe = false; }
      if (this.scale > Q.minScale + .001) { this.from ||= { scale: this.scale, avg, steps: 0 }; this.from.steps++; this.scale = Math.max(Q.minScale, this.scale * (avg > 32 ? .82 : .9)); this.skip = 400; return true; }
      // já no piso: atualiza lupa e sombras com menos frequência
      if (this.lensExtra < 2) this.lensExtra++; else if (this.shadowExtra < 2) this.shadowExtra++;
      if (avg > 36 && ++this.floorBad === 4) demote();
    } else if (avg < 18.2) {
      this.from = null; this.probe = false; this.floorBad = 0;
      if (++this.good >= this.wait) {
        this.good = 0;
        if (this.shadowExtra) this.shadowExtra--; else if (this.lensExtra) this.lensExtra--;
        else if (this.scale < 1) { this.scale = Math.min(1, this.scale * 1.08); this.probe = true; this.skip = 400; return true; }
      }
    } else { this.good = 0; this.probe = false; }
    return false;
  }
  fast(ms, zoom) {
    if (ms > 3500 || ms <= 0) return false; // pausa ou troca de aba
    if (this.skip > 0 && ms < 250) { this.skip -= ms; return false; } // picos não são engolidos pela espera
    const w = this.win; w.push(ms); this.t += ms;
    const spikes = ms > 250 ? w.filter(x => x > 250).length : 0;
    if (!(spikes >= 2 || (w.length >= 4 && this.t >= 450) || w.length >= 30)) return false;
    // média aparada: descarta um engasgo isolado sem esconder uma sequência deles
    const s = [...w].sort((a, b) => a - b), cut = s.slice(Math.floor(s.length * .1), Math.max(1, Math.ceil(s.length * .75))), m = cut.reduce((a, b) => a + b, 0) / cut.length;
    const lock30 = s[0] > 31.5 && s[s.length - 1] < 35.5; // tela presa a 30 Hz (economia de bateria)
    this.win.length = 0; this.t = 0;
    const L = steps(), down = zoom ? 28 : 31;
    if (this.locked > 0) { this.locked--; if (lock30) return false; this.locked = 0; }
    if (m > down || spikes >= 2) {
      this.good = 0;
      // dois degraus sem mudar nada num quadro cravado em 33 ms: o limite é a tela, não a GPU
      if (lock30 && this.downs >= 2) { this.level = this.from30; this.scale = L[this.level]; this.locked = 40; this.downs = 0; this.skip = 300; return true; }
      if (this.probe) { this.wait = Math.min(24, this.wait * 2); this.probe = false; }
      if (this.level < L.length - 1) { if (!this.downs) this.from30 = this.level; this.downs++; this.level = Math.min(L.length - 1, this.level + (m > 55 ? 2 : 1)); this.scale = L[this.level]; this.skip = 250; return true; }
      if (this.lensExtra < 2) this.lensExtra++; else if (this.shadowExtra < 2) this.shadowExtra++;
      if (m > 45 && ++this.floorBad === 6) demote();
    } else {
      this.downs = 0;
      if (m < 19) {
        this.floorBad = 0;
        if (++this.good >= this.wait * 2) {
          this.good = 0; this.probe = false;
          if (this.shadowExtra) this.shadowExtra--; else if (this.lensExtra) this.lensExtra--;
          else if (this.level > 0) { this.level--; this.scale = L[this.level]; this.probe = true; this.skip = 250; return true; }
        }
      } else { this.good = 0; this.probe = false; }
    }
    return false;
  }
}

// ---------- medição por seção (só com ?perf) ----------
const PERF = new URLSearchParams(location.search).has('perf');
export const prof = { begin() {}, end() {}, ev() {}, wrap() {} };
const sec = {}, stack = [], events = new Map(), pend = [];
if (PERF) {
  let gl = null, ext = null, q = null, mark = 0;
  const S = (n) => sec[n] ||= { cpu: 0, max: 0, n: 0, gpu: 0, gmax: 0, gn: 0 };
  const open = (n) => { mark = performance.now(); if (ext) { q = { q: gl.createQuery(), n }; gl.beginQuery(ext.TIME_ELAPSED_EXT, q.q); } };
  // tempos exclusivos: ao entrar numa seção interna (sombra dentro da cena) a externa é pausada
  const close = () => { const n = stack[stack.length - 1], d = performance.now() - mark, x = S(n); x.cpu += d; x.max = Math.max(x.max, d); events.set(n, (events.get(n) || 0) + d); if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); pend.push(q); q = null; } };
  prof.init = (R) => { gl = R.getContext(); ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); };
  prof.begin = (n) => { if (stack.length) close(); stack.push(n); S(n).n++; open(n); };
  prof.end = () => { close(); stack.pop(); if (stack.length) open(stack[stack.length - 1]); };
  prof.ev = (n) => events.set(n, events.get(n) || 0);
  prof.wrap = (o, k, n) => { const f = o[k]; o[k] = function (...a) { prof.begin(n); try { return f.apply(this, a); } finally { prof.end(); } }; };
  prof.poll = () => { while (pend.length && gl.getQueryParameter(pend[0].q, gl.QUERY_RESULT_AVAILABLE)) { const p = pend.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(p.q, gl.QUERY_RESULT) / 1e6, x = S(p.n); x.gpu += ms; x.gn++; x.gmax = Math.max(x.gmax, ms); } gl.deleteQuery(p.q); } };
  prof.gpu = () => !!ext;
}

export function overlay(R, info) {
  if (!PERF) return () => {};
  prof.init(R);
  const spikes = []; let prev = '', programs = 0, txt = '';
  const el = document.createElement('pre');
  el.style.cssText = 'position:fixed;left:50%;top:45%;transform:translateX(-50%);z-index:20;margin:0;padding:6px 10px;border-radius:8px;background:rgba(0,0,0,.72);color:#9f9;font:11px/1.4 monospace;pointer-events:none';
  document.body.append(el);
  R.info.autoReset = false; // soma todos os passes do quadro
  let t = 0, times = [], cpu = 0;
  return (ms, work) => {
    // o intervalo medido agora é consequência do trabalho do quadro anterior
    if (ms > 120 && times.length + spikes.length) { const l = `${ms.toFixed(0)} ms ← ${prev || 'nada no jogo (driver/GPU)'}`; spikes.push(l); if (spikes.length > 4) spikes.shift(); console.warn('pico', l); }
    const np = R.info.programs?.length || 0, novo = np - programs; programs = np;
    prev = [...events].map(([n, v]) => v ? `${n} ${v.toFixed(0)}` : n).join(', ') + (novo > 0 ? `, +${novo} shader(s)` : ''); events.clear(); prof.poll();
    times.push(ms); cpu += work; t += ms;
    if (t >= 1000) {
      const s = [...times].sort((a, b) => a - b), avg = t / times.length, worst = s[Math.floor(s.length * .99)], p95 = s[Math.floor(s.length * .95)], i = info(), r = R.info, m = performance.memory;
      txt = Object.entries(sec).map(([n, x]) => `${n.padEnd(7)} cpu ${(x.cpu / Math.max(1, x.n)).toFixed(1)}/${x.max.toFixed(0)}${x.gn ? `  gpu ${(x.gpu / x.gn).toFixed(1)}/${x.gmax.toFixed(0)}` : ''}  ×${x.n}`).join('\n'); for (const k in sec) delete sec[k];
      el.textContent = `${(1000 / avg).toFixed(0)} FPS  (1% pior: ${(1000 / worst).toFixed(0)})\nquadro ${avg.toFixed(1)} ms  p95 ${p95.toFixed(0)}  CPU ${(cpu / times.length).toFixed(1)} ms\ndraws ${r.render.calls}  triângulos ${(r.render.triangles / 1000).toFixed(0)}k\ngeometrias ${r.memory.geometries}  texturas ${r.memory.textures}${m ? `\nheap ${(m.usedJSHeapSize / 1048576).toFixed(0)} MB` : ''}\nperfil ${TIER}${AUTO ? ' (auto)' : ''}  ${i.w}x${i.h}  escala ${i.scale.toFixed(2)}\n${GPU.slice(0, 48)}\n— ms médio/máx${prof.gpu() ? '' : ' (sem timer de GPU)'}\n${txt}${spikes.length ? '\n— picos\n' + spikes.join('\n') : ''}`;
      t = 0; times = []; cpu = 0;
    }
    r_reset(R);
  };
}
const r_reset = (R) => R.info.reset();
