(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const playerMap = new Map();
  const corpsePool = [];
  let rootPlayers = null, rootCorpses = null;
  const tmpMuzzle = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;

  function ensureRoots(scene) {
    if (!rootPlayers && typeof THREE !== 'undefined') {
      rootPlayers = new THREE.Group(); rootCorpses = new THREE.Group();
      scene.add(rootPlayers, rootCorpses);
    }
  }

  function pencilMat(hex, seed = 11, acc = null) {
    return App.threeSketch.toonMat(0xffffff, { map: App.threeSketch.makePencilBodyTexture(hex, acc, seed) });
  }

  function makeLegPivot(x, pantMat, bootMat, sk) {
    const piv = new THREE.Group(); piv.position.set(x, 16.5, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 2.9, 11.5, 8), pantMat);
    thigh.position.y = -5.8; sk.addInkOutline(thigh, 1.11, 0x261e30);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(6.2, 5.2, 8.6), bootMat);
    boot.position.set(0, -13.6, -1.2); sk.addInkEdges(boot, 24);
    piv.add(thigh, boot);
    return piv;
  }

  function buildSoldierModel(team, colHex, isMutant) {
    const sk = App.threeSketch, grp = new THREE.Group();
    const tCol = isMutant ? '#9333ea' : (team === 'CT' ? '#2563eb' : '#ea580c');
    const pantsCol = isMutant ? '#4c1d95' : (team === 'CT' ? '#1e3a8a' : '#78350f');
    const vestMat = pencilMat(tCol, 11, '#1e293b'), clothMat = pencilMat(colHex || tCol, 17);
    const darkMat = pencilMat(pantsCol, 23), bootMat = pencilMat('#1e293b', 27);
    const skinMat = isMutant ? sk.toonMat(0xffffff, { map: sk.makeSkinTexture('mutant', true) }) : pencilMat('#fde6c4', 29);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(16, 19, 11), vestMat);
    torso.position.y = 26.5; sk.addInkEdges(torso, 24); grp.add(torso);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(14, 12, 12.2), pencilMat(team === 'CT' ? '#1e40af' : (isMutant ? '#6b21a8' : '#b45309'), 39));
    chest.position.y = 28; sk.addInkEdges(chest, 24); grp.add(chest);

    const head = new THREE.Mesh(new THREE.SphereGeometry(7.6, 12, 10), skinMat);
    head.position.y = 43.5; sk.addInkOutline(head, 1.1, 0x261e30); grp.add(head);

    if (isMutant) {
      for (const sx of [-4.5, 4.5]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(2.3, 8.8, 6), pencilMat('#581c87', 31));
        horn.position.set(sx, 50.8, 0); horn.rotation.z = sx < 0 ? 0.36 : -0.36;
        sk.addInkOutline(horn, 1.12, 0x261e30); grp.add(horn);
      }
    } else if (team === 'CT') {
      const helm = new THREE.Mesh(new THREE.SphereGeometry(8.5, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), pencilMat('#1e40af', 33));
      helm.position.y = 44.8; sk.addInkOutline(helm, 1.09, 0x261e30); grp.add(helm);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(11.4, 3.0, 2.4), pencilMat('#38bdf8', 35));
      visor.position.set(0, 44.5, -7.2); sk.addInkEdges(visor, 24); grp.add(visor);
    } else {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(8.0, 8.0, 3.8, 12), pencilMat('#dc2626', 37));
      band.position.y = 46.6; sk.addInkOutline(band, 1.08, 0x261e30); grp.add(band);
    }

    for (const ex of [-2.8, 2.8]) {
      const ew = new THREE.Mesh(new THREE.SphereGeometry(1.9, 8, 8), new THREE.MeshBasicMaterial({ color: isMutant ? 0xfef08a : 0xffffff }));
      ew.scale.set(0.95, 1.32, 0.7); ew.position.set(ex, 43.4, -7.0);
      const ep = new THREE.Mesh(new THREE.SphereGeometry(1.0, 6, 6), new THREE.MeshBasicMaterial({ color: 0x261e30 }));
      ep.position.set(ex, 43.4, -8.1); grp.add(ew, ep);
    }

    const legL = makeLegPivot(-4.3, darkMat, bootMat, sk);
    const legR = makeLegPivot(4.3, darkMat, bootMat, sk);
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.2, 13, 8), clothMat);
    armL.position.set(-9.2, 28, -4.5); armL.rotation.set(0.95, 0, -0.45); sk.addInkOutline(armL, 1.12, 0x261e30);

    const gunPivot = new THREE.Group(); gunPivot.position.set(6.8, 30, -3);
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.2, 11, 8), clothMat);
    armR.position.set(1.5, -3.5, 0.5); armR.rotation.x = 1.05; sk.addInkOutline(armR, 1.12, 0x261e30);
    const gunSlot = new THREE.Group(); gunSlot.scale.setScalar(22);
    gunPivot.add(armR, gunSlot);

    const c4Pack = new THREE.Mesh(new THREE.BoxGeometry(9, 10, 4.2), pencilMat('#d97706', 41));
    c4Pack.position.set(0, 26, 7.6); sk.addInkEdges(c4Pack, 24); c4Pack.visible = false;
    const shield = new THREE.Mesh(new THREE.SphereGeometry(26, 12, 10), new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.38 }));
    shield.position.y = 26; shield.visible = false;

    const hpBarBg = new THREE.Mesh(new THREE.BoxGeometry(24, 3, 2.2), new THREE.MeshBasicMaterial({ color: 0x1e293b }));
    hpBarBg.position.y = 53; hpBarBg.visible = false;
    const hpBarFill = new THREE.Mesh(new THREE.BoxGeometry(22, 2.2, 2.6), new THREE.MeshBasicMaterial({ color: 0xa855f7 }));
    hpBarFill.position.y = 53; hpBarFill.visible = false;

    grp.add(legL, legR, armL, gunPivot, c4Pack, shield, hpBarBg, hpBarFill);
    return { grp, head, legL, legR, armL, gunPivot, gunSlot, c4Pack, shield, hpBarBg, hpBarFill };
  }

  function makeCorpse() {
    const sk = App.threeSketch, grp = new THREE.Group(), rig = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.BoxGeometry(15, 19, 10), pencilMat('#c2410c', 51));
    torso.position.y = 10; sk.addInkEdges(torso, 24);
    const head = new THREE.Mesh(new THREE.SphereGeometry(6.8, 10, 8), pencilMat('#fde6c4', 53));
    head.position.y = 24; sk.addInkOutline(head, 1.1, 0x261e30);
    const hat = new THREE.Mesh(new THREE.SphereGeometry(7.5, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), pencilMat('#1e40af', 55));
    hat.position.set(0, 26, 0); sk.addInkOutline(hat, 1.1, 0x261e30);
    const blot = new THREE.Mesh(new THREE.CircleGeometry(14, 12), new THREE.MeshBasicMaterial({ color: 0x991b1b, transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
    blot.rotation.x = -Math.PI / 2; blot.position.y = 0.6;
    rig.add(torso, head); grp.add(rig, hat, blot); grp.visible = false; rootCorpses.add(grp);
    return { grp, rig, torso, hat, blot };
  }

  function syncPlayers(scene, remoteList, net, camPose, nowSec, dt) {
    ensureRoots(scene);
    if (!rootPlayers) return;
    const activeIds = new Set(), smokes = (net && net.smokes) || [];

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
        badge.position.y = 58; badge.scale.set(36, 9, 1); model.grp.add(badge); rootPlayers.add(model.grp);
        rec = { model, badge, sig, wSig: '', wMesh: null, muzzleNode: null, prevX: p.x, prevY: p.y, stride: 0, throwT: 0, fireT: 0 };
        playerMap.set(p.idx, rec);
      }

      const wSig = `${p.wIdx}:${skinId}:${isMutant ? 1 : 0}`;
      if (wSig !== rec.wSig) {
        while (rec.model.gunSlot.children.length) {
          const ch = rec.model.gunSlot.children[0]; rec.model.gunSlot.remove(ch); App.threeSketch.disposeTree(ch);
        }
        const wm = App.threeWeapons.buildWeaponMesh(p.wIdx, skinId, { isMutant });
        rec.model.gunSlot.add(wm.root); rec.wMesh = wm; rec.muzzleNode = wm.muzzleNode; rec.wSig = wSig;
      }

      const moved = Math.hypot(p.x - rec.prevX, p.y - rec.prevY);
      rec.prevX = p.x; rec.prevY = p.y; rec.stride += moved * 0.16;
      const swing = Math.min(1, moved / 3.5) * Math.sin(rec.stride) * 0.65;

      const m = rec.model;
      rec.throwT = Math.max(0, rec.throwT - dt);
      rec.fireT = Math.max(0, rec.fireT - dt);
      m.grp.visible = true; m.grp.position.set(p.x, p.z || 0, p.y);
      m.grp.rotation.y = -(p.yaw || 0) - Math.PI * 0.5;
      m.grp.scale.set(1, p.crouch ? 0.72 : 1, 1);
      m.legL.rotation.x = swing; m.legR.rotation.x = -swing;
      m.gunPivot.rotation.set((p.pitch || 0) + (p.reloading ? -0.45 : 0) + rec.throwT * 2.2 + rec.fireT * 1.9, p.reloading ? 0.45 : 0, 0);
      if (rec.wMesh && rec.wMesh.flash) {
        rec.wMesh.flash.visible = rec.fireT > 0 && p.wIdx > 0 && p.wIdx < 8;
        if (rec.wMesh.flash.visible) rec.wMesh.flash.rotation.z += dt * 42;
      }
      m.c4Pack.visible = Boolean(p.hasC4);
      m.shield.visible = Boolean(p.spawnShield);
      if (m.shield.visible) m.shield.rotation.y = nowSec * 2.5;
      rec.badge.visible = !smokes.some(sm => Math.hypot(p.x - sm.x, p.y - sm.y) < (sm.r || 120) * 0.95);
      const showHp = isMutant && rec.badge.visible;
      m.hpBarBg.visible = showHp; m.hpBarFill.visible = showHp;
      if (showHp) {
        const hpFrac = Math.max(0.02, Math.min(1, (p.hp || 0) / 1000));
        m.hpBarFill.scale.x = hpFrac;
        m.hpBarFill.position.x = -11 * (1 - hpFrac);
      }
      m.grp.updateMatrixWorld(true);
    }

    playerMap.forEach((rec, idx) => { if (!activeIds.has(idx)) rec.model.grp.visible = false; });

    const corpses = (App.fpsFx && App.fpsFx.corpses) || [];
    while (corpsePool.length < corpses.length) corpsePool.push(makeCorpse());
    for (let i = 0; i < corpsePool.length; i++) {
      const cRec = corpsePool[i];
      if (i >= corpses.length) { cRec.grp.visible = false; continue; }
      const c = corpses[i], t = Math.min(1, c.fallT || 0);
      cRec.grp.visible = true; cRec.grp.position.set(c.x, c.z || 0, c.y); cRec.grp.rotation.y = -(c.yaw || 0) - Math.PI * 0.5;
      cRec.torso.material.map = App.threeSketch.makePencilBodyTexture(c.team === 'CT' ? '#2563eb' : (net && net.modeId === 'fps_infect' ? '#7e22ce' : '#c2410c'), null, 51);
      cRec.rig.rotation.z = c.fallDir * t * (Math.PI * 0.48); cRec.rig.position.y = (1 - t) * 4;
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

  function triggerThrow(pIdx) { const r = playerMap.get(pIdx); if (r) r.throwT = 0.32; }
  function triggerFire(pIdx) { const r = playerMap.get(pIdx); if (r) r.fireT = 0.065; }

  function clearPlayers(scene) {
    playerMap.clear(); corpsePool.length = 0;
    if (rootPlayers) { scene.remove(rootPlayers); App.threeSketch.disposeTree(rootPlayers); rootPlayers = null; }
    if (rootCorpses) { scene.remove(rootCorpses); App.threeSketch.disposeTree(rootCorpses); rootCorpses = null; }
  }

  App.threeFpsPlayers = { syncPlayers, getPlayerMuzzleWorld, triggerThrow, triggerFire, clearPlayers };
})();
