/*
 * three.js effects bridge for FPS deathmatch. It reuses the existing
 * authoritative fpsFx arrays, so gameplay code stays untouched.
 */
(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  let group = null;
  let grenadeGroup = null;
  let sceneRef = null;
  const grenadeViews = new Map();

  function ensure(scene) {
    if (sceneRef === scene && group) return;
    sceneRef = scene;
    if (group) scene.remove(group);
    if (grenadeGroup) scene.remove(grenadeGroup);
    group = new THREE.Group();
    grenadeGroup = new THREE.Group();
    scene.add(group, grenadeGroup);
  }

  function grenadeColor(typeIdx) {
    const list = App.Shared && App.Shared.FPS_GRENADES;
    return (list && list[typeIdx] && list[typeIdx].color) || '#334155';
  }

  function makeGrenade(typeIdx) {
    const g = new THREE.Group();
    const color = grenadeColor(typeIdx);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 12, 10), new THREE.MeshLambertMaterial({ color: new THREE.Color(color) }));
    const top = new THREE.Mesh(new THREE.SphereGeometry(4, 8, 6), new THREE.MeshLambertMaterial({ color: 0x1e293b }));
    top.position.y = 7;
    const pin = new THREE.Mesh(new THREE.TorusGeometry(4, 1.2, 6, 10), new THREE.MeshLambertMaterial({ color: 0xb45309 }));
    pin.position.set(5, 7, 0);
    pin.rotation.y = Math.PI / 2;
    g.add(body, top, pin);
    grenadeGroup.add(g);
    return { group: g, typeIdx: -1 };
  }

  function updateGrenades(net, now) {
    const seen = new Set();
    (net.grenades || []).forEach((g, i) => {
      const key = String(g.id ?? i);
      let v = grenadeViews.get(key);
      if (!v) { v = makeGrenade(g.typeIdx || 0); grenadeViews.set(key, v); }
      if (v.typeIdx !== g.typeIdx) {
        v.typeIdx = g.typeIdx;
        v.group.children[0].material.color.set(grenadeColor(g.typeIdx));
      }
      seen.add(key);
      v.group.visible = true;
      v.group.position.set(g.x, (g.z || 0) + 7, g.y);
      v.group.rotation.x = now * 0.006;
      v.group.rotation.z = now * 0.009;
    });
    grenadeViews.forEach((v, key) => { if (!seen.has(key)) v.group.visible = false; });
  }

  function disposeChildren() {
    if (!group) return;
    for (const obj of group.children) {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
      }
    }
    group.clear();
  }

  function pointsFrom(list, colorMode, size) {
    if (!list || !list.length) return null;
    const pos = new Float32Array(list.length * 3);
    const col = new Float32Array(list.length * 3);
    const c = new THREE.Color();
    list.forEach((p, i) => {
      pos[i * 3] = p.x;
      pos[i * 3 + 1] = p.z || 0;
      pos[i * 3 + 2] = p.y;
      if (colorMode === 'impact') c.set(p.code === 3 ? '#facc15' : (p.code === 2 ? '#ef4444' : '#94a3b8'));
      else c.set(p.col || '#f97316');
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ size: size || 5, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false });
    return new THREE.Points(geo, mat);
  }

  function sphere(x, y, z, r, color, alpha) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(2, r), 10, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: alpha == null ? 0.55 : alpha, depthWrite: false })
    );
    mesh.position.set(x, y, z);
    return mesh;
  }

  function render(scene, net, camera, nowPerf) {
    ensure(scene);
    disposeChildren();
    if (!net) return;

    const tracers = net.tracers || [];
    if (tracers.length) {
      const pos = new Float32Array(tracers.length * 6);
      tracers.forEach((t, i) => {
        pos[i * 6] = t.sx; pos[i * 6 + 1] = t.sz || 36; pos[i * 6 + 2] = t.sy;
        pos[i * 6 + 3] = t.ex; pos[i * 6 + 4] = t.ez || 36; pos[i * 6 + 5] = t.ey;
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      group.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffe7a3, transparent: true, opacity: 0.75 })));
    }

    const fx = App.fpsFx;
    if (fx) {
      const bursts = pointsFrom(fx.bursts, 'color', 4);
      if (bursts) group.add(bursts);
      const impacts = pointsFrom(fx.impacts, 'impact', 5);
      if (impacts) group.add(impacts);
      (fx.blasts || []).forEach(b => {
        const colors = { 4: '#f97316', 5: '#cbd5e1', 6: '#fef08a' };
        group.add(sphere(b.x, b.z + 6, b.y, 18 + (1 - b.life) * 55, colors[b.kind] || '#f97316', 0.35));
      });
      (fx.corpses || []).forEach(c => {
        group.add(sphere(c.x, (c.z || 0) + 12, c.y, 14, c.color || '#dc2626', 0.35));
      });
    }

    (net.smokes || []).forEach(s => group.add(sphere(s.x, 26, s.y, s.r || 90, '#cbd5e1', 0.22)));
    updateGrenades(net, nowPerf);
  }

  App.threeFpsFx = { render };
})();
