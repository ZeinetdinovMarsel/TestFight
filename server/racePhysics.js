'use strict';

const Shared = require('../shared/constants');
const { nearestTrackInfo, clamp } = Shared;
const { rollItemForRank, hitRacer } = require('./raceItemsAndSkills');

function computeBotInput(eng, r) {
  const samples = eng.track.samples;
  const info = nearestTrackInfo(samples, r.x, r.y);
  const look = samples[(info.idx + 6) % samples.length];
  let tx = look.x, ty = look.y;
  const coin = eng.track.coins.find(c => c.respawn <= 0 && Math.hypot(c.x - r.x, c.y - r.y) < 130);
  const box = eng.track.itemBoxes.find(b => b.respawn <= 0 && Math.hypot(b.x - r.x, b.y - r.y) < 160);
  if (box && !r.item) { tx = look.x * 0.4 + box.x * 0.6; ty = look.y * 0.4 + box.y * 0.6; }
  else if (coin && r.coins < 10) { tx = look.x * 0.55 + coin.x * 0.45; ty = look.y * 0.55 + coin.y * 0.45; }

  const wantA = Math.atan2(ty - r.y, tx - r.x);
  const diff = Math.atan2(Math.sin(wantA - r.angle), Math.cos(wantA - r.angle));
  const steer = clamp(diff * 2.0, -1, 1);
  const sharp = Math.abs(diff) > 0.48;
  const wantRelease = r.driftDir !== 0 && !sharp && r.driftCharge >= 0.68;
  return {
    throttle: 1, steer,
    drift: !wantRelease && (sharp || (r.driftDir !== 0 && r.driftCharge < 0.72)) && r.speed > 110,
    nitro: !sharp && r.nitro > 45,
    useItem: Boolean(r.item && (r.item !== 'trap' || Math.random() < 0.04) && Math.random() < 0.08),
    useSkill: r.skillCd <= 0 && Math.random() < 0.03
  };
}

function stepRacerPhysics(eng, r, inp, dt) {
  r.boostTimer = Math.max(0, r.boostTimer - dt);
  r.slowTimer = Math.max(0, r.slowTimer - dt);
  r.spinTimer = Math.max(0, r.spinTimer - dt);
  r.shieldTimer = Math.max(0, r.shieldTimer - dt);
  r.ramTimer = Math.max(0, r.ramTimer - dt);
  r.airTimer = Math.max(0, r.airTimer - dt);
  r.hopTimer = Math.max(0, r.hopTimer - dt);
  r.offroadImmuneTimer = Math.max(0, r.offroadImmuneTimer - dt);
  r.portalCd = Math.max(0, (r.portalCd || 0) - dt);
  r.skillCd = Math.max(0, r.skillCd - dt);

  const k = r.kart;
  const throttle = r.spinTimer > 0 ? 0 : (inp.throttle || 0);
  const steer = r.spinTimer > 0 ? 0 : (inp.steer || 0);
  r.steerVisual = (r.steerVisual || 0) + (steer - (r.steerVisual || 0)) * Math.min(1, dt * 14);

  let drafting = false;
  for (const o of eng.racers) {
    if (o.id === r.id || o.finished) continue;
    const dx = o.x - r.x, dy = o.y - r.y, d = Math.hypot(dx, dy);
    if (d > 28 && d < 180) {
      const dot = (dx * Math.cos(r.angle) + dy * Math.sin(r.angle)) / d;
      if (dot > 0.86 && o.speed > 140) { drafting = true; break; }
    }
  }
  r.slipTimer = drafting ? r.slipTimer + dt : Math.max(0, r.slipTimer - dt * 2);
  r.slipstream = r.slipTimer >= 0.65;

  const totalSpd = Math.hypot(r.vx, r.vy);
  if (inp.drift && r.airTimer <= 0 && r.spinTimer <= 0 && totalSpd > 75 && (r.driftDir !== 0 || Math.abs(steer) > 0.15)) {
    if (r.driftDir === 0) { r.driftDir = steer >= 0 ? 1 : -1; r.hopTimer = 0.14; r.driftCharge = 0; }
    r.driftCharge += dt * (r.driftDir * steer >= 0 ? 1.2 : 0.72);
    r.driftLevel = r.driftCharge >= 2.1 ? 3 : r.driftCharge >= 1.3 ? 2 : r.driftCharge >= 0.55 ? 1 : 0;
    const dRate = k.driftRate || 1.6;
    r.angle += (r.driftDir * dRate * 0.58 + steer * dRate * 0.56) * dt;
    r.nitro = clamp(r.nitro + 12 * dt, 0, 100);
  } else {
    if (r.driftDir !== 0 && r.driftLevel > 0) {
      const durs = [0, 1.0, 1.6, 2.2];
      const bonus = [0, 12, 22, 34];
      r.boostTimer = Math.max(r.boostTimer, durs[r.driftLevel] * k.driftBoost);
      r.nitro = clamp(r.nitro + bonus[r.driftLevel], 0, 100);
      r.vx += Math.cos(r.angle) * (45 + r.driftLevel * 22);
      r.vy += Math.sin(r.angle) * (45 + r.driftLevel * 22);
      eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 22, color: r.driftLevel >= 3 ? '#9333ea' : '#0284c7', text: r.driftLevel === 3 ? ' УЛЬТРА!' : r.driftLevel === 2 ? ' СУПЕР!' : ' ТУРБО!', t: 0.55, maxT: 0.55 });
      eng.events.push({ kind: 'dash', playerId: r.id, x: r.x, y: r.y });
    }
    r.driftDir = 0; r.driftCharge = 0; r.driftLevel = 0;
    const steerFactor = clamp(totalSpd / 95, 0.35, 1);
    r.angle += steer * k.turnRate * steerFactor * (r.speed < -15 ? -1 : 1) * dt;
  }

  r.nitroActive = Boolean(inp.nitro && r.nitro > (r.nitroActive ? 0.5 : 8) && r.spinTimer <= 0);
  if (r.nitroActive) r.nitro = Math.max(0, r.nitro - 25 * dt);
  else r.nitro = clamp(r.nitro + (r.slipstream ? 16 : 6.5) * dt, 0, 100);

  const fx = Math.cos(r.angle), fy = Math.sin(r.angle);
  const rx = -fy, ry = fx;
  let fwdSpd = r.vx * fx + r.vy * fy;
  let latSpd = r.vx * rx + r.vy * ry;

  const info = nearestTrackInfo(eng.track.samples, r.x, r.y);
  r.offroad = info.dist > eng.track.roadHalfWidth && r.airTimer <= 0 && r.offroadImmuneTimer <= 0 && r.boostTimer <= 0;

  let maxSpd = k.maxSpeed * (1 + Math.min(10, r.coins || 0) * 0.02) * (r.surfaceMul || 1);
  if (r.offroad) maxSpd *= k.offroadGrip;
  if (r.slowTimer > 0) maxSpd *= 0.65;
  if (r.slipstream) maxSpd *= 1.18;
  if (r.nitroActive) maxSpd *= 1.32;
  if (r.boostTimer > 0) maxSpd *= 1.38;

  const acc = throttle > 0 ? k.accel * (r.nitroActive || r.boostTimer > 0 ? 1.55 : 1) : throttle < 0 ? k.accel * 0.95 : 0;
  if (throttle !== 0) fwdSpd += throttle * acc * dt;
  else fwdSpd *= Math.exp(-2.2 * dt);

  if (fwdSpd > maxSpd) fwdSpd += (maxSpd - fwdSpd) * Math.min(1, dt * 5.5);
  if (fwdSpd < -maxSpd * 0.42) fwdSpd = -maxSpd * 0.42;

  const iceMul = eng.trackEvent ? (eng.trackEvent.iceGripMul || 1) : 1;
  const lateralGrip = (r.driftDir !== 0 ? 3.2 : 9.2) * iceMul;
  latSpd *= Math.exp(-lateralGrip * dt);

  r.vx = fx * fwdSpd + rx * latSpd + (r.windVx || 0);
  r.vy = fy * fwdSpd + ry * latSpd + (r.windVy || 0);
  r.speed = fwdSpd;
  r.x += r.vx * dt;
  r.y += r.vy * dt;

  const after = clampRacerToTrack(eng.track, r, dt);
  stepTrackInteractions(eng, r, after);
}

function clampRacerToTrack(track, r, dt = 0.033) {
  const after = nearestTrackInfo(track.samples, r.x, r.y);
  const maxOffset = track.roadHalfWidth + 36;
  if (after.dist > maxOffset) {
    const dx = r.x - after.sample.x, dy = r.y - after.sample.y;
    const nx = dx / after.dist, ny = dy / after.dist;
    const lim = maxOffset - 0.05;
    r.x = after.sample.x + nx * lim;
    r.y = after.sample.y + ny * lim;
    const outVel = r.vx * nx + r.vy * ny;
    if (outVel > 0) { r.vx -= outVel * nx * 1.15; r.vy -= outVel * ny * 1.15; r.vx *= 0.94; r.vy *= 0.94; }
    const tangDiff = Math.atan2(Math.sin(after.sample.angle - r.angle), Math.cos(after.sample.angle - r.angle));
    if (Math.abs(tangDiff) < 1.35) r.angle += tangDiff * Math.min(1, dt * 5.5);
  }
  return after;
}

function stepTrackInteractions(eng, r, after) {
  if (r.airTimer <= 0) {
    for (const coin of eng.track.coins) {
      if (coin.respawn <= 0 && Math.hypot(r.x - coin.x, r.y - coin.y) <= coin.r + 16) {
        coin.respawn = 11.0;
        r.coins = Math.min(10, (r.coins || 0) + 1);
        r.nitro = clamp(r.nitro + 10, 0, 100);
        eng.events.push({ kind: 'pickup', playerId: r.id, x: coin.x, y: coin.y });
      }
    }
    for (const box of eng.track.itemBoxes) {
      if (box.respawn <= 0 && Math.hypot(r.x - box.x, r.y - box.y) <= box.r + 16) {
        box.respawn = 4.5;
        r.nitro = clamp(r.nitro + 14, 0, 100);
        if (!r.item) r.item = rollItemForRank(r.place, eng.racers.length);
        eng.events.push({ kind: 'pickup', playerId: r.id, x: box.x, y: box.y });
      }
    }
    for (const pad of eng.track.boostPads) {
      if (Math.hypot(r.x - pad.x, r.y - pad.y) <= pad.r + 15 && r.boostTimer < 1.1) {
        r.boostTimer = 1.45;
        r.nitro = clamp(r.nitro + 16, 0, 100);
        eng.events.push({ kind: 'dash', playerId: r.id, x: r.x, y: r.y });
      }
    }
    for (const ramp of eng.track.jumpRamps) {
      if (Math.hypot(r.x - ramp.x, r.y - ramp.y) <= ramp.r + 14) {
        r.airTimer = 0.68; r.boostTimer = Math.max(r.boostTimer, 1.3); r.nitro = clamp(r.nitro + 18, 0, 100);
        eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 24, color: '#0284c7', text: ' ТРЮК!', t: 0.65, maxT: 0.65 });
        eng.events.push({ kind: 'spring', playerId: r.id, x: r.x, y: r.y });
      }
    }
    for (const bmp of eng.track.bumpers || []) {
      const dx = r.x - bmp.x, dy = r.y - bmp.y, d = Math.hypot(dx, dy) || 1;
      if (d <= bmp.r + 16) {
        const nx = dx / d, ny = dy / d;
        r.x = bmp.x + nx * (bmp.r + 17); r.y = bmp.y + ny * (bmp.r + 17);
        const bumpMul = (r.kart && r.kart.hitRes) || 1;
        r.vx = (nx * 210 + Math.cos(r.angle) * 60) * bumpMul;
        r.vy = (ny * 210 + Math.sin(r.angle) * 60) * bumpMul;
        eng.effects.push({ id: eng.nextId++, kind: 'ring', x: bmp.x, y: bmp.y, radius: 34, color: '#ef4444', t: 0.25, maxT: 0.25 });
        eng.events.push({ kind: 'spring', playerId: r.id, x: bmp.x, y: bmp.y });
      }
    }
    for (const sp of eng.track.spinners || []) {
      if (r.spinTimer > 0 || r.shieldTimer > 0) continue;
      for (let k = 0; k < 2; k++) {
        const a = sp.angle + k * Math.PI;
        const bx = sp.x + Math.cos(a) * (sp.arm * 0.55), by = sp.y + Math.sin(a) * (sp.arm * 0.55);
        if (Math.hypot(r.x - bx, r.y - by) <= 24) {
          hitRacer(eng, r, 0.55, ' ТОЧИЛКА!');
          break;
        }
      }
    }
    const pt = eng.track.portal;
    if (pt && r.portalCd <= 0 && Math.hypot(r.x - pt.inX, r.y - pt.inY) <= pt.r + 16) {
      r.portalCd = 7.0;
      r.x = pt.outX; r.y = pt.outY; r.angle = pt.outAngle;
      r.vx = Math.cos(pt.outAngle) * Math.max(240, r.speed);
      r.vy = Math.sin(pt.outAngle) * Math.max(240, r.speed);
      r.boostTimer = Math.max(r.boostTimer, 1.15);
      r.sector = pt.exitSec;
      r.hasStarted = true;
      for (let s = 2; s <= pt.exitSec; s += 2) r.cpMask = (r.cpMask || 0) | (1 << ((s / 2) - 1));
      eng.effects.push({ id: eng.nextId++, kind: 'ring', x: pt.outX, y: pt.outY, radius: 44, color: '#8b5cf6', t: 0.4, maxT: 0.4 });
      eng.effects.push({ id: eng.nextId++, kind: 'text', x: pt.outX, y: pt.outY - 26, color: '#7c3aed', text: ' СРЕЗКА!', t: 0.75, maxT: 0.75 });
      eng.events.push({ kind: 'blink', playerId: r.id, x: pt.outX, y: pt.outY });
    }
    for (const ink of eng.track.inkPatches) {
      if (r.boostTimer <= 0 && r.offroadImmuneTimer <= 0 && Math.hypot(r.x - ink.x, r.y - ink.y) <= ink.r + 10) {
        r.slowTimer = Math.max(r.slowTimer, 0.45);
      }
    }
  }

  r.maxIdx = after.idx;
  const sec = Math.floor((after.idx / eng.track.samples.length) * 8) % 8;
  const stepDiff = (sec - r.sector + 8) % 8;
  if (stepDiff > 0 && stepDiff <= 2) {
    if (sec === 2) r.cpMask = (r.cpMask || 0) | 1;
    else if (sec === 4) r.cpMask = (r.cpMask || 0) | 2;
    else if (sec === 6) r.cpMask = (r.cpMask || 0) | 4;
    if (r.sector >= 6 && sec <= 1) {
      if (!r.hasStarted) {
        r.hasStarted = true;
        r.cpMask = 0;
      } else if ((r.cpMask & 7) === 7) {
        r.cpMask = 0;
        r.lap++;
        if (r.lap > eng.lapsTotal) {
          r.finished = true;
          r.finishOrder = ++eng.finishCounter;
          r.finishTime = eng.elapsed;
          if (eng.finishCountdown === null && eng.racers.filter(x => !x.finished).length > 1) eng.finishCountdown = 20;
          eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 28, color: '#16a34a', text: ` ФИНИШ #${r.finishOrder}!`, t: 1.4, maxT: 1.4 });
        } else {
          eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 26, color: '#2563eb', text: ` КРУГ ${r.lap}/${eng.lapsTotal}`, t: 1.0, maxT: 1.0 });
        }
      }
    }
    r.sector = sec;
  }
  r.progress = r.finished
    ? 1e6 - r.finishOrder * 100
    : (!r.hasStarted ? -120 + (after.idx / eng.track.samples.length) * 80 : (r.lap - 1) * 1000 + r.sector * 100 + (after.idx / eng.track.samples.length) * 80);
}

module.exports = { computeBotInput, stepRacerPhysics, clampRacerToTrack };
