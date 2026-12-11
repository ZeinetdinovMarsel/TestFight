const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const Shared = require('../shared/constants');

function runThreeTests() {
  console.log('4b. Checking Sketchbook Three.js 3D FPS engine & animations...');
  const noop = () => {};
  const ctx2d = new Proxy({}, {
    get: (_t, k) => {
      if (k === 'createLinearGradient') return () => ({ addColorStop: noop });
      if (k === 'createPattern') return () => ({});
      return noop;
    }
  });
  const chEl = { style: {} };
  const threeEl = { width: 960, height: 540, hidden: false, style: {}, addEventListener: noop, getContext: () => ({}) };
  const mkCanvas = () => ({ width: 128, height: 128, style: {}, getContext: () => ctx2d, addEventListener: noop });

  const THREE = require('../public/vendor/three.min.js');
  THREE.WebGLRenderer = class MockRenderer {
    constructor() { this.renderCalls = 0; }
    setPixelRatio() {}
    setSize() {}
    clear() {}
    clearDepth() {}
    render() { this.renderCalls++; }
  };

  const win = {
    THREE,
    performance: { now: () => 1200 },
    devicePixelRatio: 1,
    document: { pointerLockElement: null, createElement: mkCanvas },
    PencilApp: {
      $: id => (id === 'threeCanvas' ? threeEl : (id === 'fpsCrosshair' ? chEl : null)),
      ctx: ctx2d,
      Shared,
      SoundFX: {},
      state: { modeState: { id: 'fps_dm' }, myId: 'p1', gameMode: 'fps_dm', roomStatus: 'PLAYING', latestSnap: null },
      send: noop,
      escapeHtml: s => s,
      renderVerdictShell: () => '',
      buildStandingsTable: () => '',
      keys: new Set(),
      registerMode: (id, drv) => { win.PencilApp._drv = win.PencilApp._drv || {}; win.PencilApp._drv[id] = drv; }
    }
  };
  win.window = win;
  win.self = win;

  for (const rel of [
    'fpsTextures.js', 'fpsFx.js', 'fpsNetcode.js', 'modeRegistry.js',
    'threeSketch.js', 'threeFpsWeapons.js', 'threeFpsMap.js',
    'threeFpsPlayers.js', 'threeFpsFx.js', 'threeFps.js', 'threePartyKothFx.js', 'threePartyKoth.js', 'kothUi.js'
  ]) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/js', rel), 'utf8'), win, { filename: rel });
  }

  const App = win.PencilApp;
  const tf = App.threeFps;
  for (const m of ['fps', 'fps_dm', 'fps_gg', 'fps_loot', 'fps_infect', 'koth']) {
    assert(tf.isMode(m), `Three.js must support mode ${m}`);
  }
  assert(tf.canRender({ id: 'fps' }), 'canRender true for FPS');
  assert(tf.viewmodelActive(), 'viewmodelActive true for playing FPS');

  const net = App.fpsNet;
  net.resetNet();
  for (const mapId of ['dust2', 'office', 'mirage', 'cache']) {
    net.onInitMessage({
      fpsMode: 'fps',
      fpsMap: Shared.FPS_MAPS_BY_ID[mapId],
      fpsRoster: [
        { idx: 0, id: 'p1', name: 'Hero', team: 'CT', color: '#2563eb', fpsSkinId: 'asiimov' },
        { idx: 1, id: 'p2', name: 'BotT', team: 'T', color: '#dc2626', fpsSkinId: 'dragon' }
      ]
    });
    assert(net.map && net.map.grid.length > 10, `Loaded map ${mapId}`);
    net.lastAuthByIdx.set(0, { x: 420, y: 420, z: 0, yaw: 0, pitch: 0, alive: true, crouch: false, wIdx: 5, onGround: true });
    net.localPred = { x: 420, y: 420, z: 0, vz: 0, yaw: 0, pitch: 0, crouch: false, onGround: true };
    net.wIdx = 5;
    net.recoil = 0.85;
    net.inspectT = 1.1;
    net.meHud.reloadLeft = 0.8;
    net.throwAnimT = 0.2;
    net.snapBuffer = [{
      srvTs: 1000,
      players: new Map([
        [0, { x: 420, y: 420, z: 0, yaw: 0, pitch: 0, alive: true, crouch: false, wIdx: 5, hp: 100, armor: 50, reloading: false }],
        [1, { x: 560, y: 430, z: 0, yaw: 3.1, pitch: -0.1, alive: true, crouch: false, wIdx: 5, hp: 80, armor: 0, reloading: true }]
      ])
    }];
    net.groundItems = [{ id: 1, kindCode: 0, itemIdx: 7, skinIdx: 2, x: 460, y: 430, z: 4 }];
    net.c4 = { state: 'planted', x: 500, y: 450, site: 'A', bombLeft: 12 };
    net.smokes = [{ x: 430, y: 420, z: 0, r: 120, life: 3 }];
    net.grenades = [{ kind: 0, x: 470, y: 410, z: 24 }];
    net.tracers = [{ sIdx: 0, sx: 420, sy: 420, sz: 36, ex: 560, ey: 430, ez: 36, code: 2, life: 0.14, maxLife: 0.14 }];
    App.fpsFx.addImpact(560, 430, 36, 3, 95);
    App.fpsFx.addKillDeathFx({ x: 580, y: 440, z: 0, yaw: 1 }, { team: 'T', color: '#dc2626' }, true);

    assert.strictEqual(tf.renderFrame(1200, 0.016), true, `Rendered Three.js frame on ${mapId}`);
  }
  assert.strictEqual(chEl.style.display, 'none', 'Legacy #fpsCrosshair must stay hidden when Three.js is active');
  assert(net.inSmokeAlpha > 0.4, 'Inside smoke must drive inSmokeAlpha overlay');
  assert(App._vmMuzzleWorld && Number.isFinite(App._vmMuzzleWorld.x), 'Viewmodel muzzle world coordinates computed');
  assert(tf.getScene().children.length >= 4, 'Three.js scene built with lighting, map, props, players and FX');
  const poseCheck = tf.getCameraPose(net, []);
  assert(poseCheck.team === 'CT' && poseCheck.specName === '', 'getCameraPose returns team & specName');
  assert(tf.canRender(net) && tf.render(net, 1200, [], poseCheck), 'render() adapter renders FPS scene cleanly');
  assert.strictEqual(threeEl.style.display, 'block', 'show() reveals #threeCanvas');
  tf.hide();
  assert.strictEqual(threeEl.style.display, 'none', 'hide() hides #threeCanvas');

  App.state.gameMode = 'koth';
  App.state.modeState = {};
  App.getModeDriver('koth').onReset();
  assert.strictEqual(App.state.modeState.id, 'koth', 'kothUi sets modeState.id on reset');
  App.state.latestSnap = {
    mode: 'koth', timeLeft: 30, outerGone: true, heat: false, leaderId: 'p1',
    orbs: [{ id: 1, kind: 'feather', x: 40, y: 20, z: 36 }],
    waves: [{ x: 0, y: 0, z: 38, r: 120, ttl: 0.25, color: '#ef4444' }],
    players: [{ id: 'p1', name: 'King', color: '#2563eb', x: 0, y: 0, z: 34, yaw: 0, alive: true, dashCd: 0, waveCd: 0, shield: true, chute: true, score: 42, kos: 1 }]
  };
  assert.strictEqual(tf.renderFrame(1300, 0.016), true, 'Rendered Three.js KOTH frame');
  assert.strictEqual(threeEl.style.display, 'block', 'KOTH reveals #threeCanvas');
  tf.clear();
  console.log('Sketchbook Three.js 3D FPS checks passed!');
}

module.exports = { runThreeTests };
