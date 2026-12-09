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

  function pickFinalChampionAndLoser(players, ranked, tieLoserId) {
    const contenders = resolveLoserContenders(players, true);
    const cIds = new Set(contenders.map(p => p.id));
    const contenderRanked = ranked.filter(p => cIds.has(p.id));
    let champion = contenderRanked[0] || ranked[0];
    if (contenderRanked.length > 1) {
      const scoreOf = r => (r.stars !== undefined ? r.stars : (r.pos !== undefined ? r.pos : 0));
      const topScore = scoreOf(contenderRanked[0]);
      const tiedTop = contenderRanked.filter(r => scoreOf(r) === topScore && r.id !== tieLoserId);
      if (tiedTop.length > 1) champion = tiedTop[Math.floor(Math.random() * tiedTop.length)];
    }
    const loser = (tieLoserId && contenderRanked.find(p => p.id === tieLoserId))
      || contenderRanked[contenderRanked.length - 1]
      || ranked[ranked.length - 1]
      || champion;
    return { champion, loser, contenderIds: cIds };
  }

  return { shuffleArray, pickUniqueDrawPool, resolveLoserContenders, sortRankedContenders, pickFinalChampionAndLoser };
});
