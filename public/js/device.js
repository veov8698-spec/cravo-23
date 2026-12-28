// Detecção do aparelho e perfis de qualidade.
// "alto" = os valores que o jogo já usava no celular; "ultra" = os que já usava no computador.
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) { return {}; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } };

const cfg = read('facial.cfg');
// antes existiam só "alta/media/baixa"; "alta" significava tudo no máximo, que agora é "ultra"
if (!cfg.v3) { if (cfg.qual === 'alta') cfg.qual = 'ultra'; cfg.v3 = 1; write('facial.cfg', cfg); }

export const TOUCH = !!self.__MOB || (matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches) || (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) <= 900);

export const PROFILES = {
  baixa: { dpr: 1.0, minScale: .55, shadow: 512, blockers: 0, pcf: 4, dof: 12, ao: 9, aoR: 1, msaa: 0, lens: 192, lensEvery: 4, shadowEvery: 4, paint: 512, aniso: 2, detail: 1024, bubbles: .5, blur: false, fx: false, lensOn: false, lite: 2, hairSeg: 3, beardSeg: 2, hairDens: .6, beardW: 1.35, clothStep: 2, packW: 1e-3, wet8: true, lowShadow: true },
  media: { dpr: 1.15, minScale: .6, shadow: 1024, blockers: 6, pcf: 10, dof: 16, ao: 11, aoR: 1, msaa: 0, lens: 256, lensEvery: 3, shadowEvery: 3, paint: 512, aniso: 4, detail: 2048, bubbles: .75, blur: false, lite: 1, hairSeg: 4, beardSeg: 3, hairDens: .78, beardW: 1.18, clothStep: 2, packW: 1e-3, wet8: true, rg: true, r11: true },
  alta: { dpr: 1.25, minScale: .62, shadow: 1024, blockers: 8, pcf: 12, dof: 20, ao: 13, aoR: 1, msaa: 0, lens: 256, lensEvery: 2, shadowEvery: 3, paint: 512, aniso: 4, detail: 2048, bubbles: 1, blur: true, packW: 1e-9, rg: true },
  ultra: { dpr: 1.75, minScale: .6, shadow: 2048, blockers: 8, pcf: 22, dof: 30, ao: 20, aoR: 2, msaa: 4, lens: 512, lensEvery: 1, shadowEvery: 1, paint: 1024, aniso: 16, detail: 2048, bubbles: 1, blur: true },
};
// Chaves opcionais (ausentes = comportamento original; o ultra não tem nenhuma):
//   fx:false  desenho direto na tela (sem foco, AO e brilho; sem alvos HalfFloat)   lensOn:false  lupa começa desligada
//   lite      0 original | 1 média | 2 baixa: shader da pele/tecido mais barato e malhas reduzidas
//   hairSeg/beardSeg/hairDens/beardW  segmentos, densidade e espessura compensada dos pelos
//   clothStep decimação de pano/travesseiro/cama/touca   packW  limiar para compactar expressões ativas
//   wet8      mapa de água/sangue em 8 bits   rg  AO em RG16F   r11  cena em R11F_G11F_B10F   lowShadow  menos objetos na sombra
export const ORDER = ['baixa', 'media', 'alta', 'ultra'];

export function gpuName() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return '';
    const x = gl.getExtension('WEBGL_debug_renderer_info');
    const n = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext(); // libera o contexto de sondagem
    return n;
  } catch (e) { return ''; }
}

export function classify({ gpu = '', mem, cores, touch }) {
  const g = gpu.toLowerCase();
  if (/swiftshader|llvmpipe|basic render|software/.test(g)) return 'baixa';
  // GPUs de celular de entrada (Adreno 5xx/610–619, Mali-T/4xx/G31/G5x, PowerVR): sempre "baixa", mesmo em "modo computador"
  if (/adreno[^0-9]*(5\d\d|6[01]\d)\b|mali-(t\d|4\d\d|g3\d|g5[127])|powervr/.test(g)) return 'baixa';
  if (!touch) return /intel.*(u?hd) graphics|mali|videocore/.test(g) || (mem && mem <= 4) ? 'alta' : 'ultra';
  if ((mem && mem <= 3) || /mali-(t|4|g31|g5[127])|adreno[^0-9]*([345]\d\d|6[01]\d)\b|powervr|sgx/.test(g)) return 'baixa';
  if (/apple/.test(g)) return cores && cores <= 2 ? 'media' : 'alta';
  if (/adreno[^0-9]*(6[5-9]\d|[78]\d\d)|mali-g(7[1-9]\d|9\d\d)|immortalis|xclipse/.test(g)) return 'alta';
  if (/mali-g(57|68|7[1-8])\b|adreno[^0-9]*6[2-4]\d/.test(g)) return 'media';
  return (mem && mem <= 4) || (cores && cores <= 4) ? 'baixa' : 'media';
}

const url = new URLSearchParams(location.search).get('q');
const chosen = PROFILES[url] ? url : PROFILES[cfg.qual] ? cfg.qual : null;
export const GPU = gpuName();
const detected = classify({ gpu: GPU, mem: navigator.deviceMemory, cores: navigator.hardwareConcurrency, touch: TOUCH });
// se nas sessões anteriores o aparelho não sustentou o perfil detectado, o modo automático começa um degrau abaixo
const capped = read('facial.tier').max;
export const TIER = chosen || (PROFILES[capped] && ORDER.indexOf(capped) < ORDER.indexOf(detected) ? capped : detected);
export const AUTO = !chosen;
export const Q = PROFILES[TIER];
// retrato do perfil na abertura: define shaders, malhas e caminho de desenho (não mudam sem recarregar)
export const BOOT = Object.freeze({ mobile: TIER !== 'ultra' && (TOUCH || !!Q.lite), fx: true, lensOn: true, lite: 0, hairSeg: 5, beardSeg: 5, hairDens: 1, beardW: 1, clothStep: 1, packW: 0, ...Q });
export const demote = () => { const i = ORDER.indexOf(TIER); if (AUTO && i > 0) write('facial.tier', { max: ORDER[i - 1] }); };
export const forgetDemotion = () => write('facial.tier', {});
