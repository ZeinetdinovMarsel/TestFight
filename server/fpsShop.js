'use strict';

const Shared = require('../shared/constants');
const { FPS_CONST, FPS_WEAPONS, FPS_SHOP_ITEMS } = Shared;
const { throwWeapon } = require('./fpsDrops');

const SHOP_BY_ID = Object.fromEntries((FPS_SHOP_ITEMS || []).map(x => [x.id, x]));

function canPlayerBuy(engine, p) {
  if (!engine || !p) return false;
  if (engine.isDm) return engine.phase === 'LIVE';
  if (!p.alive || engine.modeId !== 'fps') return false;
  if (engine.phase === 'PREP') return true;
  if (engine.phase !== 'LIVE') return false;
  if ((engine.liveSec || 0) > FPS_CONST.BUY_WINDOW_SEC) return false;
  return Math.hypot(p.x - (p.spawnX || p.x), p.y - (p.spawnY || p.y)) <= 290;
}

function buyItem(engine, p, itemId) {
  const item = SHOP_BY_ID[itemId];
  if (!item || !canPlayerBuy(engine, p)) return false;
  const free = engine.isDm;
  if (!free && (p.money || 0) < item.price) return false;

  if (item.kind === 'weapon') {
    const spec = FPS_WEAPONS[item.wIdx];
    if (!spec) return false;
    const oldInSlot = p.slots[spec.slot];
    if (oldInSlot === spec.idx) return false;
    if (!free) p.money -= item.price;
    if (oldInSlot !== null) {
      if (engine.modeId === 'fps') throwWeapon(engine, p, true, oldInSlot);
      else p.slots[spec.slot] = null;
    }
    p.slots[spec.slot] = spec.idx;
    if (engine.isDm) { if (spec.slot === 'primary') p.dmPrimary = spec.idx; else p.dmSecondary = spec.idx; }
    p.mags[spec.idx] = spec.mag;
    p.wIdx = spec.idx; p.lastClientWIdx = p.wIdx; p.sprayStep = 0; p.lastShotMs = 0;
    p.drawCd = FPS_CONST.DRAW_COOLDOWN_SEC;
    p.reloadLeft = 0; p.scoped = false;
    return true;
  }

  if (item.kind === 'armor') {
    if (p.armor >= item.amt) return false;
    const cost = free ? 0 : (p.armor > 0 ? Math.max(100, Math.round(item.price * ((item.amt - p.armor) / item.amt))) : item.price);
    if (!free && (p.money || 0) < cost) return false;
    if (!free) p.money -= cost;
    p.armor = Math.min(100, item.amt);
    return true;
  }

  if (item.kind === 'nade') {
    if (!p.nades || p.nades[item.nIdx] >= 2) return false;
    if (!free) p.money -= item.price;
    p.nades[item.nIdx]++;
    return true;
  }
  return false;
}

function awardRoundMoney(engine, winTeam) {
  if (engine.modeId !== 'fps') return;
  for (const p of engine.players) {
    if (p.disconnected) continue;
    const bonus = p.team === winTeam ? 1400 : 950;
    p.money = Math.min(FPS_CONST.MAX_MONEY, (p.money || 0) + bonus);
  }
}

module.exports = { canPlayerBuy, buyItem, awardRoundMoney };
