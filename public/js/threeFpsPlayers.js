(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const playerMap = new Map();
  const corpsePool = [];
  let rootPlayers = null;
  let rootCorpses = null;
  const tmpMuzzle = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;

  function ensureRoots(scene) {
    if (!rootPlayers && typeof THREE !== 'undefined') {
      rootPlayers = new THREE.Group();
      rootCorpses = new THREE.Group();
      scene.add(rootPlayers, rootCorpses);
    }
  }

  function pencilMat(hex, seed = 11, acc = null) {
    const sk = App.threeSketch;
    return sk.toonMat(0xffffff, { map: sk.makePencilBodyTexture(hex, acc, seed) });
  }

  function buildSoldierModel(team, colHex, isMutant) {
    const sk = App.threeSketch;
    const grp = new THREE.Group();
    const tCol = isMutant ? '#9333ea' : (team === 'CT' ? '#2563eb' : '#ea580c');
    const pantsCol = isMutant ? '#581c87' : (team === 'CT' ? '#334155' : '#92400e');
    const vestMat = pencilMat(tCol, 11, '#1e293b');
    const clothMat = pencilMat(colHex || tCol, 17);
    const darkMat = pencilMat(pantsCol, 23);
    const skinMat = pencilMat(isMutant ? '#c084fc' : '#fde6c4', 29);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.5, 21, 10), vestMat);
    torso.position.y = 26;
    sk.addInkOutline(torso, 1.09, 0x261e30);
    grp.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(7.8, 12, 10), skinMat);
    head.position.y = 43.5;
    sk.addInkOutline(head, 1.11, 0x261e30);
    grp.add(head);

    if (isMutant) {
      for (const sx of [-4.5, 4.5]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(2.3, 8.5, 6), pencilMat('#581c87', 31));
        horn.position.set(sx, 50.8, 0); horn.rotation.z = sx < 0 ? 0.35 : -0.35;
        sk.addInkOutline(horn, 1.12, 0x261e30); grp.add(horn);
      }
    } else if (team === 'CT') {
      const helm = new THREE.Mesh(new THREE.SphereGeometry(8.6, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), pencilMat('#1e40af', 33));
      helm.position.y = 44.6; sk.addInkOutline(helm, 1.09, 0x261e30); grp.add(helm);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(11.5, 3.0, 2.2), pencilMat('#38bdf8', 35));
      visor.position.set(0, 44.4, -7.2); sk.addInkEdges(visor, 24); grp.add(visor);
    } else {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(8.1, 8.1, 3.6, 12), pencilMat('#dc2626', 37));
      band.position.y = 46.8; sk.addInkOutline(band, 1.08, 0x261e30); grp.add(band);
    }

    for (const ex of [-2.8, 2.8]) {
      const ew = new THREE.Mesh(new THREE.SphereGeometry(1.8, 8, 8), new THREE.MeshBasicMaterial({ color: isMutant ? 0xfef08a : 0xffffff }));
      ew.scale.set(0.95, 1.3, 0.7); ew.position.set(ex, 43.4, -7.1);
      const ep = new THREE.Mesh(new THREE.SphereGeometry(0.95, 6, 6), new THREE.MeshBasicMaterial({ color: 0x261e30 }));
      ep.position.set(ex, 43.4, -8.1);
      grp.add(ew, ep);
    }

    const legGeo = new THREE.CylinderGeometry(3.2, 3.0, 16, 8);
    const legL = new THREE.Mesh(legGeo, darkMat); legL.position.set(-4.2, 8, 0); sk.addInkOutline(legL, 1.12, 0x261e30);
    const legR = new THREE.Mesh(legGeo, darkMat); legR.position.set(4.2, 8, 0); sk.addInkOutline(legR, 1.12, 0x261e30);
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.1, 14, 8), clothMat); armL.position.set(-9.5, 26, -3); armL.rotation.x = 0.65; sk.addInkOutline(armL, 1.12, 0x261e30);

    const gunPivot = new THREE.Group();
    gunPivot.position.set(7.5, 29, -3);
    const gunSlot = new THREE.Group();
    gunSlot.scale.setScalar(22);
    gunPivot.add(gunSlot);

    const c4Pack = new THREE.Mesh(new THREE.BoxGeometry(9, 10, 4), pencilMat('#d97706', 41));
    c4Pack.position.set(0, 26, 7.6); sk.addInkEdges(c4Pack, 24); c4Pack.visible = false;

    const shield = new THREE.Mesh(
      new THREE.SphereGeometry(26, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.38 })
    );
    shield.position.y = 26; shield.visible = false;

    grp.add(legL, legR, armL, gunPivot, c4Pack, shield);
    return { grp, head, legL, legR, armL, gunPivot, gunSlot, c4Pack, shield };
  }

  function makeCorpse() {
    const sk = App.threeSketch;
    const grp = new THREE.Group();
    const rig = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 8.8, 20, 10), pencilMat('#c2410c', 51));
    torso.position.y = 10; sk.addInkOutline(torso, 1.1, 0x261e30);
    const head = new THREE.Mesh(new THREE.SphereGeometry(6.8, 10, 8), pencilMat('#fde6c4', 53));
    head.position.y = 24; sk.addInkOutline(head, 1.1, 0x261e30);
    const hat = new THREE.Mesh(new THREE.SphereGeometry(7.5, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), pencilMat('#1e40af', 55));
    hat.position.set(0, 26, 0); sk.addInkOutline(hat, 1.1, 0x261e30);
    const blot = new THREE.Mesh(
      new THREE.CircleGeometry(14, 12),
      new THREE.MeshBasicMaterial({ color: 0x991b1b, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    blot.rotation.x = -Math.PI / 2; blot.position.y = 0.6;
    rig.add(torso, head);
    grp.add(rig, hat, blot);
    grp.visible = false;
    rootCorpses.add(grp);
    return { grp, rig, torso, hat, blot };
  }

  function syncPlayers(scene, remoteList, net, camPose, nowSec, dt) {
    ensureRoots(scene);
    if (!rootPlayers) return;
    const activeIds = new Set();
    const smokes = (net && net.smokes) || [];

    for (const p of (remoteList || [])) {
      if (!p.alive || (camPose && p.idx === camPose.idx)) continue;
      activeIds.add(p.idx);
      const isMutant = net && net.modeId === 'fps_infect' && p.team === 'T';
      const skinId = p.fpsSkinId || 'classic';
      const sig = `${p.team}:${p.color}:${isMutant ? 1 : 0}`;
      let rec = playerMap.get(p.idx);
      if (!rec || rec.sig !== sig) {
        if (rec) { rootPlayers.remove(rec.model.grp); App.threeSketch.disposeTree(rec.model.grp); }
        const model = buildSoldierModel(p.team, p.color, isMutant);
        const badge = App.threeSketch.makeLabelSprite(p.name || 'Bot', 'rgba(255,252,245,0.9)', p.team === 'CT' ? '#1d4ed8' : '#b91c1c');
        badge.position.y = 58; badge.scale.set(36, 9, 1);
        model.grp.add(badge);
        rootPlayers.add(model.grp);
        rec = { model, badge, sig, wSig: '', muzzleNode: null, prevX: p.x, prevY: p.y, stride: 0, throwT: 0 };
        playerMap.set(p.idx, rec);
      }

      const wSig = `${p.wIdx}:${skinId}:${isMutant ? 1 : 0}`;
      if (wSig !== rec.wSig) {
        while (rec.model.gunSlot.children.length) {
          const ch = rec.model.gunSlot.children[0]; rec.model.gunSlot.remove(ch); App.threeSketch.disposeTree(ch);
        }
        const wm = App.threeWeapons.buildWeaponMesh(p.wIdx, skinId, { isMutant });
        rec.model.gunSlot.add(wm.root);
        rec.muzzleNode = wm.muzzleNode;
        rec.wSig = wSig;
      }

      const moved = Math.hypot(p.x - rec.prevX, p.y - rec.prevY);
      rec.prevX = p.x; rec.prevY = p.y;
      rec.stride += moved * 0.16;
      const swing = Math.min(1, moved / 3.5) * Math.sin(rec.stride) * 0.65;

      const m = rec.model;
      rec.throwT = Math.max(0, rec.throwT - dt);
      m.grp.visible = true;
      m.grp.position.set(p.x, p.z || 0, p.y);
      m.grp.rotation.y = -(p.yaw || 0) - Math.PI * 0.5;
      m.grp.scale.set(1, p.crouch ? 0.72 : 1, 1);
      m.legL.rotation.x = swing;
      m.legR.rotation.x = -swing;
      m.gunPivot.rotation.set((p.pitch || 0) + (p.reloading ? -0.45 : 0) + rec.throwT * 2.2, p.reloading ? 0.45 : 0, 0);
      m.c4Pack.visible = Boolean(p.hasC4);
      m.shield.visible = Boolean(p.spawnShield);
      if (m.shield.visible) m.shield.rotation.y = nowSec * 2.5;

      let inSmoke = false;
      for (const sm of smokes) {
        if (Math.hypot(p.x - sm.x, p.y - sm.y) < (sm.r || 120) * 0.95) { inSmoke = true; break; }
      }
      rec.badge.visible = !inSmoke;
      m.grp.updateMatrixWorld(true);
    }

    playerMap.forEach((rec, idx) => {
      if (!activeIds.has(idx)) rec.model.grp.visible = false;
    });

    const corpses = (App.fpsFx && App.fpsFx.corpses) || [];
    while (corpsePool.length < corpses.length) corpsePool.push(makeCorpse());
    for (let i = 0; i < corpsePool.length; i++) {
      const cRec = corpsePool[i];
      if (i >= corpses.length) { cRec.grp.visible = false; continue; }
      const c = corpses[i];
      cRec.grp.visible = true;
      cRec.grp.position.set(c.x, c.z || 0, c.y);
      cRec.grp.rotation.y = -(c.yaw || 0) - Math.PI * 0.5;
      cRec.torso.material.map = App.threeSketch.makePencilBodyTexture(c.team === 'CT' ? '#2563eb' : '#c2410c', null, 51);
      const t = Math.min(1, c.fallT || 0);
      cRec.rig.rotation.z = c.fallDir * t * (Math.PI * 0.48);
      cRec.rig.position.y = (1 - t) * 4;
      cRec.hat.visible = Boolean(c.hatOff);
      if (c.hatOff) {
        cRec.hat.material.map = App.threeSketch.makePencilBodyTexture(c.team === 'CT' ? '#1e40af' : '#dc2626', null, 55);
        cRec.hat.position.set(c.fallDir * t * 18, Math.max(2.5, 26 - t * 24 + Math.sin(t * Math.PI) * 14), t * 10);
        cRec.hat.rotation.set(t * 2, t * 3, c.fallDir * t * 2.2);
      }
      cRec.blot.scale.setScalar(0.35 + t * 0.85);
    }
  }

  function getPlayerMuzzleWorld(pIdx, outVec) {
    const rec = playerMap.get(pIdx);
    if (!rec || !rec.model.grp.visible || !rec.muzzleNode || !tmpMuzzle) return null;
    rec.muzzleNode.getWorldPosition(tmpMuzzle);
    return (outVec || tmpMuzzle).copy(tmpMuzzle);
  }

  function triggerThrow(pIdx) {
    const rec = playerMap.get(pIdx);
    if (rec) rec.throwT = 0.32;
  }

  function clearPlayers(scene) {
    playerMap.clear();
    corpsePool.length = 0;
    if (rootPlayers) { scene.remove(rootPlayers); App.threeSketch.disposeTree(rootPlayers); rootPlayers = null; }
    if (rootCorpses) { scene.remove(rootCorpses); App.threeSketch.disposeTree(rootCorpses); rootCorpses = null; }
  }

  App.threeFpsPlayers = { syncPlayers, getPlayerMuzzleWorld, triggerThrow, clearPlayers };
})();
