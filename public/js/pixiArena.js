/*
 * PixiJS renderer for the arena/deathmatch mode.
 * The existing canvas stays on top for input; Pixi draws underneath in WebGL.
 * Other modes continue to use the original 2D canvas renderer.
 */
(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const W = 1120;
  const H = 680;
  const stage = { app: null, background: null, map: null, objects: null, projectiles: null, fighters: null };
  const fighterViews = new Map();
  let ready = false;
  let failed = false;
  let lastMapRef = null;

  function hex(value, fallback = 0x4e4856) {
    if (typeof value === 'number') return value;
    if (typeof value !== 'string') return fallback;
    const m = value.trim().match(/^#?([0-9a-f]{6})$/i);
    return m ? parseInt(m[1], 16) : fallback;
  }

  function colorAlpha(value, fallback = 0x4e4856, alpha = 1) {
    return { color: hex(value, fallback), alpha };
  }

  function makeText(text, size, color, weight) {
    return new PIXI.Text({
      text,
      style: {
        fontFamily: 'Comic Sans MS, Trebuchet MS, sans-serif',
        fontSize: size,
        fontWeight: weight || 'normal',
        fill: hex(color, 0x475569),
        stroke: { color: 0xfffdf4, width: 3 },
        lineJoin: 'round'
      }
    });
  }

  function drawBackground() {
    const g = new PIXI.Graphics();
    g.rect(0, 0, W, H).fill(0xfffdf4);
    g.rect(0, 0, W, H).fill({ color: 0xf7f1e3, alpha: 0.45 });
    for (let x = 0; x <= W; x += 40) {
      g.moveTo(x, 0).lineTo(x, H).stroke({ width: 1, color: 0xb9d4e5, alpha: 0.32 });
    }
    for (let y = 0; y <= H; y += 40) {
      g.moveTo(0, y).lineTo(W, y).stroke({ width: 1, color: 0xb9d4e5, alpha: 0.32 });
    }
    g.moveTo(W / 2, 0).lineTo(W / 2, H).stroke({ width: 1.5, color: 0xd9c9b0, alpha: 0.55 });
    g.rect(4, 4, W - 8, H - 8).stroke({ width: 2, color: 0x595560, alpha: 0.55 });
    return g;
  }

  function addCircle(layer, x, y, r, fill, stroke, width = 2, alpha = 1) {
    const g = new PIXI.Graphics();
    g.circle(x, y, r).fill({ color: hex(fill, 0xd1dce5), alpha }).stroke({ width, color: hex(stroke, 0x4e4856) });
    layer.addChild(g);
  }

  function addRect(layer, x, y, w, h, r, fill, stroke) {
    const g = new PIXI.Graphics();
    g.roundRect(x, y, w, h, r || 0).fill({ color: hex(fill, 0xd1dce5), alpha: 1 }).stroke({ width: 2, color: hex(stroke, 0x4e4856) });
    layer.addChild(g);
  }

  function drawMap(state) {
    const layer = stage.map;
    layer.removeChildren().forEach(c => c.destroy());
    const map = state.currentMap || {};
    const obstacles = (map.obstacles && map.obstacles.length) ? map.obstacles : ((App.Shared && App.Shared.OBSTACLES) || []);
    obstacles.forEach(o => {
      if (o.kind === 'ruler') addRect(layer, o.x, o.y, o.w, o.h, o.r, 0xfde68a, 0x92400e);
      else if (o.kind === 'eraser') addRect(layer, o.x, o.y, o.w, o.h, o.r, 0xf4b6c2, 0x4e4856);
      else addCircle(layer, o.cx, o.cy, o.radius, 0xd1dce5, 0x4e4856, 2.2);
    });
    (map.jumpPads || []).forEach(p => addCircle(layer, p.x, p.y, p.r, 0xe0f2fe, 0x0284c7, 2));
    (map.boostPads || []).forEach(p => addRect(layer, p.x - 22, p.y - 16, 44, 32, 8, 0xdcfce7, 0x16a34a));
    (map.portals || []).forEach(p => addCircle(layer, p.x, p.y, p.r || 18, 0xede9fe, p.color || 0x7c3aed, 2.5));
    lastMapRef = map;
  }

  function drawObjects(state, snap, now) {
    const layer = stage.objects;
    layer.removeChildren().forEach(c => c.destroy());
    (snap.zones || []).forEach(z => {
      const colors = { cheese: 0xfacc15, ice: 0xbae6fd, whiteout: 0xf8fafc, tack: 0xbfdbfe, fire: 0xf97316, bard: 0x10b981, blackhole: 0x9333ea, mine: 0xfef08a };
      addCircle(layer, z.x, z.y, z.r, colors[z.kind] || 0xcbd5e1, z.kind === 'fire' ? 0xea580c : 0x64748b, 2, 0.35);
      if (z.kind === 'fire' || z.kind === 'bard' || z.kind === 'ice') {
        const text = makeText(z.kind === 'fire' ? '🔥' : z.kind === 'bard' ? '♪' : '❄', 18, 0x334155);
        text.anchor.set(0.5);
        text.position.set(z.x, z.y + Math.sin(now * 5) * 2);
        layer.addChild(text);
      }
    });
    (snap.barrels || []).forEach(b => {
      if (!b.alive) return;
      addRect(layer, b.x - 14, b.y - 18, 28, 34, 6, b.flash ? 0xfef08a : 0xf8fafc, 0x334155);
      const label = makeText('БУМ', 9, 0xdc2626, 'bold');
      label.anchor.set(0.5); label.position.set(b.x, b.y + 3); layer.addChild(label);
    });
    (snap.turrets || []).forEach(t => addCircle(layer, t.x, t.y, t.r || 16, t.flash ? 0xfef08a : 0xe2e8f0, t.color || 0x0284c7, 2.4));
    (snap.units || []).forEach(u => {
      const kindColor = u.kind === 'bee' ? 0xfacc15 : 0x38bdf8;
      addCircle(layer, u.x, u.y, u.r || 17, u.flash ? 0xffffff : kindColor, 0x1e293b, 1.8);
    });
    (snap.pickups || []).forEach(p => {
      const bob = Math.sin(now * 4 + p.id) * 3;
      const fill = p.kind === 'pizza' ? 0xfef3c7 : p.kind === 'coffee' ? 0xede9fe : p.kind === 'drop' ? 0xfde047 : 0xfef3c7;
      addCircle(layer, p.x, p.y + bob, p.kind === 'pizza' ? 17 : 14, fill, 0x92400e, 2);
      const icon = p.kind === 'pizza' ? '🍕' : p.kind === 'coffee' ? '☕' : p.kind === 'drop' ? '★' : '★';
      const text = makeText(icon, 16, 0x92400e);
      text.anchor.set(0.5); text.position.set(p.x, p.y + bob + 1); layer.addChild(text);
    });
  }

  function drawProjectiles(snap) {
    const layer = stage.projectiles;
    layer.removeChildren().forEach(c => c.destroy());
    (snap.projectiles || []).forEach(p => {
      const g = new PIXI.Graphics();
      const radius = Math.max(2, p.r || 4);
      g.circle(p.x, p.y, radius).fill({ color: hex(p.crit ? '#facc15' : p.color, 0x475569), alpha: 1 }).stroke({ width: 1.5, color: 0x2d2638 });
      layer.addChild(g);
    });
  }

  function getFighterView(id) {
    let v = fighterViews.get(id);
    if (v) return v;
    const container = new PIXI.Container();
    const aura = new PIXI.Graphics();
    const body = new PIXI.Graphics();
    const hp = new PIXI.Graphics();
    const name = makeText('', 11, 0x475569);
    name.anchor.set(0.5);
    name.position.set(0, -31);
    container.addChild(aura, body, hp, name);
    stage.fighters.addChild(container);
    v = { container, aura, body, hp, name };
    fighterViews.set(id, v);
    return v;
  }

  function drawFighters(state, snap, now) {
    const alive = new Set();
    (snap.fighters || []).forEach((f, idx) => {
      if (!f.alive) return;
      alive.add(f.id);
      const isMe = f.id === state.myId && !state.isSpectator;
      const isLeader = f.id === snap.leaderId;
      let x = f.x, y = f.y, aim = f.aimAngle || 0;
      if (isMe && state.localPred) {
        x = state.localPred.x; y = state.localPred.y;
        aim = App.mouse && App.mouse.inside ? Math.atan2(App.mouse.y - y, App.mouse.x - x) : aim;
      } else if (App.remoteInterp && App.remoteInterp.get(f.id)) {
        const ip = App.remoteInterp.get(f.id); x = ip.x; y = ip.y;
      }
      const lift = f.airborne ? 16 + Math.sin(now * 20) * 3 : 0;
      const v = getFighterView(f.id);
      v.container.visible = true;
      v.container.position.set(x, y - lift);

      v.aura.clear();
      if (isMe) {
        v.aura.circle(0, 0, 34).fill({ color: 0x0ea5e9, alpha: 0.12 }).stroke({ width: 2.4, color: 0x0284c7, alpha: 0.8 });
        v.aura.moveTo(Math.cos(aim) * 30, Math.sin(aim) * 30).lineTo(Math.cos(aim) * 95, Math.sin(aim) * 95).stroke({ width: 1.5, color: 0x0284c7, alpha: 0.4 });
      }
      if (isLeader) v.aura.circle(0, 0, 36).stroke({ width: 2.4, color: 0xd97706, alpha: 0.75 });

      v.body.clear();
      v.body.ellipse(0, 18 + lift, 17, 6).fill({ color: 0x322d28, alpha: 0.14 });
      v.body.circle(0, 0, f.inkDive ? 23 : 20).fill({ color: hex(f.flash ? '#ffffff' : f.color, 0xe11d48), alpha: 1 }).stroke({ width: 2.4, color: 0x2d2638 });
      v.body.circle(Math.cos(aim) * 5, Math.sin(aim) * 5, 2.2).fill(0x261e30);
      if (f.spawnShield) v.body.circle(0, 0, 27).stroke({ width: 2, color: 0x3b82f6, alpha: 0.65 });
      else if (f.shieldHp > 0) v.body.circle(0, 0, 27).fill({ color: 0x38bdf8, alpha: 0.18 }).stroke({ width: 2, color: 0x0284c7 });

      v.hp.clear();
      v.hp.rect(-17, -25, 34, 4).fill(0xe2e8f0);
      v.hp.rect(-17, -25, 34 * Math.max(0, Math.min(1, f.hp / Math.max(1, f.maxHp || 100))), 4).fill(0x38bdf8);
      v.name.text = f.name || (isMe ? 'Вы' : 'Игрок');
      v.name.style.fill = isMe ? 0x0369a1 : 0x475569;
    });
    fighterViews.forEach((v, id) => {
      if (!alive.has(id)) { v.container.visible = false; }
    });
  }

  async function init() {
    if (ready || failed || typeof PIXI === 'undefined') return;
    const canvas = document.getElementById('pixiCanvas');
    if (!canvas) return;
    try {
      const app = new PIXI.Application();
      await app.init({
        canvas,
        width: W,
        height: H,
        backgroundAlpha: 0,
        antialias: true,
        autoStart: false,
        resolution: Math.min(window.devicePixelRatio || 1, 1.5),
        autoDensity: true
      });
      app.ticker.stop();
      stage.app = app;
      stage.background = drawBackground();
      stage.map = new PIXI.Container();
      stage.objects = new PIXI.Container();
      stage.projectiles = new PIXI.Container();
      stage.fighters = new PIXI.Container();
      app.stage.addChild(stage.background, stage.map, stage.objects, stage.projectiles, stage.fighters);
      ready = true;
    } catch (err) {
      failed = true;
      console.warn('Pixi arena disabled:', err);
    }
  }

  function canRender(state) {
    if (!ready || failed || !state || state.gameMode !== 'arena') return false;
    return state.roomStatus === 'PLAYING' || state.roomStatus === 'COUNTDOWN' || state.roomStatus === 'INTERMISSION' || state.roomStatus === 'GAME_OVER';
  }

  function render(state, snap, now) {
    if (!ready || failed || !state) return false;
    try {
      if (state.currentMap !== lastMapRef) drawMap(state);
      drawObjects(state, snap || {}, now);
      drawProjectiles(snap || {});
      drawFighters(state, snap || {}, now);
      stage.app.renderer.render(stage.app.stage);
      return true;
    } catch (err) {
      failed = true;
      console.warn('Pixi arena render failed, falling back to canvas:', err);
      return false;
    }
  }

  function destroy() {
    if (stage.app) { try { stage.app.destroy(false, { children: true }); } catch {} }
    stage.app = null; ready = false; fighterViews.clear();
  }

  App.pixiArena = { init, canRender, render, destroy, get ready() { return ready; } };
  window.PixiArena = App.pixiArena;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
