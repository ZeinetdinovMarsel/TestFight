'use strict';

const Shared = require('../shared/constants');
const { sampleTrackPoint, clamp } = Shared;
const { hitRacer } = require('./raceItemsAndSkills');

function initTrackEvent(eng) {
  const tr = eng.track;
  const type = tr.eventType || 'crosswind';
  const ev = {
    type,
    badge: tr.eventBadge || '',
    banner: '',
    bannerT: 0,
    windAngle: 0.4,
    windPower: 0,
    iceGripMul: type === 'blizzard_ice' ? 0.84 : type === 'storm_rain' ? 0.89 : 1,
    tornadoes: [],
    strikes: [],
    nodes: [],
    timer: 2.2,
    waveTimer: 1.5
  };

  if (type === 'tornado') {
    [0.24, 0.72].forEach((sl, idx) => {
      const sp = sampleTrackPoint(tr.samples, sl);
      ev.tornadoes.push({ id: idx + 1, s: sl, dir: idx % 2 === 0 ? 1 : -1, speed: 0.036, sideOsc: idx * 1.8, x: sp.x, y: sp.y, r: 54 });
    });
  } else if (type === 'ufo_beams') {
    [0.2, 0.52, 0.78].forEach((sl, idx) => {
      const sp = sampleTrackPoint(tr.samples, sl);
      ev.nodes.push({ id: idx + 1, kind: idx === 1 ? 'ufo_shock' : 'ufo_boost', s: sl, speed: 0.028, side: idx % 2 === 0 ? -0.35 : 0.35, x: sp.x, y: sp.y, r: 42, cd: 0 });
    });
  } else if (type === 'cyber_wave') {
    [0.18, 0.42, 0.66, 0.88].forEach((sl, idx) => {
      const sp = sampleTrackPoint(tr.samples, sl);
      ev.nodes.push({ id: idx + 1, kind: idx === 2 ? 'emp_hazard' : 'overdrive', s: sl, sidePhase: idx * 1.4, x: sp.x, y: sp.y, r: 36, cd: 0 });
    });
  } else if (type === 'sugar_rush') {
    for (let i = 0; i < 6; i++) spawnTrackNode(eng, ev, 'candy', 0.14 + i * 0.14);
  }
  eng.trackEvent = ev;
}

function spawnTrackNode(eng, ev, kind, sliceFrac) {
  const tr = eng.track;
  const sp = sampleTrackPoint(tr.samples, sliceFrac);
  const off = (Math.random() - 0.5) * tr.roadHalfWidth * 1.1;
  ev.nodes.push({
    id: eng.nextId++, kind, x: Math.round(sp.x + sp.nx * off), y: Math.round(sp.y + sp.ny * off),
    r: kind === 'loot_coin' ? 18 : 24, ttl: kind === 'candy' ? 14 : 11, cd: 0
  });
}

function spawnStrikeAhead(eng, ev, kind) {
  const tr = eng.track;
  const live = eng.racers.filter(r => !r.finished);
  const anchor = live.length ? live[Math.floor(Math.random() * live.length)] : null;
  const baseS = anchor ? (anchor.maxIdx / Math.max(1, tr.samples.length)) : Math.random();
  const sl = baseS + 0.045 + Math.random() * 0.04;
  const sp = sampleTrackPoint(tr.samples, sl);
  const off = (Math.random() - 0.5) * tr.roadHalfWidth * 1.25;
  ev.strikes.push({
    id: eng.nextId++, kind,
    x: Math.round(sp.x + sp.nx * off), y: Math.round(sp.y + sp.ny * off),
    r: kind === 'meteor' ? 58 : 50, warnT: 1.65, maxWarn: 1.65, doneT: 0
  });
}

function setBanner(ev, text, dur = 2.6) {
  ev.banner = text;
  ev.bannerT = dur;
}

function stepTrackEvent(eng, dt) {
  const ev = eng.trackEvent;
  if (!ev) return;
  const tr = eng.track;
  ev.bannerT = Math.max(0, ev.bannerT - dt);
  if (ev.bannerT <= 0) ev.banner = '';

  for (const r of eng.racers) {
    r.windVx = 0; r.windVy = 0; r.surfaceMul = 1;
    r.eventHitCd = Math.max(0, (r.eventHitCd || 0) - dt);
  }

  // 1. Atmospheric wind / storm / blizzard waves (gentle tactical push + tailwind boost)
  if (ev.type === 'crosswind' || ev.type === 'storm_rain' || ev.type === 'blizzard_ice') {
    ev.waveTimer -= dt;
    if (ev.waveTimer <= 0) {
      ev.windPower = ev.windPower > 0.2 ? 0 : 1;
      ev.waveTimer = ev.windPower > 0 ? 3.2 : 5.4;
      if (ev.windPower > 0) {
        ev.windAngle += 1.3 + Math.random() * 1.4;
        setBanner(ev, ev.type === 'blizzard_ice' ? '❄️ ЛЁГКАЯ МЕТЕЛЬ!' : ev.type === 'storm_rain' ? '🌊 ПОРЫВ ШТОРМА!' : '💨 ПОПЫТНЫЙ ВЕТЕР!', 2.0);
        eng.events.push({ kind: 'gust', x: 0, y: 0 });
      }
    }
    const push = ev.windPower * (ev.type === 'blizzard_ice' ? 14 : 11);
    const wx = Math.cos(ev.windAngle) * push, wy = Math.sin(ev.windAngle) * push;
    for (const r of eng.racers) {
      if (r.finished) continue;
      if (ev.type === 'blizzard_ice' && !r.offroad) r.surfaceMul = 1.07;
      if (ev.windPower > 0) {
        r.windVx = wx; r.windVy = wy;
        const align = Math.cos(r.angle) * Math.cos(ev.windAngle) + Math.sin(r.angle) * Math.sin(ev.windAngle);
        if (align > 0.35) r.surfaceMul *= 1.1;
      }
    }
  }

  // 2. Moving tornadoes
  for (const tor of ev.tornadoes) {
    tor.s = (tor.s + tor.speed * tor.dir * dt + 1) % 1;
    tor.sideOsc += dt * 1.7;
    const sp = sampleTrackPoint(tr.samples, tor.s);
    const off = Math.sin(tor.sideOsc) * tr.roadHalfWidth * 0.65;
    tor.x = sp.x + sp.nx * off;
    tor.y = sp.y + sp.ny * off;
    for (const r of eng.racers) {
      if (r.finished || r.eventHitCd > 0) continue;
      const d = Math.hypot(r.x - tor.x, r.y - tor.y);
      if (d < tor.r + 18) {
        r.eventHitCd = 2.0;
        r.airTimer = Math.max(r.airTimer, 0.72);
        r.angle += 0.9 * tor.dir;
        r.nitro = clamp(r.nitro + 16, 0, 100);
        eng.events.push({ kind: 'gust', playerId: r.id, x: tor.x, y: tor.y });
        hitRacer(eng, r, 0.45, '🌪️ В СМЕРЧЕ!', null);
      }
    }
  }

  // 3. Telegraphed storm / volcano / pirate cannon strikes
  if (ev.type === 'thunderstorm' || ev.type === 'meteor_eruption' || ev.type === 'cannon_raid') {
    ev.timer -= dt;
    if (ev.timer <= 0) {
      ev.timer = ev.type === 'thunderstorm' ? 2.8 : 2.9;
      const sk = ev.type === 'thunderstorm' ? 'lightning' : ev.type === 'meteor_eruption' ? 'meteor' : 'cannon';
      spawnStrikeAhead(eng, ev, sk);
      if (Math.random() < 0.65) spawnStrikeAhead(eng, ev, sk);
      setBanner(ev, sk === 'lightning' ? '⚡ ГРОЗОВОЙ РАЗРЯД!' : sk === 'meteor' ? '🌋 ИЗВЕРЖЕНИЕ!' : '💣 ЗАЛП ГАЛЕОНА!', 1.8);
    }
    for (let i = ev.strikes.length - 1; i >= 0; i--) {
      const st = ev.strikes[i];
      if (st.warnT > 0) {
        st.warnT = Math.max(0, st.warnT - dt);
        if (st.warnT <= 0) {
          st.doneT = 0.65;
          eng.events.push({ kind: st.kind === 'lightning' ? 'thunder' : 'boom', x: st.x, y: st.y });
          for (const r of eng.racers) {
            if (r.finished || r.airTimer > 0) continue;
            const d = Math.hypot(r.x - st.x, r.y - st.y);
            if (d <= st.r) hitRacer(eng, r, 0.75, st.kind === 'lightning' ? '⚡ МОЛНИЯ!' : st.kind === 'meteor' ? '🌋 МЕТЕОР!' : '💣 ЯДРО!', null);
            else if (st.kind === 'lightning' && d <= st.r + 65) r.nitro = clamp(r.nitro + 12, 0, 100);
          }
          if (st.kind === 'cannon' && ev.nodes.length < 8) {
            ev.nodes.push({ id: eng.nextId++, kind: 'loot_coin', x: st.x + 26, y: st.y - 12, r: 22, ttl: 10, cd: 0 });
          }
        }
      } else {
        st.doneT -= dt;
        if (st.doneT <= 0) ev.strikes.splice(i, 1);
      }
    }
  }

  // 4. Sugar candy spawn loop
  if (ev.type === 'sugar_rush') {
    ev.timer -= dt;
    if (ev.timer <= 0) {
      ev.timer = 2.4;
      if (ev.nodes.length < 7) spawnTrackNode(eng, ev, 'candy', Math.random());
    }
  }

  // 5. Patrol & interactive event nodes (UFO, cyber waves, candies, loot coins)
  for (let i = ev.nodes.length - 1; i >= 0; i--) {
    const nd = ev.nodes[i];
    if (nd.ttl !== undefined) { nd.ttl -= dt; if (nd.ttl <= 0) { ev.nodes.splice(i, 1); continue; } }
    if (nd.cd > 0) nd.cd = Math.max(0, nd.cd - dt);
    if (nd.s !== undefined && nd.speed) {
      nd.s = (nd.s + nd.speed * dt) % 1;
      const sp = sampleTrackPoint(tr.samples, nd.s);
      const off = tr.roadHalfWidth * (nd.side !== undefined ? nd.side : Math.sin(eng.elapsed * 1.5 + (nd.sidePhase || 0)) * 0.55);
      nd.x = sp.x + sp.nx * off; nd.y = sp.y + sp.ny * off;
    } else if (nd.sidePhase !== undefined && nd.s !== undefined) {
      const sp = sampleTrackPoint(tr.samples, nd.s);
      const off = Math.sin(eng.elapsed * 1.6 + nd.sidePhase) * tr.roadHalfWidth * 0.62;
      nd.x = sp.x + sp.nx * off; nd.y = sp.y + sp.ny * off;
    }

    for (const r of eng.racers) {
      if (r.finished || Math.hypot(r.x - nd.x, r.y - nd.y) > nd.r + 16) continue;
      if (nd.kind === 'candy' || nd.kind === 'loot_coin') {
        r.coins = Math.min(10, (r.coins || 0) + 1);
        r.nitro = clamp(r.nitro + 18, 0, 100);
        r.boostTimer = Math.max(r.boostTimer, nd.kind === 'candy' ? 1.1 : 0.75);
        eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 22, color: '#db2777', text: nd.kind === 'candy' ? '🍬 БУСТ!' : '🪙 КЛАД!', t: 0.7, maxT: 0.7 });
        eng.events.push({ kind: 'pickup', playerId: r.id, x: nd.x, y: nd.y });
        ev.nodes.splice(i, 1);
        break;
      } else if (nd.cd <= 0 && r.eventHitCd <= 0) {
        if (nd.kind === 'ufo_boost' || nd.kind === 'overdrive') {
          r.eventHitCd = 1.1;
          r.nitro = clamp(r.nitro + 26, 0, 100);
          r.boostTimer = Math.max(r.boostTimer, 1.2);
          if (nd.kind === 'ufo_boost') {
            r.airTimer = Math.max(r.airTimer, 0.7);
            eng.events.push({ kind: 'ufo', playerId: r.id, x: nd.x, y: nd.y });
          } else {
            eng.events.push({ kind: 'dash', playerId: r.id, x: nd.x, y: nd.y });
          }
        } else if (nd.kind === 'ufo_shock' || nd.kind === 'emp_hazard') {
          r.eventHitCd = 1.6;
          hitRacer(eng, r, 0.6, nd.kind === 'ufo_shock' ? '🛸 ЛУЧ!' : '⚡ СБОЙ!', null);
        }
      }
    }
  }
}

function getClientTrackEvent(eng) {
  const ev = eng.trackEvent;
  if (!ev) return null;
  return {
    type: ev.type, badge: ev.badge, banner: ev.banner, windAngle: Number(ev.windAngle.toFixed(2)), windPower: ev.windPower,
    tornadoes: ev.tornadoes.map(t => ({ x: Math.round(t.x), y: Math.round(t.y), r: t.r })),
    strikes: ev.strikes.map(s => ({ kind: s.kind, x: s.x, y: s.y, r: s.r, warnT: Number(s.warnT.toFixed(2)), maxWarn: s.maxWarn, doneT: Number(s.doneT.toFixed(2)) })),
    nodes: ev.nodes.map(n => ({ kind: n.kind, x: Math.round(n.x), y: Math.round(n.y), r: n.r }))
  };
}

module.exports = { initTrackEvent, stepTrackEvent, getClientTrackEvent };
