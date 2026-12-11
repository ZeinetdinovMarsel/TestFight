(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const { Shared } = App;
  const { FPS_SKINS_BY_ID } = Shared;

  let toonGrad = null;
  const tileTexCache = new Map();
  const skinTexCache = new Map();
  const bodyTexCache = new Map();
  const edgeMatCache = new Map();
  const floorTexCache = new Map();

  const pNoise = (n, s) => {
    const v = Math.sin(n * 127.1 + s * 73.9) * 43758.5453;
    return v - Math.floor(v);
  };

  function pencilFillRect(g, x, y, w, h, col, seed = 1, density = 0.24, alpha = 0.72) {
    if (!g) return;
    g.save();
    g.strokeStyle = col;
    g.lineCap = 'round';
    const cnt = Math.min(480, Math.max(24, Math.ceil(w * h * density)));
    for (let i = 0; i < cnt; i++) {
      const bx = x + pNoise(i * 11 + 1, seed) * w;
      const by = y + pNoise(i * 11 + 2, seed) * h;
      const ang = Math.sin(bx * 0.08 + seed) * 0.76 + Math.cos(by * 0.08 - seed * 0.4) * 0.58;
      const len = 5 + pNoise(i * 11 + 4, seed) * 8;
      const dx = Math.cos(ang) * len * 0.5, dy = Math.sin(ang) * len * 0.5;
      g.lineWidth = 0.8 + pNoise(i * 11 + 6, seed) * 0.75;
      g.globalAlpha = alpha * (0.52 + pNoise(i * 11 + 7, seed) * 0.48);
      g.beginPath();
      g.moveTo(bx - dx, by - dy);
      g.lineTo(bx + dx, by + dy);
      g.stroke();
    }
    g.restore();
  }

  function getToonGradient() {
    if (toonGrad || typeof THREE === 'undefined') return toonGrad;
    const data = new Uint8Array([140, 210, 255]);
    toonGrad = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
    toonGrad.minFilter = THREE.NearestFilter;
    toonGrad.magFilter = THREE.NearestFilter;
    toonGrad.needsUpdate = true;
    return toonGrad;
  }

  function toonMat(color, opts = {}) {
    const { inkOffset = true, ...rest } = opts;
    return new THREE.MeshToonMaterial({
      color,
      gradientMap: getToonGradient(),
      polygonOffset: inkOffset !== false,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      ...rest
    });
  }

  function inkEdgeMat(color = 0x261e30, opacity = 0.88) {
    const key = `${color}:${opacity}`;
    if (!edgeMatCache.has(key)) {
      edgeMatCache.set(key, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
    }
    return edgeMatCache.get(key);
  }

  function addInkEdges(mesh, threshold = 24, color = 0x261e30, opacity = 0.88) {
    if (!mesh || !mesh.geometry) return null;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    const maxDim = bb ? Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z, 0.01) : 20;
    const off = Math.min(0.26, Math.max(0.002, maxDim * 0.012));
    const eg = new THREE.EdgesGeometry(mesh.geometry, threshold);
    const lines = new THREE.LineSegments(eg, inkEdgeMat(color, opacity));
    lines.name = 'inkEdge';
    mesh.add(lines);
    const ghost = new THREE.LineSegments(eg, inkEdgeMat(0x3f3848, opacity * 0.42));
    ghost.position.set(off, off, off);
    ghost.name = 'inkEdge2';
    mesh.add(ghost);
    return lines;
  }

  function addInkOutline(mesh, scale = 1.07, color = 0x261e30) {
    if (!mesh || !mesh.geometry) return null;
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
    const out = new THREE.Mesh(mesh.geometry, mat);
    out.scale.setScalar(scale);
    out.name = 'inkOutline';
    mesh.add(out);
    return out;
  }

  function makeFpsTileTexture(type, mapDef, repX = 1, repY = 1) {
    const mapId = (mapDef && mapDef.id) || 'dust2';
    const key = `${mapId}:${type}:${repX}x${repY}`;
    if (tileTexCache.has(key)) return tileTexCache.get(key);
    const src = App.getFpsTexture && App.getFpsTexture(type, mapDef);
    if (!src || typeof THREE === 'undefined') return null;
    const tex = new THREE.CanvasTexture(src);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    if (repX !== 1 || repY !== 1) {
      tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repX, repY);
    }
    tex.needsUpdate = true;
    tex.userData.cached = true;
    tileTexCache.set(key, tex);
    return tex;
  }

  function makePencilBodyTexture(colorHex, accentHex = null, seed = 11) {
    const hexStr = typeof colorHex === 'number' ? `#${colorHex.toString(16).padStart(6, '0')}` : String(colorHex || '#3b82f6');
    const key = `${hexStr}:${accentHex || ''}:${seed}`;
    if (bodyTexCache.has(key)) return bodyTexCache.get(key);
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = '#fcf8ee'; g.fillRect(0, 0, 128, 128);
      pencilFillRect(g, 0, 0, 128, 128, hexStr, seed, 0.08, 0.88);
      pencilFillRect(g, 0, 74, 128, 54, 'rgba(38,30,48,0.28)', seed + 7, 0.07, 0.72);
      pencilFillRect(g, 0, 0, 128, 128, 'rgba(38,30,48,0.14)', seed + 29, 0.04, 0.5);
      if (accentHex) pencilFillRect(g, 16, 16, 96, 26, accentHex, seed + 13, 0.09, 0.88);
      g.strokeStyle = 'rgba(38,30,48,0.5)'; g.lineWidth = 1.4;
      g.strokeRect(3, 3, 122, 122);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    tex.userData.cached = true;
    bodyTexCache.set(key, tex);
    return tex;
  }

  function makePaperFloorTexture(mapDef) {
    const mapId = (mapDef && mapDef.id) || 'dust2';
    if (floorTexCache.has(mapId)) return floorTexCache.get(mapId);
    const pal = (mapDef && mapDef.palette) || {};
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = '#fdfaf0'; g.fillRect(0, 0, 128, 128);
      pencilFillRect(g, 0, 0, 128, 128, pal.flrTop || '#d9c59d', 3, 0.055, 0.72);
      pencilFillRect(g, 0, 0, 128, 128, pal.flrBot || 'rgba(38,30,48,0.12)', 9, 0.03, 0.45);
      g.strokeStyle = 'rgba(71, 85, 105, 0.24)'; g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i <= 128; i += 32) { g.moveTo(i + 0.5, 0); g.lineTo(i + 0.5, 128); g.moveTo(0, i + 0.5); g.lineTo(128, i + 0.5); }
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(18, 18);
    tex.needsUpdate = true;
    tex.userData.cached = true;
    floorTexCache.set(mapId, tex);
    return tex;
  }

  function makeSkinTexture(skinId, isMutant = false) {
    const key = isMutant ? '__mutant' : (skinId || 'classic');
    if (skinTexCache.has(key)) return skinTexCache.get(key);
    const sk = isMutant
      ? { base: '#581c87', sec: '#a855f7', accent: '#facc15', ink: '#1e1b4b', pattern: 'hyper' }
      : (FPS_SKINS_BY_ID[key] || FPS_SKINS_BY_ID.classic);
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = '#fbf7ec'; g.fillRect(0, 0, 128, 64);
      pencilFillRect(g, 0, 0, 128, 64, sk.base, 21, 0.1, 0.9);
      pencilFillRect(g, 16, 4, 50, 56, sk.sec, 25, 0.11, 0.86);
      pencilFillRect(g, 84, 12, 36, 40, sk.accent, 31, 0.1, 0.88);
      g.strokeStyle = sk.ink; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(0, 18); g.lineTo(128, 18); g.moveTo(42, 0); g.lineTo(68, 64); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    tex.userData.cached = true;
    skinTexCache.set(key, tex);
    return tex;
  }

  function buildSkyDome(pal) {
    const top = new THREE.Color((pal && pal.skyTop) || '#f4ead7');
    const bot = new THREE.Color((pal && pal.skyBot) || '#fdf8ee');
    const geo = new THREE.SphereGeometry(2400, 16, 10);
    const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const t = Math.max(0, Math.min(1, pos.getY(i) / 1400));
      c.copy(bot).lerp(top, Math.pow(t, 0.72));
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false }));
  }

  function disposeTree(root) {
    if (!root) return;
    root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        if (m.map && (!m.map.userData || !m.map.userData.cached)) m.map.dispose();
        if (m !== edgeMatCache.get(`${m.color?.getHex?.()}:${m.opacity}`)) m.dispose();
      }
    });
  }

  function makeLabelSprite(text, bgCol = 'rgba(255,253,247,0.92)', txtCol = '#1e293b', borderCol = '#261e30') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = bgCol; g.fillRect(6, 8, 244, 48);
      g.strokeStyle = borderCol; g.lineWidth = 4; g.strokeRect(6, 8, 244, 48);
      g.fillStyle = txtCol; g.font = 'bold 26px "Comic Sans MS", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, 128, 33);
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  }

  App.threeSketch = {
    getToonGradient, toonMat, inkEdgeMat, addInkEdges, addInkOutline, pencilFillRect,
    makeFpsTileTexture, makePencilBodyTexture, makePaperFloorTexture, makeSkinTexture,
    buildSkyDome, disposeTree, makeLabelSprite
  };
})();
