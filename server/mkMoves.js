'use strict';

const Shared = require('../shared/constants');
const { MK_CONST, clamp } = Shared;

const MOVE_SPEC = {
  l1: { dmg: 7, dur: 0.22, reach: 106, kx: 135, ky: -70, stun: 0.24, label: 'ДЖЕБ!' },
  l2: { dmg: 8, dur: 0.23, reach: 112, kx: 155, ky: -90, stun: 0.28, label: 'ХУК!' },
  l3_spin: { dmg: 12, dur: 0.30, reach: 122, kx: 320, ky: -230, stun: 0.38, label: 'ВЕРТУШКА!' },
  l_upper: { dmg: 15, dur: 0.34, reach: 118, kx: 185, ky: -535, stun: 0.56, label: 'АППЕРКОТ!' },
  heavy: { dmg: 14, dur: 0.34, reach: 124, kx: 330, ky: -290, stun: 0.38, label: 'УДАР!' },
  sweep: { dmg: 11, dur: 0.32, reach: 128, kx: 165, ky: -210, stun: 0.44, down: 0.38, label: 'ПОДСЕЧКА!' },
  air_atk: { dmg: 11, dur: 0.28, reach: 114, kx: 225, ky: -195, stun: 0.34, label: 'ВОЗДУХ!' },
  slide: { dmg: 13, dur: 0.34, reach: 118, kx: 300, ky: -240, stun: 0.36, label: 'ПОДКАТ!' },
  rush: { dmg: 15, dur: 0.36, reach: 120, kx: 345, ky: -270, stun: 0.40, label: 'ТАРАН!' },
  air_kick: { dmg: 13, dur: 0.34, reach: 122, kx: 300, ky: -280, stun: 0.38, label: 'ВИХРЬ!' },
  teleport: { dmg: 13, dur: 0.30, reach: 122, kx: 280, ky: -240, stun: 0.36, label: 'ТЕЛЕПОРТ!' }
};

function canChainCancel(f) {
  return f.atkT > 0 && f.hitConfirmed && !f.chained && ['l1', 'l2'].includes(f.atkKind);
}

function handleFighterAttacks(eng, f, fo, triggerSkill) {
  const canFresh = f.atkT <= 0 && !f.input.block;
  if (canFresh && f.input.grab && f.grabCd <= 0 && f.y >= MK_CONST.FLOOR_Y - 12) {
    f.grabCd = 0.9; f.hitConfirmed = false; f.chained = false;
    const inGrab = Math.abs(fo.x - f.x) <= 92 && Math.abs(fo.y - f.y) <= 58 && fo.knockdownT <= 0 && fo.grabbedT <= 0;
    if (inGrab && (fo.input.grab || fo.atkKind === 'grab_try')) {
      f.atkKind = 'grab_try'; f.atkT = 0.2; f.vx = -f.dir * 260;
      fo.atkKind = 'grab_try'; fo.atkT = 0.2; fo.vx = -fo.dir * 260;
      eng.fx.push({ kind: 'spark', x: (f.x + fo.x) * 0.5, y: f.y - 68, col: '#38bdf8', ttl: 0.3 });
      eng.fx.push({ kind: 'text', x: (f.x + fo.x) * 0.5, y: f.y - 120, text: 'СРЫВ ЗАХВАТА!', col: '#0284c7', ttl: 0.85 });
      eng.events.push({ type: 'hit_block', x: f.x, y: f.y - 65 });
      return;
    }
    if (inGrab) {
      f.atkKind = 'grab_throw'; f.atkT = 0.48; f.hitDone = false;
      fo.grabbedT = 0.50; fo.hitstunT = 0.56; fo.input.block = false; fo.parryT = 0; fo.atkT = 0;
      eng.fx.push({ kind: 'text', x: (f.x + fo.x) * 0.5, y: f.y - 118, text: 'ЗАХВАТ!', col: '#f59e0b', ttl: 0.6 });
      eng.events.push({ type: 'shove', playerId: f.id, targetId: fo.id, x: f.x, y: f.y - 60 });
      return;
    }
    f.atkKind = 'grab_try'; f.atkT = 0.26; f.hitDone = true;
    eng.events.push({ type: 'whiff' });
    return;
  }

  if (canChainCancel(f)) {
    if (f.input.sp1 && f.sp1Cd <= 0) { f.chained = true; triggerSkill(f, fo, 1); return; }
    if (f.input.sp2 && f.sp2Cd <= 0) { f.chained = true; triggerSkill(f, fo, 2); return; }
    if (f.input.heavy) {
      f.chained = true; f.atkKind = 'l_upper'; f.atkT = 0.34; f.hitDone = false; f.hitConfirmed = false;
      eng.fx.push({ kind: 'slash', x: f.x + f.dir * 32, y: f.y - 76, dir: f.dir, col: '#f97316', heavy: true, ttl: 0.26 });
      return;
    }
    if (f.input.light) {
      f.chained = true;
      const next = f.atkKind === 'l1' ? 'l2' : 'l3_spin';
      f.comboStep = next === 'l2' ? 1 : 2;
      f.atkKind = next; f.atkT = MOVE_SPEC[next].dur; f.hitDone = false; f.hitConfirmed = false;
      eng.fx.push({ kind: 'slash', x: f.x + f.dir * 34, y: f.y - 64, dir: f.dir, col: next === 'l3_spin' ? '#f97316' : '#fde047', heavy: next === 'l3_spin', ttl: 0.2 });
      return;
    }
  }

  if (!canFresh) return;
  if (f.input.sp1 && f.sp1Cd <= 0) { f.chained = false; f.hitConfirmed = false; triggerSkill(f, fo, 1); return; }
  if (f.input.sp2 && f.sp2Cd <= 0) { f.chained = false; f.hitConfirmed = false; triggerSkill(f, fo, 2); return; }

  const inAir = f.y < MK_CONST.FLOOR_Y - 12;
  if (inAir && (f.input.light || f.input.heavy)) {
    f.atkKind = 'air_atk'; f.atkT = 0.28; f.hitDone = false; f.hitConfirmed = false; f.chained = false;
    eng.fx.push({ kind: 'slash', x: f.x + f.dir * 26, y: f.y - 45, dir: f.dir, col: '#38bdf8', ttl: 0.2 });
    return;
  }
  if (f.input.heavy) {
    const k = f.input.crouch ? 'sweep' : 'heavy';
    f.atkKind = k; f.atkT = MOVE_SPEC[k].dur; f.hitDone = false; f.hitConfirmed = false; f.chained = false;
    eng.fx.push({ kind: 'slash', x: f.x + f.dir * 36, y: f.y - (k === 'sweep' ? 24 : 68), dir: f.dir, col: '#f97316', heavy: true, ttl: 0.24 });
  } else if (f.input.light) {
    f.comboStep = 0; f.atkKind = 'l1'; f.atkT = MOVE_SPEC.l1.dur; f.hitDone = false; f.hitConfirmed = false; f.chained = false;
    eng.fx.push({ kind: 'slash', x: f.x + f.dir * 30, y: f.y - 62, dir: f.dir, col: '#fde047', ttl: 0.16 });
  }
}

function stepFighterAtkHitbox(eng, f, fo, dealDamage) {
  if (f.atkKind === 'grab_throw' && f.atkT > 0) {
    const tEl = 0.48 - f.atkT;
    if (tEl < 0.22) {
      fo.x = clamp(f.x + f.dir * 42, MK_CONST.LEFT_X, MK_CONST.RIGHT_X);
      fo.y = MK_CONST.FLOOR_Y - (tEl / 0.22) * 32;
    } else {
      const p = clamp((tEl - 0.22) / 0.24, 0, 1);
      fo.x = clamp(f.x + f.dir * (42 - p * 145), MK_CONST.LEFT_X, MK_CONST.RIGHT_X);
      fo.y = MK_CONST.FLOOR_Y - Math.sin(p * Math.PI) * 110;
    }
    if (!f.hitDone && f.atkT <= 0.10) {
      f.hitDone = true;
      f.dir = fo.x >= f.x ? 1 : -1;
      fo.grabbedT = 0; fo.knockdownT = 0.45;
      dealDamage(f, fo, 17, -f.dir * 240, -240, 0.48, 0, 'БРОСОК! -17!');
      eng.fx.push({ kind: 'wave', x: fo.x, y: MK_CONST.FLOOR_Y - 10, r: 95, col: '#f59e0b', ttl: 0.35 });
    }
    return;
  }

  const spec = MOVE_SPEC[f.atkKind];
  if (!spec || f.atkT <= 0 || f.hitDone || f.atkT > 0.24) return;
  const inFront = (fo.x - f.x) * f.dir >= -28;
  if (!inFront || Math.abs(fo.x - f.x) > spec.reach || Math.abs(fo.y - f.y) > 90) return;

  f.hitDone = true;
  const wasJuggled = fo.hitstunT > 0 || fo.y < MK_CONST.FLOOR_Y - 12;
  const scale = Math.max(0.55, 1 - (wasJuggled ? f.comboHits * 0.08 : 0));
  const scaledDmg = Math.max(3, Math.round(spec.dmg * scale));
  const landed = dealDamage(f, fo, scaledDmg, f.dir * spec.kx, spec.ky, spec.stun, 0, spec.label);
  if (landed) {
    f.hitConfirmed = true;
    f.comboHits = wasJuggled ? f.comboHits + 1 : 1;
    f.comboShowT = 1.65;
    if (spec.down) fo.knockdownT = Math.max(fo.knockdownT, spec.down);
  }
}

module.exports = { handleFighterAttacks, stepFighterAtkHitbox };
