(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./raceTracks'));
  } else {
    root.PencilRaceConfig = factory(root.PencilRaceTracks);
  }
})(typeof self !== 'undefined' ? self : this, function (RACE_TRACKS) {
  'use strict';

  const RACE_KARTS = [
    {
      id: 'pencil_f1', name: 'Карандаш-F1', icon: '🏎️', badge: 'Скорость',
      maxSpeed: 282, accel: 265, turnRate: 2.25, driftRate: 1.55, driftBoost: 1.05, offroadGrip: 0.72,
      skillName: 'Графит-Форсаж', skillCd: 9.5, skillDesc: 'Рывок вперёд (+28 нитро) и расталкивает в упор.'
    },
    {
      id: 'eraser_drift', name: 'Скейт-Ластик', icon: '🧼', badge: 'Дрифт',
      maxSpeed: 266, accel: 285, turnRate: 2.55, driftRate: 1.75, driftBoost: 1.25, offroadGrip: 0.78,
      skillName: 'Стирающий Прыжок', skillCd: 10.0, skillDesc: 'Подпрыгивает, очищает кляксы и даёт щит на 3.5с!'
    },
    {
      id: 'pen_rocket', name: 'Ракета-Ручка', icon: '🚀', badge: 'Нитро',
      maxSpeed: 274, accel: 270, turnRate: 2.32, driftRate: 1.6, driftBoost: 1.14, offroadGrip: 0.74,
      skillName: 'Чернильный Форсаж', skillCd: 9.5, skillDesc: 'Супер-тяга 2.0с + оставляет скользкий след позади!'
    },
    {
      id: 'magnet_kart', name: 'Магнит-Карт', icon: '🧲', badge: 'Ударный',
      maxSpeed: 270, accel: 280, turnRate: 2.42, driftRate: 1.62, driftBoost: 1.1, offroadGrip: 0.76,
      skillName: 'ЭМИ-Разряд', skillCd: 10.5, skillDesc: 'Волна тормозит и крутит соперников рядом с вами!'
    },
    {
      id: 'sharpener_4x4', name: 'Джип-Точилка', icon: '🚜', badge: 'Вездеход',
      maxSpeed: 268, accel: 290, turnRate: 2.38, driftRate: 1.58, driftBoost: 1.06, offroadGrip: 0.96,
      skillName: 'Таранная Броня', skillCd: 10.0, skillDesc: 'Не тормозит на обочине + щит и таран на 3.0с!'
    },
    {
      id: 'tesla_scooter', name: 'Тесла-Скутер', icon: '⚡', badge: 'Реактив',
      maxSpeed: 272, accel: 300, turnRate: 2.5, driftRate: 1.7, driftBoost: 1.16, offroadGrip: 0.75,
      skillName: 'Шок Спереди', skillCd: 9.5, skillDesc: 'Бьёт молнией ближайшего гонщика впереди вас!'
    }
  ];

  const RACE_ITEMS = {
    rocket:    { id: 'rocket',    icon: '🚀', name: 'Ракета-Панцирь', desc: 'Летит вперёд по трассе и сбивает цель!' },
    shell:     { id: 'shell',     icon: '🟢', name: 'Рикошетный Шар', desc: 'Стреляет вперёд и отскакивает от бортов!' },
    trap:      { id: 'trap',      icon: '🍌', name: 'Банан-Клякса',   desc: 'Ставит ловушку прямо за вами на дороге!' },
    turbo:     { id: 'turbo',     icon: '🍄', name: 'Турбо-Гриб',     desc: 'Мощное ускорение по любому покрытию +40 нитро!' },
    shield:    { id: 'shield',    icon: '🛡️', name: 'Пузырь-Щит',     desc: 'Блокирует следующее попадание на 6 сек!' },
    lightning: { id: 'lightning', icon: '⚡', name: 'Молния Лидера',  desc: 'Замедляет всех гонщиков, кто едет впереди!' }
  };

  function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    return [
      0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
      0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
    ];
  }

  function sampleTrackPoint(samples, sFrac) {
    const len = samples.length;
    const norm = ((sFrac % 1) + 1) % 1;
    return samples[Math.floor(norm * len) % len];
  }

  function buildTrackGeometry(trackDef) {
    const pts = trackDef.controlPoints;
    const n = pts.length, sub = 7, raw = [];
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      for (let k = 0; k < sub; k++) raw.push(catmullRom(p0, p1, p2, p3, k / sub));
    }

    const totalPts = raw.length, samples = [];
    let cumLen = 0;
    for (let i = 0; i < totalPts; i++) {
      const cur = raw[i], next = raw[(i + 1) % totalPts];
      const dx = next[0] - cur[0], dy = next[1] - cur[1], segLen = Math.hypot(dx, dy) || 1;
      const tx = dx / segLen, ty = dy / segLen;
      samples.push({ i, x: cur[0], y: cur[1], tx, ty, nx: -ty, ny: tx, angle: Math.atan2(ty, tx), distStart: cumLen, s: i / totalPts });
      cumLen += segLen;
    }

    const itemBoxes = [];
    let eid = 1;
    (trackDef.boxSlices || []).forEach(sl => {
      const sp = sampleTrackPoint(samples, sl);
      [-56, 0, 56].forEach(off => itemBoxes.push({ id: eid++, x: Math.round(sp.x + sp.nx * off), y: Math.round(sp.y + sp.ny * off), r: 19, respawn: 0 }));
    });

    const boostPads = (trackDef.boostSlices || []).map((sl, idx) => {
      const sp = sampleTrackPoint(samples, sl);
      const off = idx % 2 === 0 ? -34 : 34;
      return { id: idx + 1, x: Math.round(sp.x + sp.nx * off), y: Math.round(sp.y + sp.ny * off), r: 28, angle: sp.angle };
    });

    const jumpRamps = (trackDef.rampSlices || []).map((sl, idx) => {
      const sp = sampleTrackPoint(samples, sl);
      return { id: idx + 1, x: Math.round(sp.x), y: Math.round(sp.y), r: 34, angle: sp.angle };
    });

    const coins = [];
    let cid = 1;
    (trackDef.coinArcs || []).forEach((sl, aIdx) => {
      for (let k = 0; k < 4; k++) {
        const sp = sampleTrackPoint(samples, sl + k * 0.012);
        const side = (aIdx % 2 === 0 ? 1 : -1) * 32;
        coins.push({ id: cid++, x: Math.round(sp.x + sp.nx * side), y: Math.round(sp.y + sp.ny * side), r: 14, respawn: 0 });
      }
    });

    const bumpers = (trackDef.bumpers || []).map((b, idx) => {
      const sp = sampleTrackPoint(samples, b.slice);
      const off = trackDef.roadHalfWidth * (b.side || 0);
      return { id: idx + 1, x: Math.round(sp.x + sp.nx * off), y: Math.round(sp.y + sp.ny * off), r: b.r || 22 };
    });

    const spinners = (trackDef.spinners || []).map((s, idx) => {
      const sp = sampleTrackPoint(samples, s.slice);
      const off = trackDef.roadHalfWidth * (s.side || 0);
      return { id: idx + 1, x: Math.round(sp.x + sp.nx * off), y: Math.round(sp.y + sp.ny * off), arm: s.arm || 66, angle: idx * 1.1, speed: s.speed || 2.2 };
    });

    let portal = null;
    if (trackDef.portalPair) {
      const pA = sampleTrackPoint(samples, trackDef.portalPair.entrySlice);
      const pB = sampleTrackPoint(samples, trackDef.portalPair.exitSlice);
      portal = {
        inX: Math.round(pA.x + pA.nx * 54), inY: Math.round(pA.y + pA.ny * 54),
        outX: Math.round(pB.x), outY: Math.round(pB.y), outAngle: pB.angle,
        exitSec: Math.floor(trackDef.portalPair.exitSlice * 8) % 8,
        r: 26
      };
    }

    const inkPatches = (trackDef.inkPatches || []).map((p, idx) => {
      const sp = sampleTrackPoint(samples, p.slice);
      const off = trackDef.roadHalfWidth * (p.side || 0);
      return { id: idx + 1, x: Math.round(sp.x + sp.nx * off), y: Math.round(sp.y + sp.ny * off), r: p.r || 34 };
    });

    const turnSigns = [];
    for (let i = 0; i < totalPts; i += 6) {
      const a = samples[i], b = samples[(i + 6) % totalPts];
      const dAng = ((b.angle - a.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      if (Math.abs(dAng) > 0.42) {
        const outerSide = dAng > 0 ? -1 : 1;
        turnSigns.push({ x: Math.round(b.x + b.nx * outerSide * (trackDef.roadHalfWidth + 46)), y: Math.round(b.y + b.ny * outerSide * (trackDef.roadHalfWidth + 46)), angle: b.angle });
      }
    }

    return {
      id: trackDef.id, name: trackDef.name, icon: trackDef.icon,
      eventType: trackDef.eventType, eventBadge: trackDef.eventBadge, eventDesc: trackDef.eventDesc,
      palette: trackDef.palette,
      w: trackDef.w, h: trackDef.h,
      roadHalfWidth: trackDef.roadHalfWidth, totalLength: cumLen,
      samples, itemBoxes, boostPads, jumpRamps, coins, bumpers, spinners, portal, inkPatches, turnSigns
    };
  }

  function nearestTrackInfo(samples, x, y) {
    let bestIdx = 0, bestD2 = Infinity;
    for (let i = 0; i < samples.length; i++) {
      const dx = x - samples[i].x, dy = y - samples[i].y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; bestIdx = i; }
    }
    return { idx: bestIdx, dist: Math.sqrt(bestD2), sample: samples[bestIdx] };
  }

  return { RACE_KARTS, RACE_ITEMS, RACE_TRACKS, sampleTrackPoint, buildTrackGeometry, nearestTrackInfo };
});
