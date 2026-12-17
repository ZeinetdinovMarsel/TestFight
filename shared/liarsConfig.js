(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilLiarsConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LIARS_CFG = {
    MAX_HP: 3,
    HAND_SIZE: 5,
    CHAMBERS: 6,
    INTRO_SEC: 2.5,
    TURN_SEC: 17,
    REVEAL_SEC: 2.8,
    ROULETTE_SEC: 2.85
  };

  const LIARS_CARDS = {
    ace: { id: 'ace', name: 'ТУЗ', short: 'A', col: '#dc2626', isWild: false, isDevil: false },
    king: { id: 'king', name: 'КОРОЛЬ', short: 'K', col: '#d97706', isWild: false, isDevil: false },
    queen: { id: 'queen', name: 'ДАМА', short: 'Q', col: '#7c3aed', isWild: false, isDevil: false },
    joker: { id: 'joker', name: 'ДЖОКЕР', short: 'JOK', col: '#0284c7', isWild: true, isDevil: false },
    devil: { id: 'devil', name: 'ДЬЯВОЛ', short: 'DEV', col: '#991b1b', isWild: false, isDevil: true }
  };

  const LIARS_TABLE_TYPES = ['ace', 'king', 'queen'];

  function buildLiarsDeck(playerCount = 4) {
    const copies = Math.max(1, Math.ceil((playerCount * LIARS_CFG.HAND_SIZE) / 21));
    const deck = [];
    for (let c = 0; c < copies; c++) {
      for (let i = 0; i < 6; i++) deck.push('ace', 'king', 'queen');
      deck.push('joker', 'joker', 'devil');
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  function evaluateLiarsPlay(cards, tableCard) {
    if (!cards || !cards.length) return 'truth';
    if (cards.includes('devil')) return 'devil';
    const allMatch = cards.every(c => c === tableCard || c === 'joker');
    return allMatch ? 'truth' : 'lie';
  }

  return { LIARS_CFG, LIARS_CARDS, LIARS_TABLE_TYPES, buildLiarsDeck, evaluateLiarsPlay };
});
