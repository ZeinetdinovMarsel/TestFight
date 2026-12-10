(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const { Shared } = App;
  const { FPS_SKINS_BY_ID } = Shared;

  let toonGrad = null;
  const tileTexCache = new Map();
  const skinTexCache = new Map();
  const edgeMatCache = new Map();
  const floorTexCache = new Map();

  function getToonGradient() {
    if (toonGrad || typeof THREE === 'undefined') return toonGrad;
    const data = new Uint8Array([112, 192, 255]);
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

  function inkEdgeMat(color = 0x1e293b, opacity = 0.88) {
    const key = `${color}:${opacity}`;
    if (!edgeMatCache.has(key)) {
      edgeMatCache.set(key, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
    }
    return edgeMatCache.get(key);
  }

  function addInkEdges(mesh, threshold = 24, color = 0x1e293b, opacity = 0.86) {
    if (!mesh || !mesh.geometry) return null;
    const eg = new THREE.EdgesGeometry(mesh.geometry, threshold);
    const lines = new THREE.LineSegments(eg, inkEdgeMat(color, opacity));
    lines.name = 'inkEdge';
    mesh.add(lines);
    return lines;
  }

  function addInkOutline(mesh, scale = 1.07, color = 0x1e293b) {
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
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    if (repX !== 1 || repY !== 1) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repX, repY);
    }
    tex.needsUpdate = true;
    tex.userData.cached = true;
    tileTexCache.set(key, tex);
    return tex;
  }

  function makePaperFloorTexture(mapDef) {
    const mapId = (mapDef && mapDef.id) || 'dust2';
    if (floorTexCache.has(mapId)) return floorTexCache.get(mapId);
    const pal = (mapDef && mapDef.palette) || {};
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = pal.flrBot || '#ede3cc';
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = pal.flrTop || '#dfd2b5';
      g.fillRect(0, 0, 64, 64);
      g.fillRect(64, 64, 64, 64);
      g.strokeStyle = 'rgba(30, 41, 59, 0.14)';
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i <= 128; i += 32) {
        g.moveTo(i + 0.5, 0); g.lineTo(i + 0.5, 128);
        g.moveTo(0, i + 0.5); g.lineTo(128, i + 0.5);
      }
      g.stroke();
      g.strokeStyle = 'rgba(30, 41, 59, 0.08)';
      g.beginPath();
      for (let x = -128; x < 256; x += 14) {
        g.moveTo(x, 0); g.lineTo(x + 64, 128);
      }
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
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
    const c = document.createElement('canvas');
    c.width = 128; c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      if (sk.pattern === 'fade') {
        const grd = g.createLinearGradient(0, 0, 128, 64);
        grd.addColorStop(0, sk.base); grd.addColorStop(0.5, sk.sec); grd.addColorStop(1, sk.accent);
        g.fillStyle = grd;
      } else {
        g.fillStyle = sk.base;
      }
      g.fillRect(0, 0, 128, 64);
      g.fillStyle = sk.sec;
      if (sk.pattern === 'asiimov' || sk.pattern === 'print') {
        g.beginPath(); g.moveTo(16, 0); g.lineTo(54, 0); g.lineTo(36, 64); g.lineTo(0, 64); g.fill();
        g.fillRect(78, 8, 36, 14);
      } else if (sk.pattern === 'hyper' || sk.pattern === 'neon' || sk.pattern === 'dragon') {
        g.beginPath(); g.moveTo(0, 32); g.lineTo(38, 6); g.lineTo(76, 42); g.lineTo(128, 12); g.lineTo(128, 64); g.lineTo(0, 64); g.fill();
      } else {
        g.fillRect(18, 0, 26, 64);
        g.fillRect(88, 16, 28, 32);
      }
      g.strokeStyle = sk.accent; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, 18); g.lineTo(128, 18); g.moveTo(42, 0); g.lineTo(68, 64); g.stroke();
      g.strokeStyle = sk.ink; g.lineWidth = 1.4; g.globalAlpha = 0.42;
      g.beginPath();
      for (let x = -32; x < 160; x += 8) { g.moveTo(x, 0); g.lineTo(x + 28, 64); }
      g.stroke();
      g.globalAlpha = 1;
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
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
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

  function makeLabelSprite(text, bgCol = 'rgba(255,253,247,0.9)', txtCol = '#0f172a', borderCol = '#1e293b') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = bgCol; g.fillRect(6, 8, 244, 48);
      g.strokeStyle = borderCol; g.lineWidth = 4; g.strokeRect(6, 8, 244, 48);
      g.fillStyle = txtCol; g.font = 'bold 26px "Comic Sans MS", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, 128, 33);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    return sp;
  }

  App.threeSketch = {
    getToonGradient, toonMat, inkEdgeMat, addInkEdges, addInkOutline,
    makeFpsTileTexture, makePaperFloorTexture, makeSkinTexture,
    buildSkyDome, disposeTree, makeLabelSprite
  };
})();
