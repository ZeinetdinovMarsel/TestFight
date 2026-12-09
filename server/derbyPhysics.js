'use strict';

const Shared = require('../shared/constants');
const { DERBY_CFG, DERBY_TOKENS, shuffleArray, clamp } = Shared;

function randInt(n) { return Math.floor(Math.random() * n); }

function setBubble(r, text, ttl = 1.2) {
  r.bubble = text;
  r.bubbleT = ttl;
}

function triggerBoxOnRacer(eng, box, r, isIceMod) {
  box.opened = true;
  const tDef = DERBY_TOKENS[box.tokenId] || DERBY_TOKENS.kinder;
  const author = eng.players.find(p => p.id === box.ownerId);
  const tag = author ? `${author.name} → ` : '';

  if (box.tokenId === 'pepper') {
    r.boostT = 1.0; r.boostAmt = 135;
    setBubble(r, `${tag}🌶️ ОГОНЬ!`);
  } else if (box.tokenId === 'skate') {
    r.immuneSleep = true;
    r.boostT = 0.8; r.boostAmt = isIceMod ? 130 : 85;
    setBubble(r, `${tag}🛹 ВЖИХ!`);
  } else if (box.tokenId === 'banana') {
    if (r.immuneSleep) { setBubble(r, '🛹 ПЕРЕПРЫГНУЛ!'); }
    else {
      r.x = Math.max(20, r.x - (isIceMod ? 125 : 85));
      setBubble(r, `${tag}🍌 УПС!`);
      eng.events.push({ type: 'banana_slip', lane: r.idx });
    }
  } else if (box.tokenId === 'sleep') {
    if (r.immuneSleep) { setBubble(r, '🛹 НЕ СПЛЮ!'); }
    else { r.sleepT = 1.1; setBubble(r, `${tag}💤 ХРР...`); }
  } else if (box.tokenId === 'swap1') {
    const alive = eng.racers.filter(x => !x.finished && x.idx !== r.idx).sort((a, b) => b.x - a.x);
    const target = alive[0];
    if (target) {
      const tx = target.x; target.x = r.x; r.x = tx;
      setBubble(r, `${tag}🧲 СВАП!`);
      setBubble(target, '🧲 СТОП!');
    }
    if (author) author.tokenBonus += 1;
  } else {
    if (Math.random() < 0.6) { r.boostT = 0.9; r.boostAmt = 155; setBubble(r, `${tag}🎁 МЕГА-ЧИХ!`); }
    else { r.sleepT = 0.95; setBubble(r, `${tag}🎁 ПАУТИНА!`); }
    if (author) author.tokenBonus += 1;
  }

  eng.popups.push({ lane: r.idx, x: r.x, text: `${tDef.icon} ${tDef.name}`, ttl: 1.5 });
}

function stepDerbyRacers(eng, dt, isIceMod, isUfoMod) {
  const order = shuffleArray([0, 1, 2, 3, 4]);
  const rankMap = new Map([...eng.racers].sort((a, b) => b.x - a.x).map((r, i) => [r.idx, i]));

  for (const rIdx of order) {
    const r = eng.racers[rIdx];
    if (r.finished) continue;

    if (r.bubbleT > 0) r.bubbleT = Math.max(0, r.bubbleT - dt);
    if (r.sleepT > 0) { r.sleepT = Math.max(0, r.sleepT - dt); continue; }

    let speed = (135 + (Math.random() * 56 - 24)) * r.speedMult;
    if (r.boostT > 0) { r.boostT = Math.max(0, r.boostT - dt); speed += r.boostAmt; }

    const prevX = r.x;
    r.x += speed * dt;
    r.rngCd -= dt;

    if (r.rngCd <= 0) {
      r.rngCd = 0.78 + Math.random() * 0.55;
      const rank = rankMap.get(r.idx) || 0;
      const pct = r.x / DERBY_CFG.TRACK_LEN;
      const pBoost = (rank >= 3 && pct > 0.35) ? 0.32 : 0.16;
      const pSleep = pBoost + ((rank === 0 && pct > 0.6 && pct < 0.94) ? 0.24 : 0.08);
      const pWind = pSleep + 0.08;
      const pUfo = pWind + (isUfoMod ? 0.14 : 0.05);
      const roll = Math.random();
      if (roll < pBoost) {
        r.boostT = 0.85; r.boostAmt = 140; setBubble(r, '🚀 ЧИХ!');
      } else if (roll < pSleep) {
        r.sleepT = 0.65; setBubble(r, '🍞 Хлебушек...');
      } else if (roll < pWind) {
        r.x = Math.max(15, r.x - 65); setBubble(r, '🌪️ ВЕТЕР!');
      } else if (roll < pUfo && pct < 0.90) {
        const other = eng.racers[randInt(5)];
        if (other && other.idx !== r.idx && !other.finished) {
          const tmp = r.x; r.x = other.x; other.x = tmp;
          setBubble(r, '🛸 НЛО!'); setBubble(other, '🛸 Э?!');
          eng.events.push({ type: 'ufo' });
        }
      }
    }

    for (const box of eng.boxes) {
      if (!box.opened && box.lane === r.idx && r.x >= box.atX) {
        triggerBoxOnRacer(eng, box, r, isIceMod);
      }
    }

    if (r.x >= DERBY_CFG.TRACK_LEN && !r.finished) {
      r.finished = true;
      const denom = Math.max(0.001, r.x - prevX);
      const frac = clamp((DERBY_CFG.TRACK_LEN - prevX) / denom, 0, 1);
      r.finishTime = eng.raceClock + frac * dt;
      r.x = DERBY_CFG.TRACK_LEN;
    }
  }
}

module.exports = { stepDerbyRacers };
