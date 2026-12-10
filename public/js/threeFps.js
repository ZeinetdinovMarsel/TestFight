/*
 * three.js renderer for the FPS deathmatch (fps_dm) mode.
 * The old canvas remains on top for HUD and input; other FPS modes keep
 * the existing raycast renderer.
 */
(() => {
  'use strict';
  const App = window.PencilApp = window.PencilApp || {};
  const FPS = App.Shared && App.Shared.FPS_CONST;
  const W = (FPS && FPS.RENDER_W) || 960;
  const H = (FPS && FPS.RENDER_H) || 540;
  const T = 64;
  let renderer = null, scene = null, camera = null, mapGroup = null, playerGroup = null;
  let ready = false, failed = false, mapRef = null, mapKey = '';
  const playerMeshes = new Map();
  const solid = new Set(['#', '^', 'C', 'D', 'B', 'W', 'X', 'H', '=']);
  function heightOf(ch) {
    if (ch === '^') return 120;
    if (ch === 'H') return 26;
    if (ch === '=') return 14;
    if (ch === 'B') return 48;
    if (ch === 'W') return 30;
    if (ch === 'X') return 26;
    if (ch === 'A') return 92;
    return (FPS && FPS.WALL_H) || 72;
  }
  function colorOf(ch, palette) {
    const p = palette || {};
    if (ch === '^') return p.wallBg || '#e5dcc8';
    if (ch === 'C') return p.pillarBg || '#785a3c';
    if (ch === 'D') return p.doorBg || '#7c4a21';
    if (ch === 'B' || ch === 'X') return p.crateBg || '#c28b4e';
    if (ch === 'W') return p.wallBg || '#e5dcc8';
    if (ch === 'H' || ch === '=') return p.flrTop || '#dcc9a6';
    return p.wallBg || '#f1e7d2';
  }
  const textureCache = new Map();
  const geoCache = new Map();
  const materialCache = new Map();
  function canvasTexture(key, paint, rx, ry) {
    if (textureCache.has(key)) return textureCache.get(key);
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    paint(g);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx || 1, ry || 1);
    if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;
    textureCache.set(key, tex);
    return tex;
  }
  function wallTexture(ch, palette) {
    const base = colorOf(ch, palette);
    const key = `wall:${base}:${ch}`;
    return canvasTexture(key, g => {
      g.fillStyle = base; g.fillRect(0, 0, 128, 128);
      g.strokeStyle = 'rgba(45,38,56,0.30)'; g.lineWidth = 2;
      for (let y = 0; y <= 128; y += 32) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke();
        const off = (y / 32) % 2 ? 32 : 0;
        for (let x = off; x <= 128; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); }
      }
      g.fillStyle = 'rgba(255,253,245,0.16)';
      for (let y = 4; y < 128; y += 32) g.fillRect(2, y, 124, 3);
      if (ch === 'B' || ch === 'X') {
        g.fillStyle = 'rgba(92,64,33,0.20)';
        for (let x = 8; x < 128; x += 24) g.fillRect(x, 0, 3, 128);
      }
    }, 1, 1);
  }
  function floorTexture(palette, cols, rows) {
    const base = (palette && palette.flrTop) || '#dcc9a6';
    return canvasTexture(`floor:${base}`, g => {
      g.fillStyle = base; g.fillRect(0, 0, 128, 128);
      g.strokeStyle = 'rgba(71,85,105,0.22)'; g.lineWidth = 2;
      for (let i = 0; i <= 128; i += 32) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke();
        g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke();
      }
      g.fillStyle = 'rgba(255,253,245,0.12)';
      g.fillRect(0, 0, 128, 4);
    }, cols, rows);
  }
  function materialFor(ch, palette) {
    const key = `${ch}:${colorOf(ch, palette)}`;
    if (materialCache.has(key)) return materialCache.get(key);
    const mat = new THREE.MeshLambertMaterial({ map: wallTexture(ch, palette) });
    materialCache.set(key, mat);
    return mat;
  }
  function boxGeometry(h) {
    if (!geoCache.has(h)) geoCache.set(h, new THREE.BoxGeometry(T, h, T));
    return geoCache.get(h);
  }
  function init() {
    if (ready || failed || typeof THREE === 'undefined') return;
    const canvas = document.getElementById('threeCanvas');
    if (!canvas) return;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setSize(W, H, false);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0xf5ead6);
      camera = new THREE.PerspectiveCamera(60, W / H, 1, 5000);
      camera.rotation.order = 'YXZ';
      scene.add(camera);
      scene.add(new THREE.AmbientLight(0xffffff, 1.35));
      const sun = new THREE.DirectionalLight(0xfff4d6, 1.25);
      sun.position.set(-1, 2, 1);
      scene.add(sun);
      mapGroup = new THREE.Group();
      playerGroup = new THREE.Group();
      scene.add(mapGroup, playerGroup);
      buildViewmodel();
      ready = true;
    } catch (err) {
      failed = true;
      console.warn('three.js FPS disabled:', err);
    }
  }
  let viewmodel = null;
  function buildViewmodel() {
    const g = new THREE.Group();
    const dark = new THREE.MeshLambertMaterial({ color: 0x1e293b, depthTest: false, depthWrite: false });
    const metal = new THREE.MeshLambertMaterial({ color: 0x64748b, depthTest: false, depthWrite: false });
    const wood = new THREE.MeshLambertMaterial({ color: 0x92400e, depthTest: false, depthWrite: false });
    const body = new THREE.Mesh(new THREE.BoxGeometry(12, 12, 48), metal);
    body.position.set(0, 0, -48);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 62), dark);
    barrel.position.set(0, 2, -92);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(8, 20, 10), wood);
    grip.position.set(0, -13, -32);
    grip.rotation.x = 0.22;
    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(9, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd27f, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false })
    );
    flash.position.set(0, 2, -124);
    flash.visible = false;
    g.add(body, barrel, grip, flash);
    g.renderOrder = 1000;
    g.scale.set(0.5, 0.5, 0.5);
    g.position.set(28, -20, -55);
    camera.add(g);
    viewmodel = { group: g, flash, body, barrel, grip };
  }
  function updateViewmodel(net, cam) {
    if (!viewmodel) return;
    const hidden = cam.scoped || cam.isSpec;
    viewmodel.group.visible = !hidden;
    if (hidden) return;
    const bob = Math.sin(net.bobPhase || 0) * 2.4;
    const recoil = cam.recoil || 0;
    const reload = net.meHud && net.meHud.reloadLeft > 0 ? Math.sin(net.meHud.reloadLeft * 5) : 0;
    viewmodel.group.position.set(28 + bob, -20 + Math.abs(Math.cos(net.bobPhase || 0)) * 1.6 - reload * 18, -55 + recoil * 10);
    viewmodel.group.rotation.set(-0.04 - recoil * 0.12, 0.02, 0.06 + reload * 0.35);
    viewmodel.flash.visible = recoil > 0.25;
    viewmodel.flash.scale.setScalar(0.8 + recoil * 1.8);
  }
  function viewmodelActive() {
    return ready && !failed && App.fpsNet && App.fpsNet.modeId === 'fps_dm';
  }
  function buildMap(net) {
    const map = net.map;
    const layout = map && (map.grid || map.layout);
    if (!map || !layout) return;
    const rowKey = layout.map(row => Array.isArray(row) ? row.join('') : row).join('|');
    const key = `${net.mapId}:${rowKey}`;
    if (key === mapKey) return;
    mapKey = key;
    mapRef = map;
    mapGroup.clear();
    const palette = map.palette || {};
    const cols = map.cols || layout[0].length;
    const rows = map.rows || layout.length;
    const wallBuckets = new Map();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(cols * T, rows * T),
      new THREE.MeshLambertMaterial({ map: floorTexture(palette, cols, rows) })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cols * T / 2, 0, rows * T / 2);
    mapGroup.add(floor);
    for (let gy = 0; gy < rows; gy++) {
      const row = layout[gy];
      for (let gx = 0; gx < cols; gx++) {
        const ch = row[gx];
        if (!solid.has(ch)) continue;
        const h = heightOf(ch);
        const bucketKey = `${ch}:${h}`;
        let bucket = wallBuckets.get(bucketKey);
        if (!bucket) {
          bucket = { ch, h, cells: [] };
          wallBuckets.set(bucketKey, bucket);
        }
        bucket.cells.push([gx, gy]);
      }
    }
    const dummy = new THREE.Object3D();
    wallBuckets.forEach(bucket => {
      const mesh = new THREE.InstancedMesh(boxGeometry(bucket.h), materialFor(bucket.ch, palette), bucket.cells.length);
      bucket.cells.forEach(([gx, gy], i) => {
        dummy.position.set((gx + 0.5) * T, bucket.h / 2, (gy + 0.5) * T);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mapGroup.add(mesh);
    });
    scene.background = new THREE.Color(palette.skyTop || '#f5ead6');
  }
  function getPlayerMesh(key, color) {
    let v = playerMeshes.get(key);
    if (v) return v;
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(10, 12, 34, 8), new THREE.MeshLambertMaterial({ color: new THREE.Color(color || '#2563eb') }));
    body.position.y = 17;
    const head = new THREE.Mesh(new THREE.SphereGeometry(8, 10, 8), new THREE.MeshLambertMaterial({ color: 0xfde68a }));
    head.position.y = 41;
    const gun = new THREE.Mesh(new THREE.BoxGeometry(22, 4, 4), new THREE.MeshLambertMaterial({ color: 0x1e293b }));
    gun.position.set(9, 25, -4);
    group.add(body, head, gun);
    playerGroup.add(group);
    v = { group, body, head, gun, color };
    playerMeshes.set(key, v);
    return v;
  }
  function updatePlayers(remote, cam) {
    const seen = new Set();
    (remote || []).forEach((p, i) => {
      if (!p || !p.alive) return;
      const key = String(p.id ?? p.idx ?? i);
      seen.add(key);
      const color = p.color || (p.team === 'T' ? '#dc2626' : '#2563eb');
      const v = getPlayerMesh(key, color);
      const h = p.crouch ? 32 : 52;
      v.group.visible = true;
      v.group.position.set(p.x, p.z || 0, p.y);
      v.group.rotation.y = -p.yaw - Math.PI / 2;
      v.body.scale.y = h / 34;
      v.body.position.y = h * 0.5;
      v.head.position.y = h - 3;
      v.gun.position.y = h * 0.58;
      v.body.material.color.set(color);
    });
    playerMeshes.forEach((v, key) => { if (!seen.has(key)) v.group.visible = false; });
  }
  function canRender(net) {
    return ready && !failed && Boolean(net) && net.modeId === 'fps_dm' && Boolean(net.map);
  }
  function hide() {
    const canvas = document.getElementById('threeCanvas');
    if (canvas) canvas.style.display = 'none';
  }
  function render(net, nowPerf, remote, cam) {
    if (!canRender(net) || !cam) return false;
    try {
      const canvas = document.getElementById('threeCanvas');
      if (canvas) canvas.style.display = 'block';
      buildMap(net);
      const eye = (cam.z || 0) + (cam.crouch ? FPS.CROUCH_EYE_H : FPS.EYE_H);
      camera.position.set(cam.x, eye, cam.y);
      camera.rotation.y = -cam.yaw - Math.PI / 2;
      camera.rotation.x = cam.pitch || 0;
      camera.fov = cam.scoped ? (FPS.FOV * 180 / Math.PI) / 1.75 : (FPS.FOV * 180 / Math.PI);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      updatePlayers(remote, cam);
      updateViewmodel(net, cam);
      if (App.threeFpsFx) App.threeFpsFx.render(scene, net, camera, nowPerf);
      renderer.render(scene, camera);
      return true;
    } catch (err) {
      failed = true;
      console.warn('three.js FPS render failed, falling back to raycast:', err);
      hide();
      return false;
    }
  }
  App.threeFps = { init, canRender, render, hide, viewmodelActive, get ready() { return ready; } };
  window.ThreeFps = App.threeFps;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
