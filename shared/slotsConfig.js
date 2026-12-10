(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilSlotsConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SLOTS_CFG = {
    START_STARS: 12,
    TOTAL_ROUNDS: 5,
    SPIN1_SEC: 1.5,
    PICK_SEC: 4.2,
    SPIN2_SEC: 1.3,
    RESOLVE_SEC: 2.4,
    TIE_SEC: 2.3
  };

  const SLOT_SYMBOLS = {
    diamond: { id: 'diamond', icon: '', name: 'Алмаз', bg: '#bae6fd', desc: '+3 зв. (2x:+8 / 3x:+14)' },
    coin: { id: 'coin', icon: '', name: 'Монета', bg: '#fef08a', desc: '+1 зв. (2x:+4 / 3x:+8)' },
    shield: { id: 'shield', icon: '[Щит]', name: 'Щит', bg: '#bbf7d0', desc: 'Щит от атак +1 зв.' },
    grenade: { id: 'grenade', icon: '', name: 'Граната', bg: '#fed7aa', desc: 'Удар по врагам без щита' },
    vampire: { id: 'vampire', icon: '', name: 'Вампир', bg: '#e9d5ff', desc: 'Кража звёзд у #1 лидера' },
    bomb: { id: 'bomb', icon: '', name: 'Бомба', bg: '#fecaca', desc: 'Минус себе! (3x=Камикадзе!)' },
    seven: { id: 'seven', icon: '777', name: '777', bg: '#fde047', desc: 'Джекпот + Щит при паре/тройке!' }
  };

  const NORMAL_REEL_WEIGHTS = [
    ['diamond', 2], ['coin', 4], ['shield', 2], ['grenade', 2], ['vampire', 2], ['bomb', 3], ['seven', 1]
  ];
  const HARDCORE_REEL_WEIGHTS = [
    ['diamond', 2], ['coin', 1], ['shield', 1], ['grenade', 1], ['vampire', 1], ['bomb', 4], ['seven', 2]
  ];

  const SLOTS_ROUND_MODS = [
    { id: 'normal', name: 'Стандартная ставка', desc: 'Классические барабаны и центр-сюрприз!' },
    { id: 'blood_moon', name: 'Кровавая Луна', desc: ' Вампиры крадут на +1 зв. больше!' },
    { id: 'lucky_seven', name: 'Охота за 777', desc: 'Чаще 777 и выше накал на ре-ролле!' },
    { id: 'generous', name: 'Щедрое казино', desc: ' и  дают +1 зв. сверху!' },
    { id: 'all_in', name: '[x2] ВА-БАНК x2!', desc: 'Все эффекты удвоены, а у дна 2 ре-ролла!' }
  ];

  function rollWeightedSymbol(isHardcore, extraSeven) {
    const base = isHardcore ? HARDCORE_REEL_WEIGHTS : NORMAL_REEL_WEIGHTS;
    const list = extraSeven ? base.map(([id, w]) => [id, id === 'seven' ? w + 1 : w]) : base;
    const total = list.reduce((s, x) => s + x[1], 0);
    let r = Math.random() * total;
    for (const [id, w] of list) {
      r -= w;
      if (r <= 0) return id;
    }
    return list[0][0];
  }

  return { SLOTS_CFG, SLOT_SYMBOLS, SLOTS_ROUND_MODS, rollWeightedSymbol };
});
