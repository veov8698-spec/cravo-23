// Áudio ASMR sintetizado em tempo real: cada interação gera grãos próprios, nunca o mesmo som duas vezes.
const R = (a, b) => a + Math.random() * (b - a);
export class Sfx {
  constructor() { this.on = false; this.vol = .9; this.musicVolume = .16; }
  start() { if (this.on) { this.c.resume?.(); this.playMusic(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C({ latencyHint: 'interactive' }); this.on = true;
    const mk = (f) => { const b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); f(d); return b; };
    this.white = mk(d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }); this.pink = mk(d => { let a = 0, b = 0, e = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a = .997 * a + w * .029591; b = .985 * b + w * .032534; e = .95 * e + w * .048056; d[i] = (a + b + e + w * .05) * 2.2; } }); this.brown = mk(d => { let a = 0; for (let i = 0; i < d.length; i++) { a = (a + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = a * 3.4; } });
    // grãos úmidos: estalinhos aleatórios de saliva/creme
    this.wetb = mk(d => { const sr = c.sampleRate; for (let k = 0; k < 420; k++) { const o = (Math.random() * (d.length - 3000)) | 0, f = R(500, 2600), n = R(120, 900) | 0, g = Math.pow(Math.random(), 2.4) * .9; for (let i = 0; i < n; i++) { const e = Math.exp(-i / n * 5) * Math.min(1, i / 14); d[o + i] += Math.sin(6.283 * f * (1 - i / n * .45) * i / sr) * e * g; } } });
    this.master = c.createGain(); this.master.gain.value = this.vol; const cp = c.createDynamicsCompressor(); cp.threshold.value = -8; cp.knee.value = 9; cp.ratio.value = 3; cp.attack.value = .003; cp.release.value = .095; const hs = c.createBiquadFilter(); hs.type = 'highshelf'; hs.frequency.value = 3000; hs.gain.value = -9; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 8200; lp.Q.value = .4; const wm = c.createBiquadFilter(); wm.type = 'peaking'; wm.frequency.value = 340; wm.Q.value = .7; wm.gain.value = 3; this.master.connect(wm); wm.connect(hs); hs.connect(lp); lp.connect(cp); cp.connect(c.destination);
    const ir = c.createBuffer(2, c.sampleRate * .34, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 5) * .5; } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .13; this.rev.connect(rg); rg.connect(this.master); this.loops = {}; this.pan = 0; this.room();
    this.playMusic();
  }

  // Um único elemento faz streaming das duas faixas. O ganho separado evita
  // que os picos de sucção ou de impacto comprimam a trilha.
  playMusic() {
    if (!this.on || document.hidden || !this.vol || !this.musicVolume) return;
    if (!this.music) {
      const tracks = ['mr.mp3', 'quiet-2.mp3'];
      const player = new Audio();
      player.preload = 'none';
      const source = this.c.createMediaElementSource(player);
      this.musicGain = this.c.createGain();
      this.musicGain.gain.value = 0;
      source.connect(this.musicGain).connect(this.c.destination);
      this.music = player;
      let index = 0;
      const loadTrack = () => {
        player.src = new URL('../assets/' + tracks[index], import.meta.url).href;
      };
      player.onended = () => {
        index = (index + 1) % tracks.length;
        loadTrack();
        this.playMusic();
      };
      player.onplaying = () => {
        const t = this.c.currentTime;
        const gain = this.musicGain.gain;
        gain.cancelScheduledValues(t);
        gain.setValueAtTime(0, t);
        gain.linearRampToValueAtTime(this.vol * this.musicVolume, t + .85);
      };
      loadTrack();
    }
    if (this.music.paused) this.music.play().catch(() => {});
  }

  setMusic(volume) {
    this.musicVolume = volume;
    if (!this.on) return;
    if (!this.music || this.music.paused) { this.playMusic(); return; }
    const gain = this.musicGain.gain, t = this.c.currentTime;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(volume * this.vol, t, .04);
  }
  fan(v) { this.fanV = v; if (this.on) this.fg.gain.setTargetAtTime(v * .044, this.c.currentTime, .4); }
  setVol(v) { this.vol = v; this.setMusic(this.musicVolume); if (this.on) this.master.gain.setTargetAtTime(v, this.c.currentTime, .05); }
  out(p = this.pan) { if (!this.on) return null; const s = this.c.createStereoPanner(); s.pan.value = Math.max(-1, Math.min(1, p)); s.connect(this.master); s.connect(this.rev); const g = this.c.createGain(); g.gain.value = 2.8; g.connect(s); return g; }
  room() { const c = this.c, s = c.createBufferSource(); s.buffer = this.brown; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 240; const g = c.createGain(); g.gain.value = .002; s.connect(f); f.connect(g); g.connect(this.master); s.start();
    // ventilador abafado: ar grave, pulsação das pás e um leve vaivém
    const fg = this.fg = c.createGain(); fg.gain.value = (this.fanV ?? .5) * .044; const wall = c.createBiquadFilter(); wall.type = 'lowpass'; wall.frequency.value = 520; wall.Q.value = .3; const wall2 = c.createBiquadFilter(); wall2.type = 'lowpass'; wall2.frequency.value = 900; const sway = c.createGain(); sway.gain.value = .8; wall.connect(wall2); wall2.connect(sway); sway.connect(fg); fg.connect(this.master); const lfo = (f, k, p) => { const o = c.createOscillator(), G = c.createGain(); o.frequency.value = f; G.gain.value = k; o.connect(G); G.connect(p); o.start(); }; lfo(.11, .17, sway.gain); lfo(.043, .08, sway.gain);
    const air = c.createBufferSource(); air.buffer = this.brown; air.loop = true; air.loopEnd = 2.97; const ag = c.createGain(); ag.gain.value = 1.5; air.connect(ag); ag.connect(wall); air.start(); const blades = c.createBufferSource(); blades.buffer = this.pink; blades.loop = true; blades.playbackRate.value = .62; const bf = c.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 330; bf.Q.value = .8; const bg = c.createGain(); bg.gain.value = .42; lfo(19.4, .13, bg.gain); lfo(6.45, .06, bg.gain); blades.connect(bf); bf.connect(bg); bg.connect(wall); blades.start(); for (const [f, k] of [[58, .11], [116.5, .05], [174, .016]]) { const o = c.createOscillator(), G = c.createGain(); o.frequency.value = f; G.gain.value = k; o.connect(G); G.connect(wall); o.start(); } }
  grain(o) { if (!this.on) return; const c = this.c, t = c.currentTime + (o.t || 0), s = c.createBufferSource(); s.buffer = this[o.b || 'pink']; s.playbackRate.value = o.rate || 1; const f = c.createBiquadFilter(); f.type = o.type || 'bandpass'; f.Q.value = o.q ?? 2; f.frequency.setValueAtTime(o.f, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.d); const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.g, t + (o.a || .004)); g.gain.exponentialRampToValueAtTime(.0004, t + o.d); s.connect(f); f.connect(g); g.connect(o.out || this.out(o.p)); s.start(t, Math.random() * 2, o.d + .05); }
  tone(o) { if (!this.on) return; const c = this.c, t = c.currentTime + (o.t || 0), s = c.createOscillator(); s.type = o.w || 'sine'; s.frequency.setValueAtTime(o.f, t); if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + o.d); const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.g, t + (o.a || .002)); g.gain.exponentialRampToValueAtTime(.0003, t + o.d); s.connect(g); g.connect(o.out || this.out(o.p)); s.start(t); s.stop(t + o.d + .05); }
  // estouro: corpo depende do tamanho (0..1) e do tipo
  pop(size, dry = 0) {
    const out = this.out(this.pan + R(-.07, .07));
    const f = 680 - 340 * size;
    this.grain({ b: 'pink', f: dry ? R(2300, 3600) : R(1050, 1900), f2: 460,
      d: .026 + size * .027, g: .22 + size * .19, q: 1.4, a: .002, out });
    this.tone({ f: f * R(.9, 1.1), f2: f * .29, d: .034 + size * .04, g: .055 + size * .08, a: .003, out });
    if (!dry) for (let i = 0; i < 2 + (size * 4 | 0); i++) {
      this.grain({ b: 'wetb', type: 'lowpass', f: R(1150, 3000), d: R(.035, .068),
        g: R(.12, .29) * (.5 + size), t: .011 + i * .018, rate: R(.68, 1.45), out });
    }
  }
  squeezeBurst(size, pan) {
    if (!this.on || this.c.currentTime < (this.nextBurst || 0)) return;
    this.nextBurst = this.c.currentTime + .13;
    const out = this.out(pan*.55);
    this.grain({ b:'brown', type:'lowpass', f:520, f2:830, d:.065, g:.32, a:.012, out });
    this.tone({ f:410+size*90, f2:135, d:.082, t:.024, g:.14, a:.005, out });
    this.grain({ b:'wetb', type:'lowpass', f:2050, f2:690, d:.105, t:.048, rate:.84, g:.54, a:.005, out });
    this.grain({ b:'pink', f:940, f2:480, d:.048, t:.085, g:.21, a:.004, out });
  }
  // material saindo: squish contínuo em pequenos grãos
  squish(size, kind = 0) { const o = this.out(this.pan + R(-.1, .1)); if (kind == 1) { this.grain({ b: 'pink', f: R(1500, 2900), d: R(.015, .035), g: R(.10, .22), q: 3, a: .002, out: o }); this.tone({ f: R(600, 1050), f2: 380, d: .03, g: .035, a: .003, out: o }); return; } const f = R(420, 1150) * (1.25 - size * .6); this.grain({ f, f2: f * R(.45, 1.9), d: R(.05, .13) + size * .07, g: R(.10, .22) * (.55 + size), q: R(2.5, 7), a: .012, out: o }); this.grain({ b: 'wetb', type: 'lowpass', f: R(1400, 5200), d: R(.04, .12), g: R(.18, .55) * (.5 + size * .7), rate: R(.55, 1.6), out: o }); if (Math.random() < .4) this.tone({ f: R(240, 520), f2: R(120, 260), d: R(.04, .09), g: .05 + .06 * size, out: o }); }
  release(size) { const o = this.out(); this.grain({ f: 520, f2: 1500, d: .12, g: .16 + size * .1, q: 4, a: .02, out: o }); for (let i = 0; i < 4; i++) this.grain({ b: 'wetb', type: 'lowpass', f: R(1500, 4000), d: .06, g: .3, t: i * .03, rate: R(.8, 1.4), out: o }); }
  prick() { this.grain({ b: 'white', f: 5200, f2: 2600, d: .025, g: .07, q: 1.4, a: .002 }); this.tone({ f: 1200, f2: 500, d: .03, g: .035 }); }
  touch(m = 0) { this.grain({ b: 'brown', type: 'lowpass', f: R(360, 510), d: R(.041, .062), g: .29, a: .004 }); if (m) this.metal(.25); }
  metal(k = 1) { const b = R(2300, 3100), o = this.out(); [1, 1.52, 2.36, 3.1].forEach((r, i) => this.tone({ f: b * r, d: .145 / (i + 1), g: .009 * k / (i + 1), out: o })); this.grain({ b: 'white', f: 6500, d: .012, g: .02 * k, q: 1, a: .001, out: o }); }
  pick(id) { const k = /loop|ring|lancet|tweezer|precision|spatula/.test(id); if (k) this.metal(1); else this.grain({ f: 1500, d: .06, g: .12, q: 1 }); if (id == 'tweezer') this.metal(.6); }
  splat(s) { this.grain({ f: 900, f2: 260, d: .09, g: .2 + s * .3, q: 1.5, a: .002 }); this.grain({ b: 'wetb', type: 'lowpass', f: R(1900, 2800), d: .085, g: .37, rate: R(.7, 1.2) }); }
  lens(s) { const o = this.out(); this.tone({ f: 420, f2: 130, d: .13, g: .085 + s * .05, a: .006, out: o }); this.grain({ f: 1100, f2: 300, d: .16, g: .2, q: 1, a: .003, out: o }); for (let i = 0; i < 6; i++) this.grain({ b: 'wetb', type: 'lowpass', f: R(1200, 2600), d: R(.05, .12), g: R(.2, .5), t: .03 + i * R(.02, .05), rate: R(.5, 1), out: o }); }
  bubble() { if (Math.random() < .55) this.tone({ f: R(1500, 3200), f2: R(2600, 4200), d: R(.012, .03), g: R(.006, .02), a: .002 }); }
  coin() { const f = R(1150, 1300); this.tone({ f, d: .16, g: .022 }); this.tone({ t: .03, f: f * 1.5, d: .2, g: .016 }); }
  // painel de avaliação: madeira macia, monitor discreto e papel
  paper() { this.pan = 0; this.grain({ b: 'white', f: 2200, f2: 5200, d: .22, g: .05, q: .7, a: .05 }); this.grain({ b: 'pink', f: 700, f2: 1500, d: .26, g: .14, q: .8, a: .06 }); }
  star(i) { const f = [523.3, 587.3, 659.3, 784, 1046.5][i], o = this.out(0); this.tone({ f, d: .55, g: .05, a: .004, out: o }); this.tone({ f: f * 2, d: .3, g: .016, a: .003, out: o }); this.tone({ f: f * 3.93, d: .07, g: .012, a: .001, out: o }); this.grain({ b: 'brown', type: 'lowpass', f: 500, d: .05, g: .25, a: .003, out: o }); }
  shine() { [1046, 1318, 1568, 2093].forEach((f, i) => this.tone({ t: .06 + i * .044, f, d: .8, g: .017, a: .01, p: -.4 + i * .27 })); }
  sad() { this.tone({ f: 330, f2: 311, d: .5, g: .05, a: .03, p: 0 }); this.tone({ t: .34, f: 262, f2: 240, d: .8, g: .05, a: .03, p: 0 }); }
  count() { this.tone({ f: R(880, 960), d: .035, g: .02, a: .002, p: 0 }); }
  bip() { this.tone({ f: 988, d: .11, g: .018, a: .008, p: 0 }); }
  cash(r) { const n = r >= 3 ? [784, 988, 1175, 1568] : [392, 494]; n.forEach((f, i) => this.tone({ t: i * .05, f, d: .7, g: .032, a: .006, p: 0 })); this.grain({ b: 'brown', type: 'lowpass', f: 300, d: .14, g: .5, a: .004, p: 0 }); }
  pinch() { const o = this.out(); this.tone({ f: 2900, f2: 2500, d: .07, g: .012, out: o }); this.grain({ b: 'brown', type: 'lowpass', f: 520, d: .05, g: .3, a: .004, out: o }); }
  snap() { const o = this.out(); this.tone({ f: 640, f2: 260, d: .05, g: .08, a: .002, out: o }); this.grain({ b: 'pink', f: 2400, f2: 900, d: .045, g: .26, q: 1.4, a: .001, out: o }); for (let i = 0; i < 3; i++) this.grain({ b: 'wetb', type: 'lowpass', f: R(1500, 3600), d: .06, g: .3, t: .02 + i * .025, rate: R(.7, 1.3), out: o }); }
  psst() { const o = this.out(this.pan), f = R(.93, 1.08); this.tone({ f: 210 * f, f2: 120, d: .05, g: .05, a: .003, out: o }); this.grain({ b: 'white', f: 4700 * f, f2: 7200, d: R(.24, .32), g: .15, q: .55, a: .018, out: o }); this.grain({ b: 'pink', f: 2100 * f, f2: 3300, d: .2, g: .14, q: .8, a: .012, out: o }); this.grain({ b: 'wetb', type: 'highpass', f: 2600, d: .22, g: .26, t: .10, a: .02, rate: R(1.1, 1.7), out: o }); this.tone({ t: .20, f: 300 * f, f2: 380, d: .04, g: .02, a: .004, out: o }); }
  dropTick(s) { this.tone({ f: R(1700, 3000), f2: R(900, 1500), d: R(.018, .04), g: .010 + .012 * Math.min(1, s), a: .001, p: this.pan + R(-.3, .3) }); }
  water(k = 1) { const o = this.out(0); this.grain({ b: 'pink', f: 700, f2: 1500, d: .28, g: .26 * k, q: .8, a: .02, out: o }); this.grain({ b: 'brown', type: 'lowpass', f: 420, d: .2, g: .5 * k, a: .008, out: o }); for (let i = 0; i < 9; i++) this.grain({ b: 'wetb', type: 'lowpass', f: R(1100, 4200), d: R(.05, .14), g: R(.2, .6) * k, t: i * R(.02, .05), rate: R(.5, 1.4), out: o }); for (let i = 0; i < 5; i++) this.tone({ t: .10 + i * R(.05, .09), f: R(420, 900), f2: R(1100, 1900), d: R(.05, .09), g: R(.02, .045) * k, a: .006, out: o }); }
  cloth() { const o = this.out(0); this.grain({ b: 'pink', f: 1300, f2: 2600, d: .22, g: .20, q: .7, a: .05, out: o }); this.grain({ b: 'brown', type: 'lowpass', f: 380, d: .12, g: .4, t: .2, a: .01, out: o }); }
  deny() { this.tone({ f: 196, f2: 175, d: .12, g: .07, a: .006, p: 0 }); this.tone({ t: .11, f: 165, f2: 147, d: .16, g: .06, a: .006, p: 0 }); }
  pause(v) { const c = this.c || this.ctx || this.ac; if (!c?.suspend) return; if (v) { this.music?.pause(); c.suspend(); } else { c.resume(); this.playMusic(); } }
  sniff() { for (const [t, d] of Math.random() < .5 ? [[0, .22]] : [[0, .13], [.19, .2]]) { this.grain({ t, b: 'white', f: 1900, f2: 3400, d, g: .075, q: 1.6, a: d * .55, p: 0 }); this.grain({ t, b: 'wetb', type: 'lowpass', f: 2600, d: d * .8, g: .16, a: .03, p: 0 }); } }
  buy() { [660, 880, 1320].forEach((f, i) => this.tone({ t: i * .07, f, d: .35, g: .03, a: .006 })); }
  drop() { this.tone({ f: R(900, 1300), f2: R(1700, 2300), d: .07, g: .10, a: .004 }); this.tone({ t: .035, f: 500, f2: 900, d: .05, g: .05 }); }
  done() { const o = this.out(0); [523, 659, 784, 1046].forEach((f, i) => { this.tone({ t: i * .11, f, d: 1.1, g: .045, a: .012, out: o }); this.tone({ t: i * .11, f: f * 2.01, d: .5, g: .012, out: o }); }); }
  // laços contínuos com ganho controlado a cada quadro
  loop(name, gain, sp = 1) { if (!this.on) return; gain *= { spray: 1.9, brush: 2.6, motor: 1.5, cotton: 1.3, press: 1.3, suck: .95, cream: .8, sponge: .9, gel: .9 }[name] || 1; const c = this.c; let l = this.loops[name];
    if (!l) { if (gain < .003) return; l = this.loops[name] = { n: [] }; const g = l.g = c.createGain(); g.gain.value = 0; const p = l.p = c.createStereoPanner(); g.connect(p); p.connect(this.master); p.connect(this.rev);
      const N = (b, ty, f, q, k, rate = 1, am) => { const s = c.createBufferSource(); s.buffer = this[b]; s.loop = true; s.playbackRate.value = rate; const F = c.createBiquadFilter(); F.type = ty; F.frequency.value = f; F.Q.value = q; const G = c.createGain(); G.gain.value = k; s.connect(F); F.connect(G); if (am) { const A = c.createGain(); A.gain.value = .55; const O = c.createOscillator(); O.frequency.value = am; const d = c.createGain(); d.gain.value = .45; O.connect(d); d.connect(A.gain); O.start(); G.connect(A); A.connect(g); l.n.push(O); } else G.connect(g); s.start(0, Math.random() * 2); l.n.push(s); return F; }; const O = (w, f, k, lp) => { const s = c.createOscillator(); s.type = w; s.frequency.value = f; const F = c.createBiquadFilter(); F.type = 'lowpass'; F.frequency.value = lp; const G = c.createGain(); G.gain.value = k; s.connect(F); F.connect(G); G.connect(g); s.start(); l.n.push(s); l.o = s; };
      ({ press: () => { l.f = N('brown', 'bandpass', 260, 1.6, 1.2); N('wetb', 'lowpass', 1500, .5, .22, .45); }, cotton: () => { l.f = N('pink', 'bandpass', 3600, .7, .30); N('white', 'highpass', 7000, .5, .035); N('brown', 'lowpass', 300, .5, .4); }, gauze: () => { l.f = N('pink', 'bandpass', 2300, 1, .42, 1, 23); N('white', 'highpass', 5200, .5, .05, 1, 37); }, wetcloth: () => { l.f = N('pink', 'bandpass', 1400, .8, .45); N('wetb', 'lowpass', 3600, .5, .4); }, sponge: () => { l.f = N('pink', 'bandpass', 850, 1.1, .55); N('wetb', 'lowpass', 2600, .5, .75, .8); N('white', 'bandpass', 4200, 1, .035, 1, 11); }, brush: () => { l.f = N('white', 'bandpass', 5600, .8, .10, 1, 17); N('pink', 'bandpass', 2600, 1, .22, 1, 29); }, towel: () => { l.f = N('pink', 'bandpass', 1250, .7, .55, 1, 13); N('brown', 'lowpass', 420, .5, .8); }, cream: () => { l.f = N('pink', 'bandpass', 620, 1.4, .5); N('wetb', 'lowpass', 2100, .5, .95, .7); N('wetb', 'bandpass', 3800, 1, .35, 1.3); }, gel: () => { l.f = N('pink', 'bandpass', 780, 2, .35); N('wetb', 'lowpass', 4200, .5, 1.1, 1.1); }, foam: () => { l.f = N('white', 'highpass', 6200, .4, .06); N('wetb', 'highpass', 2600, .5, .7, 2.4); N('pink', 'bandpass', 1500, .8, .2); }, suck: () => {
        l.f = N('pink', 'bandpass', 440, .75, .19, .85);
        O('sine', 142, .068, 380);
      }, slurp: () => {
        l.f = N('wetb', 'lowpass', 1250, .55, .72, .82);
      }, spray: () => { l.f = N('white', 'bandpass', 5200, .5, .28); N('white', 'highpass', 8000, .5, .10); }, motor: () => { O('sawtooth', 92, .09, 520); l.f = N('pink', 'bandpass', 2100, .8, .32, 1, 46); }, metal: () => { l.f = N('white', 'bandpass', 4300, 5, .10, 1, 7); N('pink', 'bandpass', 1500, 1.4, .24); } }[name] || (() => { l.f = N('pink', 'bandpass', 1800, 1, .3); }))(); l.f0 = l.f.frequency.value; }
    if (gain === l.lastGain && (gain === 0 || (sp === l.lastSpeed && this.pan === l.lastPan))) return; if (gain === 0 && !l.stopTimer) { l.stopTimer = setTimeout(() => { if (this.loops[name] !== l || l.lastGain !== 0) return; for (const node of l.n) node.stop(); l.p.disconnect(); delete this.loops[name]; }, 650); } else if (gain > 0 && l.stopTimer) { clearTimeout(l.stopTimer); l.stopTimer = 0; } l.lastGain=gain; l.lastSpeed=sp; l.lastPan=this.pan; const t = c.currentTime; if (name === 'suck' && gain > 0) l.o.frequency.setTargetAtTime(110 + 34 * sp, t, .085);
    l.g.gain.setTargetAtTime(gain, t, gain > .01 ? .035 : .07); l.p.pan.setTargetAtTime(this.pan, t, .05); l.f.frequency.setTargetAtTime(l.f0 * (.7 + .5 * sp), t, .05); }
  quiet(ex = []) { if (this.on) for (const k in this.loops) if (!ex.includes(k)) this.loop(k, 0); }
  // voz: vogais por formantes
  voice(kind, sex, pitch = 1) { if (!this.on) return; const c = this.c, t = c.currentTime, f0 = (sex == 'f' ? 235 : 122) * pitch, P = { ai: [.42, [[820, 1300, 2700], [340, 2250, 3000]], 1.28, .72], gasp: [.3, [[700, 1500, 2700], [520, 1700, 2700]], 0, 0], hm: [.32, [[300, 1100, 2300], [260, 950, 2200]], 1.04, .86], ui: [.3, [[330, 850, 2300], [300, 2300, 3000]], 1.2, 1.38], ss: [.42, [[1800, 4600, 6800], [1900, 4800, 7000]], 0, 0] }[kind], [d, fm, a, b] = P, o = this.out(0), g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(kind == 'hm' ? .10 : .13, t + (kind == 'gasp' ? .12 : .035)); g.gain.exponentialRampToValueAtTime(.001, t + d); g.connect(o); const src = []; if (a) { const s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f0 * a, t); s.frequency.exponentialRampToValueAtTime(f0 * b, t + d); const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 6; vg.gain.value = f0 * .02; v.connect(vg); vg.connect(s.frequency); v.start(t); v.stop(t + d); const sg = c.createGain(); sg.gain.value = .5; s.connect(sg); src.push(sg); s.start(t); s.stop(t + d + .05); } const n = c.createBufferSource(); n.buffer = this.white; const ng = c.createGain(); ng.gain.value = a ? .06 : .5; n.connect(ng); src.push(ng); n.start(t, Math.random()); n.stop(t + d + .05); fm[0].forEach((f, i) => { const F = c.createBiquadFilter(); F.type = 'bandpass'; F.Q.value = 7 + i * 3; const k = sex == 'f' ? 1.12 : 1; F.frequency.setValueAtTime(f * k, t); F.frequency.linearRampToValueAtTime(fm[1][i] * k, t + d); const G = c.createGain(); G.gain.value = [1.4, .8, .35][i]; src.forEach(s => s.connect(F)); F.connect(G); G.connect(g); }); }
}
