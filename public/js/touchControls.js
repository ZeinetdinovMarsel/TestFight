(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, touchState, SoundFX, Shared } = App;
  const { GAME_MODES_BY_ID } = Shared;

  const TOUCH_GROUPS = {
    arena: { group: 'arena', aim: true, look: false, dash: 'РЫВОК', special: 'СКИЛЛ', reflect: 'ЩИТ' },
    fallguys: { group: 'fallguys', aim: false, look: false, dash: 'ПРЫЖОК', special: 'ТОЛЧОК', reflect: null },
    dice_drop: { group: 'dice', aim: false, look: false, dash: 'РЫВОК', special: null, reflect: null },
    bomberman: { group: 'bomberman', aim: false, look: false, dash: 'БОМБА', special: null, reflect: null },
    blade_ball: { group: 'blade_ball', aim: false, look: false, dash: 'ПАРРИ', special: null, reflect: null },
    glass_bridge: { group: 'glass_bridge', aim: false, look: false, dash: null, special: 'ТОЛЧОК', reflect: 'КАМЕНЬ' },
    paper_io: { group: 'paper_io', aim: false, look: false, dash: null, special: null, reflect: null },
    race: { group: 'race', aim: false, look: false },
    mk_fight: { group: 'mk', aim: false, look: false, dash: 'ПРЫЖ', special: 'УДАР', reflect: 'БЛОК' },
    football: { group: 'football', aim: true, aimLabel: 'УДАР', look: false },
    koth: { group: 'koth', aim: false, look: true, dash: 'ПРЫЖ', special: 'УДАР', reflect: 'ВОЛНА' },
    fps: { group: 'fps', aim: false, look: true },
    fps_dm: { group: 'fps', aim: false, look: true },
    fps_gg: { group: 'fps', aim: false, look: true },
    fps_loot: { group: 'fps', aim: false, look: true },
    fps_infect: { group: 'fps', aim: false, look: true }
  };

  function bindVirtualStick(zone, knobEl, vec, isAim, onReleaseAim) {
    if (!zone || !knobEl || !vec) return;
    const updateStick = t => {
      const rect = zone.getBoundingClientRect();
      const maxR = Math.max(28, Math.min(44, rect.width * 0.36));
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      const dx = t.clientX - cx, dy = t.clientY - cy, d = Math.hypot(dx, dy);
      const clamped = Math.min(maxR, d), ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped, ky = Math.sin(ang) * clamped;
      knobEl.style.transform = `translate(${kx}px, ${ky}px)`;
      vec.x = kx / maxR; vec.y = ky / maxR;
      if (isAim && d > 6) {
        vec.angle = ang;
        vec.dist = 140 + (clamped / maxR) * 240;
        vec.distMoved = Math.max(vec.distMoved || 0, d);
        touchState.fbLastAngle = ang;
      }
    };
    const endTouch = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === vec.tid) {
          const wasActive = vec.active;
          vec.active = false; vec.tid = null; vec.x = 0; vec.y = 0;
          knobEl.style.transform = 'translate(0px, 0px)';
          if (wasActive && onReleaseAim) onReleaseAim();
        }
      }
    };
    zone.addEventListener('touchstart', e => {
      e.preventDefault(); SoundFX.unlock();
      if (vec.active) return;
      const t = e.changedTouches[0];
      if (!t) return;
      vec.tid = t.identifier; vec.active = true; vec.distMoved = 0;
      if (isAim) touchState.aimDownAt = performance.now();
      updateStick(t);
    }, { passive: false });
    zone.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === vec.tid) updateStick(t);
    }, { passive: false });
    zone.addEventListener('touchend', endTouch);
    zone.addEventListener('touchcancel', endTouch);
  }

  function bindLookPad(zone) {
    if (!zone) return;
    let lookTid = null, prevX = 0, prevY = 0;
    zone.addEventListener('touchstart', e => {
      e.preventDefault(); SoundFX.unlock();
      if (lookTid !== null) return;
      const t = e.changedTouches[0];
      if (!t) return;
      lookTid = t.identifier; prevX = t.clientX; prevY = t.clientY;
    }, { passive: false });
    zone.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier !== lookTid) continue;
        const dx = t.clientX - prevX, dy = t.clientY - prevY;
        prevX = t.clientX; prevY = t.clientY;
        const driver = App.getModeDriver && App.getModeDriver(state.gameMode);
        if (driver && driver.onLookDelta && state.roomStatus === 'PLAYING' && !state.isSpectator) {
          driver.onLookDelta(dx * 1.55, dy * 1.35, state);
        }
      }
    }, { passive: false });
    const endLook = e => {
      for (const t of e.changedTouches) if (t.identifier === lookTid) lookTid = null;
    };
    zone.addEventListener('touchend', endLook);
    zone.addEventListener('touchcancel', endLook);
  }

  function bindHold(id, onStart, onEnd) {
    const el = $(id);
    if (!el) return;
    el.addEventListener('touchstart', e => { e.preventDefault(); SoundFX.unlock(); onStart(); }, { passive: false });
    el.addEventListener('touchend', () => { if (onEnd) onEnd(); });
    el.addEventListener('touchcancel', () => { if (onEnd) onEnd(); });
  }

  function cycleFpsSlot() {
    const net = App.fpsNet;
    if (!net) return;
    const avail = [];
    if (net.slots.primary !== null) avail.push('primary');
    if (net.slots.secondary !== null) avail.push('secondary');
    avail.push('melee');
    const cur = net.wIdx === net.slots.primary ? 'primary' : (net.wIdx === net.slots.secondary ? 'secondary' : 'melee');
    const next = avail[(avail.indexOf(cur) + 1) % avail.length];
    net.selectSlot(next);
  }

  function syncTouchLayer() {
    const layer = $('touchLayer');
    if (!layer) return;
    if (typeof document !== 'undefined' && document.body) document.body.classList.toggle('is-touch', Boolean(touchState.enabled));
    const mode = state.gameMode || 'arena';
    const meta = GAME_MODES_BY_ID && GAME_MODES_BY_ID[mode];
    const allow = Boolean(touchState.enabled && !state.isSpectator && state.roomStatus !== 'LOBBY' && meta && meta.hud && meta.hud.allowTouchLayer);
    layer.classList.toggle('hidden', !allow);
    if (!allow) {
      touchState.dashHeld = false; touchState.specialHeld = false; touchState.reflectHeld = false;
      touchState.gasHeld = false; touchState.brakeHeld = false;
      return;
    }

    const cfg = TOUCH_GROUPS[mode] || TOUCH_GROUPS.arena;
    layer.dataset.touchGroup = cfg.group;
    if ($('touchAimZone')) $('touchAimZone').classList.toggle('hidden', !cfg.aim);
    if ($('aimKnob')) $('aimKnob').textContent = cfg.aimLabel || 'ОГОНЬ';
    if ($('touchLookZone')) $('touchLookZone').classList.toggle('hidden', !cfg.look);

    const stdMap = { btnTouchDash: cfg.dash, btnTouchSpecial: cfg.special, btnTouchReflect: cfg.reflect };
    Object.entries(stdMap).forEach(([id, txt]) => {
      const btn = $(id);
      if (!btn) return;
      btn.classList.toggle('hidden', !txt);
      if (txt) btn.textContent = txt;
    });

    if (cfg.group === 'fps') {
      const isGg = mode === 'fps_gg', canBuy = mode === 'fps' || mode === 'fps_dm';
      if ($('btnFpsAct')) {
        $('btnFpsAct').textContent = mode === 'fps' ? 'C4' : 'ВЗЯТЬ';
        $('btnFpsAct').classList.toggle('hidden', isGg || mode === 'fps_dm' || mode === 'fps_infect');
      }
      if ($('btnFpsBuy')) $('btnFpsBuy').classList.toggle('hidden', !canBuy);
      if ($('btnFpsNade')) $('btnFpsNade').classList.toggle('hidden', isGg);
    }

    layer.querySelectorAll('[data-touch-modes]').forEach(el => {
      const groups = (el.dataset.touchModes || '').split(',');
      el.classList.toggle('mode-off', !groups.includes(cfg.group));
    });
  }

  function bindTouchControls() {
    const coarse = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (coarse || (typeof navigator !== 'undefined' && (navigator.maxTouchPoints || 0) > 0 && window.innerWidth <= 1024)) {
      touchState.enabled = true;
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('touchstart', () => {
        if (!touchState.enabled) { touchState.enabled = true; syncTouchLayer(); }
      }, { once: true, passive: true });
    }

    bindVirtualStick($('touchMoveZone'), $('moveKnob'), touchState.moveVec, false);
    bindVirtualStick($('touchAimZone'), $('aimKnob'), touchState.aimVec, true, () => {
      if (state.gameMode === 'football' && (touchState.aimVec.distMoved || 0) > 6) {
        const heldMs = performance.now() - (touchState.aimDownAt || performance.now());
        touchState.fbKickFrac = Math.min(1, Math.max(0.15, heldMs / 480));
        touchState.fbKick = true;
      }
    });
    bindLookPad($('touchLookZone'));

    bindHold('btnTouchDash', () => { state.pendingDash = true; touchState.dashHeld = true; }, () => { touchState.dashHeld = false; });
    bindHold('btnTouchSpecial', () => { state.pendingSpecial = true; touchState.specialHeld = true; }, () => { touchState.specialHeld = false; });
    bindHold('btnTouchReflect', () => { state.pendingReflect = true; touchState.reflectHeld = true; }, () => { touchState.reflectHeld = false; });
    bindHold('btnTouchKothDash', () => { state.modeState.kothDash = true; });

    bindHold('btnRaceGas', () => { touchState.gasHeld = true; }, () => { touchState.gasHeld = false; });
    bindHold('btnRaceBrake', () => { touchState.brakeHeld = true; }, () => { touchState.brakeHeld = false; });
    bindHold('btnRaceDrift', () => { touchState.dashHeld = true; }, () => { touchState.dashHeld = false; });
    bindHold('btnRaceNitro', () => { touchState.reflectHeld = true; }, () => { touchState.reflectHeld = false; });
    bindHold('btnRaceItem', () => { state.pendingItem = true; });
    bindHold('btnRaceSkill', () => { state.pendingKartSkill = true; });

    bindHold('btnMkHeavy', () => { touchState.mkHeavy = true; });
    bindHold('btnMkGrab', () => { touchState.mkGrab = true; });
    bindHold('btnMkSp1', () => { touchState.mkSp1 = true; });
    bindHold('btnMkSp2', () => { touchState.mkSp2 = true; });

    bindHold('btnFbKnife', () => { touchState.fbKnife = true; });
    bindHold('btnFbGun', () => { touchState.fbGun = true; });
    bindHold('btnFbEgo', () => { touchState.fbEgo = true; });

    bindHold('btnFpsFire', () => { state.pendingSpecial = true; touchState.specialHeld = true; }, () => { touchState.specialHeld = false; });
    bindHold('btnFpsJump', () => { touchState.reflectHeld = true; }, () => { touchState.reflectHeld = false; });
    bindHold('btnFpsAct', () => { touchState.dashHeld = true; }, () => { touchState.dashHeld = false; });
    bindHold('btnFpsReload', () => { if (App.fpsNet) App.fpsNet.latched.reload = true; });
    bindHold('btnFpsZoom', () => { if (App.fpsNet) App.fpsNet.scoped = !App.fpsNet.scoped; });
    bindHold('btnFpsSwap', cycleFpsSlot);
    let lastNadeSlot = 0;
    bindHold('btnFpsNade', () => {
      const n = App.fpsNet;
      if (!n) return;
      const held = [1, 2, 3].filter(s => (n.nades[s - 1] || 0) > 0);
      if (!held.length) return;
      const nxt = held.find(s => s > lastNadeSlot) || held[0];
      lastNadeSlot = nxt;
      n.latched.nade = nxt;
    });
    bindHold('btnFpsBuy', () => { if (App.toggleFpsBuyMenu) App.toggleFpsBuyMenu(); });

    syncTouchLayer();
  }

  Object.assign(App, { bindTouchControls, syncTouchLayer });
})();
