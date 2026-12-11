(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const { Shared } = App;
  const { FPS_GRENADES } = Shared;

  let vmScene = null, vmCam = null, vmPivot = null, vmKey = '', vmRig = null;
  const tmpNdc = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
  const tmpDir = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
  const tmpMuzzleOut = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;

  function ensureVmScene() {
    if (vmScene || typeof THREE === 'undefined') return;
    vmScene = new THREE.Scene();
    vmCam = new THREE.PerspectiveCamera(56, 16 / 9, 0.04, 15);
    vmScene.add(new THREE.HemisphereLight(0xfffcf5, 0x94a3b8, 1.08));
    const dl = new THREE.DirectionalLight(0xfff8e7, 0.9); dl.position.set(1.2, 2.5, 1.5); vmScene.add(dl);
    vmPivot = new THREE.Group(); vmScene.add(vmPivot);
  }

  function part(parent, w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0, outline = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    if (outline) App.threeSketch.addInkEdges(m, 26, 0x0f172a, 0.9);
    parent.add(m);
    return m;
  }

  function cyl(parent, rt, rb, len, seg, x, y, z, mat, rx = Math.PI / 2, outline = true) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, len, seg), mat);
    m.position.set(x, y, z); m.rotation.x = rx;
    if (outline) App.threeSketch.addInkEdges(m, 26, 0x0f172a, 0.85);
    parent.add(m);
    return m;
  }

  function buildWeaponMesh(wIdx, skinId = 'classic', opts = {}) {
    const sk = App.threeSketch;
    const isMutant = Boolean(opts.isMutant);
    const bodyMat = sk.toonMat(0xffffff, { map: sk.makeSkinTexture(skinId, isMutant) });
    const darkMat = sk.toonMat(0xffffff, { map: sk.makePencilBodyTexture('#334155', '#1e293b', 4) });
    const steelMat = sk.toonMat(0xffffff, { map: sk.makePencilBodyTexture('#cbd5e1', '#475569', 8) });
    const woodMat = sk.toonMat(0xffffff, { map: sk.makePencilBodyTexture('#b45309', '#78350f', 12) });
    const root = new THREE.Group(), magNode = new THREE.Group(), boltNode = new THREE.Group();
    const muzzleNode = new THREE.Object3D(); muzzleNode.position.set(0, 0.05, -0.55);
    root.add(magNode, boltNode, muzzleNode);

    if (wIdx >= 8 && wIdx <= 10) {
      const nDef = FPS_GRENADES[wIdx - 8] || FPS_GRENADES[0];
      const gMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.13, 10), sk.toonMat(nDef.color));
      sk.addInkOutline(gMesh, 1.1, 0x0f172a);
      part(gMesh, 0.038, 0.048, 0.038, 0, 0.08, 0, steelMat);
      part(gMesh, 0.02, 0.06, 0.04, 0.032, 0.045, 0, darkMat, 0, 0, 0.22);
      root.add(gMesh); muzzleNode.position.set(0, 0.08, -0.2);
    } else if (wIdx === 11) {
      part(root, 0.24, 0.08, 0.17, 0, 0, 0, sk.toonMat(0xd97706));
      part(root, 0.12, 0.02, 0.1, -0.03, 0.045, 0, steelMat);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      led.position.set(0.06, 0.045, -0.03); led.name = 'c4Led'; root.add(led);
      muzzleNode.position.set(0, 0.05, -0.15);
    } else if (wIdx === 0 && isMutant) {
      const clawMat = sk.toonMat(0xffffff, { map: sk.makeSkinTexture('mutant', true) });
      part(root, 0.09, 0.05, 0.14, 0, 0, -0.06, clawMat);
      for (const sx of [-0.055, 0, 0.055]) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.36, 5), clawMat);
        blade.position.set(sx, 0.02, -0.26); blade.rotation.set(-Math.PI * 0.56, 0, -sx * 1.4);
        sk.addInkOutline(blade, 1.15, 0x261e30); root.add(blade);
      }
      muzzleNode.position.set(0, 0.02, -0.45);
    } else if (wIdx === 0) {
      part(root, 0.03, 0.046, 0.13, 0, -0.02, 0.04, darkMat, 0.15);
      part(root, 0.062, 0.022, 0.022, 0, 0.01, -0.04, steelMat);
      part(root, 0.014, 0.046, 0.25, 0, 0.02, -0.17, steelMat, -0.06);
      part(root, 0.008, 0.024, 0.19, 0, 0.022, -0.16, darkMat, -0.06);
      muzzleNode.position.set(0, 0.02, -0.32);
    } else if (wIdx === 1 || wIdx === 2) {
      const hvy = wIdx === 2;
      part(root, hvy ? 0.052 : 0.038, hvy ? 0.055 : 0.044, hvy ? 0.34 : 0.24, 0, 0.034, -0.08, bodyMat);
      part(root, hvy ? 0.042 : 0.032, 0.024, hvy ? 0.3 : 0.22, 0, 0, -0.07, darkMat);
      part(root, 0.036, 0.115, 0.056, 0, -0.055, 0.025, darkMat, 0.22);
      part(magNode, 0.026, 0.095, 0.042, 0, -0.075, 0.028, steelMat, 0.22);
      part(boltNode, hvy ? 0.048 : 0.036, 0.026, hvy ? 0.16 : 0.12, 0, 0.056, -0.04, steelMat);
      part(root, 0.012, 0.018, 0.016, 0, 0.068, hvy ? -0.22 : -0.17, steelMat);
      muzzleNode.position.set(0, 0.038, hvy ? -0.28 : -0.22);
    } else if (wIdx === 3 || wIdx === 4) {
      const isSmg = wIdx === 3;
      part(root, 0.056, 0.076, isSmg ? 0.34 : 0.42, 0, 0.022, -0.08, bodyMat);
      cyl(root, 0.015, 0.015, isSmg ? 0.24 : 0.44, 8, 0, 0.042, isSmg ? -0.34 : -0.46, steelMat);
      part(root, 0.048, 0.072, 0.21, 0, -0.004, 0.19, isSmg ? darkMat : woodMat, -0.12);
      part(root, 0.034, 0.095, 0.048, 0, -0.055, 0.06, darkMat, 0.2);
      part(magNode, 0.032, isSmg ? 0.18 : 0.045, 0.048, 0, isSmg ? -0.11 : -0.02, -0.15, darkMat, isSmg ? -0.2 : 0);
      part(boltNode, 0.046, 0.042, isSmg ? 0.07 : 0.16, 0, isSmg ? 0.045 : -0.005, isSmg ? -0.08 : -0.34, isSmg ? steelMat : woodMat);
      muzzleNode.position.set(0, 0.042, isSmg ? -0.47 : -0.68);
    } else {
      const isAwp = wIdx === 7, isM4 = wIdx === 6;
      part(root, 0.06, 0.082, isAwp ? 0.54 : 0.4, 0, 0.022, -0.08, bodyMat);
      cyl(root, 0.015, 0.015, isAwp ? 0.56 : 0.38, 8, 0, 0.044, isAwp ? -0.58 : -0.44, steelMat);
      part(root, 0.048, 0.08, 0.26, 0, -0.008, 0.22, isAwp ? bodyMat : (isM4 ? darkMat : woodMat), -0.09);
      part(root, 0.036, 0.11, 0.052, 0, -0.068, 0.055, darkMat, 0.22);
      part(magNode, 0.034, isAwp ? 0.08 : 0.17, 0.068, 0, -0.1, -0.13, isM4 ? darkMat : woodMat, isM4 ? -0.1 : -0.34);
      if (!isM4 && !isAwp) part(magNode, 0.032, 0.09, 0.062, 0, -0.19, -0.16, woodMat, -0.52);
      part(boltNode, 0.022, 0.024, 0.09, 0.038, 0.044, -0.08, steelMat);
      if (isAwp) {
        cyl(root, 0.027, 0.024, 0.3, 10, 0, 0.108, -0.08, darkMat);
        part(root, 0.038, 0.026, 0.05, 0, 0.108, -0.23, steelMat);
      } else if (isM4) {
        part(root, 0.036, 0.034, 0.18, 0, 0.082, -0.05, darkMat);
        part(root, 0.032, 0.075, 0.036, 0, -0.045, -0.28, darkMat, 0.1);
      } else {
        part(root, 0.044, 0.052, 0.2, 0, 0.026, -0.28, woodMat);
        part(root, 0.012, 0.03, 0.018, 0, 0.068, -0.58, darkMat);
      }
      muzzleNode.position.set(0, 0.045, isAwp ? -0.88 : -0.65);
    }

    const flash = new THREE.Group();
    const fOut = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.94 }));
    const fIn = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    flash.add(fOut, fIn); flash.position.copy(muzzleNode.position); flash.visible = false;
    root.add(flash);
    return { root, muzzleNode, magNode, boltNode, flash };
  }

  function buildHandsRig(wMesh, teamColor, isMutant) {
    const sk = App.threeSketch, grp = new THREE.Group();
    const gloveMat = sk.toonMat(0xffffff, { map: sk.makePencilBodyTexture(isMutant ? '#7e22ce' : '#334155', null, 15) });
    const sleeveCol = typeof teamColor === 'number' ? `#${teamColor.toString(16).padStart(6, '0')}` : teamColor;
    const sleeveMat = sk.toonMat(0xffffff, { map: sk.makePencilBodyTexture(isMutant ? '#a855f7' : sleeveCol, null, 19) });
    part(grp, 0.082, 0.082, 0.34, 0.18, -0.15, 0.24, sleeveMat, 0.28, -0.24);
    part(grp, 0.062, 0.064, 0.11, 0.035, -0.06, 0.06, gloveMat);
    part(grp, 0.082, 0.082, 0.34, -0.2, -0.16, 0.12, sleeveMat, 0.34, 0.44);
    part(grp, 0.062, 0.064, 0.11, -0.04, -0.055, -0.15, gloveMat);
    wMesh.root.position.set(0.01, 0, -0.02); grp.add(wMesh.root);
    return { grp, wMesh };
  }

  function updateViewmodel(dt, pose, net, worldCam) {
    ensureVmScene();
    if (!vmPivot || !pose || pose.isSpec || pose.scoped) {
      if (vmPivot) vmPivot.visible = false;
      App._vmMuzzleWorld = null;
      return;
    }
    const meta = (net.rosterByIdx && net.rosterByIdx.get(net.myIdx)) || {};
    const isMutant = net.modeId === 'fps_infect' && meta.team === 'T';
    const skinId = meta.fpsSkinId || 'classic';
    const carryNade = (net.throwAnimT || 0) > 0.05 ? 8 : pose.wIdx;
    const teamColor = meta.team === 'CT' ? 0x1d4ed8 : 0xb45309;
    const key = `${carryNade}:${skinId}:${teamColor}:${isMutant ? 1 : 0}`;
    if (key !== vmKey) {
      if (vmRig) { vmPivot.remove(vmRig.grp); App.threeSketch.disposeTree(vmRig.grp); }
      vmRig = buildHandsRig(buildWeaponMesh(carryNade, skinId, { forViewmodel: true, isMutant }), teamColor, isMutant);
      vmPivot.add(vmRig.grp); vmKey = key;
    }
    vmPivot.visible = true;
    const r = pose.recoil || 0, bk = net.boltKick || 0, sp = net.sprayStep || 0;
    const reloadDur = Math.max(0.4, (Shared.FPS_WEAPONS[pose.wIdx] || {}).reloadSec || 1.4);
    const rProg = net.meHud && net.meHud.reloadLeft > 0 ? Math.max(0, Math.min(1, 1 - net.meHud.reloadLeft / reloadDur)) : 0;
    const drawP = Math.min(1, net.meHud && net.meHud.drawCd ? net.meHud.drawCd * 2.5 : 0);
    const insp = (net.inspectT || 0) > 0 ? Math.sin(Math.min(1, net.inspectT / 2.2) * Math.PI) : 0;
    const throwP = Math.max(0, (net.throwAnimT || 0) / 0.35), bob = net.bobPhase || 0;

    vmPivot.position.set(
      0.24 + Math.cos(bob * 0.5) * 0.012 - insp * 0.14 + Math.sin(sp * 1.9) * bk * 0.012,
      -0.23 + Math.abs(Math.sin(bob)) * 0.012 - drawP * 0.18 - Math.sin(rProg * Math.PI) * 0.06 + throwP * 0.1 + bk * 0.014,
      -0.38 + r * 0.065 + bk * 0.045 - throwP * 0.15
    );
    vmPivot.rotation.set(
      r * 0.24 + bk * 0.11 - drawP * 0.5 + throwP * 0.55 - (rProg > 0 ? 0.18 : 0),
      -insp * 0.72 + (rProg > 0 ? 0.42 * Math.sin(rProg * Math.PI) : 0),
      insp * 0.35 + (rProg > 0 ? 0.28 * Math.sin(rProg * Math.PI) : 0) + Math.sin(sp * 2.3) * bk * 0.05
    );
    if (vmRig && vmRig.wMesh) {
      vmRig.wMesh.magNode.position.y = rProg > 0.1 && rProg < 0.7 ? -Math.sin(((rProg - 0.1) / 0.6) * Math.PI) * 0.18 : 0;
      vmRig.wMesh.boltNode.position.z = rProg > 0.75 ? -Math.sin(((rProg - 0.75) / 0.25) * Math.PI) * 0.07 : (r * 0.045 + bk * 0.055);
      const showFlash = (net.muzzleFlashT || 0) > 0 && carryNade > 0 && carryNade < 8;
      vmRig.wMesh.flash.visible = showFlash;
      if (showFlash) {
        vmRig.wMesh.flash.rotation.z += dt * 48;
        vmRig.wMesh.flash.scale.setScalar(0.85 + Math.random() * 0.55);
      }
    }
    if (worldCam && vmRig && vmRig.wMesh && tmpNdc) {
      if (Math.abs(vmCam.aspect - worldCam.aspect) > 0.005) { vmCam.aspect = worldCam.aspect; vmCam.updateProjectionMatrix(); }
      vmScene.updateMatrixWorld(true);
      vmRig.wMesh.muzzleNode.getWorldPosition(tmpNdc); tmpNdc.project(vmCam); tmpNdc.unproject(worldCam);
      tmpDir.copy(tmpNdc).sub(worldCam.position).normalize();
      tmpMuzzleOut.copy(worldCam.position).addScaledVector(tmpDir, 24);
      App._vmMuzzleWorld = tmpMuzzleOut;
    }
  }

  function renderViewmodel(renderer, aspect) {
    if (!vmScene || !vmPivot || !vmPivot.visible || !renderer) return;
    if (Math.abs(vmCam.aspect - aspect) > 0.005) { vmCam.aspect = aspect; vmCam.updateProjectionMatrix(); }
    renderer.clearDepth(); renderer.render(vmScene, vmCam);
  }

  App.threeWeapons = { buildWeaponMesh, updateViewmodel, renderViewmodel };
})();
