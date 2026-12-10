(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const { Shared } = App;
  const { FPS_CONST, FPS_WEAPON_SKINS } = Shared;
  const T = FPS_CONST.TILE_SIZE || 64;

  let mapGroup = null;
  let propGroup = null;
  let c4Node = null;
  let c4Ring = null;
  let builtKey = '';
  const itemPool = [];

  const BLOCK_CFG = {
    '^': { y0: 0, h: 120 },
    '#': { y0: 0, h: 72 },
    'C': { y0: 0, h: 72 },
    'D': { y0: 0, h: 72 },
    'A': { y0: 48, h: 44 },
    'B': { y0: 0, h: 48 },
    'W': { y0: 0, h: 30 },
    'X': { y0: 0, h: 26 },
    'H': { y0: 0, h: 26 }
  };

  function addBox(parent, w, h, d, x, y, z, mat, edgeThreshold = 24) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    App.threeSketch.addInkEdges(mesh, edgeThreshold, 0x1e293b, 0.85);
    parent.add(mesh);
    return mesh;
  }

  function buildStairTile(parent, gx, gy, map, mapDef) {
    const sk = App.threeSketch;
    const mat = sk.toonMat(0xffffff, { map: sk.makeFpsTileTexture('=', mapDef) });
    const isH = (nx, ny) => ny >= 0 && nx >= 0 && ny < map.rows && nx < map.cols && map.grid[ny][nx] === 'H';
    let dirX = 0, dirY = 0;
    if (isH(gx + 1, gy)) dirX = 1;
    else if (isH(gx - 1, gy)) dirX = -1;
    else if (isH(gx, gy + 1)) dirY = 1;
    else if (isH(gx, gy - 1)) dirY = -1;

    if (!dirX && !dirY) {
      addBox(parent, T, 14, T, (gx + 0.5) * T, 7, (gy + 0.5) * T, mat);
      return;
    }
    const steps = 4;
    const stepLen = T / steps;
    for (let i = 0; i < steps; i++) {
      const sh = ((i + 1) / steps) * 26;
      const tPos = (i + 0.5) / steps - 0.5;
      const cx = (gx + 0.5 + dirX * tPos) * T;
      const cy = (gy + 0.5 + dirY * tPos) * T;
      const w = dirX ? stepLen : T;
      const d = dirY ? stepLen : T;
      addBox(parent, w, sh, d, cx, sh * 0.5, cy, mat, 32);
    }
  }

  function addSiteMark(parent, site, label) {
    if (!site) return;
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    if (g) {
      g.strokeStyle = '#dc2626'; g.lineWidth = 7;
      g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(64, 64, 41, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#b91c1c'; g.font = 'bold 58px "Comic Sans MS", cursive';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 64, 68);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(86, 86),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    plate.rotation.x = -Math.PI / 2;
    plate.position.set(site.x, 0.5, site.y);
    parent.add(plate);
  }

  function buildMap(scene, net) {
    const map = net && net.map;
    if (!map || typeof THREE === 'undefined') return;
    const mapDef = (Shared.FPS_MAPS_BY_ID && Shared.FPS_MAPS_BY_ID[net.mapId]) || {};
    const key = `${net.mapId}:${map.cols}x${map.rows}`;
    if (key === builtKey && mapGroup) return;
    clearMap(scene);
    builtKey = key;

    const sk = App.threeSketch;
    const pal = mapDef.palette || {};
    mapGroup = new THREE.Group();
    propGroup = new THREE.Group();
    scene.add(mapGroup, propGroup);
    scene.fog = new THREE.FogExp2(pal.skyBot || '#f8f5ec', 0.00052);

    mapGroup.add(sk.buildSkyDome(pal));

    const floorTex = sk.makePaperFloorTexture(mapDef);
    const flr = new THREE.Mesh(
      new THREE.PlaneGeometry(map.width + 640, map.height + 640),
      sk.toonMat(0xffffff, { map: floorTex, inkOffset: false })
    );
    flr.rotation.x = -Math.PI / 2;
    flr.position.set(map.width * 0.5, 0, map.height * 0.5);
    mapGroup.add(flr);

    const glassMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.34, side: THREE.DoubleSide });
    const mergeTypes = new Set(['^', '#', 'B', 'C', 'H']);
    for (let gy = 0; gy < map.rows; gy++) {
      let gx = 0;
      while (gx < map.cols) {
        const ch = map.grid[gy][gx];
        if (!ch || ch === '.' || ch === '1' || ch === '2' || ch === 'T' || ch === 'K') { gx++; continue; }
        if (ch === '=') { buildStairTile(mapGroup, gx, gy, map, mapDef); gx++; continue; }
        let span = 1;
        if (mergeTypes.has(ch)) {
          while (gx + span < map.cols && map.grid[gy][gx + span] === ch) span++;
        }
        const cfg = BLOCK_CFG[ch];
        if (cfg) {
          const tex = sk.makeFpsTileTexture(ch, mapDef, span, 1);
          const mat = sk.toonMat(0xffffff, { map: tex });
          const cx = (gx + span * 0.5) * T, cy = (gy + 0.5) * T;
          addBox(mapGroup, span * T, cfg.h, T, cx, cfg.y0 + cfg.h * 0.5, cy, mat);
          if (ch === 'W' && mapDef.id === 'office') {
            addBox(mapGroup, T, 28, 8, cx, 44, cy, glassMat, 30);
          }
        }
        gx += span;
      }
    }
    if (map.sites) {
      addSiteMark(mapGroup, map.sites.A, 'A');
      addSiteMark(mapGroup, map.sites.B, 'B');
    }
  }

  function makePropRecord(parent) {
    const sk = App.threeSketch;
    const grp = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(10, 14, 16),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.8;
    const holder = new THREE.Group();
    holder.position.y = 14;
    holder.scale.setScalar(26);
    grp.add(ring, holder);
    grp.visible = false;
    parent.add(grp);
    return { grp, ring, holder, sig: '', sk };
  }

  function syncDynamicProps(scene, net, nowSec) {
    if (!propGroup || !net) return;
    const items = net.groundItems || [];
    while (itemPool.length < items.length) itemPool.push(makePropRecord(propGroup));
    for (let i = 0; i < itemPool.length; i++) {
      const rec = itemPool[i];
      if (i >= items.length) { rec.grp.visible = false; continue; }
      const it = items[i];
      const skinId = (FPS_WEAPON_SKINS[it.skinIdx] && FPS_WEAPON_SKINS[it.skinIdx].id) || 'asiimov';
      const sig = `${it.kindCode}:${it.itemIdx}:${skinId}`;
      if (sig !== rec.sig) {
        while (rec.holder.children.length) { const c = rec.holder.children[0]; rec.holder.remove(c); rec.sk.disposeTree(c); }
        if (it.kindCode === 0) rec.holder.add(App.threeWeapons.buildWeaponMesh(it.itemIdx, skinId).root);
        else if (it.kindCode === 3) rec.holder.add(App.threeWeapons.buildWeaponMesh(8 + (it.itemIdx % 3), 'classic').root);
        else {
          const box = new THREE.Mesh(
            new THREE.BoxGeometry(0.45, 0.45, 0.25),
            rec.sk.toonMat(it.kindCode === 1 ? 0x2563eb : 0x22c55e)
          );
          rec.sk.addInkEdges(box, 20);
          rec.holder.add(box);
        }
        rec.sig = sig;
      }
      rec.grp.visible = true;
      rec.grp.position.set(it.x, it.z || 0, it.y);
      rec.holder.rotation.y = nowSec * 1.8 + i;
      rec.holder.position.y = 14 + Math.sin(nowSec * 3.5 + i) * 2.5;
      rec.ring.material.color.setHex(it.kindCode === 1 ? 0x2563eb : (it.kindCode === 2 ? 0x16a34a : 0xf59e0b));
    }

    const c4 = net.c4;
    if (!c4 || c4.state === 'carried') {
      if (c4Node) c4Node.visible = false;
      if (c4Ring) c4Ring.visible = false;
      return;
    }
    if (!c4Node) {
      c4Node = App.threeWeapons.buildWeaponMesh(11, 'classic').root;
      c4Node.scale.setScalar(42);
      c4Ring = new THREE.Mesh(
        new THREE.RingGeometry(12, 16, 20),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
      );
      c4Ring.rotation.x = -Math.PI / 2;
      propGroup.add(c4Node, c4Ring);
    }
    c4Node.visible = true;
    c4Node.position.set(c4.x, 4, c4.y);
    const led = c4Node.getObjectByName('c4Led');
    const beep = c4.state === 'planted' ? (Math.sin(nowSec * 16) > 0) : (Math.sin(nowSec * 5) > 0);
    if (led) led.visible = beep;
    c4Ring.visible = c4.state === 'planted';
    if (c4Ring.visible) {
      c4Ring.position.set(c4.x, 1, c4.y);
      const s = 1 + ((nowSec * 2.4) % 1) * 2.5;
      c4Ring.scale.setScalar(s);
      c4Ring.material.opacity = 0.85 * (1 - ((nowSec * 2.4) % 1));
    }
  }

  function clearMap(scene) {
    builtKey = '';
    itemPool.length = 0;
    c4Node = null; c4Ring = null;
    if (mapGroup) { scene.remove(mapGroup); App.threeSketch.disposeTree(mapGroup); mapGroup = null; }
    if (propGroup) { scene.remove(propGroup); App.threeSketch.disposeTree(propGroup); propGroup = null; }
  }

  App.threeFpsMap = { buildMap, syncDynamicProps, clearMap };
})();
