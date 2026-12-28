// Matéria extraída em 3D. O cordão é extrudado devagar pelo poro: cada trecho guarda a direção em que saiu
// (reto, amassado, espiral), depois dobra com o próprio peso. Tudo que gruda acompanha a deformação da pele.
import * as T from '../three.module.min.js';
import { makeSebum, NOISE } from './skin.js';
import { BOOT } from './device.js';
const NR = 26, NS = 8, POOL = 100, VPS = (NR + 2) * NS, v0 = new T.Vector3(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), e0 = new T.Vector3();
const h1 = (x) => { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s); }, nz = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h1(i) * (1 - u) + h1(i + 1) * u; }, rnd = (a, b) => a + Math.random() * (b - a);
// altura exata da pele no centro do poro (igual a lesH(0) em skin.js) para o cordão nascer dentro do furo sem paralaxe
function poreH(l) {
  const k = 1 - Math.min(1, l.prog || 0), head = l.head * (1 - .55 * Math.min(1, l.prog || 0)) > .02 ? 1 : 0;
  const blk = l.type == 4 || l.type == 7, por = l.type == 6 || l.type == 9;
  const bk = blk ? (l.seed < .42 ? 1 : l.seed < .72 ? 2 : 3) : por ? (l.seed < .36 ? 1 : l.seed < .56 ? 2 : l.seed < .74 ? 3 : 0) : 0;
  let h;
  if (bk == 1) h = l.H * .22 * (.2 + .8 * k) + Math.max(l.H * 1.55, l.R * .22) * k * head;
  else if (bk == 2) h = l.H * .18 * (.2 + .8 * k) + Math.max(l.H * 1.25, l.R * .16) * k * head;
  else if (bk == 3) { const pit = Math.max(Math.abs(l.H) * 1.25, l.R * .15) * k; h = -pit + pit * .46 * head; }
  else h = l.H * (.22 + .78 * k) + l.H * .42 * k * head;
  if (l.hole > .0005) h -= Math.min(l.hole * 1.7, .11);
  return h - Math.min(.012, (l.th || .02) * .55);
}
// Envia só as instâncias vivas, inclusive depois de um quadro vazio ou sem render.
function uploadInstances(mesh, count) {
  mesh.count = count;
  if (BOOT.mobile && !count) return;
  function update(a) {
    if (BOOT.mobile) { a.clearUpdateRanges(); a.addUpdateRange(0, count * a.itemSize); }
    a.needsUpdate = true;
  }
  update(mesh.instanceMatrix);
  if (mesh.instanceColor) update(mesh.instanceColor);
}

export class Matter {
  constructor(group, H) { this.H = H; const g = this.g = new T.BufferGeometry(), n = POOL * VPS; this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3); this.col = new Float32Array(n * 3); const id = []; for (let s = 0; s < POOL; s++) for (let r = 0; r < NR + 1; r++) for (let k = 0; k < NS; k++) { const a = s * VPS + r * NS + k, b = s * VPS + r * NS + (k + 1) % NS; id.push(a, b, a + NS, b, b + NS, a + NS); }
    for (const [k, a] of [['position', this.pos], ['normal', this.nor], ['color', this.col]]) { const A = new T.BufferAttribute(a, 3); A.setUsage(T.DynamicDrawUsage); g.setAttribute(k, A); } g.setIndex(id); g.boundingSphere = new T.Sphere(new T.Vector3(), 60); this.off = { value: Array.from({ length: POOL }, () => new T.Vector3()), vps: VPS }; const m = new T.Mesh(g, makeSebum({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -900 }, this.off)); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; group.add(m); this.free = [...Array(POOL).keys()]; this.S = [];
    this.NB = 900; this.bits = new T.InstancedMesh(new T.SphereGeometry(1, 10, 7), makeSebum({ vertexColors: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -700 }), this.NB); this.water = new T.InstancedMesh(new T.SphereGeometry(1, 14, 10), new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .02, transparent: true, opacity: .17, clearcoat: 1, clearcoatRoughness: .02, depthWrite: false, ior: 1.33 }), 300); this.blood = new T.InstancedMesh(new T.SphereGeometry(1, 18, 12), new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .06, clearcoat: 1, clearcoatRoughness: .02, ior: 1.38, reflectivity: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -500 }), 60);
    // bolhas de espuma: película fina com reflexo e borda iridescente
    const bm = new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 n,p;void main(){vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.);n=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);p=m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 n,p;void main(){vec3 N=normalize(n),V=-normalize(p);float f=1.-abs(dot(N,V));float r=pow(f,2.6);vec3 ir=.5+.5*cos(6.2831*(vec3(0.,.33,.67)+f*1.7));vec3 L=normalize(vec3(-.42,.62,.66));vec3 h=normalize(L+V);float s=pow(max(dot(N,h),0.),260.)*2.4+pow(max(dot(-N*vec3(1.,1.,-1.),h),0.),90.)*.5;vec2 w=N.xy-vec2(-.42,.46);float win=smoothstep(.13,.09,abs(w.x+w.y*.2))*smoothstep(.17,.12,abs(w.y));gl_FragColor=vec4(mix(vec3(1.),ir,.35)*(.85*r+.35)+s+win*1.1,clamp(.07+r*.95+s+win*.7,0.,.97));}' }); this.foam = new T.InstancedMesh(new T.SphereGeometry(1, 20, 14), bm, 360); this.foam.renderOrder = 4;
    for (const x of [this.bits, this.water, this.blood, this.foam]) { x.frustumCulled = false; x.count = 0; group.add(x); } this.bits.setColorAt(0, new T.Color()); this.blood.setColorAt(0, new T.Color()); this.cB = new T.Color(.21, .004, .006); this.cB2 = new T.Color(.12, .002, .003); this.bits.castShadow = true; this.B = []; this.W = []; this.D = []; this.F = []; this.J = []; this.o = new T.Object3D(); }
  reset() { this.S.forEach(s => this.zero(s)); this.S = []; this.free = [...Array(POOL).keys()]; this.B = []; this.W = []; this.D = []; this.F = []; this.J = []; this.range(); }
  strand(l, o = {}) { if (!this.free.length) { let i = this.S.findIndex(s => s.st == 'rest' && !s.fade); if (i < 0) i = this.S.findIndex(s => s.st == 'free'); if (i < 0) i = 0; this.conv?.(this.S[i]); this.kill(this.S[i]); } const slot = this.free.pop(), n = l.n, t = new T.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).cross(n).normalize(), max = o.len ?? l.len, th = o.th ?? l.th; const s = { slot, l, len: 0, q: 0, max, th, n: n.clone(), t, b: new T.Vector3().crossVectors(n, t), base: l.p.clone().addScaledVector(n, poreH(l)), P: [], st: 'grow', age: 0, seed: l.seed * 100 + Math.random() * 50, amt: 1, type: l.type, mode: o.mode || l.mode, bloody: 0, vid: this.H.nearest(l.p), wait: o.wait || null };
    s.rate = o.rate ?? (l.burst ? 3.2 : l.type == 3 ? rnd(.26, .46) : l.type == 7 ? rnd(.22, .38) : l.type < 3 ? rnd(.24, .44) : rnd(.18, .34)); s.ln = rnd(.22, .55); s.lump = s.mode == 'amassado' ? .62 : l.type == 3 ? .42 : l.type < 3 ? .3 : .14; s.flat = s.mode == 'amassado' ? .72 : s.mode == 'espiral' ? .9 : 1; s.bend = { reto: .66, amassado: .82, espiral: .70, dobra: .16, partes: .5 }[s.mode] ?? .35; s.seg = Math.max(.010, max / (NR - 2)); if (l.type == 8) { s.ball = 1; s.th = l.th * 1.25; s.seg = s.th * 2 / (NR - 1); s.max = s.th * 2; s.rate = .16; } s.P.push({ p: s.base.clone(), q: s.base.clone(), k: 0 }); this.S.push(s); this.range(); return s; }
  // direção instantânea de saída: sai reto do centro do furo e só entorta/enrola depois de passar pela borda
  dir(s, u) { const o = e0.copy(s.n); if (s.ball) return o; const m = s.mode, w = u / s.th, th0 = Math.min(1, u / Math.max(s.th * 2.4, .035)), lat = th0 * th0; if (lat < .001) return o; if (m == 'amassado') { const f = .30; o.multiplyScalar(1 - .50 * lat).addScaledVector(s.t, (nz(w * f + s.seed) - .5) * 3.6 * lat).addScaledVector(s.b, (nz(w * f * 1.23 + s.seed + 40) - .5) * 3.6 * lat); } else if (m == 'espiral') { const a = w / 2.05 + s.seed; o.multiplyScalar(1 - .64 * lat).addScaledVector(s.t, Math.cos(a) * lat).addScaledVector(s.b, Math.sin(a) * lat); } else if (m == 'reto') o.addScaledVector(s.t, (s.ln * .85 + .22 * Math.sin(w * .28 + s.seed)) * lat).addScaledVector(s.b, .18 * (nz(w * .24 + s.seed + 13) - .5) * lat); else o.addScaledVector(s.t, (s.ln + .12 + .5 * (nz(w * .10 + s.seed) - .5)) * lat).addScaledVector(s.b, .5 * (nz(w * .12 + s.seed + 9) - .5) * lat); return o.normalize(); }
  extrude(s, dl) { while (dl > 1e-6) { const d = Math.min(dl, s.seg * .5); dl -= d; s.len += d; const e = this.dir(s, s.len), P = s.P, L = P.length; const em = v1.copy(s.n).multiplyScalar(.65).addScaledVector(e, .35).normalize(); for (let i = 0; i < L - (L > 1 ? 1 : 0); i++) { const dist = L > 1 ? (L - 1) - i : 1; const dirV = dist <= 1 ? s.n : dist == 2 ? em : e; P[i].p.addScaledVector(dirV, d); P[i].q.addScaledVector(dirV, d); } if (L == 1) { P.push({ p: s.base.clone(), q: s.base.clone(), k: 0 }); continue; } if (P[L - 2].p.distanceTo(s.base) > s.seg && L < NR) { P.push({ p: s.base.clone(), q: s.base.clone(), k: 0 }); if (L >= 3) P[L - 3].k = P[L - 3].p.distanceTo(P[L - 1].p); } } }
  grow(s, dl) { if (s.st == 'grow') s.q += dl; }
  release(s, v) { if (s.st != 'grow') return; s.st = 'free'; s.age = 0; while (s.P.length < 3) { const p = s.P[s.P.length - 1].p.clone().addScaledVector(s.n, -.01); s.P.push({ p, q: p.clone(), k: 0 }); } s.P.forEach((a) => { a.q.copy(a.p); if (v) a.q.addScaledVector(v, -1); }); s.onRel?.(s); }
  // parte o cordão em dois no ponto onde o metal encostou
  split(s) { const n = s.P.length; if (n < 7 || !this.free.length) return null; let k = s.P.findIndex(a => a.hit); k = Math.max(3, Math.min(n - 4, k < 0 ? n >> 1 : k)); const f = k / (n - 1), T2 = s.P.slice(k).map(a => ({ p: a.p.clone(), q: a.q.clone(), k: a.k })), o = this.strand(s.l, { len: s.len * (1 - f), th: s.th * .96, mode: s.mode }); if (s.dead) return null; o.P = T2; o.len = s.len * (1 - f); o.seg = s.seg; o.cut = 1; o.st = 'free'; o.vid = s.vid; o.base.copy(s.base); o.seed = s.seed + 7; o.nb = s.nb = (s.nb || 0) + 1; s.P.length = k + 1; s.P[k].k = s.P[k - 1].k = 0; s.len *= f; s.age = o.age = 0; s.st = 'free'; return o; }
  zero(s) { const a = s.slot * VPS * 3; this.pos.fill(0, a, a + VPS * 3); this.off.value[s.slot].set(0, 0, 0); this.up(s); }
  // desenha só a faixa de slots em uso (os vazios são triângulos de área zero, mas custariam vértices a cada passe)
  range() { if (!BOOT.packW) return; let lo = POOL, hi = -1; for (const s of this.S) { if (s.slot < lo) lo = s.slot; if (s.slot > hi) hi = s.slot; } const n = (NR + 1) * NS * 6; this.g.setDrawRange(hi < 0 ? 0 : lo * n, hi < 0 ? 0 : (hi - lo + 1) * n); }
  up(s) { const a = s.slot * VPS * 3; for (const k of ['position', 'normal', 'color']) { const A = this.g.getAttribute(k); A.addUpdateRange(a, VPS * 3); A.needsUpdate = true; } }
  kill(s) { this.zero(s); const i = this.S.indexOf(s); if (i >= 0) this.S.splice(i, 1); this.free.push(s.slot); s.dead = 1; this.range(); }
  mid(s) { return s.P[s.P.length >> 1].p; }
  bit(p, v, r, col, o) { if (this.B.length >= this.NB) this.B.shift(); const b = { p: p.clone(), v: v.clone(), r, col: new T.Color(...col), st: 0, n: new T.Vector3(0, 0, 1), life: 0, a: Math.random() * 6.3, e: 1, ...o }; this.B.push(b); return b; }
  // estouro: jato que sobe em direção à câmera, abre em leque e cai espalhado pelo rosto
  spurt(l, big) { const n = 12 + big * 26 | 0, sd = l.seed * 60; this.J.push({ l, n, k: 0, t: 0, d: .16 + big * .30, big, ax: v0.copy(l.n).multiplyScalar(.75).add(v1.set(nz(sd) - .5, nz(sd + 5) - .5, 0).multiplyScalar(.7)).clone() }); }
  drop(p, n, r, pus, o) { if (this.D.length > 55) this.D.shift(); const left = r * 4.8, d = { p: p.clone(), n: n.clone(), dir: new T.Vector3(0, -1, 0), r: .01, R: r, run: 0, left, left0: left, age: 0, pus: pus ? new T.Color(...pus) : null, vid: this.H.nearest(p), ...o }; this.D.push(d); return d; }
  tear(p, n, R) { if (this.W.length > 295) this.W.shift(); const w = { p: p.clone(), n: n.clone(), r: R * .2, R, run: 0, life: 22, vid: this.H.nearest(p) }; this.W.push(w); return w; }
  bead(p, n, r) { if (this.W.length > 295) this.W.shift(); this.W.push({ p: p.clone(), n: n.clone(), r, run: Math.random() < .12 ? 1 : 0, life: 10 + Math.random() * 14, vid: this.H.nearest(p) }); }
  bubble(p, n, r, h) { if (this.F.length > 355) this.F.shift(); this.F.push({ p: p.clone(), n: n.clone(), r: .003, R: r, h, life: rnd(1.2, 6.5) * (.6 + 4 * r), vid: this.H.nearest(p), w: Math.random() * 9 }); }
  step(dt, ctx) { const H = this.H; dt = Math.min(dt, .033);
    for (let si = this.S.length - 1; si >= 0; si--) { const s = this.S[si]; s.age += dt; const P = s.P, off = this.off.value[s.slot]; if (s.st == 'grow' && s.l) { s.base.copy(s.l.p).addScaledVector(s.n, poreH(s.l)); if (P.length) { P[P.length - 1].p.copy(s.base); P[P.length - 1].q.copy(s.base); } } if (s.hold || s.st == 'stick') off.set(0, 0, 0); else if (s.pk != null) ctx.pinOff(s.pk, off); else ctx.off(s.vid, s.st == 'grow' && s.l ? s.l.p : s.base, s.n, off);
      if (s.st == 'grow' && !s.hold && s.q > 0 && !(s.wait && !s.wait.dead && s.wait.st == 'grow')) { const puls = .55 + .9 * nz(s.age * 2.6 + s.seed), dl = Math.min(s.q, s.rate * puls * dt * (s.end ? 1.25 : 1) * (1 + s.q * 1.1)); s.q -= dl; this.extrude(s, dl); ctx.ooze?.(s, dl); }
      if (s.st == 'grow' && s.end && s.q <= .004 && !s.hold) this.release(s, s.end);
      if (s.hold) { const tip = s.hold; const n = P.length; if (s.q > 0) { this.extrude(s, s.q); s.q = 0; }
        if (s.st == 'grow') { // sai reto pelo furo, no sentido da pele, e só então faz a curva até a ferramenta
          const L = s.l, b0 = s.b0 ||= new T.Vector3(); b0.copy(s.base).add(ctx.off(s.vid, s.base, s.n, v0)); const D = v1.copy(tip).sub(b0).length(), up = Math.min(D * .62, .10 + s.th * 5), c1 = s.c1 ||= new T.Vector3(); c1.copy(b0).addScaledVector(s.n, up);
          for (let i = 0; i < n; i++) { const e = n > 1 ? 1 - i / (n - 1) : 1, a = 1 - e, p = P[i].p; v0.copy(b0).multiplyScalar(a * a).addScaledVector(c1, 2 * a * e).addScaledVector(tip, e * e).addScaledVector(s.t, Math.sin(e * 9 + s.seed) * s.th * .45 * Math.min(1, e * 5) * Math.min(1, a * 5)); p.lerp(v0, i == n - 1 ? 1 : .55);
            const d = v1.copy(p).sub(b0), hn = d.dot(s.n), lat = Math.sqrt(Math.max(0, d.lengthSq() - hn * hn)); if (i < n - 1) { const out = Math.min(1, lat / (s.th * 1.2)); if (lat < s.th * 2.2) { const m = s.th * 1.15 * out; if (hn < m) p.addScaledVector(s.n, m - hn); } v1.copy(p); H.snap(v1, v2); const g = v3.copy(p).sub(v1).dot(v2), r2 = lat * lat / (L.R * L.R + 1e-5), need = s.th * 1.15 * out + Math.max(0, ctx.off(s.vid, v1, v2, v3).dot(v2)) + Math.max(0, L.H) * (1 - .7 * L.prog) * Math.exp(-1.1 * r2) * out + .006; if (g < need) p.addScaledVector(v2, need - g); }
            P[i].q.copy(p); } this.mesh(s); continue; }
        for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0; v0.copy(tip).lerp(s.st == 'grow' ? s.base : v1.copy(tip).addScaledVector(ctx.down, s.len), t); v0.addScaledVector(ctx.down, Math.sin(t * Math.PI) * s.len * .16).addScaledVector(s.t, Math.sin(t * 9 + s.seed) * s.th * .5); P[i].p.lerp(v0, .5); if (s.st != 'grow') { const pn = H.penS(P[i].p) + s.th; if (pn > 0 && P[i].p.z > -4) { v1.copy(P[i].p); H.snap(v1, v2); P[i].p.addScaledVector(v2, pn); } } P[i].q.copy(P[i].p); } this.mesh(s); continue; }
      if (s.st == 'stick' && !s.fade) {
        const L0 = P.length, ai = Math.min(s.ai || 0, L0 - 1), g = 6.8;
        for (let i = 0; i < L0; i++) {
          const a = P[i];
          if (i == ai) { a.p.copy(s.loc[ai]).applyMatrix4(ctx.con.m); a.q.copy(a.p); }
          else { v0.copy(a.p).sub(a.q).multiplyScalar(.85); a.q.copy(a.p); a.p.add(v0).addScaledVector(ctx.down, g * dt * dt); }
        }
        for (let it = 0; it < 6; it++) {
          for (let i = 0; i < L0 - 1; i++) {
            const a = P[i].p, b = P[i + 1].p; v0.copy(b).sub(a);
            const L = v0.length() || 1e-5, f = (L - s.seg) / L;
            if (i == ai) b.addScaledVector(v0, -f);
            else if (i + 1 == ai) a.addScaledVector(v0, f);
            else { a.addScaledVector(v0, f * .5); b.addScaledVector(v0, -f * .5); }
          }
          // preserva a curvatura natural do cravo em vez de esticar duro como um palito
          for (let i = 0; i < L0 - 2; i++) {
            const a = P[i], c = P[i + 2]; if (!a.k) continue;
            v0.copy(c.p).sub(a.p); const L = v0.length() || 1e-5, f = (L - a.k) / L * .36 * s.bend;
            if (i != ai) a.p.addScaledVector(v0, f);
            if (i + 2 != ai) c.p.addScaledVector(v0, -f);
          }
          P[ai].p.copy(s.loc[ai]).applyMatrix4(ctx.con.m);
        }
        for (let i = 0; i < L0; i++) {
          if (i == ai) continue;
          const a = P[i]; v0.copy(a.p); H.snap(v0, v1);
          const h = v2.copy(a.p).sub(v0).dot(v1) - s.th * .78 - ctx.pad(v0);
          if (h < 0 && a.p.z > -4) { a.p.addScaledVector(v1, Math.min(.06, -h)); a.q.lerp(a.p, .78); }
        }
        this.mesh(s); continue;
      }
      const con = !s.fade && s.age > (s.nc || 0) && ctx.con.near(this.mid(s)) ? ctx.con : null; if (s.st == 'rest' && !s.fade) { let k = 0; if (con && !ctx.con.c.blade) for (let i = 0; i < P.length; i += 2) { v0.copy(P[i].p); if (con.push(v0, s.th * .8, P[i].p)) { k = 1; break; } } if (!k) continue; s.st = 'free'; s.age = 1.4; P.forEach(a => a.q.copy(a.p)); }
      if (s.fade) { s.amt -= dt * 3.2; if (s.to) P.forEach(a => a.p.lerp(s.to, Math.min(1, dt * 16))); if (s.amt <= 0) { this.kill(s); continue; } this.mesh(s); continue; }
      // peso: quanto maior, mais o topo dobra e cai
      const L0 = P.length, long = Math.min(1, s.len / .55), g = s.ball ? 4 : (s.st == 'grow' ? (1.8 + 9 * long * long) * (s.mode == 'amassado' ? .55 : s.mode == 'espiral' ? .6 : 1) : 6.5), end = s.st == 'grow' ? L0 - 1 : L0; for (let i = 0; i < end; i++) { const a = P[i]; v0.copy(a.p).sub(a.q).multiplyScalar(s.st == 'grow' ? .80 : .90); a.q.copy(a.p); a.p.add(v0).addScaledVector(ctx.down, g * dt * dt); }
      const sk = Math.ceil(s.th * 1.7 / s.seg) + 1, rr = s.th * 1.45; for (let it = 0; it < 5; it++) { for (let i = 0; i < L0 - 1; i++) { const a = P[i].p, b = P[i + 1].p; v0.copy(b).sub(a); const L = v0.length() || 1e-5, f = (L - s.seg) / L * .5; if (s.st == 'grow' && i + 1 == L0 - 1) { if (L > s.seg) a.addScaledVector(v0, f * 2); } else { a.addScaledVector(v0, f); b.addScaledVector(v0, -f); } }
        if (s.st == 'grow' && L0 >= 2) { const nk = P[L0 - 2].p; v0.copy(nk).sub(s.base); const hn = Math.max(.004, v0.dot(s.n)); v1.copy(s.base).addScaledVector(s.n, hn); nk.lerp(v1, .95); if (L0 >= 3) { const nk2 = P[L0 - 3].p; v0.copy(nk2).sub(s.base); const hn2 = v0.dot(s.n); if (hn2 < s.th * 1.4) { v1.copy(s.base).addScaledVector(s.n, Math.max(hn + .004, hn2)); nk2.lerp(v1, .45); } } }
        for (let i = 0; i < L0 - 2; i++) { const a = P[i], c = P[i + 2]; if (!a.k) continue; v0.copy(c.p).sub(a.p); const L = v0.length() || 1e-5, f = (L - a.k) / L * .5 * s.bend; a.p.addScaledVector(v0, f); if (!(s.st == 'grow' && i + 2 >= L0 - 2)) c.p.addScaledVector(v0, -f); if (it == 4) a.k += (L - a.k) * Math.min(1, dt * (s.mode == 'dobra' ? 1.6 : .5)); }
        if (it > 2 && !s.ball && s.mode != 'reto') for (let i = 0; i < L0; i++) for (let j = i + sk; j < L0; j++) { const a = P[i].p, b = P[j].p; v0.copy(b).sub(a); const L = v0.length(); if (L < rr && L > 1e-5) { v0.multiplyScalar((rr - L) / L * .4); a.sub(v0); if (j < (s.st == 'grow' ? L0 - 2 : L0 - 1)) b.add(v0); } } }
      if (s.st == 'grow' && L0 >= 2) { const nk = P[L0 - 2]; v0.copy(nk.q).sub(s.base); const hq = v0.dot(s.n); v1.copy(s.base).addScaledVector(s.n, Math.max(.002, hq)); nk.q.lerp(v1, .85); }
      const mouthR2 = (s.th * 2.5 + .02) ** 2;
      if (con) { const cEnd = s.st == 'grow' ? Math.max(0, end - 1) : end; let nt = 0; for (let i = 0; i < cEnd; i++) { const a = P[i]; if (s.st == 'grow' && a.p.distanceToSquared(s.base) < mouthR2) { a.hit = 0; continue; } const k = con.push(a.p, s.th * .8, a.q); if (k) { a.q.copy(a.p); a.hit = 1; nt++; if (nt < 4) ctx.touch?.(s, k, dt); } else a.hit = 0; } if (nt) { let str = 0; for (let i = 0; i < L0 - 1; i++) str += P[i].p.distanceTo(P[i + 1].p); str /= s.seg * (L0 - 1); s.ct2 = (s.ct2 || 0) + dt * Math.min(3, ctx.spd() * .16); if (s.st == 'grow' ? str > 1.85 && s.len > .08 : s.ct2 > .72) { s.ct2 = 0; if (ctx.snag(s)) { this.mesh(s); continue; } } } else s.ct2 = 0; }
      if (s.st == 'free' && s.age > .1) for (const a of P) { v0.copy(a.p); H.snap(v0, v1); const h = v2.copy(a.p).sub(v0).dot(v1) - s.th * .72 - ctx.pad(v0); if (h < 0 && a.p.z > -4) { a.p.addScaledVector(v1, Math.min(.05, -h)); a.q.lerp(a.p, .86); } } else if (s.st == 'grow') for (let i = 0; i < L0 - 2; i++) { const a = P[i].p, h = v0.copy(a).sub(s.base).dot(s.n) - s.th * .7; if (a.distanceToSquared(s.base) > .03) { v0.copy(a); H.snap(v0, v1); const g2 = v2.copy(a).sub(v0).dot(v1) - s.th * .85; if (g2 < 0) { a.addScaledVector(v1, Math.min(.06, -g2)); P[i].q.lerp(a, .80); } } else if (h < 0) { a.addScaledVector(s.n, -h); P[i].q.lerp(a, .7); } }
      if (con && s.st != 'rest') { const cEnd = s.st == 'grow' ? Math.max(0, end - 1) : end; for (let i = 0; i < cEnd; i++) { if (s.st == 'grow' && P[i].p.distanceToSquared(s.base) < mouthR2) continue; if (con.push(P[i].p, s.th * .8)) P[i].q.copy(P[i].p); } }
      if (s.st == 'free' && s.age > 2.4) { s.st = 'rest'; { let lo = 9; for (const a of P) { v0.copy(a.p); H.snap(v0, v1); lo = Math.min(lo, v2.copy(a.p).sub(v0).dot(v1)); } H.snap(v0.copy(this.mid(s)), v1); const m = lo - s.th * .8 - ctx.pad(v0); if (m > 0 || m < -.01) for (const a of P) a.p.addScaledVector(v1, -m); } s.vid = H.nearest(this.mid(s)); } this.mesh(s); }
    // jatos
    for (let k = this.J.length - 1; k >= 0; k--) { const j = this.J[k]; j.t += dt; const want = Math.min(j.n, Math.ceil(j.n * j.t / j.d)); while (j.k < want) { const f = 1 - j.k / j.n, sp = rnd(13, 27) * (.55 + .45 * f) * (.75 + .4 * j.big), a = rnd(0, 6.283), sd = Math.pow(Math.random(), .7) * rnd(1.5, 6.5); v0.copy(ctx.up).multiplyScalar(sp).addScaledVector(j.ax, sp * .35); v0.x += Math.cos(a) * sd; v0.y += Math.sin(a) * sd; this.bit(v1.copy(j.l.p).addScaledVector(j.l.n, .05), v0, rnd(.010, .030) * (1 + j.big * .9) * (Math.random() < .14 ? 1.7 : 1), j.l.tint, { jet: 1 }); j.k++; } if (j.k >= j.n) this.J.splice(k, 1); }
    for (let k = this.B.length - 1; k >= 0; k--) { const b = this.B[k]; if (b.to) { b.life += dt; b.p.lerp(b.to, Math.min(1, dt * 14)); b.r *= 1 - dt * 2; if (b.life > .28) { this.B.splice(k, 1); continue; } } else if (!b.st) { b.v.addScaledVector(ctx.fall, 58 * dt).multiplyScalar(1 - dt * .35); b.p.addScaledVector(b.v, dt); b.life += dt; v0.copy(b.p); H.snap(v0, v1); if (b.life > .05 && v2.copy(b.p).sub(v0).dot(v1) < b.r * .4 + ctx.pad(v0) && b.p.z > -5) { b.p.copy(v0).addScaledVector(v1, b.r * .22 + ctx.pad(v0)); b.n.copy(v1); b.st = 1; b.e = rnd(1, 1.7); b.vid = H.nearest(b.p); ctx.land?.(b); if (b.jet && b.r > .026 && Math.random() < .35) { const d = this.drop(b.p, v1, b.r * 1.5, [b.col.r, b.col.g, b.col.b]); d.r = d.R; d.run = 1; d.left = rnd(.2, .9); ctx.dropped?.(d); } } if (b.life > 2.4) { this.B.splice(k, 1); continue; } } if (b.fade) { b.r -= dt * .3; if (b.r < .004) { this.B.splice(k, 1); continue; } } }
    const o = this.o, Z = v3.set(0, 1, 0); this.B.forEach((b, i) => { o.position.copy(b.p); if (b.st) { if (b.pk != null) o.position.add(ctx.pinOff(b.pk, v0)); else if (b.vid != null) o.position.add(ctx.off(b.vid, b.p, b.n, v0)); o.quaternion.setFromUnitVectors(Z, b.n); o.rotateY(b.a); o.scale.set(b.r * 1.35 * b.e, b.r * .5, b.r * 1.2 / b.e); } else { const sp = b.v.length(); o.quaternion.setFromUnitVectors(Z, v0.copy(b.v).multiplyScalar(1 / (sp || 1))); const st = Math.min(2.2, 1 + sp * .035); o.scale.set(b.r / Math.sqrt(st), b.r * st, b.r / Math.sqrt(st)); } o.updateMatrix(); this.bits.setMatrixAt(i, o.matrix); this.bits.setColorAt(i, b.col); }); uploadInstances(this.bits, this.B.length);
    // sangue e pus: a gota cresce, segue o relevo pela gravidade, seca curto e vai diminuindo com o tempo
    this.D.forEach((d, i) => {
      d.age = (d.age || 0) + dt;
      if (!d.run) {
        d.r += (d.R - d.r) * Math.min(1, dt * (d.pus ? 2.4 : 1.8));
        if (d.r > d.R * .90 && d.R > (d.pus ? .032 : .055)) d.run = 1;
        else if (d.age > 3.5) d.r -= dt * .014;
      } else if (d.left > 0) {
        v0.copy(ctx.down).addScaledVector(d.n, -ctx.down.dot(d.n));
        const sl = v0.length();
        if (sl > .01) {
          v0.divideScalar(sl);
          // leve desvio lateral apenas no plano tangente da pele
          v2.crossVectors(d.n, v0).normalize();
          const drift = (nz(d.p.y * 6 + 40 * d.R) - .5) * (d.pus ? .28 : .20);
          v0.addScaledVector(v2, drift).normalize();
          d.dir.lerp(v0, Math.min(1, dt * (d.pus ? 6.5 : 8.5))).normalize();
          const kLeft = Math.max(0, d.left / Math.max(.001, d.left0));
          const visc = d.pus ? .76 : 1.0;
          const sp = (.16 + .52 * Math.pow(sl, 1.2)) * visc * (.42 + .58 * Math.min(1, d.r / .08)) * (.30 + .70 * kLeft);
          v1.copy(d.p);
          d.p.addScaledVector(d.dir, sp * dt);
          H.snap(d.p, d.n);
          const step = v1.distanceTo(d.p);
          d.left -= step;
          // encolhe conforme escorre e seca
          d.r = Math.max(0, d.r - dt * (d.pus ? .008 + .012 * (1 - kLeft) : .010 + .016 * (1 - kLeft)));
          if (step > .0025) ctx.trail(v1, d.p, d.n, Math.max(.013, d.r * (d.pus ? .95 : .88)), d.pus, d.foam);
        } else {
          d.left = 0;
        }
        if (d.left <= 0) { d.left = 0; d.vid = H.nearest(d.p); }
      } else {
        // parada/secando: a bolinha diminui suavemente até sumir
        d.r -= dt * (d.pus ? .012 : .016);
      }
      if (d.fade) d.r -= dt * .35;
      o.position.copy(d.p).add(ctx.off(d.vid, d.p, d.n, v0));
      // alinha com a normal (Z) e a direção do fluxo (Y) para achatar rente à pele
      v2.copy(d.dir).addScaledVector(d.n, -d.dir.dot(d.n));
      if (v2.lengthSq() < 1e-6) v2.copy(ctx.down).addScaledVector(d.n, -ctx.down.dot(d.n));
      if (v2.lengthSq() < 1e-6) v2.set(0, -1, 0);
      v2.normalize();
      v1.crossVectors(v2, d.n).normalize();
      const rm = o.matrix; rm.makeBasis(v1, v2, d.n);
      o.quaternion.setFromRotationMatrix(rm);
      const r = Math.max(0, d.r);
      const wb = d.run && d.left > 0 ? 1 + .11 * Math.sin(d.age * 7.5 + d.R * 90) : 1;
      o.scale.set(r * (d.run ? .90 / wb : 1), r * (d.run ? (d.pus ? 1.44 : 1.54) * wb : 1.04), r * (d.pus ? .50 : .46));
      o.updateMatrix();
      this.blood.setMatrixAt(i, o.matrix);
      if (d.pus) this.blood.setColorAt(i, d.pus);
      else { const ageK = Math.min(1, d.age * .08 + (d.left <= 0 ? .25 : 0)); this.cT ||= new T.Color(); this.cT.copy(this.cB).lerp(this.cB2, ageK); this.blood.setColorAt(i, this.cT); }
    });

    this.D = this.D.filter(d => d.r > .004);
    uploadInstances(this.blood, this.D.length);

    for (let k = this.W.length - 1; k >= 0; k--) { const w = this.W[k]; w.life -= dt; if (w.R && !w.run && w.r < w.R) { w.r += dt * w.R * .55; if (w.r >= w.R) w.run = 1; } if (w.run) { v0.copy(ctx.down).addScaledVector(w.n, -ctx.down.dot(w.n)); v1.copy(w.p); w.p.addScaledVector(v0, dt * (w.R ? 1.5 : 1) * (1.2 + 9 * w.r) * (.3 + nz(w.p.y * 4 + w.r * 900))); if (w.R) { w.p.x += (nz(w.p.y * 2.3 + w.R * 700) - .5) * dt * .35; w.r = Math.max(w.R * .45, w.r - dt * .004); }; H.snap(w.p, w.n); if (v1.distanceTo(w.p) > .01) ctx.wetTrail(v1, w.p, w.n, w.R ? w.r * 1.2 : w.r, w.R ? .92 : .8); if (w.p.y < -11 || w.p.z < -1.5) w.life = Math.min(w.life, .5); } if (w.life < .6) w.r *= 1 - dt * 2.5; if (w.life <= 0) this.W.splice(k, 1); }
    this.W.forEach((w, i) => { o.position.copy(w.p); if (!w.run) o.position.add(ctx.off(w.vid, w.p, w.n, v0)); o.quaternion.setFromUnitVectors(Z, w.n); o.scale.set(w.r, w.r * .55, w.r * (w.run ? 1.5 : 1)); o.updateMatrix(); this.water.setMatrixAt(i, o.matrix); }); uploadInstances(this.water, this.W.length);
    for (let k = this.F.length - 1; k >= 0; k--) { const f = this.F[k]; f.life -= dt; f.r += (f.R - f.r) * Math.min(1, dt * 7); if (f.life <= 0) { if (f.R > .045) ctx.popb?.(f); this.F.splice(k, 1); } }
    this.F.forEach((f, i) => { const r = f.r * (f.life < .06 ? 1.25 : 1); o.position.copy(f.p).addScaledVector(f.n, f.h + r * .35).add(ctx.off(f.vid, f.p, f.n, v0)); o.quaternion.identity(); const w = .03 * Math.sin(this.tm = (this.tm || 0) + .0004 + f.w); o.scale.set(r * (1 + w), r * (1 - w), r); o.updateMatrix(); this.foam.setMatrixAt(i, o.matrix); }); uploadInstances(this.foam, this.F.length); }
  mesh(s) { const P = s.P, n = P.length, o = s.slot * VPS * 3, tw = v0, u = v1, w = v2; u.copy(s.t); const L = s.l, c = L.type; let k = o; const col = this.col, pos = this.pos, nor = this.nor;
    for (let r = 0; r < NR + 2; r++) { const f = Math.min(1, r / (NR - 1)) * (n - 1), i = Math.min(n - 2 < 0 ? 0 : n - 2, Math.floor(f)), a = P[i].p, b = P[Math.min(n - 1, i + 1)].p, z0 = P[Math.max(0, i - 1)].p, e = f - i; let x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e, z = a.z + (b.z - a.z) * e; tw.copy(b).sub(a).multiplyScalar(.65).addScaledVector(v3.copy(a).sub(z0), .35 * (1 - e)); if (tw.lengthSq() < 1e-10) tw.copy(s.n).negate(); tw.normalize(); u.addScaledVector(tw, -u.dot(tw)); if (u.lengthSq() < 1e-8) u.copy(s.b); u.normalize(); w.crossVectors(tw, u);
      const d = f * s.seg, t = d / Math.max(s.max, .01), wv = d / s.th; let R; if (s.ball) { const q = (r / (NR + 1)) * 2 - 1; R = s.th * Math.sqrt(Math.max(0, 1 - q * q)); } else { R = s.th * (.80 + s.lump * 1.35 * (nz(wv * .42 + s.seed) - .38) + .16 * (nz(wv * 1.3 + s.seed) - .5)); if (L.tipL) R *= 1 + .22 * (1 - Math.min(1, t / L.tipL)); else if (c == 4 || c == 7) R *= .8 + .5 * Math.min(1, t * 2.4); R *= Math.min(1, Math.sqrt((d + .0015) / (s.th * .9))); if (s.st != 'grow') R *= Math.min(1, Math.sqrt(Math.max(0, (n - 1 - f) * s.seg + .001) / (s.th * .7))); if (r == NR + 1) R = 0; if (r == 0) R *= .15; } R *= s.amt;
      let cr, cg, cb; { const T0 = L.tint, m = nz(d * 11 + s.seed), m2 = nz(d * 31 + s.seed * 3); cr = T0[0] * (.86 + .26 * m); cg = T0[1] * (.82 + .32 * m); cb = T0[2] * (.70 + .62 * m * m2 + .1); if (L.tipL && !s.cut) { let q = Math.max(0, Math.min(1, (t / L.tipL - .55 + (m2 - .5) * .35) / .6)); q = q * q * (3 - 2 * q); cr = L.tipc[0] * (1 - q) + cr * q; cg = L.tipc[1] * (1 - q) + cg * q; cb = L.tipc[2] * (1 - q) + cb * q; } }
      const bl = s.bloody * Math.max(0, t - .55) * 2; cg *= 1 - bl * .75; cb *= 1 - bl * .75; cr *= 1 - bl * .25;
      for (let j = 0; j < NS; j++) { const A = j / NS * 6.2832 + (s.mode == 'amassado' ? wv * .35 : 0), ca = Math.cos(A), sa = Math.sin(A), q = 1 + (s.mode == 'amassado' ? .46 : .2) * (nz(j * 1.7 + wv * .7 + s.seed) - .5), fl = s.flat, nx = u.x * ca + w.x * sa * fl, ny = u.y * ca + w.y * sa * fl, nq = u.z * ca + w.z * sa * fl; let bx = x, by = y, bz = z; const M = P[n >> 1].p; if (s.ball) { const e2 = ((r / (NR + 1)) * 2 - 1) * s.th * s.amt; bx = M.x + s.n.x * -e2; by = M.y + s.n.y * -e2; bz = M.z + s.n.z * -e2; } pos[k] = bx + nx * R * q; pos[k + 1] = by + ny * R * q; pos[k + 2] = bz + nq * R * q; let mx = nx, my = ny, mz = nq; if (r == 0) { mx -= tw.x * 2; my -= tw.y * 2; mz -= tw.z * 2; } if (s.ball) { mx = pos[k] - M.x; my = pos[k + 1] - M.y; mz = pos[k + 2] - M.z; } const ml = Math.hypot(mx, my, mz) || 1; nor[k] = mx / ml; nor[k + 1] = my / ml; nor[k + 2] = mz / ml; col[k] = cr; col[k + 1] = cg; col[k + 2] = cb; k += 3; } }
    this.up(s); }
}
