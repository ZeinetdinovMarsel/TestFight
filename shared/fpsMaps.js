(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilFpsMaps = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const T = 64;
  const wp = (gx, gy) => ({ x: (gx + 0.5) * T, y: (gy + 0.5) * T });

  const FPS_MAPS = [
    {
      id: 'dust2',
      name: 'Даст 2',
      icon: '🏜️',
      desc: 'Классика: Лонг A, двери на Мид и туннель B',
      palette: {
        skyTop: '#f6eedc', skyBot: '#fdf8ec', flrTop: '#dfcfb2', flrBot: '#efe4cd',
        wallBg: '#f6ebd4', pillarBg: '#785a3c', crateBg: '#d9a96c'
      },
      layout: [
        '########################',
        '#...X...C.....111..X..K#',
        '#T......X..C..111....K.#',
        '#T..X........11.....X..#',
        '#.T..C.###.###..C##....#',
        '#..X...#.....#.........#',
        '#......#..XX.#..X..K...#',
        '#.T..X...........#.....#',
        '#T......C##..X...#..X.K#',
        '#T..X......C.....#....K#',
        '#.T.....XX.......C.....#',
        '#..X...#.....#....K....#',
        '#......#..C..#..X......#',
        '#.T..C.###.###..C##....#',
        '#T..X........22.....X..#',
        '#T......X..C..222....K.#',
        '#...X...C.....222..X..K#',
        '########################'
      ],
      routes: {
        T_A: [wp(5, 2), wp(10, 3), wp(15, 2)],
        T_B: [wp(5, 15), wp(10, 14), wp(15, 15)],
        T_MID: [wp(6, 7), wp(10, 7), wp(10, 4), wp(14, 3), wp(15, 2)],
        CT_A: [wp(18, 2), wp(15, 2), wp(10, 3)],
        CT_B: [wp(18, 15), wp(15, 15), wp(10, 14)],
        CT_MID: [wp(20, 4), wp(14, 4), wp(10, 4), wp(10, 7)]
      }
    },
    {
      id: 'office',
      name: 'Офис',
      icon: '🏢',
      desc: 'Переговорки, серверная A, ресепшен B и офисные столы',
      palette: {
        skyTop: '#e7eef8', skyBot: '#f8fafc', flrTop: '#cbd5e1', flrBot: '#e2e8f0',
        wallBg: '#eef2f7', pillarBg: '#334155', crateBg: '#c8a97e'
      },
      layout: [
        '########################',
        '#T...X...C....111..X..K#',
        '#T..X.........111....K.#',
        '#.T....#..###..11..#..K#',
        '#..X...#..X....#...#.K.#',
        '#......C.....X.#.......#',
        '#T.....#..XX......#..K.#',
        '#.T.X.........C...#....#',
        '#...C....###......C...K#',
        '#.T......###..X.......K#',
        '#T...X.......C....#....#',
        '#......#..XX......#..K.#',
        '#..X...C........#......#',
        '#......#..###..22.#..K.#',
        '#.T.X........222...XX..#',
        '#T......X....222....K..#',
        '#...X...C.....22..X..K.#',
        '########################'
      ],
      routes: {
        T_A: [wp(5, 2), wp(9, 2), wp(15, 2)],
        T_B: [wp(5, 15), wp(10, 14), wp(15, 15)],
        T_MID: [wp(5, 7), wp(10, 7), wp(15, 7), wp(16, 10), wp(15, 14)],
        CT_A: [wp(20, 2), wp(15, 2), wp(9, 2)],
        CT_B: [wp(20, 15), wp(15, 15), wp(10, 14)],
        CT_MID: [wp(20, 7), wp(16, 7), wp(15, 10), wp(10, 7)]
      }
    },
    {
      id: 'mirage',
      name: 'Мираж',
      icon: '🕌',
      desc: 'Дворец A, мид-окно с ящиками и апартаменты B',
      palette: {
        skyTop: '#f5e6d3', skyBot: '#fcf5eb', flrTop: '#d7be9d', flrBot: '#ead7bd',
        wallBg: '#f3e3cc', pillarBg: '#9a3412', crateBg: '#ca8a04'
      },
      layout: [
        '########################',
        '#T..X......111...C....K#',
        '#T......X..111..X....K.#',
        '#.T..C.###.....###.X...#',
        '#..X...#....X....#...K.#',
        '#......#..C......#.....#',
        '#T..X........X.....C..K#',
        '#.T.....##....##......K#',
        '#T...X..##.XX.##..X....#',
        '#.T.....##....##.....K.#',
        '#..X.......C......X...K#',
        '#......#......X..#.....#',
        '#..X...#...C.....#...K.#',
        '#.T..C.###.....###.X...#',
        '#T......X..222..X....K.#',
        '#T..X......222...C....K#',
        '#...X..C....22..X....K.#',
        '########################'
      ],
      routes: {
        T_A: [wp(5, 2), wp(11, 2), wp(14, 2)],
        T_B: [wp(5, 14), wp(11, 14), wp(14, 15)],
        T_MID: [wp(5, 6), wp(11, 6), wp(11, 3), wp(12, 2)],
        CT_A: [wp(20, 2), wp(14, 2), wp(11, 3)],
        CT_B: [wp(20, 15), wp(14, 15), wp(11, 13)],
        CT_MID: [wp(18, 6), wp(15, 6), wp(11, 6), wp(12, 10)]
      }
    },
    {
      id: 'cache',
      name: 'Кеш',
      icon: '🏭',
      desc: 'Промышленный ангар: мейн A, центр с ящиками и B-цех',
      palette: {
        skyTop: '#dfe7ef', skyBot: '#f1f5f9', flrTop: '#b9c4d1', flrBot: '#d3dce6',
        wallBg: '#e2e8f0', pillarBg: '#1e3a5f', crateBg: '#9a7b4f'
      },
      layout: [
        '########################',
        '#T.....X...C..111....K.#',
        '#T..X.........111..X..K#',
        '#.T...##..X...11..###..#',
        '#...C.##......#...###.K#',
        '#T..X.....XX..#........#',
        '#.T....C..........C...K#',
        '#...X.....#..#.....X...#',
        '#T.....X..#..#..X.....K#',
        '#.T.X.....#..#.....X..K#',
        '#......C..........C....#',
        '#T..X.....XX..#........#',
        '#...C.##......#...###.K#',
        '#.T...##..X...22..###..#',
        '#T..X.........222..X..K#',
        '#T.....X...C..222....K.#',
        '#...X.......C..22..X..K#',
        '########################'
      ],
      routes: {
        T_A: [wp(5, 2), wp(9, 2), wp(15, 2)],
        T_B: [wp(5, 14), wp(9, 14), wp(15, 14)],
        T_MID: [wp(5, 6), wp(11, 6), wp(12, 4), wp(15, 2)],
        CT_A: [wp(20, 2), wp(15, 2), wp(9, 2)],
        CT_B: [wp(20, 14), wp(15, 14), wp(9, 14)],
        CT_MID: [wp(20, 6), wp(15, 6), wp(11, 6), wp(11, 10)]
      }
    }
  ];

  const FPS_MAPS_BY_ID = Object.fromEntries(FPS_MAPS.map(m => [m.id, m]));

  function pickFpsMap(mapId, prevMapId) {
    if (mapId && mapId !== 'random' && FPS_MAPS_BY_ID[mapId]) return FPS_MAPS_BY_ID[mapId];
    const pool = FPS_MAPS.length > 1 && prevMapId ? FPS_MAPS.filter(m => m.id !== prevMapId) : FPS_MAPS;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  return { FPS_MAPS, FPS_MAPS_BY_ID, pickFpsMap };
});
