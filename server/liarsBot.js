'use strict';

function pickLiarsBotMove(eng, cur) {
  const matching = [], wilds = [], junk = [];
  cur.hand.forEach((c, idx) => {
    if (c === eng.tableCard) matching.push(idx);
    else if (c === 'joker') wilds.push(idx);
    else if (c !== 'devil') junk.push(idx);
  });
  const devilIdx = cur.hand.indexOf('devil');

  if (eng.lastPlay) {
    const claim = eng.lastPlay.count;
    const mySame = matching.length + wilds.length;
    const suspectChance = claim >= 3 ? 0.62 : (mySame >= 3 ? 0.42 : (cur.hand.length === 0 ? 1 : 0.22));
    if (Math.random() < suspectChance || cur.hand.length === 0) return { action: 'call_liar' };
  }
  if (devilIdx >= 0 && Math.random() < 0.35) return { action: 'play', indices: [devilIdx] };

  const pool = [...matching, ...wilds];
  if (pool.length && Math.random() < 0.72) return { action: 'play', indices: pool.slice(0, Math.min(2, pool.length)) };
  if (junk.length) return { action: 'play', indices: junk.slice(0, 1 + (Math.random() < 0.35 ? 1 : 0)) };
  if (devilIdx >= 0) return { action: 'play', indices: [devilIdx] };
  return { action: 'play', indices: [0] };
}

module.exports = { pickLiarsBotMove };
