// Missões diárias, calendário de login (dia sim, dia não = skin lendária), vitrine da loja e prêmio do tutorial.
import { SKINS, RARITY_META, TUTORIAL_REWARD_SKINS, SHOWCASE_SKINS } from './skins.js';

const $ = (i) => document.getElementById(i);
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const dayDiff = (a, b) => {
  if (!a || !b) return 999;
  const da = new Date(a + 'T12:00:00'), db = new Date(b + 'T12:00:00');
  return Math.round((db - da) / 86400000);
};

// Calendário de 14 dias: dias ímpares (dia sim, dia não) dão skin de presente / skin lendária; dias pares dão moedas
export const LOGIN_CALENDAR = [
  { day: 1, type: 'skin', skinId: 53, label: 'Skin Presente', tag: 'Boas-vindas' },
  { day: 2, type: 'coins', amount: 140, label: '$ 140', tag: 'Moedas' },
  { day: 3, type: 'skin', skinId: 96, label: 'Lendária', tag: 'Coroa Solar' },
  { day: 4, type: 'coins', amount: 180, label: '$ 180', tag: 'Moedas' },
  { day: 5, type: 'skin', skinId: 97, label: 'Lendária', tag: 'Relâmpago' },
  { day: 6, type: 'coins', amount: 220, label: '$ 220', tag: 'Moedas' },
  { day: 7, type: 'skin', skinId: 98, label: 'Lendária', tag: 'Dragão' },
  { day: 8, type: 'coins', amount: 260, label: '$ 260', tag: 'Moedas' },
  { day: 9, type: 'skin', skinId: 99, label: 'Lendária', tag: 'Supernova' },
  { day: 10, type: 'coins', amount: 300, label: '$ 300', tag: 'Moedas' },
  { day: 11, type: 'skin', skinId: 100, label: 'Lendária', tag: 'Diamante' },
  { day: 12, type: 'coins', amount: 360, label: '$ 360', tag: 'Moedas' },
  { day: 13, type: 'skin', skinId: 113, label: 'Lendária', tag: 'Soberano 2027' },
  { day: 14, type: 'skin', skinId: 107, bonus: 400, label: 'Lendária + $400', tag: 'Grande Prêmio' }
];

const DAILY_MISSIONS = [
  { id: 'login', title: 'Entrar hoje na clínica', desc: 'Faça login hoje para resgatar uma skin de presente', target: 1, reward: { type: 'skin', minRarity: 'rara', label: '1 Skin Presente' } },
  { id: 'extract', title: 'Extrair 15 imperfeições', desc: 'Remova cravos, espinhas ou poros durante os atendimentos', target: 15, reward: { type: 'coins', amount: 150, label: '$ 150' } },
  { id: 'wash', title: 'Higienizar ferramentas 3x', desc: 'Lave ou molhe suas ferramentas na bacia de água', target: 3, reward: { type: 'coins', amount: 120, label: '$ 120' } },
  { id: 'finish', title: 'Concluir 1 atendimento', desc: 'Termine a limpeza completa de qualquer paciente', target: 1, reward: { type: 'skin', minRarity: 'epica', label: '1 Skin Épica' } }
];

function pickUnownedSkin(save, preferredId, minRarity = 'rara') {
  if (preferredId != null && SKINS[preferredId] && !save.owned.includes(preferredId)) return preferredId;
  const rank = { comum: 0, rara: 1, epica: 2, lendaria: 3, evento: 4 };
  const minR = rank[minRarity] ?? 1;
  const pool = SKINS.filter(s => !save.owned.includes(s.id) && (rank[s.rarity] ?? 0) >= minR && s.id !== 50);
  if (pool.length) return pool[Math.floor(Math.random() * pool.length)].id;
  const any = SKINS.filter(s => !save.owned.includes(s.id));
  return any.length ? any[0].id : null;
}

export function initRewards(A) {
  const save = A.save;
  save.daily ||= { streak: 0, lastLogin: null, claimedDay: 0, mDate: null, m: {}, mClaimed: [] };
  const d = save.daily;
  const today = todayKey();

  // Atualiza estado diário ao abrir o jogo
  if (d.mDate !== today) {
    d.mDate = today;
    d.m = { login: 1, extract: 0, wash: 0, finish: 0 };
    d.mClaimed = [];
  } else {
    d.m ||= {};
    d.m.login = 1;
  }

  // Avança dia do calendário de login (reinicia ciclo de 14 dias após completar)
  const canClaimLogin = () => d.lastLogin !== today;
  const currentCalendarDay = () => {
    if (d.lastLogin === today) return Math.max(1, d.claimedDay || 1);
    const diff = dayDiff(d.lastLogin, today);
    const base = (d.claimedDay || 0) >= 14 ? 0 : (diff <= 3 ? (d.claimedDay || 0) : 0);
    return base + 1;
  };

  function grantSkin(skinId, minRarity = 'epica') {
    const id = pickUnownedSkin(save, skinId, minRarity);
    if (id == null) {
      save.money += 350;
      return { skin: null, coins: 350 };
    }
    if (!save.owned.includes(id)) save.owned.push(id);
    return { skin: SKINS[id], coins: 0 };
  }

  function hasPending() {
    if (canClaimLogin()) return true;
    return DAILY_MISSIONS.some(m => (d.m[m.id] || 0) >= m.target && !d.mClaimed.includes(m.id));
  }

  function syncBadges() {
    const pending = hasPending();
    for (const id of ['m-daily-dot', 'b-daily-dot', 'b-more-dot']) {
      const el = $(id);
      if (el) el.hidden = !pending;
    }
  }

  let tab = 'cal';
  function renderDaily() {
    const curDay = currentCalendarDay();
    const canClaim = canClaimLogin();
    $('d-tab-cal')?.setAttribute('aria-pressed', tab === 'cal');
    $('d-tab-mis')?.setAttribute('aria-pressed', tab === 'mis');
    $('d-cal-view').hidden = tab !== 'cal';
    $('d-mis-view').hidden = tab !== 'mis';

    // Calendário 14 dias
    $('d-cal-grid').innerHTML = LOGIN_CALENDAR.map(item => {
      const claimed = item.day < curDay || (item.day === curDay && !canClaim);
      const active = item.day === curDay && canClaim;
      const sk = item.type === 'skin' ? SKINS[item.skinId] : null;
      const rm = sk ? RARITY_META[sk.rarity] : null;
      const swatchBg = sk ? `linear-gradient(135deg,${sk.a},${sk.b} 60%,${sk.c})` : 'linear-gradient(135deg,#ffe08a,#f59e0b)';
      return `<button class="dc${claimed ? ' done' : ''}${active ? ' now' : ''}${sk && sk.rarity === 'lendaria' ? ' leg' : ''}" data-day="${item.day}" ${active ? '' : 'disabled'}>
        <span class="dc-d">Dia ${item.day}</span>
        <i class="dc-orb" style="background:${swatchBg}">${sk ? '★' : '$'}</i>
        <b>${item.label}</b>
        <small style="${rm ? `color:${rm.col}` : ''}">${claimed ? 'Resgatado ✓' : active ? 'Resgatar hoje!' : item.tag}</small>
      </button>`;
    }).join('');

    $('d-cal-grid').querySelectorAll('.dc.now').forEach(btn => {
      btn.onclick = () => claimLoginDay();
    });

    // Missões diárias
    $('d-mis-list').innerHTML = DAILY_MISSIONS.map(m => {
      const prog = Math.min(m.target, d.m[m.id] || 0);
      const done = prog >= m.target;
      const claimed = d.mClaimed.includes(m.id);
      const pct = Math.round(prog / m.target * 100);
      return `<div class="dm-row${done ? ' ready' : ''}${claimed ? ' claimed' : ''}">
        <div class="dm-info">
          <b>${m.title}</b>
          <p>${m.desc}</p>
          <div class="dm-bar"><i style="width:${pct}%"></i><span>${prog}/${m.target}</span></div>
        </div>
        <div class="dm-act">
          <em>${m.reward.label}</em>
          <button data-mid="${m.id}" ${done && !claimed ? '' : 'disabled'}>${claimed ? 'Resgatado' : done ? 'Resgatar' : 'Em andamento'}</button>
        </div>
      </div>`;
    }).join('');

    $('d-mis-list').querySelectorAll('button[data-mid]').forEach(btn => {
      btn.onclick = () => claimMission(btn.dataset.mid);
    });
    syncBadges();
  }

  function claimLoginDay() {
    if (!canClaimLogin()) return;
    const day = currentCalendarDay();
    const item = LOGIN_CALENDAR[day - 1];
    d.lastLogin = today;
    d.claimedDay = day;
    d.streak = (d.streak || 0) + 1;
    let msg = '';
    if (item.type === 'skin') {
      const res = grantSkin(item.skinId, item.day === 1 ? 'epica' : 'lendaria');
      if (item.bonus) save.money += item.bonus;
      if (res.skin) {
        msg = `Dia ${day} resgatado! Você ganhou a skin ${res.skin.name}!`;
        showGiftModal('Presente de Login!', `Recompensa do Dia ${day} desbloqueada permanentemente para todas as ferramentas.`, [res.skin.id]);
      } else {
        msg = `Dia ${day}: +$ ${res.coins + (item.bonus || 0)} moedas!`;
      }
    } else {
      save.money += item.amount;
      msg = `Dia ${day} resgatado: +$ ${item.amount} moedas!`;
    }
    A.store();
    A.onReward();
    A.toast(msg, 'ok');
    renderDaily();
  }

  function claimMission(mid) {
    const m = DAILY_MISSIONS.find(x => x.id === mid);
    if (!m || d.mClaimed.includes(mid) || (d.m[mid] || 0) < m.target) return;
    d.mClaimed.push(mid);
    if (m.reward.type === 'skin') {
      const res = grantSkin(null, m.reward.minRarity);
      if (res.skin) {
        showGiftModal('Missão Diária Concluída!', `Você ganhou uma skin permanente de presente: ${res.skin.name}.`, [res.skin.id]);
      } else {
        A.toast(`Missão concluída: +$ ${res.coins} moedas!`, 'ok');
      }
    } else {
      save.money += m.reward.amount;
      A.toast(`Missão concluída: +$ ${m.reward.amount} moedas!`, 'ok');
    }
    A.store();
    A.onReward();
    renderDaily();
  }

  // Modal de presente (usado no tutorial e nas skins ganhas)
  let giftIds = [];
  function showGiftModal(title, subtitle, skinIds) {
    giftIds = skinIds.filter(id => SKINS[id]);
    if (!giftIds.length) return;
    $('gift-title').textContent = title;
    $('gift-sub').textContent = subtitle;
    $('gift-grid').innerHTML = giftIds.map(id => {
      const s = SKINS[id], rm = RARITY_META[s.rarity] || RARITY_META.comum;
      return `<div class="gf-card" style="--rc:${rm.col}">
        <div class="gf-sw" style="background:linear-gradient(135deg,${s.a},${s.b} 55%,${s.c})"><canvas width="96" height="96"></canvas></div>
        <span class="rar-b" style="background:${rm.bg};color:${rm.col}">${rm.label}</span>
        <b>${s.name}</b>
        <small>Permanente</small>
      </div>`;
    }).join('');
    $('gift-grid').querySelectorAll('canvas').forEach((cv, idx) => {
      A.swatch(giftIds[idx], cv);
    });
    const first = SKINS[giftIds[0]];
    $('gift-equip').textContent = `Equipar ${first.name} agora`;
    $('gift').hidden = false;
    A.celebrate();
  }

  $('gift-equip').onclick = () => {
    if (giftIds.length) A.equipAll(giftIds[0]);
    $('gift').hidden = true;
    A.toast(`Skin ${SKINS[giftIds[0]].name} equipada em todas as ferramentas!`, 'ok');
  };
  $('gift-ok').onclick = () => { $('gift').hidden = true; };

  // Prêmio permanente ao concluir tutorial e sair da tela de estatísticas (#fin)
  function grantTutorialRewards() {
    if (save.tutReward) return false;
    save.tutReward = 1;
    for (const id of TUTORIAL_REWARD_SKINS) {
      if (!save.owned.includes(id)) save.owned.push(id);
    }
    A.store();
    A.onReward();
    showGiftModal(
      'Parabéns! 3 Skins Permanentes Desbloqueadas!',
      'Por completar o tutorial, você ganhou 3 visuais permanentes — incluindo a edição especial Ano Novo 2027!',
      TUTORIAL_REWARD_SKINS
    );
    return true;
  }

  // Abertura do painel Diário (Calendário + Missões)
  function openDaily(initialTab = 'cal') {
    tab = initialTab;
    A.closeOthers();
    renderDaily();
    $('daily').hidden = false;
  }
  const closeDaily = () => { $('daily').hidden = true; };

  $('d-tab-cal').onclick = () => { tab = 'cal'; renderDaily(); A.click(); };
  $('d-tab-mis').onclick = () => { tab = 'mis'; renderDaily(); A.click(); };
  $('d-close').onclick = () => { closeDaily(); A.click(); };
  $('m-daily').onclick = () => { A.sound(); A.click(); openDaily('cal'); };
  $('b-daily').onclick = () => { A.sound(); A.click(); if ($('daily').hidden) openDaily('mis'); else closeDaily(); };

  // Vitrine rotativa da loja no menu para despertar curiosidade
  let scIdx = 0, scTimer = 0;
  function renderShowcase() {
    const id = SHOWCASE_SKINS[scIdx % SHOWCASE_SKINS.length];
    const s = SKINS[id], rm = RARITY_META[s.rarity] || RARITY_META.epica;
    const own = save.owned.includes(id);
    const card = $('m-show-card');
    if (!card) return;
    card.dataset.sid = id;
    card.style.setProperty('--rc', rm.col);
    $('m-show-rar').textContent = rm.label;
    $('m-show-rar').style.background = rm.bg;
    $('m-show-rar').style.color = rm.col;
    $('m-show-name').textContent = s.name;
    $('m-show-price').textContent = own ? 'Já é sua ✓' : `$ ${s.price}`;
    $('m-show-bg').style.background = `radial-gradient(circle at 35% 30%, ${s.b}55, ${s.a}ee 78%)`;
    A.swatch(id, $('m-show-cv'));
    card.classList.remove('pop');
    void card.offsetWidth;
    card.classList.add('pop');
  }
  $('m-show-card')?.addEventListener('click', () => {
    const id = +$('m-show-card').dataset.sid;
    A.sound(); A.click();
    A.openShopSkin(id);
  });
  $('m-show-next')?.addEventListener('click', (e) => {
    e.stopPropagation();
    scIdx = (scIdx + 1) % SHOWCASE_SKINS.length;
    scTimer = 0;
    renderShowcase();
  });

  function track(key, amt = 1) {
    if (d.mDate !== todayKey()) {
      d.mDate = todayKey();
      d.m = { login: 1, extract: 0, wash: 0, finish: 0 };
      d.mClaimed = [];
    }
    const m = DAILY_MISSIONS.find(x => x.id === key);
    if (!m) return;
    const before = d.m[key] || 0;
    d.m[key] = Math.min(m.target, before + amt);
    if (before < m.target && d.m[key] >= m.target) {
      A.toast(`Missão diária pronta: ${m.title}!`, 'ok');
    }
    A.store();
    syncBadges();
    if (!$('daily').hidden) renderDaily();
  }

  function tickShowcase(dt, inMenu) {
    if (!inMenu) return;
    scTimer += dt;
    if (scTimer >= 3.6) {
      scTimer = 0;
      scIdx = (scIdx + 1) % SHOWCASE_SKINS.length;
      renderShowcase();
    }
  }

  syncBadges();
  renderShowcase();

  return {
    openDaily,
    closeDaily,
    isOpen: () => !$('daily').hidden || !$('gift').hidden,
    grantTutorialRewards,
    track,
    tickShowcase,
    syncBadges,
    refreshShowcase: renderShowcase
  };
}
