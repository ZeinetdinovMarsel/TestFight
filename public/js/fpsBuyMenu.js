(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, SoundFX, Shared } = App;
  const { FPS_SHOP_ITEMS } = Shared;

  function ensureBuyBox() {
    if (typeof document === 'undefined' || !document.createElement) return null;
    let box = $('fpsBuyOverlay');
    if (box) return box;
    const wrap = $('canvasWrap');
    if (!wrap) return null;
    box = document.createElement('div');
    box.id = 'fpsBuyOverlay';
    box.className = 'hidden';
    box.style.cssText = 'position:absolute;inset:12px;background:rgba(250,247,240,0.96);border:2.5px solid #0f172a;border-radius:12px;padding:12px 14px;z-index:25;overflow:auto;box-shadow:0 8px 24px rgba(15,23,42,0.35);font-family:"Comic Sans MS",sans-serif;';
    wrap.appendChild(box);
    return box;
  }

  function renderBuyMenu() {
    const net = App.fpsNet;
    const box = ensureBuyBox();
    if (!box || !net) return;
    if (!net.buyOpen) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');

    const free = net.modeId === 'fps_dm';
    const moneyText = free ? 'БЕСПЛАТНО (Дезматч)' : `Баланс: $${net.money || 0}`;
    const statusText = net.canBuy ? (free ? 'Можно менять в любой момент' : 'Можно покупать') : 'Только на базе в первые 12с / Подготовка';
    const skinId = (App.state && App.state.myFpsSkinId) || 'asiimov';
    const meAuth = net.lastAuthByIdx && net.lastAuthByIdx.get(net.myIdx);
    const itemsHtml = (FPS_SHOP_ITEMS || []).map((it, idx) => {
      const hk = idx < 9 ? `[${idx + 1}]` : (idx === 9 ? '[0]' : (idx === 10 ? '[Z]' : '[X]'));
      const owned = (it.kind === 'weapon' && (net.slots.primary === it.wIdx || net.slots.secondary === it.wIdx))
        || (it.kind === 'armor' && meAuth && meAuth.armor >= it.amt)
        || (it.kind === 'nade' && (net.nades[it.nIdx] || 0) >= 2);
      const canAfford = free || (net.money || 0) >= it.price;
      const dis = !net.canBuy || !canAfford || owned;
      const iconHtml = it.kind === 'weapon'
        ? `<canvas class="track-mini-cnv" width="56" height="32" data-buy-w="${it.wIdx}" style="width:46px;height:30px;background:#fffdf6;"></canvas>`
        : `<span class="track-mini-icon" style="width:46px;height:30px;font-size:13px;">${App.sketchIconSvg ? App.sketchIconSvg(it.kind === 'armor' ? 'shield' : 'bolt', 16) : it.id.toUpperCase()}</span>`;
      return `
        <button type="button" class="track-mini-card ${owned ? 'selected' : ''}" data-buy="${it.id}" ${dis ? 'disabled' : ''} style="width:100%;justify-content:space-between;opacity:${dis && !owned ? 0.55 : 1};">
          <div style="display:flex;align-items:center;gap:8px;">
            ${iconHtml}
            <div class="track-mini-meta"><b>${hk} ${it.name}</b><span>${it.desc}</span></div>
          </div>
          <b style="font-size:12px;color:${owned ? '#15803d' : (free ? '#0284c7' : '#0f172a')};">${owned ? '[OK] В руках' : (free ? 'Взять' : `$${it.price}`)}</b>
        </button>`;
    }).join('');

    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;border-bottom:2px dashed #cbd5e1;padding-bottom:6px;">
        <div><b style="font-size:16px;">МАГАЗИН ЗАКУПКИ [B]</b> · <b style="color:#15803d;">${moneyText}</b> <small style="color:#475569;">(${statusText})</small></div>
        <button type="button" id="fpsBuyCloseBtn" class="button secondary btn-xs">Закрыть [B / Esc]</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:7px;">${itemsHtml}</div>
    `;
    if (App.drawFpsGun2D && box.querySelectorAll) {
      box.querySelectorAll('[data-buy-w]').forEach(c => {
        const gctx = c && c.getContext ? c.getContext('2d') : null;
        if (!gctx) return;
        gctx.clearRect(0, 0, 56, 32);
        gctx.save(); gctx.translate(27, 15); gctx.scale(0.3, 0.3);
        App.drawFpsGun2D(gctx, Number(c.dataset.buyW), skinId, true);
        gctx.restore();
      });
    }
    box.querySelectorAll('[data-buy]').forEach(btn => {
      btn.onclick = () => {
        buyShopItem(btn.dataset.buy);
        btn.blur();
      };
    });
    if ($('fpsBuyCloseBtn')) $('fpsBuyCloseBtn').onclick = () => toggleBuyMenu(false);
  }

  function buyShopItem(itemId) {
    const net = App.fpsNet;
    if (!net || !net.canBuy) return false;
    const it = (FPS_SHOP_ITEMS || []).find(x => x.id === itemId);
    if (it && it.kind === 'weapon' && (net.slots.primary === it.wIdx || net.slots.secondary === it.wIdx)) return false;
    net.weaponSwitchSeq = 0;
    App.send({ type: 'mode_action', action: 'buy', itemId });
    if (SoundFX.pickup) SoundFX.pickup();
    return true;
  }

  function buyByIndex(idx) {
    const it = FPS_SHOP_ITEMS && FPS_SHOP_ITEMS[idx];
    if (it) return buyShopItem(it.id);
    return false;
  }

  function toggleBuyMenu(force) {
    const net = App.fpsNet;
    if (!net) return false;
    const me = net.lastAuthByIdx && net.lastAuthByIdx.get(net.myIdx);
    const allowed = (net.modeId === 'fps' || net.modeId === 'fps_dm') && App.state.roomStatus === 'PLAYING' && !App.state.isSpectator && (net.modeId === 'fps_dm' || (me && me.alive));
    const wasOpen = net.buyOpen, wantOpen = force !== undefined ? Boolean(force) : !wasOpen;
    if (wantOpen && (!allowed || !net.canBuy)) return false;
    net.buyOpen = allowed ? wantOpen : false;
    if (net.buyOpen) {
      net.scoped = false;
      if (typeof document !== 'undefined' && document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    } else if (wasOpen && allowed && $('canvas') && $('canvas').requestPointerLock) {
      try { Promise.resolve($('canvas').requestPointerLock()).catch(() => {}); } catch {}
    }
    renderBuyMenu();
    return net.buyOpen;
  }

  App.toggleFpsBuyMenu = toggleBuyMenu;
  App.renderFpsBuyMenu = renderBuyMenu;
  App.buyFpsShopIndex = buyByIndex;
})();
