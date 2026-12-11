(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const { Shared } = App;
  const { KOTH_WEAPONS } = Shared;

  const dropPool = [];
  const shotPool = [];
  const popupPool = [];
  const popupTexCache = new Map();

  function getPopupTex(text, color) {
    const key = `${text}:${color}`;
    if (popupTexCache.has(key)) return popupTexCache.get(key);
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      g.font = 'bold 28px "Comic Sans MS", cursive';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 6; g.strokeStyle = '#fffdf4'; g.strokeText(text, 128, 32);
      g.lineWidth = 3; g.strokeStyle = '#261e30'; g.strokeText(text, 128, 32);
      g.fillStyle = color || '#f59e0b'; g.fillText(text, 128, 32);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.cached = true;
    if (popupTexCache.size > 60) popupTexCache.delete(popupTexCache.keys().next().value);
    popupTexCache.set(key, tex);
    return tex;
  }

  function makeWeaponProp(kind) {
    const sk = App.threeSketch;
    const g = new THREE.Group();
    const spec = (KOTH_WEAPONS && KOTH_WEAPONS[kind]) || { color: '#d97706' };
    const mat = sk.toonMat(0xffffff, { map: sk.makePencilBodyTexture(spec.color, '#fffdf4', 73) });
    if (kind === 'blaster' || kind === 'bomb_gl') {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(kind === 'bomb_gl' ? 3.4 : 2.3, 2.2, 16, 8), mat);
      tube.rotation.x = Math.PI * 0.5; tube.position.z = -7;
      sk.addInkEdges(tube, 22); g.add(tube);
    } else if (kind === 'harpoon') {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 20, 6), mat);
      rod.rotation.x = Math.PI * 0.5; rod.position.z = -8;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(3.1, 6, 4), sk.toonMat(0xdc2626));
      tip.rotation.x = -Math.PI * 0.5; tip.position.z = -18;
      sk.addInkEdges(rod, 22); sk.addInkEdges(tip, 22); g.add(rod, tip);
    } else {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.6, 18, 7), mat);
      handle.rotation.x = Math.PI * 0.5; handle.position.z = -8;
      sk.addInkEdges(handle, 22); g.add(handle);
    }
    return g;
  }

  function syncExtras(root, snap, nowSec) {
    if (!root || typeof THREE === 'undefined') return;
    const sk = App.threeSketch;

    // Weapon pedestal pickups
    const drops = snap.drops || [];
    while (dropPool.length < drops.length) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(15, 15, 15), sk.toonMat(0xffffff, { map: sk.makePencilBodyTexture('#f97316', '#fef08a', 77) }));
      sk.addInkEdges(m, 20);
      root.add(m);
      dropPool.push(m);
    }
    for (let i = 0; i < dropPool.length; i++) {
      const m = dropPool[i];
      if (i >= drops.length) { m.visible = false; continue; }
      const d = drops[i];
      m.visible = true;
      m.position.set(d.x, d.z + Math.sin(nowSec * 4.5 + i) * 4, d.y);
      m.rotation.set(nowSec * 1.2, nowSec * 2.1, 0);
      const spec = KOTH_WEAPONS && KOTH_WEAPONS[d.kind];
      m.material.map = sk.makePencilBodyTexture((spec && spec.color) || '#f97316', '#fef08a', 77);
    }

    // Active projectiles
    const shots = snap.shots || [];
    while (shotPool.length < shots.length) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(5.5, 8, 8), sk.toonMat(0xffffff, { map: sk.makePencilBodyTexture('#ef4444', null, 81) }));
      sk.addInkOutline(m, 1.15, 0x261e30);
      root.add(m);
      shotPool.push(m);
    }
    for (let i = 0; i < shotPool.length; i++) {
      const m = shotPool[i];
      if (i >= shots.length) { m.visible = false; continue; }
      const s = shots[i];
      m.visible = true;
      m.position.set(s.x, s.z, s.y);
      m.scale.setScalar(s.kind === 'bomb_gl' ? 1.45 : (s.kind === 'harpoon' ? 0.85 : 1));
      m.material.map = sk.makePencilBodyTexture(s.color || '#ef4444', '#fffdf4', 81);
    }

    // Floating 3D popup banners
    const pops = snap.popups || [];
    while (popupPool.length < pops.length) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true }));
      sp.scale.set(52, 14, 1);
      root.add(sp);
      popupPool.push(sp);
    }
    for (let i = 0; i < popupPool.length; i++) {
      const sp = popupPool[i];
      if (i >= pops.length) { sp.visible = false; continue; }
      const pp = pops[i];
      sp.visible = true;
      sp.position.set(pp.x, pp.z + (1 - pp.ttl) * 20, pp.y);
      sp.material.map = getPopupTex(pp.text, pp.color);
      sp.material.opacity = Math.min(1, pp.ttl * 1.4);
    }
  }

  function clear() {
    dropPool.length = 0; shotPool.length = 0; popupPool.length = 0;
  }

  App.threeKothFx = { makeWeaponProp, syncExtras, clear };
})();
