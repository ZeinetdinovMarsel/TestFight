(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilPartyGameModes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  return [
    {
      id: 'mk_fight',
      icon: '',
      name: 'Турнир Файтинг 2D',
      tag: 'Верх + Нижн. сетка',
      desc: 'Мортал Комбат в карандашной штриховке! Выбор бойца, суперприёмы, парирование и турнирная сетка с нижней!',
      subTitleHtml: '2D Турнир Файтинг · Выбирай героя со скиллами и дерись до 2 побед — <b>первый вылетевший из нижней сетки заказывает!</b>',
      controlsHint: [
        '<b>A/D/W/S</b> — Бег, прыжок и подсечка · <b>[Пробел]</b> — Блок (0.18с — Парирование!)',
        '<b>Комбо: [J-J-J]</b> Вертушка · <b>[J->K]</b> Апперкот в воздух · <b>[S+K]</b> Подсечка',
        '<b>[G/F] Захват-Бросок</b> — Пробивает БЛОК и перебрасывает врага через себя!',
        '<b>[E] и [Q]</b> — Спецатаки с отменой из комбо · Double Elimination турнир!'
      ],
      defaultDuration: 90,
      defaultRounds: null,
      roundsRange: null,
      roundsLabel: 'Турнир:',
      lobbySelector: 'mkFighters',
      selectorTitle: 'Выбери бойца и его скиллы (6)',
      randomBtnText: 'Случайный боец',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: 'ТУРНИР МК 2D', goText: 'БОЙ!', tipHtml: 'Бей <b>[J/K]</b>, ставь блок <b>[Пробел]</b> и жги спецатаки <b>[E/Q]</b>!' }
    },
    {
      id: 'football',
      icon: '',
      name: 'Аниме-Футбол',
      tag: 'Скиллы + Стволы',
      desc: 'Rematch + Blue Lock + хаос! Ножи-перехваты, стан-револьверы, вратари и эго-удары!',
      subTitleHtml: '2.5D Аниме-Футбол · Забивай кручёными, отбирай ножом и сбивай снайперски — <b>проигравшие заказывают!</b>',
      controlsHint: [
        '<b>WASD / Стрелки</b> — Бег и магнитный дриблинг · <b>Мышь + ЛКМ</b> — Пас / Удар',
        '<b>[E] Нож-Отбор</b> — Рывок с клинком выбивает мяч у соперника',
        '<b>[Q / ПКМ] Револьвер</b> — Стан пулей по врагу в разбеге',
        '<b>[Пробел] Эго-Скилл</b> — Метеор-удар x1.65 / Призрачный рывок / Магнит мяча!'
      ],
      defaultDuration: 75,
      defaultRounds: null,
      roundsRange: null,
      roundsLabel: 'Матч:',
      lobbySelector: 'none',
      selectorTitle: 'Эго-скилл выдаётся на поле — 2 команды + вратари!',
      randomBtnText: 'Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'grid',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: 'АНИМЕ-ФУТБОЛ', goText: 'НА ПОЛЕ!', tipHtml: 'Бей <b>ЛКМ</b>, руби <b>[E]</b>, стреляй <b>[Q]</b>, жги эго <b>[Пробел]</b>!' }
    },
    {
      id: 'mind_luck',
      icon: '',
      name: 'Разум и Удача',
      tag: 'Логика + Лак',
      desc: 'Без реакции и кликера! Побеждай просчётом (Кейнс 0.8x, карты, грабёж) — или сорви джекпот слепой удачей!',
      subTitleHtml: 'Разум и Удача · Читай людей и считай карты — или тычь Слепой Сейф на удачу — <b>крайний заказывает!</b>',
      controlsHint: [
        '<b>0 механического скилла:</b> 6 раундов чистой теории игр и шансов (Финал x2!)',
        '<b>Умный путь:</b> Среднее × 0.8 без дублей, Союз vs 1 Вор, Подсчёт колоды [2..10]',
        '<b>Везучий путь:</b> Тайный джекпот +8, Слепой Сейф +13, Точная карта +13!',
        '<b>Анти-чит:</b> все ставки скрыты до секунды вскрытия карт!'
      ],
      defaultDuration: 75,
      defaultRounds: 6,
      roundsRange: null,
      roundsLabel: 'Раунды:',
      lobbySelector: 'none',
      selectorTitle: 'Одинаковые шансы — решает мозг или дикая удача!',
      randomBtnText: 'Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'custom',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: false },
      countdown: { emoji: 'РАЗУМ И УДАЧА', goText: 'ДУМАЙ!', tipHtml: 'Просчитай стол — или поставь на слепой джекпот!' }
    },
    {
      id: 'marble_race',
      icon: '',
      name: 'Шары Профита',
      tag: '0–100 + Скиллы',
      desc: 'Сначала всем падает число 0–100, затем случайный Профит! Сила скиллов и бонусы зависят от близости к Профиту — ~2 мин спуска!',
      subTitleHtml: '2D Тетрадный Marble Race · Числа 0–100 -> Правило Профита -> Спуск с развилками и скиллами — <b>последний заказывает!</b>',
      controlsHint: [
        '<b>Фаза 1–2:</b> Сначала рандом 0..100 всем шарам, затем выпадает 1 из 8 правил Профита!',
        '<b>Бонусы и Сила Скиллов (0.55x..1.50x):</b> чем ближе к Профиту — тем выше старт и сильнее скиллы!',
        '<b>[Пробел/Q] Рывок</b> · <b>[ЛКМ/1] Чернильный Взрыв</b> · <b>[E] Щит</b> · <b>[ПКМ/R] Заслонка развилки</b>',
        '<b>~2 минуты спуска:</b> развилки, Плинко, вертушки, маятники, шлюзы, трубы и слизь — последний платит!'
      ],
      defaultDuration: 120,
      defaultRounds: null,
      roundsRange: null,
      roundsLabel: 'Гонка:',
      lobbySelector: 'none',
      selectorTitle: 'Случайное число 0..100 + Профит задают силу твоих скиллов!',
      randomBtnText: 'Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'custom',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: false },
      countdown: { emoji: 'ШАРЫ ПРОФИТА', goText: 'КАТИСЬ!', tipHtml: 'Лови число <b>0–100</b> и Профит! Жми <b>[Пробел/E/R]</b> и кликай для вмешательства!' }
    },
    {
      id: 'liars_bar',
      icon: '',
      name: 'Liar\'s Bar',
      tag: 'Карты + Рулетка',
      desc: 'Классика Liar\'s Deck! Туз/Король/Дама, Джокеры и карта Дьявола. 3 HP до первого трупа — кто умер, заказывает!',
      subTitleHtml: 'Liar\'s Bar (Liar\'s Deck + Дьявол) · Блефуй картами, кричи «ВРЁШЬ!» и тяни курок — <b>первый погибший заказывает!</b>',
      controlsHint: [
        '<b>[1–5] или Клик</b> — Выбрать 1–3 карты на столе (Дьявола можно кинуть только 1!)',
        '<b>[Пробел] Кинуть карты</b> — Заявляются как карта стола (Туз, Король или Дама)',
        '<b>[E] ВРЁШЬ!!</b> — Поймай вруна под дуло (или сядь сам, если он сказал правду!)',
        '<b>Дьявол + 3 HP:</b> раскрытый Дьявол бьёт по всем соперникам; первый с 0 HP платит!'
      ],
      defaultDuration: 90,
      defaultRounds: null,
      roundsRange: null,
      roundsLabel: 'Стол:',
      lobbySelector: 'none',
      selectorTitle: 'По 3 HP и 6-зарядный револьвер каждому — блефуй до первого трупа!',
      randomBtnText: 'Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'custom',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: false },
      countdown: { emoji: 'LIAR\'S BAR', goText: 'БЛЕФУЙ!', tipHtml: 'Кидай карты <b>[1-5 + Пробел]</b> или жми <b>[E] ВРЁШЬ!!</b>' }
    },
    {
      id: 'scam_line',
      icon: '',
      name: 'Scam Line',
      tag: 'Чат + Дилемма',
      desc: 'Выбирай с кем созвониться из комнаты, болтай в приватном чате и жми Зелёную (+1) или Красную (+3 / -1 / -2)!',
      subTitleHtml: 'Scam Line (Звонки + Внутренний Чат) · Общайся в паре и решай: союз или предательство — <b>нижний по очкам заказывает!</b>',
      controlsHint: [
        '<b>Шаг 1:</b> Вызови любого игрока из комнаты на закрытый звонок 1-на-1',
        '<b>Шаг 2 (Живой Чат):</b> Договаривайся текстом или быстрыми фразами внутри пары!',
        '<b>Матрица:</b> Оба Зелёная -> +1/+1 · Зелёная vs Красная -> -1 / +3 · Оба Красная -> -2/-2!',
        '<b>Анонимный раунд и Финал x2:</b> узнай вскрытие — кто кого заскамил!'
      ],
      defaultDuration: 90,
      defaultRounds: 4,
      roundsRange: [2, 6],
      roundsLabel: 'Раунды:',
      lobbySelector: 'none',
      selectorTitle: 'Психологические звонки 1-на-1 с приватным чатом и дилеммой Зелёный/Красный!',
      randomBtnText: 'Случайный цвет',
      defaultMap: { w: 1120, h: 660 },
      paperStyle: 'custom',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: false },
      countdown: { emoji: 'SCAM LINE', goText: 'ЗВОНИ!', tipHtml: 'Выбирай пару, пиши в закрытый чат и жми <b>Зелёную [1]</b> или <b>Красную [2]</b>!' }
    },
    {
      id: 'bomberman',
      icon: '',
      name: 'Бум-Клетка',
      tag: 'Бомбермен',
      desc: 'Классический Бомбермен в тетрадной штриховке! Взрывай ящики, делай цепи бомб, пинай их и спасайся от Ластика!',
      subTitleHtml: '2.5D Бум-Клетка (Bomberman) · Собирай +Бомбы, +Огонь, +Скорость, Пинок и Щит — <b>первый подорвавшийся заказывает!</b>',
      controlsHint: [
        '<b>WASD / Стрелки</b> — Бег по коридорам (с умным обходом углов)',
        '<b>[Пробел / E / Клик]</b> — Поставить бомбу (взрывает цепи бомб и ящики!)',
        '<b>Бонусы:</b> +Б (бомба), +О (огонь), +С (скорость), П (пинок бомб), Щ (щит)',
        '<b>Ластик-Судьба:</b> на последних 28 сек спираль стирает поле — не зажми себя!'
      ],
      defaultDuration: 75,
      defaultRounds: null,
      roundsRange: null,
      roundsLabel: 'Матч:',
      lobbySelector: 'none',
      selectorTitle: 'Классический Бомбермен (до 12 игроков) — кто взорвался первым, тот платит!',
      randomBtnText: 'Случайный цвет',
      defaultMap: { w: 1120, h: 680 },
      paperStyle: 'grid',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: 'БУМ-КЛЕТКА', goText: 'БАБАХ!', tipHtml: 'Бегай <b>WASD</b>, ставь бомбы <b>[Пробел]</b> и собирай бонусы!' }
    }
  ];
});
