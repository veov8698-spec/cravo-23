// 114 visuais para as ferramentas (50 originais + 64 novos: Raras, Épicas, Lendárias e Ano Novo 2027).
import * as T from '../three.module.min.js';
import { NOISE } from './skin.js';
// [nome, preço, desenho, corA, corB, corC, metal do instrumento, acabamento(metal,rugosidade), brilho, formato, raridade?]
const S = [
  // ---- 50 originais (IDs 0..49 preservados para compatibilidade com saves antigos) ----
  ['Preto fosco', 90, 0, '#15171a', '#15171a', '#15171a', '#8f959c', [.2, .55], 0, 1], ['Vermelho intenso', 90, 0, '#a80f1c', '#a80f1c', '#a80f1c', '#d9dde1', [.35, .22], 0, 0], ['Azul profundo', 90, 0, '#0d3f9e', '#0d3f9e', '#0d3f9e', '#d9dde1', [.35, .22], 0, 5], ['Branco clínico', 80, 0, '#f1f3f4', '#f1f3f4', '#f1f3f4', '#cfd5da', [0, .25], 0, 1], ['Ouro polido', 220, 0, '#e2ab4a', '#e2ab4a', '#e2ab4a', '#efc46a', [1, .16], 0, 4],
  ['Ouro rosé', 210, 0, '#dc9a86', '#dc9a86', '#dc9a86', '#e8b09d', [1, .2], 0, 5], ['Titânio negro', 200, 0, '#2b2e33', '#2b2e33', '#2b2e33', '#3a3e45', [1, .28], 0, 4], ['Cobre antigo', 170, 8, '#a65a35', '#5a2c1b', '#3f8f80', '#c17a50', [.9, .36], 0, 0], ['Listra vermelha', 110, 1, '#16181b', '#c4141f', '#16181b', '#c3c9cf', [.2, .3], 0, 1], ['Listra azul', 110, 1, '#f0f2f4', '#1a5fd0', '#f0f2f4', '#c3c9cf', [.1, .25], 0, 1],
  ['Neon ciano', 260, 16, '#0d1418', '#25d7f2', '#0d1418', '#6d757c', [.3, .3], .75, 1], ['Neon vermelho', 260, 16, '#140c0d', '#ff2b3c', '#140c0d', '#6d757c', [.3, .3], .75, 1], ['Neon violeta', 260, 17, '#120d1a', '#a44dff', '#120d1a', '#6d757c', [.3, .3], .75, 5], ['Neon verde', 260, 21, '#0b130d', '#3dff7c', '#0b130d', '#6d757c', [.3, .3], .7, 3], ['Brasa', 280, 19, '#160805', '#ff5a14', '#ffc23d', '#55504d', [.2, .45], .8, 0],
  ['Fibra de carbono', 180, 10, '#17191c', '#34383e', '#17191c', '#9aa1a8', [.4, .28], 0, 1], ['Carbono vermelho', 190, 10, '#3a0a0e', '#a3131f', '#3a0a0e', '#9aa1a8', [.4, .28], 0, 1], ['Mármore branco', 160, 8, '#eeece8', '#8c8a88', '#cfcac2', '#d8b26a', [0, .16], 0, 5], ['Mármore negro', 170, 8, '#121215', '#c9b27c', '#3a3a40', '#d8b26a', [0, .14], 0, 5], ['Madeira nobre', 140, 9, '#8a4b25', '#4b240f', '#b87442', '#d6b06c', [0, .4], 0, 1],
  ['Corações', 130, 6, '#f7b9c9', '#e0305c', '#fff0f4', '#e8b8a8', [0, .28], 0, 2], ['Estrelas', 130, 5, '#1b2a63', '#ffd54d', '#ffffff', '#d9dde1', [.1, .28], .12, 2], ['Flores', 140, 7, '#bfe3d3', '#f27a9b', '#ffd75e', '#d9dde1', [0, .3], 0, 5], ['Bolinhas', 100, 2, '#ffffff', '#ff5a7a', '#ffffff', '#d9dde1', [0, .28], 0, 2], ['Bolinhas azuis', 100, 2, '#2459b8', '#ffffff', '#2459b8', '#d9dde1', [0, .28], 0, 2],
  ['Xadrez', 110, 3, '#111315', '#f0f1f2', '#111315', '#c3c9cf', [0, .3], 0, 1], ['Tartã', 140, 22, '#8d1820', '#10203f', '#e8d9a8', '#d6b06c', [0, .5], 0, 1], ['Zigue-zague', 120, 4, '#f4efe4', '#1aa79c', '#ff8b5c', '#d9dde1', [0, .3], 0, 0], ['Ondas do mar', 150, 17, '#0b4f7d', '#7fe3ea', '#0b4f7d', '#cfd9df', [.1, .2], .1, 5], ['Escamas', 170, 13, '#0f7a63', '#49e0b4', '#07382e', '#d6b06c', [.6, .22], 0, 5],
  ['Onça', 150, 14, '#d79a4c', '#2a1609', '#8a4d1d', '#d6b06c', [0, .4], 0, 5], ['Zebra', 130, 15, '#f3f2ef', '#15161a', '#f3f2ef', '#c3c9cf', [0, .34], 0, 5], ['Camuflado', 130, 11, '#59643b', '#2e3421', '#8f8a5c', '#6f746d', [0, .6], 0, 4], ['Camuflado gelo', 140, 11, '#dfe6ea', '#8fa1ad', '#5a6b78', '#b9c2c8', [0, .5], 0, 4], ['Galáxia', 290, 12, '#0d0a2b', '#8a3fd1', '#3fb6ff', '#b9b2d8', [.2, .18], .5, 5],
  ['Aurora', 300, 18, '#0b2b3a', '#36f0b0', '#8f5bff', '#c9d6dc', [.2, .16], .45, 5], ['Arco-íris', 200, 20, '#ffffff', '#ffffff', '#ffffff', '#e6e6ee', [.1, .2], .08, 2], ['Holográfico', 320, 23, '#c9d4f2', '#f3c9ec', '#c9f2e6', '#dfe3f2', [.85, .16], .1, 6], ['Glitter rosa', 210, 24, '#e86aa0', '#ffe3f0', '#b8326d', '#f0c3cf', [.4, .3], .1, 2], ['Glitter prata', 210, 24, '#aeb6c0', '#ffffff', '#7b838e', '#e3e7eb', [.6, .28], .08, 1],
  ['Cristal azul', 340, 25, '#4fa9f0', '#d6f0ff', '#1d5fb0', '#e3eef6', [.1, .06], .18, 6], ['Rubi', 340, 25, '#b00d2b', '#ff8097', '#5c0415', '#efc46a', [.1, .06], .16, 6], ['Esmeralda', 340, 25, '#0a8a52', '#8dffc7', '#044226', '#efc46a', [.1, .06], .16, 6], ['Colmeia', 150, 21, '#f2b632', '#5a3507', '#f2b632', '#d6b06c', [.2, .3], 0, 3], ['Circuito', 200, 16, '#0d3b2a', '#d9b45a', '#0d3b2a', '#c9b27c', [.2, .35], .12, 4],
  ['Neve', 150, 26, '#2b5f9c', '#ffffff', '#cfe6ff', '#e3e7eb', [.1, .25], .1, 2], ['Cerejeira', 160, 7, '#2c2a33', '#ff9fbd', '#ffe08a', '#e8b8a8', [0, .3], 0, 5], ['Doce', 130, 1, '#ffffff', '#ff7fae', '#ffffff', '#f0c3cf', [0, .16], 0, 3], ['Lava', 300, 19, '#1a0503', '#ff2a00', '#ffb300', '#3d3a3a', [.1, .5], .95, 0], ['Diamante negro', 400, 25, '#16181f', '#9fb4d9', '#050608', '#c9d1de', [.5, .05], .14, 6],

  // ---- Recompensas Especiais (IDs 50..53: Tutorial + Login Dia 1) ----
  ['Ano Novo 2027', 990, 27, '#111a38', '#f6d878', '#fff8d6', '#ffe082', [1, .10], .95, 6, 'evento'],
  ['Safira Clínica', 380, 25, '#1864e8', '#a8e0ff', '#09245e', '#d9ecff', [.5, .07], .36, 5, 'epica'],
  ['Cristal Aurora', 620, 28, '#0c203b', '#44f5d6', '#a46eff', '#d8f0ff', [.65, .08], .85, 6, 'lendaria'],
  ['Brisa Clínica', 320, 18, '#175da6', '#7ce8ff', '#eef8ff', '#dceef8', [.35, .14], .42, 5, 'epica'],

  // ---- +20 Skins Raras (IDs 54..73) ----
  ['Pérola Lunar', 180, 23, '#e8eef5', '#d5e4f5', '#ffffff', '#dfe6ee', [.4, .14], .08, 5, 'rara'],
  ['Jade Imperial', 190, 8, '#19755a', '#7be3be', '#0b4232', '#e0bc6d', [.25, .16], .08, 5, 'rara'],
  ['Turquesa Spa', 175, 17, '#118ea0', '#8ef2f7', '#0a515c', '#d5e4e8', [.2, .18], .10, 5, 'rara'],
  ['Cobalto Escovado', 185, 10, '#102b63', '#2d68d6', '#0c1f4a', '#b9cbe6', [.7, .24], .05, 4, 'rara'],
  ['Lavanda Seda', 170, 18, '#6e52a8', '#d7c6ff', '#4b347a', '#e4ddf2', [.15, .22], .08, 5, 'rara'],
  ['Rosa Quartzo', 185, 8, '#e39cb4', '#fff0f5', '#b56380', '#f0cad5', [.2, .15], .06, 5, 'rara'],
  ['Cobre Espelhado', 200, 0, '#c77246', '#f2b188', '#8a4420', '#e39b74', [1, .14], 0, 4, 'rara'],
  ['Prata Glacial', 195, 26, '#8db4d6', '#ffffff', '#c7e3ff', '#e4edf5', [.75, .16], .12, 1, 'rara'],
  ['Grafite Pro', 180, 10, '#22262c', '#545c68', '#14171a', '#8c949e', [.65, .26], 0, 4, 'rara'],
  ['Âmbar Mel', 195, 25, '#c97212', '#ffe082', '#6b3604', '#e8ba62', [.25, .10], .18, 6, 'rara'],
  ['Ametista Bruta', 210, 25, '#6d25a8', '#e0b0ff', '#310c54', '#d8c2ed', [.2, .09], .20, 6, 'rara'],
  ['Coral Tropical', 175, 7, '#f26a5c', '#ffd6a5', '#fff2e6', '#f0cfc5', [.1, .24], .05, 2, 'rara'],
  ['Menta Clínica', 165, 1, '#e8fbf6', '#21b89a', '#c9f5ea', '#d6e8e4', [.15, .20], 0, 5, 'rara'],
  ['Azul Safira Fosco', 180, 4, '#123a73', '#4998f0', '#b8deff', '#c9d7e6', [.35, .34], 0, 4, 'rara'],
  ['Bronze Clássico', 190, 9, '#7a5230', '#3d2511', '#c79663', '#c99c6b', [.85, .26], 0, 0, 'rara'],
  ['Champanhe Suave', 210, 24, '#d9c49e', '#fff7e6', '#a38d68', '#ebdac0', [.65, .20], .12, 5, 'rara'],
  ['Cromo Azul', 220, 0, '#2678d9', '#7ec4ff', '#10438a', '#6eb8ff', [1, .10], .08, 1, 'rara'],
  ['Mármore Rosa', 190, 8, '#f5e2e8', '#c77c95', '#ffeef3', '#e8b8a8', [.1, .14], 0, 5, 'rara'],
  ['Ébano Dourado', 215, 9, '#191412', '#d4a644', '#382c26', '#e6c26b', [.55, .22], .08, 4, 'rara'],
  ['Neve Polar', 185, 26, '#4888c7', '#ffffff', '#d8f0ff', '#e8f3fa', [.2, .20], .14, 2, 'rara'],

  // ---- +22 Skins Épicas (IDs 74..95) ----
  ['Plasma Ciano', 360, 28, '#061a26', '#1ff0ff', '#7afff0', '#96e8f2', [.45, .14], .78, 5, 'epica'],
  ['Plasma Carmesim', 360, 28, '#24050b', '#ff2957', '#ff9478', '#f0a3b0', [.45, .14], .78, 5, 'epica'],
  ['Névoa Violeta', 350, 28, '#170a2b', '#b84dff', '#59c2ff', '#d4bdf2', [.35, .15], .72, 5, 'epica'],
  ['Prisma Pérola', 390, 23, '#e2e9ff', '#ffd6f5', '#c9fff0', '#edf0ff', [.9, .10], .26, 6, 'epica'],
  ['Fênix Dourada', 410, 19, '#2b0904', '#ff6a14', '#ffe159', '#f5c256', [.6, .20], .86, 3, 'epica'],
  ['Tempestade Azul', 380, 30, '#071429', '#3db7ff', '#d6f4ff', '#8fc6eb', [.55, .16], .85, 4, 'epica'],
  ['Dragão Esmeralda', 420, 29, '#05291a', '#26e896', '#b8ffdf', '#7be3b5', [.75, .16], .62, 3, 'epica'],
  ['Dragão Rubi', 420, 29, '#2b050d', '#f02950', '#ffabbd', '#f2b86b', [.75, .16], .62, 3, 'epica'],
  ['Cyber Limão', 340, 16, '#0a140c', '#9eff29', '#e2ff99', '#8aa38c', [.4, .22], .80, 4, 'epica'],
  ['Circuito Dourado', 350, 16, '#0a1c2e', '#f5c74c', '#fff0a8', '#ebd07c', [.5, .20], .55, 4, 'epica'],
  ['Galáxia Rosa', 370, 12, '#1f0829', '#ff47b5', '#78d2ff', '#f0c5e2', [.25, .15], .62, 5, 'epica'],
  ['Aurora Ártica', 380, 18, '#072236', '#33ffd6', '#5c9dff', '#cdebf5', [.3, .14], .65, 5, 'epica'],
  ['Holograma Ouro', 430, 23, '#f7e09c', '#ffc9eb', '#a6f2ff', '#fae096', [.95, .10], .25, 6, 'epica'],
  ['Glitter Diamante', 360, 24, '#cad8e6', '#ffffff', '#8fa4b8', '#eef5fc', [.75, .14], .48, 6, 'epica'],
  ['Glitter Safira', 350, 24, '#113c8a', '#99dcff', '#071d4a', '#a6d2f5', [.65, .16], .46, 2, 'epica'],
  ['Obsidiana Fogo', 400, 19, '#100c12', '#ff3c1a', '#ffd24d', '#473e45', [.6, .24], .90, 6, 'epica'],
  ['Gelo Ártico', 340, 25, '#6ec8ff', '#ffffff', '#1d69a8', '#dff3ff', [.25, .05], .34, 6, 'epica'],
  ['Sol Nascente', 360, 18, '#3b0e24', '#ff773d', '#ffea75', '#f5cb82', [.4, .16], .58, 5, 'epica'],
  ['Maré Elétrica', 370, 30, '#072430', '#1ce8d5', '#c2fff8', '#87ded6', [.5, .16], .80, 5, 'epica'],
  ['Cromo Arco-íris', 410, 20, '#ffffff', '#ffffff', '#ffffff', '#eef2ff', [.95, .09], .22, 1, 'epica'],
  ['Energia Esmeralda', 380, 28, '#052116', '#21ff8c', '#b3ffd6', '#8ce8b8', [.45, .14], .78, 3, 'epica'],
  ['Lótus Imperial', 360, 7, '#1b1130', '#ff6ea8', '#ffe382', '#f0c27d', [.35, .18], .32, 5, 'epica'],

  // ---- +18 Skins Lendárias (IDs 96..113) ----
  ['Coroa Solar', 680, 27, '#291505', '#ffc636', '#fff7bd', '#ffe073', [1, .09], .95, 6, 'lendaria'],
  ['Relâmpago Divino', 720, 30, '#060c24', '#40c9ff', '#ffffff', '#bfeaff', [.8, .10], 1.0, 6, 'lendaria'],
  ['Dragão Celestial', 750, 29, '#081838', '#42b6ff', '#ffe278', '#f5d473', [.9, .10], .88, 3, 'lendaria'],
  ['Supernova', 780, 28, '#170426', '#ff3898', '#ffd94a', '#ffd09c', [.7, .09], 1.0, 6, 'lendaria'],
  ['Diamante Real', 820, 25, '#cce8ff', '#ffffff', '#4a8fe0', '#f5fbff', [.75, .03], .55, 6, 'lendaria'],
  ['Platina Infinita', 700, 23, '#dde6f0', '#ffffff', '#a9c4e0', '#f0f5fa', [1, .06], .35, 6, 'lendaria'],
  ['Eclipse Dourado', 760, 12, '#09080f', '#ffae24', '#fff2b0', '#f0c456', [.85, .10], .92, 5, 'lendaria'],
  ['Estrela Polar', 690, 27, '#081e3b', '#70dcff', '#ffffff', '#d6f2ff', [.85, .10], .90, 6, 'lendaria'],
  ['Império Azul', 740, 29, '#071c4a', '#248cff', '#99e6ff', '#d6e9ff', [.9, .10], .82, 6, 'lendaria'],
  ['Fogo Cósmico', 790, 30, '#1c0512', '#ff4726', '#ffea66', '#ffb866', [.75, .12], 1.0, 3, 'lendaria'],
  ['Raio de Zeus', 800, 30, '#0b1026', '#ffe44d', '#ffffff', '#fff099', [.9, .09], 1.0, 6, 'lendaria'],
  ['Prisma Supremo', 850, 23, '#b8d8ff', '#ffb8f0', '#b8ffe8', '#f5f2ff', [1, .05], .48, 6, 'lendaria'],
  ['Quasar Violeta', 770, 28, '#120526', '#cc47ff', '#47f0ff', '#dfbdf5', [.75, .09], .95, 6, 'lendaria'],
  ['Titânio Divino', 710, 29, '#19212b', '#87c5ff', '#ffe28a', '#d8e3ed', [1, .10], .72, 4, 'lendaria'],
  ['Nebulosa Ouro', 760, 12, '#140c1f', '#f5b833', '#7d4dff', '#f5d278', [.6, .12], .88, 5, 'lendaria'],
  ['Safira Real', 740, 25, '#0b47c9', '#9ce3ff', '#04194d', '#f5d77f', [.65, .05], .52, 6, 'lendaria'],
  ['Meteoro Carmesim', 780, 27, '#21050c', '#ff2947', '#ffd266', '#f2a288', [.8, .10], .95, 6, 'lendaria'],
  ['Soberano 2027', 950, 27, '#0d1424', '#40d9ff', '#ffe57f', '#ffe899', [1, .07], 1.0, 6, 'lendaria']
];

const autoRarity = (price, glow) => price >= 300 || glow >= .85 ? 'lendaria' : price >= 200 || glow >= .4 ? 'epica' : price >= 140 ? 'rara' : 'comum';

export const RARITY_META = {
  comum: { label: 'Comum', col: '#64748b', bg: '#e2e8f0' },
  rara: { label: 'Rara', col: '#0284c7', bg: '#e0f2fe' },
  epica: { label: 'Épica', col: '#9333ea', bg: '#f3e8ff' },
  lendaria: { label: 'Lendária', col: '#d97706', bg: '#fef3c7' },
  evento: { label: 'Ano Novo 2027', col: '#b45309', bg: '#fde68a' }
};

export const SKINS = S.map(([name, price, pat, a, b, c, metal, [mt, rg], glow, shape, rar], id) => ({
  id, name, price, pat, a, b, c, metal, mt, rg, glow, shape, rarity: rar || autoRarity(price, glow)
}));

// 3 skins permanentes ganhas ao concluir o tutorial e sair da tela de estatísticas (inclui Ano Novo 2027)
export const TUTORIAL_REWARD_SKINS = [50, 51, 52];
// Vitrine animada no menu (destaques Épicos, Lendários e Ano Novo 2027)
export const SHOWCASE_SKINS = [50, 96, 97, 98, 99, 100, 106, 107, 113, 74, 79, 80, 52, 51, 105, 108];

export const uGlow = { value: 0 };
const cache = {};
export function skinMats(i) {
  if (cache[i]) return cache[i];
  const s = SKINS[i], U = { sA: { value: new T.Color(s.a) }, sB: { value: new T.Color(s.b) }, sC: { value: new T.Color(s.c) }, sP: { value: s.pat }, sG: { value: s.glow }, uGlow };
  const mat = new T.MeshPhysicalMaterial({ color: 0xffffff, metalness: s.mt, roughness: s.rg, clearcoat: s.rg < .45 ? .92 : .18, clearcoatRoughness: .07, iridescence: s.pat == 23 || s.pat == 29 ? 1 : 0, iridescenceIOR: 1.6, flatShading: s.shape == 6 });
  mat.onBeforeCompile = (h) => {
    Object.assign(h.uniforms, U);
    h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRs;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRs=position;');
    h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRs;uniform vec3 sA,sB,sC;uniform float sP,sG,uGlow;${NOISE}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float aa(float d){float w=fwidth(d)*.8+.004;return 1.-smoothstep(-w,w,d);}
float heart(vec2 p){p.y+=.18;p.x=abs(p.x);p*=1.25;float a=length(p-vec2(.22,.42))-.27;vec2 q=p-vec2(0.,-.0);float b=max(dot(q,normalize(vec2(1.,-1.15)))-.30,abs(q.y-.12)-.36);return min(a,b);}
float star(vec2 p,float n,float r){float a=atan(p.x,p.y),s=6.2832/n;a=mod(a+s*.5,s)-s*.5;vec2 q=length(p)*vec2(cos(a),abs(sin(a)));q-=r*vec2(cos(s*.5),sin(s*.5))*.0+vec2(r,0.);vec2 e=r*.48*vec2(cos(s*.5),sin(s*.5))-vec2(r,0.);return (q.x*e.y-q.y*e.x)/-length(e);}
vec3 hsv(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
vec3 pat(vec3 p,out float gl){ gl=0.; float an=atan(p.x,p.z)/6.2832; vec2 q=vec2(an*6.,p.y*2.6); vec2 f=fract(q)-.5; vec2 fo=fract(q+vec2(.5*mod(floor(q.y),2.),0.))-.5; vec2 id=floor(q+vec2(.5*mod(floor(q.y),2.),0.)); vec3 c=sA; float m;
 if(sP<.5) return sA; if(sP<1.5){m=aa(abs(fract(an*2.+p.y*.8)-.5)-.17);return mix(sA,sB,m);} if(sP<2.5){m=aa(length(fo)-.26);return mix(sA,sB,m);} if(sP<3.5){vec2 g=vec2(an*8.,p.y*3.4);m=mod(floor(g.x)+floor(g.y),2.);return mix(sA,sB,m);}
 if(sP<4.5){float z=abs(fract(an*6.)-.5)*.9+p.y*1.7;float w=fract(z);return mix(mix(sA,sB,aa(abs(w-.3)-.14)),sC,aa(abs(w-.78)-.09));} if(sP<5.5){float r=.18+.16*h2(id);m=aa(star(fo,5.,r));gl=m*.6;return mix(mix(sA,sC,aa(length(fo-vec2(.36,.33))-.035)),sB,m);} if(sP<6.5){m=aa(heart(fo*1.5));return mix(mix(sA,sC,aa(length(fo-vec2(.4,.4))-.05)),sB,m);}
 if(sP<7.5){float a=atan(fo.y,fo.x)+h2(id)*6.;float r=length(fo);m=aa(r-(.20+.10*cos(a*5.)));c=mix(sA,sB,m);c=mix(c,sB*.72,m*smoothstep(.14,.05,r));return mix(c,sC,aa(r-.065));} if(sP<8.5){float n=fbm(p*1.6+fbm(p*2.4)*2.4);float v=pow(1.-abs(sin(n*11.+p.y*1.2)),7.);float w=pow(1.-abs(sin(n*17.-p.x*2.)),12.);return mix(mix(sA,sC,smoothstep(.35,.75,fbm(p*1.1+4.))*.6),sB,clamp(v*.8+w*.5,0.,1.));}
 if(sP<9.5){float n=fbm(vec3(p.x*3.,p.y*.35,p.z*3.));float r=fract((length(p.xz)*2.+n*3.4)*2.2);return mix(mix(sA,sB,smoothstep(.2,.9,r)*.8),sC,smoothstep(.55,.8,vn(vec3(p.x*20.,p.y*1.6,p.z*20.)))*.35);} if(sP<10.5){vec2 g=vec2(an*26.,p.y*11.);float k=mod(floor(g.x)+floor(g.y*.5+floor(g.x)*.5),2.);vec2 w=fract(g);return mix(sA,sB,k>.5?.35+.65*sin(w.y*3.1416):.25*sin(w.x*3.1416));}
 if(sP<11.5){float a=fbm(p*1.9),b=fbm(p*2.3+7.);c=mix(sA,sB,aa(.50-a));return mix(c,sC,aa(.56-b));} if(sP<12.5){float a=fbm(p*1.3+fbm(p*2.)*1.6),b=fbm(p*1.7+9.);c=mix(sA,sB,smoothstep(.42,.75,a)*.9);c=mix(c,sC,smoothstep(.52,.8,b)*.8);vec3 g=p*13.;float s=step(.965,h31(floor(g)))*smoothstep(.5,.1,length(fract(g)-.5));gl=s+smoothstep(.45,.8,a)*.35;return c+s*1.6;}
 if(sP<13.5){vec2 g=vec2(an*10.,p.y*4.4);float rw=floor(g.y);float d=9.,sh=0.;for(int i=0;i<2;i++){vec2 k=vec2(fract(g.x+.5*mod(rw+float(i),2.))-.5,fract(g.y)+float(i)-.0);float l=length(k*vec2(1.1,.95));if(l<.72&&sh<.5){d=l;sh=1.;}}return mix(mix(sB,sA,smoothstep(.0,.6,d)),sC,smoothstep(.60,.72,d));} if(sP<14.5){vec2 g=vec2(an*8.,p.y*3.2);vec2 i=floor(g);float d=9.,o=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 k=vec2(float(x),float(y));vec2 c0=i+k;c0.x=mod(c0.x+8.,8.);float z=length((fract(g)-k-.5-.3*(vec2(h2(c0),h2(c0+9.))-.5))*vec2(1.,1.15));if(z<d)d=z;}float n=vn(p*7.)*.12;m=aa(abs(d+n-.36)-.085)*step(.34,vn(p*4.6));return mix(mix(sA,sC,aa(d+n-.26)),sB,m);}
 if(sP<15.5){m=sin(p.y*5.5+sin(an*6.2832)*1.7+fbm(p*1.5)*7.);return mix(sA,sB,aa(-m*.12));} if(sP<16.5){vec2 g=vec2(an*8.,p.y*3.1),i=floor(g),w=fract(g)-.5;i.x=mod(i.x+8.,8.);float r=h2(i);float l=r<.5?abs(w.x):abs(w.y);if(r>.72)l=min(max(abs(w.x),-w.y),max(abs(w.y),-w.x));float d=l-.045;float nd=length(w)-.13;if(h2(i+3.)>.62)d=min(d,abs(nd)-.03);m=aa(d);gl=m;return mix(sA,sB,m);}
 if(sP<17.5){float w=sin(an*6.2832*3.+p.y*.6)*.16;m=aa(abs(fract(p.y*1.5+w)-.5)-.13);gl=m;return mix(sA,sB,m*(.55+.45*fract(p.y*1.5+w)));} if(sP<18.5){float a=fbm(vec3(an*0.+p.x*1.2,p.y*.55,p.z*1.2));float r=smoothstep(.3,.7,a+.18*sin(p.y*1.4));c=mix(sA,mix(sB,sC,smoothstep(.0,1.,fract(p.y*.17))),r);gl=r;return c;}
 if(sP<19.5){float n=fbm(vec3(p.x*2.6,p.y*1.5,p.z*2.6)+fbm(p*2.)*1.2);float v=smoothstep(.40,.56,n);float e=smoothstep(.52,.72,n);gl=v;return mix(sA,mix(sB,sC,e),v);} if(sP<20.5) return mix(vec3(1.),hsv(fract(an+p.y*.16)),.82)*.95; if(sP<21.5){vec2 g=vec2(an*8.,p.y*3.2);vec2 s=vec2(1.,1.7320508*.62);vec2 a=mod(g,s)-s*.5,b=mod(g+s*.5,s)-s*.5;vec2 z=dot(a,a)<dot(b,b)?a:b;float e=max(abs(z.x),dot(abs(z),vec2(.5,.87*1.2)));m=aa(.41-e);gl=m;return mix(sA,sB,m);}
 if(sP<22.5){float x=fract(an*4.),y=fract(p.y*1.05);float a=aa(abs(x-.5)-.2),b=aa(abs(y-.5)-.2);c=mix(sA,sB,(a+b)*.42);c=mix(c,sC,.8*max(aa(abs(x-.08)-.025),aa(abs(y-.08)-.025)));return c*(.94+.06*sin((p.y+an*4.)*90.));} if(sP<23.5) return mix(mix(sA,sB,.5+.5*sin(p.y*3.+an*12.)),sC,.5+.5*sin(p.y*5.-an*6.));
 if(sP<24.5){vec3 g=p*30.;float r=h31(floor(g));float t=smoothstep(.62,1.,r);gl=step(.93,r)*(.5+.5*sin(uGlow*3.+r*80.));return mix(mix(sA,sC,fbm(p*3.)),sB,t*.9);} if(sP<25.5){float n=vn(p*2.2);float k=pow(max(0.,sin(n*9.+p.y*2.)),3.);gl=k*.5;return mix(mix(sC,sA,smoothstep(.1,.7,n)),sB,k*.5);}
 if(sP<26.5){vec2 g=fo;float a=atan(g.y,g.x);float r=length(g);float z=.26+.10*h2(id);float l=min(abs(sin(a*3.))*r,1.);m=aa(max(l-.028,r-z));float br=aa(max(abs(abs(r-z*.6)-.0)-.03,l-.10));gl=m*.4;return mix(mix(sA,sC,aa(length(fo-vec2(.42,.38))-.04)),sB,max(m,br));}
 if(sP<27.5){/* Fogos / Ano Novo 2027 */ vec2 g=fo; float a=atan(g.y,g.x), r=length(g), ph=fract(uGlow*.28+h2(id)); float rays=pow(.5+.5*cos(a*12.+h2(id)*10.),4.); float burst=smoothstep(.42,.08,abs(r-ph*.44))*rays*(1.-ph*.75); float sp=step(.90,h31(floor(p*24.)))*(.45+.55*sin(uGlow*4.+p.y*12.)); float band=smoothstep(.45,.95,.5+.5*sin(p.y*2.4+an*6.2832+uGlow*.6)); c=mix(sA,sB,band*.42+burst*.85); c=mix(c,sC,clamp(sp+burst*.65,0.,1.)); gl=clamp(burst*1.1+sp*.9+band*.25,0.,1.); return c;}
 if(sP<28.5){/* Plasma / Energia */ float n=fbm(p*1.9+vec3(0.,uGlow*.35,0.)); float w=pow(1.-abs(sin((p.y*1.6+an*6.2832+n*5.2))),5.); float w2=smoothstep(.45,.82,fbm(p*2.8-vec3(0.,uGlow*.5,0.))); c=mix(sA,sB,w*.9+w2*.35); c=mix(c,sC,pow(w,2.2)); gl=clamp(w*.95+w2*.3,0.,1.); return c;}
 if(sP<29.5){/* Escamas de Dragao Prisma */ vec2 g=vec2(an*10.,p.y*4.6); float rw=floor(g.y); float d=9.; for(int i=0;i<2;i++){ vec2 k=vec2(fract(g.x+.5*mod(rw+float(i),2.))-.5,fract(g.y)+float(i)); d=min(d,length(k*vec2(1.08,.92))); } float rim=smoothstep(.44,.66,d)*(1.-smoothstep(.66,.74,d)); float pulse=.55+.45*sin(p.y*2.-uGlow*1.8); c=mix(sA,sB,smoothstep(.55,.15,d)*.75); c=mix(c,sC,rim*pulse); gl=clamp(rim*pulse*1.1,0.,1.); return c;}
 {/* Relampago / Raio (30) */ float n=fbm(p*2.6+vec3(0.,uGlow*.65,0.)); float bolt=pow(1.-abs(sin(an*6.2832*2.+n*9.5)),11.); float bolt2=pow(1.-abs(sin(p.y*3.2-n*8.0+uGlow)),14.); float e=clamp(bolt+bolt2*.85,0.,1.); c=mix(sA,sB,e); c=mix(c,sC,pow(e,2.)); gl=e; return c;} }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n float gW;vec3 pc=pat(vRs,gW);diffuseColor.rgb=pow(max(pc,0.),vec3(1.));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=pc*gW*sG*(1.05+.35*sin(uGlow*1.6+vRs.y*.9));');
  };
  mat.customProgramCacheKey = () => 'skinuber2' + (s.pat == 23 || s.pat == 29) + (s.shape == 6);
  const metal = new T.MeshPhysicalMaterial({ color: s.metal, metalness: 1, roughness: s.mt > .8 ? s.rg : .17, clearcoat: .3 });
  return cache[i] = { mat, metal, shape: s.shape, tint: new T.Color(s.a).lerp(new T.Color('#ffffff'), .45) };
}
// formatos de cabo: 0 anéis, 1 liso, 2 contas, 3 torcido sextavado, 4 recartilhado, 5 ergonômico, 6 facetado
export function gripGeo(shape, y0, len) {
  const seg = shape == 6 ? 7 : 40, ny = shape == 6 ? 9 : Math.round(len * 26), P = [], id = [];
  const R = (a, v) => { const y = v * len, e = Math.min(1, Math.min(v, 1 - v) * len * 6), cap = .72 + .28 * Math.sqrt(e); if (shape == 1) return .37 * cap; if (shape == 2) return (.27 + .15 * Math.abs(Math.sin(y / len * Math.PI * Math.round(len / .55)))) * cap; if (shape == 3) { const s = Math.PI / 3, k = ((a + y * .9) % s + s) % s - s / 2; return .36 * Math.cos(s / 2) / Math.cos(k) * 1.08 * cap; } if (shape == 4) return (.37 + .016 * (Math.abs(Math.sin(a * 9 + y * 9)) + Math.abs(Math.sin(a * 9 - y * 9)))) * cap; if (shape == 5) return (.36 + .085 * Math.sin(v * 5.4 + 2.2) + .05 * Math.exp(-(((v - .14) / .08) ** 2))) * cap; if (shape == 6) return (.31 + .12 * Math.sin(v * Math.PI)) * (Math.round(v * 9) % 2 ? 1.06 : .97) * cap; return (.36 + .035 * Math.sin(y * 21)) * cap; };
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, v = j / ny, r = j == 0 || j == ny ? R(a, v) * .7 : R(a, v); P.push(Math.sin(a) * r, y0 + v * len, Math.cos(a) * r); if (j < ny && i < seg) { const k = j * (seg + 1) + i; id.push(k, k + 1, k + seg + 1, k + 1, k + seg + 2, k + seg + 1); } }
  const c0 = P.length / 3; P.push(0, y0, 0, 0, y0 + len, 0); for (let i = 0; i < seg; i++) id.push(c0, i + 1, i, c0 + 1, ny * (seg + 1) + i, ny * (seg + 1) + i + 1);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(id); g.computeVertexNormals(); return g;
}
