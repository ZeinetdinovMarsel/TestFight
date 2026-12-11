(() => {
  'use strict';

  const App = window.PencilApp = window.PencilApp || {};
  const { Shared } = App;
  const { FPS_GRENADES } = Shared;

  let vmScene = null;
  let vmCam = null;
  let vmPivot = null;
  let vmKey = '';
  let vmRig = null;
  const tmpNdc = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
  const tmpDir = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
  const tmpMuzzleOut = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;

  function ensureVmScene() {
    if (vmScene || typeof THREE === 'undefined') return;
    vmScene = new THREE.Scene();
    vmCam = new THREE.PerspectiveCamera(58, 16 / 9, 0.04, 15);
    vmScene.add(new THREE.HemisphereLight(0xfffcf5, 0x94a3b8, 1.05));
    const dl = new THREE.DirectionalLight(0xfff8e7, 0.9);
    dl.position.set(1.2, 2.5, 1.5);
    vmScene.add(dl);
    vmPivot = new THREE.Group();
    vmScene.add(vmPivot);
  }

  function part(parent, w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0, outline = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    if (outline) App.threeSketch.addInkEdges(m, 26, 0x0f172a, 0.9);
    parent.add(m);
    return m;
  }

  function buildWeaponMesh(wIdx, skinId = 'classic', opts = {}) {
    const sk = App.threeSketch;
    const isMutant = Boolean(opts.isMutant);
    const sTex = sk.makeSkinTexture(skinId, isMutant);
    const bodyMat = sk.toonMat(0xffffff, { map: sTex });
    const darkMat = sk.toonMat(0xffffff, { map: sk.makePencilBodyTexture('#334155', '#1e293b', 4) });
    const steelMat = sk.toonMat(0xffffff, { map: sk.makePencilBodyTexture('#94a3b8', '#475569', 8) });
    const woodMat = sk.toonMat(0xffffff, { map: sk.makePencilBodyTexture('#b45309', '#78350f', 12) });
    const root = new THREE.Group();
    const magNode = new THREE.Group();
    const boltNode = new THREE.Group();
    const muzzleNode = new THREE.Object3D();
    muzzleNode.position.set(0, 0.05, -0.55);
    root.add(magNode, boltNode, muzzleNode);

    if (wIdx >= 8 && wIdx <= 10) {
      const nDef = FPS_GRENADES[wIdx - 8] || FPS_GRENADES[0];
      const gMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.13, 10), sk.toonMat(nDef.color));
      sk.addInkOutline(gMesh, 1.1, 0x0f172a);
      part(gMesh, 0.04, 0.05, 0.04, 0, 0.08, 0, steelMat);
      part(gMesh, 0.02, 0.06, 0.04, 0.03, 0.05, 0, darkMat, 0, 0, 0.2);
      root.add(gMesh);
      muzzleNode.position.set(0, 0.08, -0.2);
    } else if (wIdx === 11) {
      part(root, 0.24, 0.08, 0.17, 0, 0, 0, sk.toonMat(0xd97706));
      part(root, 0.12, 0.02, 0.1, -0.03, 0.045, 0, steelMat);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      led.position.set(0.06, 0.045, -0.03);
      led.name = 'c4Led';
      root.add(led);
      muzzleNode.position.set(0, 0.05, -0.15);
    } else if (wIdx === 0 && isMutant) {
      for (const sx of [-0.07, 0, 0.07]) {
        const claw = part(root, 0.024, 0.035, 0.36, sx, 0.01, -0.24, sk.toonMat(0xa855f7), -0.18, 0, sx * 1.4);
        claw.scale.set(1, 0.7, 1);
      }
      muzzleNode.position.set(0, 0.02, -0.45);
    } else if (wIdx === 0) {
      part(root, 0.03, 0.05, 0.14, 0, -0.02, 0.04, darkMat, 0.15);
      part(root, 0.06, 0.025, 0.02, 0, 0.01, -0.04, steelMat);
      part(root, 0.015, 0.045, 0.24, 0, 0.02, -0.17, steelMat, -0.06);
      muzzleNode.position.set(0, 0.02, -0.32);
    } else if (wIdx === 1 || wIdx === 2) {
      const hvy = wIdx === 2;
      part(root, hvy ? 0.055 : 0.042, hvy ? 0.065 : 0.048, hvy ? 0.34 : 0.25, 0, 0.03, -0.08, bodyMat);
      part(root, 0.036, 0.11, 0.06, 0, -0.05, 0.02, darkMat, 0.22);
      part(magNode, 0.028, 0.1, 0.044, 0, -0.07, 0.025, steelMat, 0.22);
      part(boltNode, 0.046, 0.022, 0.07, 0, 0.055, -0.02, steelMat);
      muzzleNode.position.set(0, 0.035, hvy ? -0.28 : -0.22);
    } else if (wIdx === 3 || wIdx === 4) {
      const isSmg = wIdx === 4;
      part(root, 0.06, 0.08, isSmg ? 0.34 : 0.42, 0, 0.02, -0.08, bodyMat);
      part(root, 0.028, 0.028, isSmg ? 0.24 : 0.44, 0, 0.04, isSmg ? -0.33 : -0.45, steelMat);
      part(root, 0.05, 0.075, 0.2, 0, 0, 0.19, isSmg ? darkMat : woodMat, -0.12);
      part(magNode, 0.036, isSmg ? 0.17 : 0.06, 0.055, 0, isSmg ? -0.11 : -0.03, -0.16, darkMat, isSmg ? -0.22 : 0);
      if (!isSmg) part(boltNode, 0.048, 0.045, 0.15, 0, -0.01, -0.34, woodMat);
      muzzleNode.position.set(0, 0.04, isSmg ? -0.46 : -0.68);
    } else {
      const isAwp = wIdx === 7, isM4 = wIdx === 6;
      part(root, 0.062, 0.085, isAwp ? 0.56 : 0.42, 0, 0.02, -0.08, bodyMat);
      part(root, 0.028, 0.028, isAwp ? 0.52 : 0.36, 0, 0.042, isAwp ? -0.58 : -0.44, steelMat);
      part(root, 0.052, 0.085, 0.26, 0, -0.01, 0.23, isAwp ? bodyMat : (isM4 ? darkMat : woodMat), -0.1);
      part(root, 0.038, 0.11, 0.055, 0, -0.07, 0.05, darkMat, 0.2);
      part(magNode, 0.038, isAwp ? 0.09 : 0.17, 0.075, 0, -0.1, -0.14, isM4 ? darkMat : woodMat, isM4 ? -0.12 : -0.34);
      part(boltNode, 0.022, 0.024, 0.08, 0.038, 0.04, -0.08, steelMat);
      if (isAwp) {
        const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.3, 10), darkMat);
        scope.rotation.x = Math.PI / 2;
        scope.position.set(0, 0.11, -0.08);
        sk.addInkEdges(scope, 24);
        root.add(scope);
      } else if (isM4) {
        part(root, 0.04, 0.035, 0.18, 0, 0.085, -0.04, darkMat);
      }
      muzzleNode.position.set(0, 0.045, isAwp ? -0.86 : -0.64);
    }

    const flash = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.08, 0),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 })
    );
    flash.position.copy(muzzleNode.position);
    flash.visible = false;
    root.add(flash);
    return { root, muzzleNode, magNode, boltNode, flash };
  }

  function buildHandsRig(wMesh, teamColor, isMutant) {
    const sk = App.threeSketch;
    const grp = new THREE.Group();
    const gloveMat = sk.toonMat(0xffffff, { map: sk.makePencilBodyTexture(isMutant ? '#7e22ce' : '#334155', null, 15) });
    const sleeveCol = typeof teamColor === 'number' ? `#${teamColor.toString(16).padStart(6, '0')}` : teamColor;
    const sleeveMat = sk.toonMat(0xffffff, { map: sk.makePencilBodyTexture(isMutant ? '#a855f7' : sleeveCol, null, 19) });
    part(grp, 0.085, 0.085, 0.34, 0.2, -0.17, 0.24, sleeveMat, 0.25, -0.2);
    part(grp, 0.065, 0.065, 0.12, 0.05, -0.07, 0.06, gloveMat);
    part(grp, 0.085, 0.085, 0.34, -0.22, -0.18, 0.14, sleeveMat, 0.32, 0.42);
    part(grp, 0.065, 0.065, 0.12, -0.05, -0.06, -0.14, gloveMat);
    wMesh.root.position.set(0.01, 0, -0.02);
    grp.add(wMesh.root);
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
    const skinId = (meta.fpsSkinId || 'classic');
    const carryNade = (net.throwAnimT || 0) > 0.05 ? 8 : pose.wIdx;
    const teamColor = meta.team === 'CT' ? 0x1d4ed8 : 0xb45309;
    const key = `${carryNade}:${skinId}:${teamColor}:${isMutant ? 1 : 0}`;
    if (key !== vmKey) {
      if (vmRig) { vmPivot.remove(vmRig.grp); App.threeSketch.disposeTree(vmRig.grp); }
      const wm = buildWeaponMesh(carryNade, skinId, { forViewmodel: true, isMutant });
      vmRig = buildHandsRig(wm, teamColor, isMutant);
      vmPivot.add(vmRig.grp);
      vmKey = key;
    }
    vmPivot.visible = true;
    const r = pose.recoil || 0;
    const reloadDur = Math.max(0.4, (Shared.FPS_WEAPONS[pose.wIdx] || {}).reloadTime || 1.6);
    const rProg = net.meHud && net.meHud.reloadLeft > 0 ? Math.max(0, Math.min(1, 1 - net.meHud.reloadLeft / reloadDur)) : 0;
    const drawP = Math.min(1, (net.meHud && net.meHud.drawCd ? net.meHud.drawCd * 2.5 : 0));
    const insp = (net.inspectT || 0) > 0 ? Math.sin(Math.min(1, net.inspectT / 2.2) * Math.PI) : 0;
    const throwP = Math.max(0, (net.throwAnimT || 0) / 0.35);
    const bob = net.bobPhase || 0;

    vmPivot.position.set(
      0.24 + Math.cos(bob * 0.5) * 0.012 - insp * 0.14,
      -0.23 + Math.abs(Math.sin(bob)) * 0.012 - drawP * 0.18 - Math.sin(rProg * Math.PI) * 0.06 + throwP * 0.1,
      -0.38 + r * 0.075 - throwP * 0.15
    );
    vmPivot.rotation.set(
      r * 0.24 - drawP * 0.5 + throwP * 0.55 - (rProg > 0 ? 0.18 : 0),
      -insp * 0.72 + (rProg > 0 ? 0.42 * Math.sin(rProg * Math.PI) : 0),
      insp * 0.35 + (rProg > 0 ? 0.28 * Math.sin(rProg * Math.PI) : 0)
    );
    if (vmRig && vmRig.wMesh) {
      const mn = vmRig.wMesh.magNode, bn = vmRig.wMesh.boltNode;
      mn.position.y = rProg > 0.1 && rProg < 0.7 ? -Math.sin(((rProg - 0.1) / 0.6) * Math.PI) * 0.18 : 0;
      bn.position.z = rProg > 0.75 ? -Math.sin(((rProg - 0.75) / 0.25) * Math.PI) * 0.07 : r * 0.04;
      const showFlash = r > 0.72 && carryNade > 0 && carryNade < 8;
      vmRig.wMesh.flash.visible = showFlash;
      if (showFlash) vmRig.wMesh.flash.rotation.z += dt * 40;
    }
    if (worldCam && vmRig && vmRig.wMesh && tmpNdc) {
      if (Math.abs(vmCam.aspect - worldCam.aspect) > 0.005) { vmCam.aspect = worldCam.aspect; vmCam.updateProjectionMatrix(); }
      vmScene.updateMatrixWorld(true);
      vmRig.wMesh.muzzleNode.getWorldPosition(tmpNdc);
      tmpNdc.project(vmCam);
      tmpNdc.unproject(worldCam);
      tmpDir.copy(tmpNdc).sub(worldCam.position).normalize();
      tmpMuzzleOut.copy(worldCam.position).addScaledVector(tmpDir, 24);
      App._vmMuzzleWorld = tmpMuzzleOut;
    }
  }

  function renderViewmodel(renderer, aspect) {
    if (!vmScene || !vmPivot || !vmPivot.visible || !renderer) return;
    if (Math.abs(vmCam.aspect - aspect) > 0.005) { vmCam.aspect = aspect; vmCam.updateProjectionMatrix(); }
    renderer.clearDepth();
    renderer.render(vmScene, vmCam);
  }

  App.threeWeapons = { buildWeaponMesh, updateViewmodel, renderViewmodel };
})();
