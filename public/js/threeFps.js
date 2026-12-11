(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const { Shared, state } = App;
  const { FPS_CONST } = Shared;

  let renderer = null;
  let scene = null;
  let camera = null;
  let canvasEl = null;
  let contextLost = false;
  let smoothEyeH = FPS_CONST.EYE_H;
  let lastW = 0, lastH = 0;

  const isMode = id => typeof id === 'string' && (id.startsWith('fps') || id === 'koth');
  const isFpsMode = id => typeof id === 'string' && id.startsWith('fps');

  function ensureRenderer() {
    if (renderer || typeof THREE === 'undefined') return Boolean(renderer);
    canvasEl = App.$ && App.$('threeCanvas');
    if (!canvasEl || !canvasEl.getContext) return false;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.autoClear = false;
      canvasEl.addEventListener('webglcontextlost', (e) => { e.preventDefault(); contextLost = true; });
      canvasEl.addEventListener('webglcontextrestored', () => { contextLost = false; });
    } catch (_e) {
      renderer = null;
      return false;
    }
    scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfffdf8, 0x94a3b8, 0.92));
    const dl = new THREE.DirectionalLight(0xfff6e0, 0.92);
    dl.position.set(420, 880, 340);
    scene.add(dl);
    camera = new THREE.PerspectiveCamera(74, 16 / 9, 2, 4200);
    return true;
  }

  function show() {
    const el = canvasEl || (App.$ && App.$('threeCanvas'));
    if (el && el.style) { el.hidden = false; el.style.display = 'block'; }
  }

  function hide() {
    const el = canvasEl || (App.$ && App.$('threeCanvas'));
    if (el && el.style) el.style.display = 'none';
    syncCrosshairDom(false);
    clear();
  }

  function syncCanvasSize() {
    if (!renderer || !canvasEl) return;
    const w = canvasEl.width || 960;
    const h = canvasEl.height || 540;
    if (w !== lastW || h !== lastH) {
      lastW = w; lastH = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }

  function canRender(modeOrNet) {
    const id = (modeOrNet && (modeOrNet.id || modeOrNet.modeId)) || state.gameMode;
    return isMode(id) && typeof THREE !== 'undefined' && ensureRenderer() && !contextLost;
  }

  function viewmodelActive() {
    const el = canvasEl || (App.$ && App.$('threeCanvas'));
    return Boolean(
      state.roomStatus === 'PLAYING' &&
      isFpsMode(state.gameMode) &&
      renderer && !contextLost &&
      (!el || (el.style.display !== 'none' && !el.hidden))
    );
  }

  function syncCrosshairDom(hideDom) {
    const ch = App.$ && App.$('fpsCrosshair');
    if (ch && ch.style) ch.style.display = hideDom ? 'none' : '';
  }

  function getCameraPose(net, remoteList) {
    const myMeta = (net.rosterByIdx && net.rosterByIdx.get(net.myIdx)) || {};
    const auth = net.lastAuthByIdx && net.lastAuthByIdx.get(net.myIdx);
    if (auth && auth.alive && net.localPred) {
      return {
        idx: net.myIdx, team: myMeta.team || 'CT',
        x: net.localPred.x + net.corrErr.x, y: net.localPred.y + net.corrErr.y,
        z: (net.localPred.z || 0) + net.corrErr.z,
        yaw: net.yaw, pitch: net.pitch, crouch: net.localPred.crouch,
        scoped: Boolean(net.scoped && ((Shared.FPS_WEAPONS[net.wIdx] || {}).zoom || 1) > 1),
        wIdx: net.wIdx, recoil: net.recoil, isSpec: false, specName: '', roll: 0
      };
    }
    if (auth && !auth.alive && net.localPred && (net.deathDropT > 0 || net.isFfa || net.isInfect)) {
      const drop = Math.min(1, 1 - (net.deathDropT || 0) / 0.9);
      return {
        idx: net.myIdx, team: 'SPEC', x: net.localPred.x, y: net.localPred.y, z: -24 * drop,
        yaw: net.yaw + drop * 0.22, pitch: -0.18 * drop, crouch: true, scoped: false,
        wIdx: net.wIdx, recoil: 0, isSpec: true, specName: 'Повержен', roll: drop * 0.24
      };
    }
    const pool = (remoteList || []).filter(p => p.alive && (net.isFfa || !myMeta.team || p.team === myMeta.team));
    const list = pool.length ? pool : (remoteList || []).filter(p => p.alive);
    if (list.length) {
      const t = list.find(p => p.idx === net.specIdx) || list[0];
      net.specIdx = t.idx;
      return { idx: t.idx, team: t.team || 'CT', x: t.x, y: t.y, z: t.z, yaw: t.yaw, pitch: t.pitch, crouch: t.crouch, scoped: false, wIdx: t.wIdx, recoil: 0, isSpec: true, specName: t.name || 'Обзор', roll: 0 };
    }
    return { idx: -1, team: myMeta.team || 'CT', x: 768, y: 576, z: 0, yaw: 0, pitch: 0, crouch: false, scoped: false, wIdx: 0, recoil: 0, isSpec: true, specName: 'Обзор', roll: 0 };
  }

  function renderFrame(nowPerf, dt = 0.016, remoteOverride = null, camOverride = null) {
    if (!canRender(state.modeState)) return false;
    show();
    syncCanvasSize();
    if (state.gameMode === 'koth' && App.threeKoth) {
      syncCrosshairDom(true);
      if (Math.abs(camera.fov - 74) > 0.2) { camera.fov = 74; camera.updateProjectionMatrix(); }
      App.threeKoth.renderFrame(renderer, scene, camera, state.modeState, nowPerf, dt);
      return true;
    }
    if (!isFpsMode(state.gameMode)) return false;

    syncCrosshairDom(true);
    const net = App.fpsNet;
    if (!net || !net.map) { renderer.clear(); return true; }

    App.threeFpsMap.buildMap(scene, net);
    const remoteList = remoteOverride || net.sampleRemotePlayers(nowPerf);
    const pose = camOverride || getCameraPose(net, remoteList);

    const targetEye = pose.crouch ? FPS_CONST.CROUCH_EYE_H : FPS_CONST.EYE_H;
    smoothEyeH += (targetEye - smoothEyeH) * Math.min(1, dt * 16);
    const bobOffset = !pose.isSpec ? Math.sin(net.bobPhase || 0) * 1.15 : 0;

    camera.position.set(pose.x, Math.max(8, (pose.z || 0) + smoothEyeH + bobOffset), pose.y);
    const zoom = pose.scoped ? ((Shared.FPS_WEAPONS[pose.wIdx] || {}).zoom || 1.75) : 1;
    const targetFov = zoom > 1 ? 74 / zoom : 74;
    if (Math.abs(camera.fov - targetFov) > 0.2) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 18);
      camera.updateProjectionMatrix();
    }

    const totalPitch = Math.max(-1.05, Math.min(1.05, pose.pitch + (!pose.isSpec ? ((net.camKickPitch || 0) + (net.sprayVisPitch || 0)) : 0)));
    const totalYaw = pose.yaw + (!pose.isSpec ? ((net.camKickYaw || 0) + (net.sprayVisYaw || 0)) : 0);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = -totalYaw - Math.PI * 0.5;
    camera.rotation.x = totalPitch;
    camera.rotation.z = pose.roll || 0;
    camera.updateMatrixWorld();

    const nowSec = nowPerf * 0.001;
    App.threeWeapons.updateViewmodel(dt, pose, net, camera);
    App.threeFpsMap.syncDynamicProps(scene, net, nowSec);
    App.threeFpsPlayers.syncPlayers(scene, remoteList, net, pose, nowSec, dt);
    App.threeFpsFx.syncFx(scene, net, pose, nowSec);

    renderer.clear();
    renderer.render(scene, camera);
    App.threeWeapons.renderViewmodel(renderer, camera.aspect);
    return true;
  }

  function render(_net, nowPerf, remote, cam) {
    return renderFrame(nowPerf, 0.016, remote, cam);
  }

  function clear() {
    if (!scene) return;
    if (camera && Math.abs(camera.fov - 74) > 0.2) { camera.fov = 74; camera.updateProjectionMatrix(); }
    if (App.threeFpsMap) App.threeFpsMap.clearMap(scene);
    if (App.threeFpsPlayers) App.threeFpsPlayers.clearPlayers(scene);
    if (App.threeFpsFx) App.threeFpsFx.clearFx(scene);
    if (App.threeKoth && App.threeKoth.clear) App.threeKoth.clear(scene);
    if (renderer) renderer.clear();
  }

  App.threeFps = { isMode, canRender, viewmodelActive, show, hide, render, renderFrame, getCameraPose, clear, getScene: () => scene };
})();
