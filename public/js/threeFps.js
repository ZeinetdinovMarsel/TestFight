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

  function init() {
    if (ready || failed || typeof THREE === 'undefined') return;
    const canvas = document.getElementById('threeCanvas');
    if (!canvas) return;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setSize(W, H, false);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0xf5ead6);
      camera = new THREE.PerspectiveCamera(60, W / H, 1, 5000);
      camera.rotation.order = 'YXZ';
      scene.add(new THREE.AmbientLight(0xffffff, 1.35));
      const sun = new THREE.DirectionalLight(0xfff4d6, 1.25);
      sun.position.set(-1, 2, 1);
      scene.add(sun);
      mapGroup = new THREE.Group();
      playerGroup = new THREE.Group();
      scene.add(mapGroup, playerGroup);
      ready = true;
    } catch (err) {
      failed = true;
      console.warn('three.js FPS disabled:', err);
    }
  }

  function buildMap(net) {
    const map = net.map;
    if (!map || !map.layout) return;
    const key = `${net.mapId}:${map.layout.join('|')}`;
    if (key === mapKey) return;
    mapKey = key;
    mapRef = map;
    mapGroup.clear();
    const palette = map.palette || {};
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(map.layout[0].length * T, map.layout.length * T),
      new THREE.MeshLambertMaterial({ color: new THREE.Color(palette.flrTop || '#dcc9a6') })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(map.layout[0].length * T / 2, 0, map.layout.length * T / 2);
    mapGroup.add(floor);

    const materials = new Map();
    function material(ch) {
      if (!materials.has(ch)) materials.set(ch, new THREE.MeshLambertMaterial({ color: new THREE.Color(colorOf(ch, palette)) }));
      return materials.get(ch);
    }

    for (let gy = 0; gy < map.layout.length; gy++) {
      const row = map.layout[gy];
      for (let gx = 0; gx < row.length; gx++) {
        const ch = row[gx];
        if (!solid.has(ch)) continue;
        const h = heightOf(ch);
        const box = new THREE.Mesh(new THREE.BoxGeometry(T, h, T), material(ch));
        box.position.set((gx + 0.5) * T, h / 2, (gy + 0.5) * T);
        mapGroup.add(box);
      }
    }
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
      renderer.render(scene, camera);
      return true;
    } catch (err) {
      failed = true;
      console.warn('three.js FPS render failed, falling back to raycast:', err);
      hide();
      return false;
    }
  }

  App.threeFps = { init, canRender, render, hide, get ready() { return ready; } };
  window.ThreeFps = App.threeFps;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
