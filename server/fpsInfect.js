'use strict';

const Shared = require('../shared/constants');
const { FPS_WEAPONS } = Shared;

function setupInfectMatch(engine) {
  const active = engine.players.filter(p => !p.disconnected);
  if (!active.length) return;
  const zeroIdx = Math.floor(Math.random() * active.length);
  active.forEach((p, i) => {
    p.team = i === zeroIdx ? 'T' : 'CT';
    p.isMutant = i === zeroIdx;
  });
}

function applyInfectLoadout(p) {
  if (p.team === 'T') {
    p.hp = 1000; p.armor = 0; p.speedMult = 1.15;
    p.slots = { primary: null, secondary: null, melee: 0 };
    p.wIdx = 0; p.nades = [0, 0, 0];
    return;
  }
  const gun = [3, 4, 5, 6][p.idx % 4];
  const sp = FPS_WEAPONS[gun];
  p.hp = 100; p.armor = 50; p.speedMult = 1;
  p.slots = { primary: gun, secondary: 1, melee: 0 };
  p.mags[gun] = sp ? sp.mag : 24;
  p.mags[1] = 18;
  p.wIdx = gun; p.nades = [0, 0, 1];
}

function handleInfectKill(engine, killer, victim) {
  if (!victim) return;
  if (victim.team === 'CT') {
    victim.team = 'T';
    victim.isMutant = true;
    victim.respawnLeft = 1.4;
    if (killer && killer.id !== victim.id) killer.score += 120;
    engine.tickEvents.push([11, victim.idx]);
  } else {
    victim.respawnLeft = 1.6;
  }
  if (killer && killer.team === 'T') {
    killer.hp = Math.min(1000, killer.hp + 150);
  }
  const aliveSurvs = engine.players.filter(p => p.team === 'CT' && !p.disconnected);
  if (aliveSurvs.length === 0) {
    engine.infectWinner = 'T';
    engine.phase = 'FINISHED';
  }
}

function stepInfect(engine, dt) {
  engine._infectTick = (engine._infectTick || 0) + dt;
  if (engine._infectTick >= 1) {
    engine._infectTick -= 1;
    for (const p of engine.players) {
      if (p.alive && p.team === 'CT' && !p.disconnected) p.score += 4;
    }
  }
  if (engine.phaseLeft <= 0) {
    for (const p of engine.players) {
      if (p.alive && p.team === 'CT' && !p.disconnected) p.score += 180;
    }
    engine.infectWinner = 'CT';
    engine.phase = 'FINISHED';
  }
}

module.exports = { setupInfectMatch, applyInfectLoadout, handleInfectKill, stepInfect };
