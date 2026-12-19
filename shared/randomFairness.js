(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilRandomFairness = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function shuffleArray(arr) {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  function pickUniqueDrawPool(count) {
    const size = Math.max(12, count + 2);
    return shuffleArray(Array.from({ length: size }, (_, i) => i + 1)).slice(0, count);
  }

  function resolveLoserContenders(players, preferHumans = true) {
    if (!Array.isArray(players) || !players.length) return [];
    if (!preferHumans) return [...players];
    const humans = players.filter(p => !p.isBot && !p.disconnected);
    if (humans.length >= 2) return humans;
    const anyHumans = players.filter(p => !p.isBot);
    return anyHumans.length >= 2 ? anyHumans : [...players];
  }

  function sortRankedContenders(players, scoreFn, forcedLoserId = null) {
    const contenders = resolveLoserContenders(players, true);
    const cIds = new Set(contenders.map(p => p.id));
    return [...players].sort((a, b) => {
      const aIn = cIds.has(a.id), bIn = cIds.has(b.id);
      if (aIn !== bIn) return aIn ? -1 : 1; // Keep real contenders above disqualified bots
      if (forcedLoserId) {
        if (a.id === forcedLoserId && b.id !== forcedLoserId) return 1;
        if (b.id === forcedLoserId && a.id !== forcedLoserId) return -1;
      }
      return scoreFn(b) - scoreFn(a);
    });
  }

  function defaultScoreOf(r) {
    if (!r) return 0;
    if (Number.isFinite(r.stars)) return r.stars;
    if (Number.isFinite(r.score)) return r.score;
    if (Number.isFinite(r.wins)) return r.wins;
    if (Number.isFinite(r.pos)) return r.pos;
    if (Number.isFinite(r.hp)) return r.hp;
    return 0;
  }

  function pickFinalChampionAndLoser(players, ranked, tieLoserId, scoreFn = null) {
    const contenders = resolveLoserContenders(players, true);
    const cIds = new Set(contenders.map(p => p.id));
    const contenderRanked = ranked.filter(p => cIds.has(p.id));
    const loser = (tieLoserId && contenderRanked.find(p => p.id === tieLoserId))
      || contenderRanked[contenderRanked.length - 1]
      || ranked[ranked.length - 1]
      || null;
    const loserId = loser ? loser.id : null;
    const champPool = contenderRanked.length > 1
      ? contenderRanked.filter(p => p.id !== loserId)
      : contenderRanked;
    let champion = champPool[0] || contenderRanked[0] || ranked[0];
    if (champPool.length > 1 && scoreFn) {
      const topScore = scoreFn(champPool[0]);
      const tiedTop = champPool.filter(r => scoreFn(r) === topScore);
      if (tiedTop.length > 1) champion = tiedTop[Math.floor(Math.random() * tiedTop.length)];
    } else if (champPool.length > 1 && champPool[0]) {
      const topScore = defaultScoreOf(champPool[0]);
      const tiedTop = champPool.filter(r => defaultScoreOf(r) === topScore);
      if (tiedTop.length > 1 && (champPool[0].stars !== undefined || champPool[0].score !== undefined || champPool[0].pos !== undefined)) {
        champion = tiedTop[Math.floor(Math.random() * tiedTop.length)];
      }
    }
    return { champion, loser: loser || champion, contenderIds: cIds };
  }

  return { shuffleArray, pickUniqueDrawPool, resolveLoserContenders, sortRankedContenders, pickFinalChampionAndLoser };
});
