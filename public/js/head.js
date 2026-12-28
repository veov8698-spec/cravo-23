// Cabeça 3D: leitura do modelo, subdivisão Catmull-Clark, expressões e consultas de superfície.
import * as T from '../three.module.min.js';
import { BOOT } from './device.js';
export const PIV = new T.Vector3(0, -5, -1.5);
const cellKey = (x, y, z) => ((x + 512) * 1048576) + ((y + 512) * 1024) + (z + 512);
export const GW = 256, GH = 224;
const KQ = 1 / 1600;

export async function loadData(onp) {
  const base = new URL('../assets/', import.meta.url).href;
  const bin = async (n) => { const t = atob((await import(base + n)).default), a = new Uint8Array(t.length); for (let i = 0; i < a.length; i++) a[i] = t.charCodeAt(i); return a.buffer; };
  const [tb, hb] = await Promise.all([bin('topo.js'), bin('heads.js')]);
  const n = new DataView(tb).getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(tb, 4, n)));
  const get = (k) => { const [o, c, t] = h[k]; const C = { u2: Uint16Array, i2: Int16Array, u1: Uint8Array }[t]; return new C(tb, 4 + n + o, c); };
  onp && onp(.4);
  return { h, get, heads: new Int16Array(hb), base };
}

// ---------- subdivisão ----------
function buildLevel(quads, nq, nv, refine) { // quads: Int32Array 4*nq (d=-1 triângulo); refine: só as primeiras `refine` faces
  const N = refine ?? nq, em = new Map(), ea = [], eb = [], f1 = [], f2 = [];
  const out = [], edge = (a, b, f) => {
    const k = a < b ? a * 2097152 + b : b * 2097152 + a; let e = em.get(k);
    if (e === undefined) { e = ea.length; em.set(k, e); ea.push(a); eb.push(b); f1.push(f); f2.push(-1); } else f2[e] = f; return e;
  };
  const fe = [];
  for (let f = 0; f < N; f++) { const a = quads[4 * f], b = quads[4 * f + 1], c = quads[4 * f + 2], d = quads[4 * f + 3];
    if (d < 0) fe.push(edge(a, b, f), edge(b, c, f), edge(c, a, f), -1); else fe.push(edge(a, b, f), edge(b, c, f), edge(c, d, f), edge(d, a, f)); }
  const ne = ea.length, E0 = nv, F0 = nv + ne;
  for (let f = 0; f < N; f++) { const v = [quads[4 * f], quads[4 * f + 1], quads[4 * f + 2], quads[4 * f + 3]], m = v[3] < 0 ? 3 : 4;
    for (let i = 0; i < m; i++) out.push(v[i], E0 + fe[4 * f + i], F0 + f, E0 + fe[4 * f + (i + m - 1) % m]); }
  const fixed = refine != null; // na borda do refino parcial os vértices ficam parados (sem rachaduras)
  if (fixed) for (let f = N; f < nq; f++) out.push(quads[4 * f], quads[4 * f + 1], quads[4 * f + 2], quads[4 * f + 3]);
  const bnd = new Uint8Array(nv), val = new Uint16Array(nv);
  for (let e = 0; e < ne; e++) { val[ea[e]]++; val[eb[e]]++; if (f2[e] < 0) bnd[ea[e]] = bnd[eb[e]] = 1; }
  return { nv, N, ne, ea: Int32Array.from(ea), eb: Int32Array.from(eb), f1: Int32Array.from(f1), f2: Int32Array.from(f2), quads: Int32Array.from(quads), out: Int32Array.from(out), bnd, val, total: nv + ne + N, fixed };
}
function applyLevel(L, P, d) {
  const { nv, N, ne, ea, eb, f1, f2, quads: q, bnd, val } = L, O = new Float32Array(L.total * d), E = nv * d, FF = (nv + ne) * d;
  const Fa = new Float32Array(nv * d), Ra = new Float32Array(nv * d), fc = new Uint8Array(nv), Ba = new Float32Array(nv * d), bc = new Uint8Array(nv);
  for (let f = 0; f < N; f++) { const m = q[4 * f + 3] < 0 ? 3 : 4;
    for (let k = 0; k < d; k++) { let s = 0; for (let i = 0; i < m; i++) s += P[q[4 * f + i] * d + k]; s /= m; O[FF + f * d + k] = s; for (let i = 0; i < m; i++) Fa[q[4 * f + i] * d + k] += s; }
    for (let i = 0; i < m; i++) fc[q[4 * f + i]]++; }
  for (let e = 0; e < ne; e++) { const a = ea[e], b = eb[e], g = f2[e] < 0;
    for (let k = 0; k < d; k++) { const m = (P[a * d + k] + P[b * d + k]) * .5; O[E + e * d + k] = g ? m : (m + (O[FF + f1[e] * d + k] + O[FF + f2[e] * d + k]) * .5) * .5; Ra[a * d + k] += m; Ra[b * d + k] += m; if (g) { Ba[a * d + k] += m; Ba[b * d + k] += m; } }
    if (g) { bc[a]++; bc[b]++; } }
  for (let v = 0; v < nv; v++) for (let k = 0; k < d; k++) { const p = P[v * d + k], n = val[v], i = v * d + k;
    if (!n || (bnd[v] && L.fixed)) O[i] = p; else if (bnd[v]) O[i] = bc[v] == 2 ? p * .5 + Ba[i] * .25 : p; else O[i] = (Fa[i] / fc[v] + 2 * Ra[i] / n + (n - 3) * p) / n; }
  return O;
}
function normals(P, idx, n) {
  const N = new Float32Array(n * 3);
  for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2];
    const x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; for (const v of [a, b, c]) { N[v] += x; N[v + 1] += y; N[v + 2] += z; } }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return N;
}
const tris = (q, n0 = 0, n1 = q.length / 4) => { const o = []; for (let i = n0; i < n1; i++) { const a = q[4 * i], b = q[4 * i + 1], c = q[4 * i + 2], d = q[4 * i + 3]; o.push(a, b, c); if (d >= 0) o.push(a, c, d); } return o; };

const NSK = 14062, QSK = 13630, QFACE = 6560, NV = 24591;
export class HeadModel {
  constructor(D) { if (D) for (const _ of this.init(D)); }
  // mesma montagem, devolvendo a vez ao navegador entre as etapas (a tela de carregamento não congela)
  static async create(D, onp) { const h = new HeadModel(), it = h.init(D); let t = performance.now(); for (let s = it.next(); !s.done; s = it.next()) { if (performance.now() - t > 30) { onp && onp(s.value); await new Promise(r => setTimeout(r)); t = performance.now(); } } return h; }
  *init(D) {
    this.D = D; const { h, get, heads } = D; this.chars = h.chars;
    const pr = get('poly'), poly = new Int32Array(pr.length); for (let i = 0; i < pr.length; i++) poly[i] = pr[i] == 65535 ? -1 : pr[i];
    this.poly = poly; this.eyeIdx = get('eyeIdx'); this.stride = (NV + this.eyeIdx.length) * 3; this.heads = heads;
    const uv0 = get('uv'), uv = new Float32Array(NSK * 2), face = new Float32Array(NSK), P0 = this.basePos(4);
    for (let i = 0; i < 9409; i++) { uv[2 * i] = uv0[2 * i] / 65535; uv[2 * i + 1] = uv0[2 * i + 1] / 65535; face[i] = 1; }
    // couro cabeludo e pescoço herdam a borda da textura
    const used = new Set(); for (let i = 9230 * 4; i < 11144 * 4; i++) if (poly[i] >= 0 && poly[i] < 9409) used.add(poly[i]); const ub = [...used];
    for (let i = 9409; i < 11248; i++) { let b = 0, m = 1e9; for (const j of ub) { const q = (P0[3 * i] - P0[3 * j]) ** 2 + (P0[3 * i + 1] - P0[3 * j + 1]) ** 2 + (P0[3 * i + 2] - P0[3 * j + 2]) ** 2; if (q < m) { m = q; b = j; } } uv[2 * i] = uv[2 * b]; uv[2 * i + 1] = uv[2 * b + 1]; }
    for (let i = 11248; i < 13294; i++) { uv[2 * i] = .5; uv[2 * i + 1] = 1 - .566; face[i] = 1; }
    for (let i = 13294; i < NSK; i++) { uv[2 * i] = P0[3 * i] > 0 ? .651 : .349; uv[2 * i + 1] = 1 - .283; face[i] = 1; }
    yield .1;
    const q0 = poly.slice(0, QSK * 4);
    this.L1 = buildLevel(q0, QSK, NSK); yield .2; this.L2 = buildLevel(this.L1.out, this.L1.out.length / 4, this.L1.total, QFACE * 4);
    this.nf = this.L2.total; this.idx2 = Uint32Array.from(tris(this.L2.out)); this.idx1 = Uint32Array.from(tris(this.L1.out)); this.idx0 = Uint32Array.from(tris(poly, 0, 9230));
    yield .3;
    const sub = (a, d) => applyLevel(this.L2, applyLevel(this.L1, a, d), d); this.sub = sub;
    this.uv = sub(uv, 2); this.face = sub(face, 1);
    // evita que o UV suavizado "escorregue" nas bordas fixas
    const ao8 = get('ao'), ao = new Float32Array(NSK); for (let i = 0; i < NSK; i++) ao[i] = ao8[i] / 255; this.ao = sub(ao, 1);
    // máscara de relevo: some antes da borda entre os dois níveis de detalhe
    const lm = this.lod = new Float32Array(this.nf), nv = this.L2.nv, ne = this.L2.ne, dq = new Uint8Array(this.nf).fill(9); for (let v = 0; v < nv; v++) if (this.L2.bnd[v] || !this.L2.val[v]) dq[v] = 0; for (let e = 0; e < ne; e++) if (this.L2.f2[e] < 0) dq[nv + e] = 0;
    for (let k = 0; k < 6; k++) for (let i = 0; i < this.idx2.length; i += 3) { const a = this.idx2[i], b = this.idx2[i + 1], c = this.idx2[i + 2], m = Math.min(dq[a], dq[b], dq[c]) + 1; if (dq[a] > m) dq[a] = m; if (dq[b] > m) dq[b] = m; if (dq[c] > m) dq[c] = m; } for (let i = 0; i < this.nf; i++) lm[i] = Math.min(1, dq[i] / 6);
    // expressões -> textura
    const names = this.names = h.expr, TW = 4096, rows = Math.ceil(this.nf * names.length / TW), tex = new Uint16Array(TW * rows * 4); this.low = {};
    for (let e = 0; e < names.length; e++) { const nm = names[e], ix = get('xi_' + nm), dv = get('xd_' + nm), full = new Float32Array(NSK * 3), lowI = [], lowD = [];
      for (let i = 0; i < ix.length; i++) { const v = ix[i]; if (v < NSK) { full[3 * v] = dv[3 * i] * KQ; full[3 * v + 1] = dv[3 * i + 1] * KQ; full[3 * v + 2] = dv[3 * i + 2] * KQ; } else { lowI.push(v); lowD.push(dv[3 * i] * KQ, dv[3 * i + 1] * KQ, dv[3 * i + 2] * KQ); } }
      this.low[nm] = [lowI, lowD]; (this.dense ||= []).push(full.slice(0, 9409 * 3)); const f = sub(full, 3), H = T.DataUtils.toHalfFloat;
      for (let i = 0, o = e * this.nf * 4; i < this.nf; i++, o += 4) { const x = f[3 * i], y = f[3 * i + 1], z = f[3 * i + 2]; if (x || y || z) { tex[o] = H(x); tex[o + 1] = H(y); tex[o + 2] = H(z); } } yield .35 + .6 * e / names.length; }
    this.morphTex = new T.DataTexture(tex, TW, rows, T.RGBAFormat, T.HalfFloatType); this.morphTex.needsUpdate = true;
    this.buildUvGrid();
  }
  basePos(k) { const o = k * this.stride, P = new Float32Array(NV * 3); for (let i = 0; i < NV * 3; i++) P[i] = this.heads[o + i] * KQ; return P; }
  build(k) { // geometria completa de um personagem
    const P0 = this.basePos(k), o = k * this.stride + NV * 3, eye = new Float32Array(NSK * 3), eyeLow = new Float32Array((NV - NSK) * 3);
    this.eyeIdx.forEach((v, i) => { for (let a = 0; a < 3; a++) eye[3 * v + a] = this.heads[o + 3 * i + a] * KQ; });
    const P = this.sub(P0.subarray(0, NSK * 3), 3), N = normals(P, this.idx2, this.nf), eyeF = this.sub(eye, 3);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(this.uv, 2));
    g.setAttribute('aEye', new T.BufferAttribute(eyeF, 3)); const fa = new Float32Array(this.nf * 3); for (let i = 0; i < this.nf; i++) { fa[3 * i] = this.face[i]; fa[3 * i + 1] = this.ao[i]; fa[3 * i + 2] = this.lod[i]; } g.setAttribute('aFA', new T.BufferAttribute(fa, 3));
    g.setIndex(new T.BufferAttribute(BOOT.lite ? new Uint32Array(this.idx2.length) : this.idx2, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, -2, 0), 26);
    const g1 = new T.BufferGeometry(); for (const n of ['position', 'normal', 'uv', 'aEye', 'aFA']) g1.setAttribute(n, g.getAttribute(n)); g1.setIndex(new T.BufferAttribute(BOOT.lite ? (this.idxS ||= Uint32Array.from(tris(this.poly, 0, QSK))) : this.idx1, 1)); g1.boundingSphere = g.boundingSphere;
    this.P0 = P0; this.P = P; this.N = N; this.eyeF = eyeF; this.k = k; this.ng = this.fg = this.rayBoxes = null; this.table(); this.smoothTable();
    // dentes, gengiva e olhos (malha base)
    const part = (q0, q1, col) => { const idx = tris(this.poly, q0, q1), G = new T.BufferGeometry(), pos = P0.slice(); G.setAttribute('position', new T.BufferAttribute(pos, 3)); G.setIndex(idx); G.setAttribute('normal', new T.BufferAttribute(normals(pos, idx, NV), 3)); G.boundingSphere = g.boundingSphere; return G; };
    const eyes = [[21496, 23094, 21451, 22221], [23094, 24692, 23021, 23791]].map(([a, b, v0, v1]) => { const G = part(a, b); const c = new T.Vector3(); let mn = [9, 9, 9], mx = [-99, -99, -99]; for (let i = v0; i < v1; i++) for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], P0[3 * i + j]); mx[j] = Math.max(mx[j], P0[3 * i + j]); }
      c.set((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mx[2] - (mx[0] - mn[0]) / 2 - .02); G.translate(-c.x, -c.y, -c.z); return { G, c, r: (mx[0] - mn[0]) / 2 }; });
    const teeth = part(17006, 21496), gums = part(14034, 17006);
    if (BOOT.mobile) {
      // Mesma deformação, índices e normais próprios. Só os vértices da boca vão à GPU.
      const attr = teeth.attributes.position;
      gums.setAttribute('position', attr);
      attr.setUsage(T.DynamicDrawUsage);
      let first = NV, last = 0;
      for (const mesh of [teeth, gums]) for (const i of mesh.index.array) { first = Math.min(first, i); last = Math.max(last, i); }
      this.mouth = { first: first * 3, base: P0.subarray(first * 3, (last + 1) * 3), low: {} };
      for (const name of this.names) {
        const [ix, dv] = this.low[name], indices = [], delta = [];
        for (let i = 0; i < ix.length; i++) if (ix[i] >= first && ix[i] <= last) {
          indices.push(ix[i]); delta.push(dv[3*i], dv[3*i+1], dv[3*i+2]);
        }
        this.mouth.low[name] = [indices, delta];
      }
    }
    return { g, g1, teeth, gums, eyes };
  }
  // tabela cilíndrica r(θ,y): usada por gotas, touca e resíduos
  table() {
    const W = this.tw = 320, H = this.th = 300, R = this.rt = new Float32Array(W * H).fill(0), P = this.P, id = this.idx1, y0 = this.y0 = -13, y1 = this.y1 = 15.5; const a = [0, 0, 0], b = [0, 0, 0], r = [0, 0, 0];
    for (let i = 0; i < id.length; i += 3) { if (id[i] >= 11248 && id[i] < NSK) continue; let bad = 0;
      for (let k = 0; k < 3; k++) { const v = id[i + k] * 3, x = P[v], z = P[v + 2] + 1; a[k] = (Math.atan2(x, z) / Math.PI * .5 + .5) * W; b[k] = (P[v + 1] - y0) / (y1 - y0) * H; r[k] = Math.hypot(x, z); }
      if (Math.max(...a) - Math.min(...a) > W / 2) continue; const xa = Math.max(0, Math.floor(Math.min(...a))), xb = Math.min(W - 1, Math.ceil(Math.max(...a))), ya = Math.max(0, Math.floor(Math.min(...b))), yb = Math.min(H - 1, Math.ceil(Math.max(...b)));
      const dd = (a[1] - a[0]) * (b[2] - b[0]) - (b[1] - b[0]) * (a[2] - a[0]); if (Math.abs(dd) < 1e-9) continue;
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const px = x + .5, py = y + .5, w1 = ((px - a[0]) * (b[2] - b[0]) - (py - b[0]) * (a[2] - a[0])) / dd, w2 = ((a[1] - a[0]) * (py - b[0]) - (b[1] - b[0]) * (px - a[0])) / dd, w0 = 1 - w1 - w2; if (w0 < -.02 || w1 < -.02 || w2 < -.02) continue; const q = w0 * r[0] + w1 * r[1] + w2 * r[2]; if (q > R[y * W + x]) R[y * W + x] = q; } }
  }
  // versão suavizada da superfície: o pano "arma" sobre os vincos em vez de entrar neles
  smoothTable() { const W = this.tw, H = this.th; let a = this.rt.slice(), b = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let m = 0; for (let j = -4; j <= 4; j += 2) for (let i = -2; i <= 2; i++) m = Math.max(m, this.rt[Math.min(H - 1, Math.max(0, y + j)) * W + ((x + i + W) % W)] - (Math.abs(i) * .05 + Math.abs(j) * .03)); a[y * W + x] = m; } for (let k = 0; k < 2; k++) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let i = -2; i <= 2; i++) s += a[y * W + ((x + i + W) % W)]; b[y * W + x] = s / 5; } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let j = -3; j <= 3; j++) s += b[Math.min(H - 1, Math.max(0, y + j)) * W + x]; a[y * W + x] = s / 7; } } for (let i = 0; i < a.length; i++) if (a[i] > 0) a[i] = Math.max(a[i], this.rt[i]) + .045; this.rs = a; }
  radiusS(th, y) { const r = this.rt; this.rt = this.rs; const v = this.radius(th, y); this.rt = r; return v; }
  snapS(p, n) { const r = this.rt; this.rt = this.rs; this.snap(p, n); this.rt = r; return p; }
  penS(p) { if (p.z < -5) return 0; const r = Math.hypot(p.x, p.z + 1); return this.radiusS(Math.atan2(p.x, p.z + 1), p.y) - r; }
  // vértice da malha base mais próximo: grade espacial com busca em anéis (mesmo resultado da varredura completa)
  nearest(p) {
    const P = this.P, S = 1; let G = this.ng;
    if (!G) { G = this.ng = new Map(); for (let i = 0; i < 9409; i++) { const k = cellKey(Math.floor(P[3 * i] / S), Math.floor(P[3 * i + 1] / S), Math.floor(P[3 * i + 2] / S)); let c = G.get(k); if (!c) G.set(k, c = []); c.push(i); } }
    const cx = Math.floor(p.x / S), cy = Math.floor(p.y / S), cz = Math.floor(p.z / S); let b = 0, m = 1e9;
    const test = (i) => { const x = P[3 * i] - p.x, y = P[3 * i + 1] - p.y, z = P[3 * i + 2] - p.z, d = x * x + y * y + z * z; if (d < m || (d === m && i < b)) { m = d; b = i; } };
    for (let r = 0; r <= 3; r++) {
      for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) { const edge = Math.abs(x) === r || Math.abs(y) === r; for (let z = -r; z <= r; z += edge ? 1 : 2 * r || 1) { const c = G.get(cellKey(cx + x, cy + y, cz + z)); if (c) for (const i of c) test(i); } }
      if (m <= r * r * S * S) return b;
    }
    for (let i = 0; i < 9409; i++) test(i); return b; // ponto muito longe da cabeça
  }
  // LOD adaptativo da pele: só as faces perto de uma lesão usam o 2º nível de subdivisão (onde o relevo é feito).
  // As vizinhas grosseiras são costuradas pelo centro, usando os mesmos vértices da borda (sem rachaduras).
  refine(g, lesions) {
    const L = this.L2, out = L.out, n = L.N, P = this.P, S = .5;
    let F = this.fg;
    if (!F) { F = this.fg = { map: new Map(), half: new Float32Array(n), max: 0 }; for (let f = 0; f < n; f++) { const c = out[16 * f + 2] * 3; let h = 0; for (let i = 0; i < 4; i++) { const v = out[16 * f + 4 * i] * 3; h = Math.max(h, Math.hypot(P[v] - P[c], P[v + 1] - P[c + 1], P[v + 2] - P[c + 2])); } F.half[f] = h; F.max = Math.max(F.max, h); const k = cellKey(Math.floor(P[c] / S), Math.floor(P[c + 1] / S), Math.floor(P[c + 2] / S)); let a = F.map.get(k); if (!a) F.map.set(k, a = []); a.push(f); } }
    const fine = new Uint8Array(n), mark = new Uint8Array(this.nf);
    for (const l of lesions) { const p = l.p, r = Math.max(l.R * 2.2, .12), R = r + F.max;
      for (let x = Math.floor((p.x - R) / S); x <= Math.floor((p.x + R) / S); x++) for (let y = Math.floor((p.y - R) / S); y <= Math.floor((p.y + R) / S); y++) for (let z = Math.floor((p.z - R) / S); z <= Math.floor((p.z + R) / S); z++) { const a = F.map.get(cellKey(x, y, z)); if (a) for (const f of a) { if (fine[f]) continue; const c = out[16 * f + 2] * 3, d = r + F.half[f]; if ((P[c] - p.x) ** 2 + (P[c + 1] - p.y) ** 2 + (P[c + 2] - p.z) ** 2 <= d * d) fine[f] = 1; } } }
    for (let f = 0; f < n; f++) if (fine[f]) for (let i = 0; i < 4; i++) mark[out[16 * f + 4 * i + 1]] = 1;
    const id = g.index.array; let o = 0; const tri = (a, b, c) => { id[o++] = a; id[o++] = b; id[o++] = c; };
    const quad = (q) => { tri(out[q], out[q + 1], out[q + 2]); tri(out[q], out[q + 2], out[q + 3]); };
    for (let f = 0; f < n; f++) { const q = 16 * f;
      if (fine[f]) { for (let i = 0; i < 4; i++) quad(q + 4 * i); continue; }
      const stitch = mark[out[q + 1]] || mark[out[q + 5]] || mark[out[q + 9]] || mark[out[q + 13]];
      if (!stitch) { tri(out[q], out[q + 4], out[q + 8]); tri(out[q], out[q + 8], out[q + 12]); continue; }
      for (let i = 0; i < 4; i++) { const c = out[q + 2], v = out[q + 4 * i], w = out[q + 4 * ((i + 1) & 3)], m = out[q + 4 * i + 1]; if (mark[m]) { tri(c, v, m); tri(c, m, w); } else tri(c, v, w); }
    }
    for (let q = 16 * n; q < out.length; q += 4) quad(q);
    g.setDrawRange(0, o); g.index.needsUpdate = true;
  }
  radius(th, y) { const W = this.tw, H = this.th; let u = (th / Math.PI * .5 + .5) * W - .5, v = Math.min(H - 1.01, Math.max(0, (y - this.y0) / (this.y1 - this.y0) * H - .5)); const x = Math.floor(u), yy = Math.floor(v), fx = u - x, fy = v - yy, g = (i, j) => this.rt[j * W + ((i % W) + W) % W]; return (g(x, yy) * (1 - fx) + g(x + 1, yy) * fx) * (1 - fy) + (g(x, yy + 1) * (1 - fx) + g(x + 1, yy + 1) * fx) * fy; }
  snap(p, n) { // projeta ponto na superfície; devolve normal
    if (BOOT.mobile) {
      const t = Math.atan2(p.x, p.z + 1), y = p.y, r = this.radius(t, y), s = Math.sin(t), c = Math.cos(t);
      p.x = s * r; p.z = c * r - 1;
      if (!n) return p;
      const a = this.radius(t + .03, y), b = this.radius(t - .03, y);
      const u = this.radius(t, y + .22), d = this.radius(t, y - .22);
      const ux = Math.sin(t + .03) * a - Math.sin(t - .03) * b, uz = (Math.cos(t + .03) * a - 1) - (Math.cos(t - .03) * b - 1);
      const vx = s * u - s * d, vy = (y + .22) - (y - .22), vz = (c * u - 1) - (c * d - 1);
      n.set(-uz * vy, uz * vx - ux * vz, ux * vy).normalize();
      return p;
    }
    const th = Math.atan2(p.x, p.z + 1), r = this.radius(th, p.y), e = .03, q = (t, y) => { const R = this.radius(t, y); return [Math.sin(t) * R, y, Math.cos(t) * R - 1]; };
    const a = q(th + e, p.y), b = q(th - e, p.y), c = q(th, p.y + .22), d = q(th, p.y - .22); p.x = Math.sin(th) * r; p.z = Math.cos(th) * r - 1;
    if (n) { const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2]; n.set(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx).normalize(); } return p;
  }
  // ---- busca UV -> triângulo da malha fina
  buildUvGrid() { const B = this.ub = 160, cells = this.uc = Array.from({ length: B * B }, () => []), id = this.idx1, uv = this.uv;
    for (let i = 0; i < id.length; i += 3) { if (id[i] >= 9409 && id[i] < NSK) continue; if (this.face[id[i]] < .99 || this.face[id[i + 1]] < .99 || this.face[id[i + 2]] < .99) continue; let a = 9, b = -9, c = 9, d = -9; for (let k = 0; k < 3; k++) { const u = uv[2 * id[i + k]], v = uv[2 * id[i + k] + 1]; a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, v); d = Math.max(d, v); }
      if (b - a > .05 || d - c > .05) continue; for (let y = Math.max(0, Math.floor(c * B)); y <= Math.min(B - 1, Math.floor(d * B)); y++) for (let x = Math.max(0, Math.floor(a * B)); x <= Math.min(B - 1, Math.floor(b * B)); x++) cells[y * B + x].push(i); } }
  locate(u, v) { const B = this.ub, c = this.uc[Math.min(B - 1, Math.max(0, Math.floor(v * B))) * B + Math.min(B - 1, Math.max(0, Math.floor(u * B)))], id = this.idx1, q = this.uv; if (!c) return null;
    for (const i of c) { const a = id[i] * 2, b = id[i + 1] * 2, d = id[i + 2] * 2, x1 = q[b] - q[a], y1 = q[b + 1] - q[a + 1], x2 = q[d] - q[a], y2 = q[d + 1] - q[a + 1], D = x1 * y2 - y1 * x2; if (Math.abs(D) < 1e-14) continue; const w1 = ((u - q[a]) * y2 - (v - q[a + 1]) * x2) / D, w2 = (x1 * (v - q[a + 1]) - y1 * (u - q[a])) / D; if (w1 >= -1e-4 && w2 >= -1e-4 && w1 + w2 <= 1.0001) return [id[i], id[i + 1], id[i + 2], 1 - w1 - w2, w1, w2]; } return null; }
  at(l, A, out, o = 0) { for (let k = 0; k < 3; k++) out[o + k] = A[3 * l[0] + k] * l[3] + A[3 * l[1] + k] * l[4] + A[3 * l[2] + k] * l[5]; return out; }
  // Blocos na ordem original: empates em arestas mantêm o mesmo triângulo e UV.
  buildRayBoxes() {
    const id = this.idx0, p = this.P, stride = 3 * 24;
    const boxes = new Float64Array(Math.ceil(id.length / stride) * 6);
    for (let start = 0, j = 0; start < id.length; start += stride, j += 6) {
      const end = Math.min(start + stride, id.length);
      for (let a = 0; a < 3; a++) {
        let lo = Infinity, hi = -Infinity;
        for (let i = start; i < end; i++) {
          const v = p[id[i] * 3 + a]; lo = Math.min(lo, v); hi = Math.max(hi, v);
        }
        boxes[j + a] = lo - 1e-6; boxes[j + a + 3] = hi + 1e-6;
      }
    }
    this.rayBoxes = { boxes, stride };
  }
  raycast(ox, oy, oz, dx, dy, dz) { // malha base com posições suavizadas
    const P = this.P, id = this.idx0; let best = 1e9, bi = -1, bu = 0, bv = 0;
    const boxes = this.rayBoxes?.boxes, stride = this.rayBoxes?.stride || id.length;
    const rx = 1 / dx, ry = 1 / dy, rz = 1 / dz;
    for (let start = 0, j = 0; start < id.length; start += stride, j += 6) {
      if (boxes) {
        const x0 = (boxes[j] - ox) * rx, x1 = (boxes[j+3] - ox) * rx;
        const y0 = (boxes[j+1] - oy) * ry, y1 = (boxes[j+4] - oy) * ry;
        const z0 = (boxes[j+2] - oz) * rz, z1 = (boxes[j+5] - oz) * rz;
        if (Math.max(0, Math.min(x0,x1), Math.min(y0,y1), Math.min(z0,z1)) >
            Math.min(best, Math.max(x0,x1), Math.max(y0,y1), Math.max(z0,z1))) continue;
      }
      const end = Math.min(start + stride, id.length);
      for (let i = start; i < end; i += 3) { const a = id[i] * 3, b = id[i + 1] * 3, c = id[i + 2] * 3, ax = P[a], ay = P[a + 1], az = P[a + 2], e1x = P[b] - ax, e1y = P[b + 1] - ay, e1z = P[b + 2] - az, e2x = P[c] - ax, e2y = P[c + 1] - ay, e2z = P[c + 2] - az;
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det < 1e-9) continue; const tx = ox - ax, ty = oy - ay, tz = oz - az, u = tx * px + ty * py + tz * pz; if (u < 0 || u > det) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = dx * qx + dy * qy + dz * qz; if (v < 0 || u + v > det) continue; const t = (e2x * qx + e2y * qy + e2z * qz) / det; if (t > 0 && t < best) { best = t; bi = i; bu = u / det; bv = v / det; } }
    }
    if (bi < 0) return null; const l = [id[bi], id[bi + 1], id[bi + 2], 1 - bu - bv, bu, bv], p = this.at(l, this.P, [0, 0, 0]), n = this.at(l, this.N, [0, 0, 0]), uv = [0, 0]; for (let k = 0; k < 2; k++) uv[k] = this.uv[2 * l[0] + k] * l[3] + this.uv[2 * l[1] + k] * l[4] + this.uv[2 * l[2] + k] * l[5];
    return { t: best, p: new T.Vector3(...p), n: new T.Vector3(...n).normalize(), uv };
  }
}
