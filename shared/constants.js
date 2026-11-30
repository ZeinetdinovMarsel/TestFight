(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PencilShared = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ARENA = {
    W: 1120,
    H: 680,
    WALL: 26,
    PLAYER_RADIUS: 20,
    DEFAULT_DURATION: 90,
    HOT_TIME_SEC: 20,
    OVERTIME_DURATION: 15,
    REFLECT_CD: 8.5,
    REFLECT_RADIUS: 118
  };

  const PLAYER_COLORS = [
    '#c33c70', '#317bc0', '#277c60', '#d16c21',
    '#7350b8', '#d33d46', '#008f9b', '#b57925',
    '#4e9329', '#5268b0', '#ba850d', '#8b43b1'
  ];

  const WEAPONS = [
    {
      id: 'rifle',
      name: 'Графит-АК',
      badge: 'Классик',
      icon: '✏️',
      desc: 'Быстрая и точная очередь на любой дистанции.',
      specialName: 'Рикошет-Шквал',
      specialDesc: '2.0с шквальной стрельбы: пули 2 раза отскакивают от стен!',
      specialCd: 7.5,
      hp: 102,
      speedMult: 1.01,
      cd: 0.22,
      damage: 11.0,
      projSpeed: 690,
      projRadius: 5.5,
      range: 535,
      spread: 0.035,
      pellets: 1,
      bounces: 0,
      knockback: 16
    },
    {
      id: 'shotgun',
      name: 'Хлопушка',
      badge: 'Дробовик',
      icon: '💥',
      desc: '5 зарядов в упор с отбросом + повышенное HP и бег.',
      specialName: 'Гарпун-Скрепка',
      specialDesc: 'Выстреливает скрепку: притягивает врага в упор или цепляется за укрытие!',
      specialCd: 6.0,
      hp: 112,
      speedMult: 1.07,
      cd: 0.56,
      damage: 7.9,
      projSpeed: 595,
      projRadius: 5.0,
      range: 272,
      spread: 0.18,
      pellets: 5,
      bounces: 0,
      knockback: 21
    },
    {
      id: 'sniper',
      name: 'Циркуль',
      badge: 'Снайпер',
      icon: '🎯',
      desc: 'Молниеносная игла с 1 рикошетом от стен.',
      specialName: 'Циркуль-Блинк',
      specialDesc: 'Телепорт к курсору (до 245px) + оставляет колючую кнопку на полу!',
      specialCd: 6.0,
      hp: 96,
      speedMult: 1.01,
      cd: 0.76,
      damage: 31.5,
      projSpeed: 885,
      projRadius: 4.6,
      range: 860,
      spread: 0,
      pellets: 1,
      bounces: 1,
      knockback: 45
    },
    {
      id: 'boomerang',
      name: 'Пицца-Слайс',
      badge: 'Бумеранг',
      icon: '🍕',
      desc: 'Летит к курсору и возвращается сквозь врагов (бьёт дважды).',
      specialName: 'Сырный Веер',
      specialDesc: 'Бросает 3 пиццы сразу и разливает липкую лужу сыра под собой!',
      specialCd: 6.0,
      hp: 101,
      speedMult: 1.03,
      cd: 0.58,
      damage: 16.5,
      returnDamage: 19.5,
      projSpeed: 570,
      projRadius: 12.5,
      range: 328,
      maxActive: 2,
      knockback: 25
    },
    {
      id: 'bomber',
      name: 'Попкорн',
      badge: 'Гранатомёт',
      icon: '💣',
      desc: 'Взрывная кукуруза с уроном по площади и отбрасыванием.',
      specialName: 'Мина + Прыжок',
      specialDesc: 'Ставит скрытую попкорн-мину и отпрыгивает с неуязвимостью!',
      specialCd: 7.2,
      hp: 104,
      speedMult: 1.0,
      cd: 0.66,
      damage: 27.5,
      splashRadius: 72,
      projSpeed: 550,
      projRadius: 9,
      range: 380,
      spread: 0.02,
      pellets: 1,
      knockback: 210
    },
    {
      id: 'tesla',
      name: 'Тесла-Шар',
      badge: 'Электро',
      icon: '⚡',
      desc: 'Электро-шары бьют цепной молнией в соседних врагов.',
      specialName: 'Шоковая Буря',
      specialDesc: 'Бьёт молнией всех врагов рядом (до 220px), оглушает и ускоряет бег!',
      specialCd: 6.5,
      hp: 99,
      speedMult: 1.02,
      cd: 0.44,
      damage: 18.5,
      projSpeed: 645,
      projRadius: 7.5,
      range: 375,
      chainRadius: 165,
      chainMult: 0.55,
      spread: 0.02,
      pellets: 1,
      knockback: 18
    },
    {
      id: 'vampire',
      name: 'Вампир-Ластик',
      badge: 'Вампир',
      icon: '🦇',
      desc: 'Широкий кровавый серп лечит вас на 18% от нанесённого урона.',
      specialName: 'Ночной Укус',
      specialDesc: 'Рывок к курсору (230px): кусает всех по пути и крадёт HP!',
      specialCd: 6.6,
      hp: 103,
      speedMult: 1.05,
      cd: 0.46,
      damage: 19.5,
      lifesteal: 0.18,
      projSpeed: 640,
      projRadius: 13.5,
      range: 255,
      spread: 0,
      pellets: 1,
      knockback: 22
    },
    {
      id: 'freezer',
      name: 'Снежок',
      badge: 'Крио-Маг',
      icon: '❄️',
      desc: 'Снежные выстрелы подмораживают и замедляют соперников.',
      specialName: 'Каток',
      specialDesc: 'Бросает ледяное поле: враги внутри еле ходят, а вы ускоряетесь!',
      specialCd: 7.0,
      hp: 100,
      speedMult: 1.01,
      cd: 0.33,
      damage: 14.0,
      projSpeed: 660,
      projRadius: 6.5,
      range: 465,
      spread: 0.03,
      pellets: 1,
      knockback: 16
    },
    {
      id: 'builder',
      name: 'Инженер',
      badge: 'Турельщик',
      icon: '🧱',
      desc: 'Тяжёлые гайки с отбросом и бонусом урона по бочкам.',
      specialName: 'Авто-Турель',
      specialDesc: 'Ставит карандашную турель (48 HP), которая сама отстреливает врагов!',
      specialCd: 7.5,
      hp: 104,
      speedMult: 0.99,
      cd: 0.39,
      damage: 16.5,
      projSpeed: 685,
      projRadius: 6.2,
      range: 440,
      spread: 0.025,
      pellets: 1,
      knockback: 36
    },
    {
      id: 'cactus',
      name: 'Кактус',
      badge: 'Колючка',
      icon: '🌵',
      desc: 'Залп из 3 игл, ярость при низком HP и шипы в упор!',
      specialName: 'Сверхновая Игл',
      specialDesc: 'Даёт щит +18 HP и выпускает 12 острых колючек на 360°!',
      specialCd: 6.7,
      hp: 105,
      speedMult: 1.01,
      cd: 0.47,
      damage: 7.9,
      projSpeed: 650,
      projRadius: 4.5,
      range: 380,
      spread: 0.11,
      pellets: 3,
      knockback: 14
    },
    {
      id: 'log',
      name: 'Бревнонос',
      badge: 'Clash · Таран',
      icon: '🪵',
      desc: 'Тяжёлые рулоны скотча с мощным отбросом.',
      specialName: 'Великое Бревно',
      specialDesc: 'Катит широкое бревно сквозь арену: давит всех и сносит ловушки!',
      specialCd: 6.6,
      hp: 111,
      speedMult: 1.01,
      cd: 0.435,
      damage: 19.2,
      projSpeed: 605,
      projRadius: 9.0,
      range: 390,
      spread: 0.02,
      pellets: 1,
      knockback: 46
    },
    {
      id: 'gravity',
      name: 'Энигма',
      badge: 'Dota · Космос',
      icon: '🌀',
      desc: 'Гравитационные шары слегка подтягивают цель при попадании.',
      specialName: 'Блэк Хол',
      specialDesc: 'Создаёт Чёрную Дыру под курсором, засасывающую врагов на 2.1с!',
      specialCd: 7.0,
      hp: 104,
      speedMult: 1.01,
      cd: 0.43,
      damage: 18.0,
      projSpeed: 605,
      projRadius: 8.5,
      range: 455,
      spread: 0.02,
      pellets: 1,
      knockback: -26
    },
    {
      id: 'orb',
      name: 'Пак-Орб',
      badge: 'Dota · Блинк',
      icon: '🔮',
      desc: 'Маневренный маг со стабильными чернильными залпами.',
      specialName: 'Сфера + ТП',
      specialDesc: 'Запускает большую сферу; повторный [E] телепортирует прямо в неё!',
      specialCd: 6.2,
      hp: 98,
      speedMult: 1.03,
      cd: 0.39,
      damage: 17.5,
      projSpeed: 640,
      projRadius: 7.5,
      range: 465,
      spread: 0.02,
      pellets: 1,
      knockback: 18
    },
    {
      id: 'hive',
      name: 'Пасечник',
      badge: 'Clash · Рой',
      icon: '🐝',
      desc: 'Точный пчеловодческий лук с быстрой перезарядкой.',
      specialName: 'Бочка Пчёл',
      specialDesc: 'Спавнит 2 живых шмеля, которые гонятся за врагами и жалят!',
      specialCd: 7.3,
      hp: 100,
      speedMult: 1.02,
      cd: 0.42,
      damage: 15.5,
      projSpeed: 685,
      projRadius: 5.0,
      range: 485,
      spread: 0.02,
      pellets: 1,
      knockback: 16
    },
    {
      id: 'flame',
      name: 'Пироман',
      badge: 'Deadlock · Огонь',
      icon: '🔥',
      desc: 'Струя горящих искр поджигает соперников на 2 секунды.',
      specialName: 'Огненный Забег',
      specialDesc: 'Сильно ускоряется и оставляет позади жгучую огненную дорожку!',
      specialCd: 6.4,
      hp: 108,
      speedMult: 1.05,
      cd: 0.17,
      damage: 6.4,
      projSpeed: 605,
      projRadius: 6.5,
      range: 335,
      spread: 0.08,
      pellets: 1,
      knockback: 10
    },
    {
      id: 'mirror',
      name: 'Трикстер',
      badge: 'Dota · Иллюзии',
      icon: '🪞',
      desc: 'Выпускает сразу пару параллельных острых чернильных перьев.',
      specialName: 'Зеркальный Клон',
      specialDesc: 'Создаёт живого бегающего и стреляющего двойника, путающего врагов!',
      specialCd: 7.4,
      hp: 100,
      speedMult: 1.03,
      cd: 0.39,
      damage: 9.0,
      projSpeed: 680,
      projRadius: 5.0,
      range: 450,
      spread: 0.06,
      pellets: 2,
      knockback: 16
    },
    {
      id: 'boulder',
      name: 'Мега-Шар',
      badge: 'Clash · Рыцарь',
      icon: '🎱',
      desc: 'Каучуковый шар 2 раза рикошетит от стен И от ластиков!',
      specialName: 'Мега-Прыжок',
      specialDesc: 'Прыгает к курсору через укрытия и при приземлении оглушает волной!',
      specialCd: 7.0,
      hp: 107,
      speedMult: 1.02,
      cd: 0.445,
      damage: 17.5,
      projSpeed: 620,
      projRadius: 8.0,
      range: 515,
      bounces: 2,
      bounceObstacles: true,
      spread: 0.015,
      pellets: 1,
      knockback: 40
    },
    {
      id: 'wind',
      name: 'Виндра',
      badge: 'Dota · Ветер',
      icon: '🏹',
      desc: 'Скорострельный лёгкий лук и повышенная мобильность.',
      specialName: 'Стрела Ветра',
      specialDesc: 'Ускоряет бег и прошивает ВСЕХ врагов насквозь мощным залпом!',
      specialCd: 6.4,
      hp: 98,
      speedMult: 1.04,
      cd: 0.28,
      damage: 12.2,
      projSpeed: 740,
      projRadius: 4.8,
      range: 525,
      spread: 0.025,
      pellets: 1,
      knockback: 20
    }
  ];

  const UPGRADES = [
    { id: 'dmg',  key: '1', icon: '💪', name: 'Калибр',    short: '+13% урон',        mastery: '5/5: каждый 4-й выстрел крит!', max: 5 },
    { id: 'rate', key: '2', icon: '🔥', name: 'Темп',      short: '+13% скоростр.',   mastery: '5/5: КД [E] и [Q] быстрее на 25%!', max: 5 },
    { id: 'spd',  key: '3', icon: '💨', name: 'Движок',    short: '+9% бег и магнит', mastery: '5/5: двойной Рывок [Пробел]!', max: 5 },
    { id: 'hp',   key: '4', icon: '❤️', name: 'Живучесть', short: '+24 HP + хил',     mastery: '5/5: реген +4 HP/с вне боя!', max: 5 }
  ];

  const OBSTACLES = [
    { id: 'eraser_tl', kind: 'eraser', shape: 'rect', x: 245, y: 185, w: 96, h: 48, r: 12, label: 'ЛАСТИК' },
    { id: 'eraser_br', kind: 'eraser', shape: 'rect', x: 779, y: 447, w: 96, h: 48, r: 12, label: 'ЛАСТИК' },
    { id: 'ink_tr',    kind: 'sharpener', shape: 'circle', cx: 830, cy: 205, radius: 34, label: 'ТОЧИЛКА' },
    { id: 'ink_bl',    kind: 'sharpener', shape: 'circle', cx: 290, cy: 475, radius: 34, label: 'ТОЧИЛКА' }
  ];

  const JUMP_PADS = [
    { id: 'pad_tr', x: 1005, y: 115, r: 24, targetX: 620, targetY: 310 },
    { id: 'pad_bl', x: 115,  y: 565, r: 24, targetX: 500, targetY: 370 }
  ];

  const BARREL_SPOTS = [
    { id: 'barrel_l', x: 175, y: 340, r: 20 },
    { id: 'barrel_r', x: 945, y: 340, r: 20 }
  ];

  const SPAWN_POINTS = [
    { x: 110,  y: 110 },
    { x: 1010, y: 570 },
    { x: 930,  y: 115 },
    { x: 190,  y: 565 },
    { x: 560,  y: 95  },
    { x: 560,  y: 585 },
    { x: 110,  y: 250 },
    { x: 1010, y: 430 },
    { x: 380,  y: 95  },
    { x: 740,  y: 585 },
    { x: 740,  y: 95  },
    { x: 380,  y: 585 }
  ];

  const ORDER_SUGGESTIONS = [
    '🍕 Большую пиццу на всех',
    '🍔 Сочных бургеров и картошку',
    '🍣 Сет роллов с лососем',
    '☕ Кофе и свежие круассаны',
    '🌯 Шаурму в сырном лаваше',
    '🍜 Рамен и напитки на компанию'
  ];

  function getWeaponById(id) {
    return WEAPONS.find(w => w.id === id) || WEAPONS[0];
  }

  function xpNeededForLevel(level) {
    return Math.round(32 + Math.max(0, level - 1) * 16);
  }

  function dashCooldownForUpgrades(spdRank) {
    return 2.4 * Math.pow(0.89, spdRank || 0);
  }

  function maxDashCharges(spdRank) {
    return (spdRank || 0) >= 5 ? 2 : 1;
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function resolveSingleObstacleCircle(entity, radius, obs) {
    if (obs.shape === 'circle') {
      const dx = entity.x - obs.cx;
      const dy = entity.y - obs.cy;
      const dist = Math.hypot(dx, dy);
      const minDist = radius + obs.radius;
      if (dist < minDist) {
        const nx = dist > 0.0001 ? dx / dist : 1;
        const ny = dist > 0.0001 ? dy / dist : 0;
        entity.x = obs.cx + nx * minDist;
        entity.y = obs.cy + ny * minDist;
        return { hit: true, nx, ny };
      }
      return { hit: false };
    }

    const closestX = clamp(entity.x, obs.x, obs.x + obs.w);
    const closestY = clamp(entity.y, obs.y, obs.y + obs.h);
    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < radius * radius) {
      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        entity.x = closestX + nx * radius;
        entity.y = closestY + ny * radius;
        return { hit: true, nx, ny };
      }
      const leftPen = entity.x - obs.x;
      const rightPen = (obs.x + obs.w) - entity.x;
      const topPen = entity.y - obs.y;
      const botPen = (obs.y + obs.h) - entity.y;
      const minPen = Math.min(leftPen, rightPen, topPen, botPen);
      if (minPen === leftPen) { entity.x = obs.x - radius; return { hit: true, nx: -1, ny: 0 }; }
      if (minPen === rightPen) { entity.x = obs.x + obs.w + radius; return { hit: true, nx: 1, ny: 0 }; }
      if (minPen === topPen) { entity.y = obs.y - radius; return { hit: true, nx: 0, ny: -1 }; }
      entity.y = obs.y + obs.h + radius;
      return { hit: true, nx: 0, ny: 1 };
    }
    return { hit: false };
  }

  function resolveObstacleCircle(entity, radius) {
    let anyHit = null;
    for (let i = 0; i < OBSTACLES.length; i++) {
      const res = resolveSingleObstacleCircle(entity, radius, OBSTACLES[i]);
      if (res.hit) anyHit = res;
    }
    return anyHit;
  }

  function clampToArena(entity, radius) {
    const minX = ARENA.WALL + radius;
    const maxX = ARENA.W - ARENA.WALL - radius;
    const minY = ARENA.WALL + radius;
    const maxY = ARENA.H - ARENA.WALL - radius;
    let bouncedX = false;
    let bouncedY = false;

    if (entity.x < minX) { entity.x = minX; bouncedX = true; }
    else if (entity.x > maxX) { entity.x = maxX; bouncedX = true; }

    if (entity.y < minY) { entity.y = minY; bouncedY = true; }
    else if (entity.y > maxY) { entity.y = maxY; bouncedY = true; }

    return { bouncedX, bouncedY };
  }

  function pointHitsObstacle(x, y, radius) {
    for (let i = 0; i < OBSTACLES.length; i++) {
      const obs = OBSTACLES[i];
      if (obs.shape === 'circle') {
        const dx = x - obs.cx;
        const dy = y - obs.cy;
        const r = radius + obs.radius;
        if (dx * dx + dy * dy <= r * r) {
          const d = Math.hypot(dx, dy) || 1;
          return { hit: true, nx: dx / d, ny: dy / d, obs };
        }
      } else {
        const cx = clamp(x, obs.x, obs.x + obs.w);
        const cy = clamp(y, obs.y, obs.y + obs.h);
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= radius * radius) {
          const d = Math.hypot(dx, dy);
          if (d > 0.0001) return { hit: true, nx: dx / d, ny: dy / d, obs };
          const leftPen = x - obs.x;
          const rightPen = (obs.x + obs.w) - x;
          const topPen = y - obs.y;
          const botPen = (obs.y + obs.h) - y;
          const minPen = Math.min(leftPen, rightPen, topPen, botPen);
          if (minPen === leftPen) return { hit: true, nx: -1, ny: 0, obs };
          if (minPen === rightPen) return { hit: true, nx: 1, ny: 0, obs };
          if (minPen === topPen) return { hit: true, nx: 0, ny: -1, obs };
          return { hit: true, nx: 0, ny: 1, obs };
        }
      }
    }
    return { hit: false };
  }

  function stepPlayerMovement(p, inputMoveX, inputMoveY, dt) {
    if ((p.stunTimer || 0) > 0) {
      p.vx = 0;
      p.vy = 0;
      return;
    }

    const weapon = getWeaponById(p.weaponId);
    const spdRank = (p.upgrades && p.upgrades.spd) || 0;
    const coffeeBoost = (p.coffeeTimer || 0) > 0 ? 1.30 : 1.0;
    const overdriveBoost = (p.overdriveTimer || 0) > 0 ? 1.16 : 1.0;
    const frostBoost = (p.iceBoostTimer || 0) > 0 ? 1.24 : 1.0;
    const rushBoost = (p.rushBoostTimer || 0) > 0 ? 1.32 : 1.0;
    const lastBoost = p.isLastPlace ? 1.08 : 1.0;
    const slowMult = (p.slowTimer || 0) > 0 ? 0.56 : 1.0;
    const targetSpeed = 235 * (weapon.speedMult || 1) * (1 + spdRank * 0.09) * coffeeBoost * overdriveBoost * frostBoost * rushBoost * lastBoost * slowMult;

    const len = Math.hypot(inputMoveX, inputMoveY);
    const mx = len > 0.01 ? inputMoveX / Math.max(1, len) : 0;
    const my = len > 0.01 ? inputMoveY / Math.max(1, len) : 0;

    if ((p.jumpFlyTimer || 0) > 0) {
      p.vx = p.jumpVx || 0;
      p.vy = p.jumpVy || 0;
      p.jumpFlyTimer = Math.max(0, p.jumpFlyTimer - dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      clampToArena(p, ARENA.PLAYER_RADIUS);
      if (p.jumpFlyTimer <= 0) {
        resolveObstacleCircle(p, ARENA.PLAYER_RADIUS);
      }
      return;
    }

    if ((p.dashTimer || 0) > 0) {
      p.vx = p.dashVx;
      p.vy = p.dashVy;
      p.dashTimer = Math.max(0, p.dashTimer - dt);
    } else {
      const accel = 1 - Math.exp(-22 * dt);
      p.vx += (mx * targetSpeed - p.vx) * accel;
      p.vy += (my * targetSpeed - p.vy) * accel;
    }

    p.x += (p.vx + (p.kbVx || 0)) * dt;
    p.y += (p.vy + (p.kbVy || 0)) * dt;

    const kbDamp = Math.exp(-10 * dt);
    p.kbVx = (p.kbVx || 0) * kbDamp;
    p.kbVy = (p.kbVy || 0) * kbDamp;
    if (Math.abs(p.kbVx) < 1.5) p.kbVx = 0;
    if (Math.abs(p.kbVy) < 1.5) p.kbVy = 0;

    resolveObstacleCircle(p, ARENA.PLAYER_RADIUS);
    clampToArena(p, ARENA.PLAYER_RADIUS);
  }

  return {
    ARENA,
    PLAYER_COLORS,
    WEAPONS,
    UPGRADES,
    OBSTACLES,
    JUMP_PADS,
    BARREL_SPOTS,
    SPAWN_POINTS,
    ORDER_SUGGESTIONS,
    getWeaponById,
    xpNeededForLevel,
    dashCooldownForUpgrades,
    maxDashCharges,
    clamp,
    resolveObstacleCircle,
    clampToArena,
    pointHitsObstacle,
    stepPlayerMovement
  };
});
