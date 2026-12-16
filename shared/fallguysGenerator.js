(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fallguysGenChunks'));
  else root.PencilFallGenerator = factory(root.PencilFallGenChunks);
})(typeof self !== 'undefined' ? self : this, function (CHUNKS) {
  'use strict';

  const BIOMES = [
    {
      id: 'slime_factory', name: 'Слизневый Завод', icon: '',
      palette: { floorBg: 'rgba(255, 253, 244, 0.72)', gridCol: 'rgba(130, 165, 195, 0.24)', cliffCol: '#64748b', pitWallA: '#334155', pitWallB: '#475569', pitFloor: '#581c87', bubbleCol: 'rgba(232, 121, 249, 0.42)', rimCol: '#facc15', dark: false }
    },
    {
      id: 'volcano_lava', name: 'Лавовый Каньон', icon: '',
      palette: { floorBg: 'rgba(254, 243, 199, 0.76)', gridCol: 'rgba(217, 119, 6, 0.22)', cliffCol: '#44403c', pitWallA: '#292524', pitWallB: '#57534e', pitFloor: '#991b1b', bubbleCol: 'rgba(251, 146, 60, 0.56)', rimCol: '#fb923c', dark: false }
    },
    {
      id: 'ice_peaks', name: 'Ледяные Пики', icon: '',
      palette: { floorBg: 'rgba(240, 249, 255, 0.80)', gridCol: 'rgba(56, 189, 248, 0.25)', cliffCol: '#0284c7', pitWallA: '#0c4a6e', pitWallB: '#0369a1', pitFloor: '#164e63', bubbleCol: 'rgba(125, 211, 252, 0.45)', rimCol: '#e0f2fe', dark: false }
    },
    {
      id: 'cosmic_neon', name: 'Космо-Неон', icon: '',
      palette: { floorBg: 'rgba(30, 41, 59, 0.88)', gridCol: 'rgba(56, 189, 248, 0.20)', cliffCol: '#4338ca', pitWallA: '#1e1b4b', pitWallB: '#312e81', pitFloor: '#090d16', bubbleCol: 'rgba(34, 211, 238, 0.44)', rimCol: '#22d3ee', dark: true }
    },
    {
      id: 'castle_moat', name: 'Замок Бонкуса', icon: '',
      palette: { floorBg: 'rgba(245, 239, 224, 0.78)', gridCol: 'rgba(120, 113, 108, 0.24)', cliffCol: '#57534e', pitWallA: '#44403c', pitWallB: '#78716c', pitFloor: '#064e3b', bubbleCol: 'rgba(52, 211, 153, 0.40)', rimCol: '#fde047', dark: false }
    }
  ];

  const ARCHETYPES = [
    { name: 'Небесный Серпантин', desc: 'Узкие S-повороты над бездной, мосты с балками, трубы и прыжки через пропасти!', chunks: ['serpentine_narrows', 'sky_balcony', 'fan_bridge_sweepers', 'wind_zigzag', 'tubes_zerog', 'rhino_storm'] },
    { name: 'Расколотые Острова', desc: 'Острова Гекс-А-Гон, хрупкие мосты, боковые рампы и карусели над пропастью!', chunks: ['split_islands', 'hex_island_hops', 'hex_bridge', 'abyss_playground', 'tiptoe_temple', 'door_turnstile'] },
    { name: 'Пресс-Комбинат', desc: 'Бешеные конвейеры, сжимающие прессы, подъёмы с ядрами, лазеры и катки!', chunks: ['conveyor_factory', 'slime_ramp_gauntlet', 'laser_piston', 'door_turnstile', 'yeetus_cannons', 'sky_balcony'] },
    { name: 'Шторм Носорогов', desc: 'Разъярённые носороги, пилы, валуны с горы, ветер и небесные мостики!', chunks: ['rhino_storm', 'slime_ramp_gauntlet', 'yeetus_cannons', 'fan_bridge_sweepers', 'wind_zigzag', 'tubes_zerog'] },
    { name: 'Храм Хрупких Троп', desc: 'Тайные тропы Tip-Toe, островки плиток, фальшивые двери и лазеры!', chunks: ['tiptoe_temple', 'hex_island_hops', 'hex_bridge', 'laser_piston', 'door_turnstile', 'abyss_playground'] },
    { name: 'Слизневый Подъём PRO', desc: 'Вертикальные рампы, вертушки на мостах, боксёрские груши и катки!', chunks: ['slime_ramp_gauntlet', 'fan_bridge_sweepers', 'serpentine_narrows', 'yeetus_cannons', 'rhino_storm', 'hex_island_hops'] },
    { name: 'Мега-Марафон', desc: 'Длинный микс из всех 16 секций со всеми новыми ловушками и ветрами!', chunks: ['serpentine_narrows', 'split_islands', 'hex_island_hops', 'slime_ramp_gauntlet', 'fan_bridge_sweepers', 'hex_bridge', 'laser_piston', 'wind_zigzag', 'conveyor_factory', 'rhino_storm', 'tiptoe_temple', 'yeetus_cannons', 'door_turnstile', 'sky_balcony', 'abyss_playground', 'tubes_zerog'] }
  ];

  function generateProceduralCourse(seed = Date.now()) {
    let s = (seed >>> 0) || 1337;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const pick = arr => arr[Math.floor(rnd() * arr.length)];

    const biome = pick(BIOMES);
    const arch = pick(ARCHETYPES);

    const out = {
      id: `proc_${s.toString(36)}`,
      name: `${biome.name}: ${arch.name}`,
      icon: biome.icon,
      desc: arch.desc,
      palette: biome.palette,
      w: 4400, h: 660, finishX: 4180, checkpoints: [],
      walls: [], pits: [], platforms: [], lilies: [], punchers: [], fans: [], conveyors: [],
      spinners: [], rollers: [], bumpers: [], pads: [], hoops: [], doorRows: [], cannons: [],
      iceZones: [], lowGravZones: [], stickyZones: [], seesaws: [], pendulums: [], lasers: [],
      flippers: [], tiles: [], yeetuses: [], turnstiles: [], crushers: [], turntables: [],
      geysers: [], rollBoulders: [], shockwaves: [], tubes: [],
      elevations: [], ramps: [], trampolines: [], thiccBonkus: [], rhinos: [], sawblades: [],
      sweeperBars: [], slidingBlocks: [], popSpikes: []
    };

    // Staggered opener prevents straight-line top/bottom cheese from frame 0
    const entryTop = rnd() > 0.5;
    out.walls.push({ x: 295, y: entryTop ? 32 : 235, w: 34, h: 393 });

    const count = arch.chunks.length >= 10 ? 7 : 6;
    let curX = 390;
    const recent = [];

    for (let idx = 0; idx < count; idx++) {
      const pool = arch.chunks.filter(t => !recent.includes(t));
      const type = pick(pool.length ? pool : arch.chunks);
      recent.push(type);
      if (recent.length > 3) recent.shift();

      const segLen = 455 + Math.floor(rnd() * 125); // 455..579 varied cadence!
      if (idx > 0 && idx % 2 === 1) out.checkpoints.push(curX - 18);

      CHUNKS.addChunk(type, out, curX, segLen, rnd, pick);
      if (idx < count - 1 && rnd() > 0.35) {
        const topGate = rnd() > 0.5;
        out.walls.push({ x: curX + segLen + 8, y: topGate ? 32 : 350, w: 30, h: 278 });
      }
      curX += segLen + 42 + Math.floor(rnd() * 35);
    }

    // Climactic twin-gate + spiky Thicc Bonkus / Final Dash Sprint!
    out.walls.push({ x: curX + 12, y: 32, w: 34, h: 205 }, { x: curX + 12, y: 423, w: 34, h: 205 });
    if (rnd() > 0.5) out.thiccBonkus.push({ x: curX + 120, y: 330, arm: 96, speed: 2.8, r: 22 });
    else out.yeetuses.push({ x: curX + 120, y: 330, arm: 94, speed: 5.2 });
    out.finishX = curX + 245;
    out.w = out.finishX + 200;
    return out;
  }

  return { generateProceduralCourse, BIOMES, ARCHETYPES };
});
