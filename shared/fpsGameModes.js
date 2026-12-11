(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilFpsGameModes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  return {
    FPS_LOBBY_MODE: {
      id: 'fps',
      icon: '',
      name: 'Контра-Тетрадь 3D',
      tag: 'КС 1.6 · 5 подрежимов',
      desc: 'Классика C4 (CT vs T), Дезматч [B], Ган Гейм, Битва за стволы и Вирус 3D — выбор подрежима и карты внутри!',
      subTitleHtml: ' КС 1-го лица · Выбор подрежима (<b>C4 / DM / GunGame / Лут / Вирус</b>) и 4 карты 1.6 — <b>отстающий заказывает!</b>',
      controlsHint: [
        '<b>[B] Магазин</b> (Классика $800 / Дезматч бесплатно) · <b>[Q]</b> Выбросить · <b>[E]</b> C4 / Взять ствол',
        '<b>[1]</b> Основное · <b>[2]</b> Пистолет · <b>[3]</b> Нож · <b>[4–6 / G]</b> Гранаты · <b>[R]</b> Перезарядка',
        '<b>Мышь / [ / ]</b> — Прицел и паттерн отдачи · <b>ПКМ</b> — Зум AWP · <b>WASD + Space + Shift</b>',
        '<b>Даст 2 · Офис · Мираж · Кеш:</b> 5 подрежимов внутри одной игры!'
      ],
      defaultDuration: 90,
      defaultRounds: 2,
      roundsRange: [2, 3],
      roundsLabel: 'До побед:',
      lobbySelector: 'none',
      selectorTitle: 'Настройки CS 3D (подрежим, карта и скин)',
      randomBtnText: ' Случайный цвет',
      defaultMap: { w: 960, h: 540 },
      paperStyle: 'custom',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true },
      countdown: { emoji: '  ', goText: 'ЗАКУП!', tipHtml: 'Жми <b>[B]</b> для закупа! <b>[Q]</b> выбросить, <b>[E]</b> C4!' }
    },
    FPS_SUBMODES: [
      {
        id: 'fps', shortName: 'Классика C4', tag: 'CT vs T',
        desc: '5v5 / закладка C4 на A или B, экономика $, магазин [B]',
        subTitleHtml: ' КС 1-го лица · Закуп на <b>[B]</b> · <b>CT vs T</b> · Проигравшая сторона заказывает!',
        controlsHint: [
          '<b>[B] Магазин</b> ($800 старт → $ за фраги) · <b>[Q]</b> Выбросить · <b>[E]</b> Поставить/обезвредить C4',
          '<b>[1]</b> Основное · <b>[2]</b> Пистолет · <b>[3]</b> Нож · <b>[4–6 / G]</b> Гранаты · <b>[R]</b> Перезарядка',
          '<b>Мышь / [ / ]</b> — Сенса и отдача · <b>ПКМ</b> — Зум AWP · <b>WASD + Space + Shift</b>',
          '<b>Даст 2 · Офис · Мираж · Кеш:</b> выжившие переносят стволы в следующий раунд!'
        ],
        defaultDuration: 90, defaultRounds: 2, roundsRange: [2, 3], roundsLabel: 'До побед:',
        countdown: { emoji: '  ', goText: 'ЗАКУП!', tipHtml: 'Жми <b>[B]</b> чтобы купить ствол/броню! <b>[Q]</b> выбросить, <b>[E]</b> C4!' }
      },
      {
        id: 'fps_dm', shortName: 'Дезматч (FFA)', tag: 'Бесплатный [B]',
        desc: 'Каждый за себя, мгновенный респавн и бесплатный выбор любого ствола [B]!',
        subTitleHtml: ' Дезматч 3D (FFA) · Бесплатный выбор пушек <b>[B]</b> · Респавн + гранаты — <b>последний заказывает!</b>',
        controlsHint: [
          '<b>Все против всех:</b> быстрый респавн + щит 1.4с · <b>[B]</b> Сменить ствол в любой момент бесплатно',
          '<b>[1]</b> Основное · <b>[2]</b> Пистолет · <b>[3]</b> Нож · <b>[4–6 / G]</b> Гранаты · <b>[Q]</b> Выбросить',
          '<b>Мышь / [ / ]</b> — Прицел и сенса · <b>WASD + Space + Shift</b>',
          '<b>90 секунд:</b> кто на дне таблицы — заказывает!'
        ],
        defaultDuration: 90, defaultRounds: null, roundsRange: null, roundsLabel: 'Раунды:',
        countdown: { emoji: '  ', goText: 'МОЧИ!', tipHtml: 'Выбери любое оружие на <b>[B]</b> · <b>[G]</b> быстрая граната!' }
      },
      {
        id: 'fps_gg', shortName: 'Ган Гейм', tag: '8 уровней',
        desc: 'От АК до финального Ножа! Фраг повышает ствол, нож откатывает врага!',
        subTitleHtml: ' Ган Гейм 3D · <b>8 уровней оружия до Ножа</b> — <b>отстающий заказывает!</b>',
        controlsHint: [
          '<b>Лестница 8 стволов:</b> АК → М4 → ПП → Степлер → AWP → Дигл → Пистолет → <b>Финальный Нож!</b>',
          '<b>Режь ножом [3]:</b> удар в спину ваншотит и <b>откатывает врага на 1 уровень назад!</b>',
          '<b>Быстрый респавн:</b> 2с · Закупка отключена — решает чистый скилл!',
          '<b>Победа на 8/8:</b> кто внизу таблицы — заказывает!'
        ],
        defaultDuration: 120, defaultRounds: null, roundsRange: null, roundsLabel: 'Раунды:',
        countdown: { emoji: '  ', goText: 'ГОНКА!', tipHtml: 'Убивай чтобы открыть следующий ствол! Финальный фраг — на <b>Ноже [3]</b>!' }
      },
      {
        id: 'fps_loot', shortName: 'Лут-Арена', tag: 'Подбор с пола',
        desc: 'Старт с Ножом! Ищи АК, М4, AWP и броню на полу карты [E] / [Q]!',
        subTitleHtml: ' Лут-Арена 3D · Ищи пушки на карте · <b>[E]</b> подобрать, <b>[Q]</b> выкинуть — <b>последний платит!</b>',
        controlsHint: [
          '<b>Старт только с Ножом [3]:</b> беги к разбросанным пушкам, броне и аптечкам!',
          '<b>[E]</b> — Обменять ствол (автоподбор в пустой слот) · <b>[Q]</b> — Выбросить ствол',
          '<b>Новые сбросы каждые 18с:</b> следи за маркерами на радаре!',
          '<b>90 секунд выживания:</b> минимум очков = заказ!'
        ],
        defaultDuration: 90, defaultRounds: null, roundsRange: null, roundsLabel: 'Раунды:',
        countdown: { emoji: '  ', goText: 'ЛУТАЙ!', tipHtml: 'Беги за стволом на полу! <b>[Q]</b> выбросить · <b>[E]</b> обменять!' }
      },
      {
        id: 'fps_infect', shortName: 'Зомби Вирус', tag: 'Заражение',
        desc: 'Выжившие (CT) против мутантов (T)! Убитый выживший переходит к вирусу!',
        subTitleHtml: ' Вирус 3D · Выживай или заражай других — <b>меньше всех очков заказывает!</b>',
        controlsHint: [
          '<b>Выжившие (CT):</b> случайный ствол + пистолет + флешка! Очки каждую секунду!',
          '<b>Мутанты (T):</b> быстрый бег (+15%) + когти + 1000 HP! Заражение даёт <b>+120 очков и +150 HP!</b>',
          '<b>Быстрый респавн мутантов (1.6с):</b> вирус давит числом!',
          '<b>Итог через 80с:</b> или когда падёт последний выживший!'
        ],
        defaultDuration: 80, defaultRounds: null, roundsRange: null, roundsLabel: 'Раунды:',
        countdown: { emoji: '', goText: 'ЗАРАЖЕНИЕ!', tipHtml: 'Берегитесь первого мутанта — его удары превращают в заражённого!' }
      }
    ].map(s => ({
      ...s,
      id: s.id,
      name: s.shortName,
      lobbySelector: 'none',
      selectorTitle: 'Настройки CS 3D (подрежим, карта и скин)',
      randomBtnText: ' Случайный цвет',
      defaultMap: { w: 960, h: 540 },
      paperStyle: 'custom',
      hud: { bottomBar: 'modeHudBar', showMiniBoard: false, showLeaderBar: false, allowTouchLayer: true }
    }))
  };
});
