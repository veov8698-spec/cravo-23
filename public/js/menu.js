// Menus: personagens (com desbloqueio), loja de visuais (com raridades e filtros) e dicas de cada ferramenta.
import { SKINS, RARITY_META } from './skins.js';
const $ = (i) => document.getElementById(i);
const SHOP_FILTERS = [['all', 'Todas'], ['lendaria', 'Lendárias & 2027'], ['epica', 'Épicas'], ['rara', 'Raras'], ['comum', 'Comuns'], ['own', 'Minhas']];
// [o que faz, como usar, melhor para]
export const TIPS = {
  loop: ['Tira cravos e poros entupidos apertando em volta deles.', 'Centralize o aro no cravo e segure. Mexa bem pouquinho para o conteúdo sair mais rápido.', 'Cravos pretos, sebáceos do nariz e espinhas pequenas'],
  ring: ['Pressiona a espinha por todos os lados ao mesmo tempo.', 'Encaixe a espinha no meio do anel e segure até o branco terminar de sair. Se o círculo ficar vermelho, solte.', 'Espinhas médias e grandes'],
  ringm: ['Anel menor, para pontos pequenos.', 'Centralize o ponto no anel e segure. A câmera chega perto sozinha.', 'Cravos pretos, poros entupidos e espinhas pequenas'],
  ringx: ['Anel bem pequeno, de precisão.', 'Aproxime, encaixe o pontinho no anel e segure de leve.', 'Cravos minúsculos e sebáceos do nariz'],
  lancet: ['Abre a pele de espinhas endurecidas.', 'Segure um instante no topo para abrir. Continue segurando: a ponta entra no furo e você arrasta para puxar para fora.', 'Milium e espinhas grandes que não cedem'],
  tweezer: ['Agarra o que está dentro do poro e puxa inteiro.', 'Segure sobre o cravo e arraste devagar para longe. Ao soltar, a pinça abre e o cravo cai na pele ou no pano fixado. Ela também pega cravos soltos.', 'Cravos profundos e compridos'],
  precision: ['Pontinha curva para trabalhos delicados.', 'Segure bem em cima do ponto. Ela é pequena, então aproxime a câmera.', 'Milium, cravos brancos e poros entupidos'],
  spatulas: ['Lâmina estreita para cantos.', 'Segure e deslize em linha. O que sai fica em cima da lâmina; quando encher, lave na água.', 'Asas do nariz e queixo'],
  spatulal: ['Lâmina larga para áreas grandes.', 'Deslize devagar com a pele úmida. Lave na água quando encher.', 'Testa e bochechas com muitos poros entupidos'],
  tweezers: ['Ponta fina para cravos pequenos.', 'Encoste, segure e arraste devagar para longe. Ela cabe dentro dos furos e pega cravos pendurados.', 'Cravos pretos, brancos e poros entupidos'],
  tweezerl: ['Ponta larga para conteúdo grosso.', 'Encoste, segure e puxe devagar. Costuma sair em mais de um puxão.', 'Espinhas grandes e médias'],
  spatula: ['Raspa a superfície e empurra vários poros de uma vez.', 'Segure firme e deslize em linha: o sebo escorrega e se junta na borda. Quando encher, lave ou limpe no pano fixado.', 'Sebáceos do nariz e poros entupidos'],
  cotton: ['Absorve sangue sem irritar.', 'Seco serve para sangue. Molhe na água para tirar manchas. Seco sobre cravo solto espalha.', 'Sangue e, molhado, manchas'],
  gauze: ['Limpa sangue com mais força.', 'Arraste sobre o sangue. Vire o lado quando sujar. Seca sobre cravo solto espalha.', 'Sangue e, molhada, manchas'],
  swab: ['Pega cravo solto e gotas pequenas sem espalhar.', 'Passe em cima de cada pedacinho. Suja rápido, então troque.', 'Cravos caídos na pele e cantinhos'],
  wipe: ['Lenço molhado que recolhe cravos e manchas.', 'Passe devagar. Quando secar, molhe na água. Sangue fresco ele espalha: use algodão ou gaze antes.', 'Cravos caídos e manchas em áreas grandes'],
  sponge: ['Remove máscara e espuma.', 'Molhe na água e passe até a pele aparecer. Sobre cravo ou sangue, espalha.', 'Tirar máscaras, cremes e espuma'],
  softbrush: ['Varre pedacinhos soltos.', 'Use seco e deslize de leve. Em sangue ou creme, ele só espalha.', 'Cravos caídos na pele'],
  towel: ['Seca o rosto.', 'Use no final, com a pele já limpa. Ou passe um pouco e toque em Fixar pano para juntar os cravos em cima dele.', 'Secar água e finalizar'],
  vac: ['Suga cravos e sujeira solta.', 'Encoste e deslize. Tudo fica à vista na câmara transparente. Quando encher, use Esvaziar.', 'Nariz com muitos sebáceos'],
  cup: ['Ventosa que puxa em pulsos.', 'Segure e mude de lugar a cada poucos pulsos.', 'Áreas grandes como bochecha e testa'],
  spray: ['Borrifa água no rosto.', 'Segure de longe e mova. A água amolece a sujeira e ajuda a esponja.', 'Antes da espátula e da esponja'],
  dropper: ['Pinga líquido em um ponto.', 'Segure para soltar uma gota por vez.', 'Amolecer um local específico'],
  ebrush: ['Escova giratória que esfrega os poros.', 'Aplique espuma, encoste e deslize sem parar.', 'Limpeza profunda com espuma'],
  lamp: ['Luz de inspeção que mostra o que falta.', 'Passe sobre a pele e segure: o que falta fica laranja.', 'Achar as últimas imperfeições'],
  gel: ['Gel transparente que prepara a pele.', 'Espalhe uma camada fina antes de limpar.', 'Começo da limpeza'],
  foam: ['Solta espuma com bolhas pela cabeça da escova.', 'Segure parado para acumular camadas, ou deslize para espalhar. Tire com a esponja ou a escova elétrica.', 'Limpeza profunda e bem satisfatória'],
  cream: ['Hidrata e acalma a vermelhidão.', 'Espalhe devagar sobre as áreas vermelhas.', 'Depois das extrações'],
  serum: ['Sérum calmante em gotas.', 'Pingue sobre as marcas e espere a vermelhidão baixar.', 'Pontos muito irritados']
};
for (const k of ['m_white', 'm_clay', 'm_black', 'm_rose', 'm_gel', 'm_hydra']) TIPS[k] = ['Máscara de tratamento aplicada com pincel macio.', 'Segure e pinte o rosto em faixas; as cerdas dobram e deixam marcas suaves. Para tirar, use água e esponja.', 'Finalizar o rosto limpo'];
export function initMenus(A) { // A: api do jogo
  const save = A.save, close = () => { for (const i of ['chars', 'shop']) $(i).hidden = true; shopTool = null; }; let shopTool = null, sel = null, ang = .4, rarFilter = 'all';
  document.querySelectorAll('[data-close]').forEach(b => { b.onclick = close; });
  $('b-chars').onclick = () => { const o = $('chars').hidden; close(); A.closeDaily?.(); A.closeMore?.(); if (o) { chars(); $('chars').hidden = false; } };
  function chars() { $('cgrid').innerHTML = A.chars().map((c, k) => { const un = k <= save.unlocked, n = save.clean[k] || 0; return `<button class="cc${un ? '' : ' lk'}" data-k="${k}" aria-label="${c.name}${un ? '' : ', bloqueado'}"${k == A.cur() ? ' aria-current="true"' : ''}><img loading="lazy" alt="" src="${A.thumb(k)}">${un ? (n ? (save.rate?.[k] != null ? `<i class="rt" style="font-style:normal"><svg viewBox="0 0 24 24"><path d="M12 2.6l2.9 5.9 6.5.95-4.7 4.6 1.1 6.45L12 17.45 6.2 20.5l1.1-6.45-4.7-4.6 6.5-.95z"/></svg>${save.rate[k].toFixed(1).replace('.', ',')}</i>` : `<i class="ok">${n}x</i>`) : '') : '<i class="lock"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg></i>'}<span>${c.name}</span></button>`; }).join(''); $('csum').textContent = `${save.unlocked + 1} de 20 desbloqueados. Termine uma limpeza para liberar a próxima pessoa.`; $('cgrid').querySelectorAll('.cc').forEach(b => { b.onclick = () => { const k = +b.dataset.k; if (k > save.unlocked) { A.toast('Termine a limpeza anterior para desbloquear', 'warn'); return; } close(); A.go(k); }; }); }
  const money = () => { $('money').textContent = $('smoney').textContent = save.money; };
  function openShopAt(toolPref, skinPref) {
    close(); A.closeDaily?.(); A.closeMore?.();
    shopTool = toolPref || (A.skinnable(A.tool()) ? A.main(A.tool()) : 'loop');
    sel = skinPref !== undefined ? skinPref : (save.equip[shopTool] ?? null);
    if (skinPref !== undefined) rarFilter = 'all';
    $('shop').hidden = false; money(); tools(); filters(); grid(); detail();
    if (skinPref !== undefined) {
      const btn = $('sgrid').querySelector(`.sk[data-s="${skinPref ?? ''}"]`);
      btn?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }
  $('b-shop').onclick = () => { const o = $('shop').hidden; close(); A.closeDaily?.(); A.closeMore?.(); if (o) openShopAt(); };
  function tools() { $('stools').innerHTML = A.toolList().map(t => `<button data-t="${t.id}" aria-pressed="${t.id == shopTool}">${t.name}</button>`).join(''); $('stools').querySelectorAll('button').forEach(b => { b.onclick = () => { shopTool = b.dataset.t; sel = save.equip[shopTool] ?? null; tools(); grid(); detail(); }; }); }
  function filters() { const el = $('sfilt'); if (!el) return; el.innerHTML = SHOP_FILTERS.map(([k, n]) => `<button data-f="${k}" aria-pressed="${k == rarFilter}">${n}</button>`).join(''); el.querySelectorAll('button').forEach(b => { b.onclick = () => { rarFilter = b.dataset.f; filters(); grid(); A.click(); }; }); }
  function grid() {
    const eq = save.equip[shopTool] ?? null;
    const base = (rarFilter == 'all' || rarFilter == 'comum' || rarFilter == 'own') ? [{ id: null, name: 'Original', price: 0, rarity: 'comum', a: '#b4bac2', b: '#e2e8f0', c: '#64748b' }] : [];
    const list = SKINS.filter(s => {
      if (rarFilter == 'all') return true;
      if (rarFilter == 'own') return save.owned.includes(s.id);
      if (rarFilter == 'lendaria') return s.rarity == 'lendaria' || s.rarity == 'evento';
      return (s.rarity || 'comum') == rarFilter;
    });
    const items = [...base, ...list];
    $('sgrid').innerHTML = items.length ? items.map(s => {
      const own = s.id == null || save.owned.includes(s.id);
      const rm = s.id != null ? RARITY_META[s.rarity || 'comum'] : null;
      const bg = `radial-gradient(circle at 35% 30%,${s.b}55,${s.a}e6 80%)`;
      return `<button class="sk${own ? ' own' : ''}${s.rarity == 'lendaria' || s.rarity == 'evento' ? ' leg' : ''}" data-s="${s.id ?? ''}" aria-pressed="${s.id == sel}">${rm && s.rarity != 'comum' ? `<i class="rar-b" style="background:${rm.bg};color:${rm.col}">${rm.label}</i>` : ''}<span class="sk-sw" style="background:${bg}"><canvas width="96" height="96"></canvas></span><b>${s.name}</b><em>${s.id == eq ? 'Em uso' : own ? 'Seu' : '$ ' + s.price}</em></button>`;
    }).join('') : '<p class="s-empty">Nenhuma skin nesta categoria ainda.</p>';
    $('sgrid').querySelectorAll('.sk').forEach(b => {
      const id = b.dataset.s === '' ? null : +b.dataset.s;
      b.onclick = () => { sel = id; $('sgrid').querySelectorAll('.sk').forEach(x => x.setAttribute('aria-pressed', x == b)); detail(); A.click(); };
      A.swatch(id, b.querySelector('canvas'));
    });
  }
  function detail() {
    const s = sel == null ? null : SKINS[sel], own = !s || save.owned.includes(sel), eq = (save.equip[shopTool] ?? null) == sel;
    $('sname').textContent = s ? s.name : 'Original';
    $('sfor').textContent = A.famName(shopTool);
    const rEl = $('srar');
    if (rEl) {
      if (s) { const rm = RARITY_META[s.rarity || 'comum']; rEl.hidden = false; rEl.textContent = rm.label; rEl.style.background = rm.bg; rEl.style.color = rm.col; }
      else rEl.hidden = true;
    }
    const b = $('sbuy'), all = $('sall'); all.hidden = !own;
    if (own) { b.textContent = eq ? 'Em uso' : 'Usar nesta ferramenta'; b.disabled = eq; }
    else { b.textContent = `Comprar por $ ${s.price}`; b.disabled = save.money < s.price; }
    $('smiss').textContent = !own && save.money < s.price ? `Faltam $ ${s.price - save.money}. Conclua missões diárias ou atendimentos.` : '';
  }
  $('sbuy').onclick = () => { if (sel != null && !save.owned.includes(sel)) { const p = SKINS[sel].price; if (save.money < p) return; save.money -= p; save.owned.push(sel); A.coin(); A.onBuy?.(); } A.equip(shopTool, sel); money(); grid(); detail(); };
  $('sall').onclick = () => { for (const t of A.toolList()) A.equip(t.id, sel, 1); A.equip(shopTool, sel); grid(); detail(); A.toast('Visual aplicado em todas as ferramentas', 'ok'); };
  // dicas
  let ht = 0; function tip(id, auto) { const t = TIPS[id]; if (!t) return; $('how').innerHTML = `<h3>${A.toolName(id)}</h3><p>${t[0]}</p><p><b>Como usar:</b> ${t[1]}</p><p><b>Bom para:</b> ${t[2]}</p>`; $('how').hidden = false; $('b-how').setAttribute('aria-pressed', 'true'); clearTimeout(ht); if (auto) ht = setTimeout(hide, 7500); } function hide() { $('how').hidden = true; $('b-how').setAttribute('aria-pressed', 'false'); }
  $('b-how').onclick = () => { if ($('how').hidden) tip(A.tool()); else hide(); };
  return { money, close, chars, openSkin: (skinId) => openShopAt(null, skinId), isOpen: () => !$('shop').hidden || !$('chars').hidden, onTool(id) { if (!save.seen.includes(id)) { save.seen.push(id); A.store(); tip(id, 1); } else if (!$('how').hidden) tip(id); }, press() { if (!$('how').hidden) hide(); }, tick(dt) { if (!$('shop').hidden && shopTool) { ang += dt * .7; A.preview(shopTool, sel, ang, $('sprev')); } } };
}
