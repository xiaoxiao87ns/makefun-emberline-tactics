// The eight campaign maps. Each map is two text layers: terrain letters
// (. plain, F forest, R ruins, r road, W water, E ember vent, B relay
// beacon tile, X capture point) and a height digit per tile (0-3). Enemy
// and player placements are explicit coordinate lists. Objective types
// rotate through rout / capture / survive / boss across the campaign.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  function def(id, name, objective, objectiveText, terrain, heights, players, foes, turns) {
    return {
      id: id, name: name, objective: objective, objectiveText: objectiveText,
      terrain: terrain, heights: heights, players: players, foes: foes,
      turnLimit: turns || 0
    };
  }

  EL.MAPS = [
    def(1, 'Ember Landing', 'rout', 'Rout all Ember Raiders',
      [
        '....FF....RR',
        '..F......F..',
        '.R..rrrr....',
        '....r..WW...',
        '..B...WW..F.',
        '....r..WW...',
        '.F..rrrr....',
        '..F......F..',
        '....RR......'
      ],
      [
        '222211112222',
        '111100001111',
        '110000000110',
        '100000000000',
        '100000000100',
        '100000000000',
        '110000000110',
        '111100001111',
        '222211112222'
      ],
      [['blade', 3, 7], ['lancer', 5, 8], ['archer', 7, 7], ['mage', 4, 8], ['cleric', 6, 8], ['warden', 5, 7]],
      [['raider', 2, 0], ['raider', 9, 0], ['spearling', 5, 1], ['longshot', 10, 1], ['acolyte', 6, 2], ['stinger', 8, 2], ['raider', 3, 1]]),
    def(2, 'River Relay', 'capture', 'Capture the relay point X',
      [
        '.....WW.....',
        '.F...WW..F..',
        '..R..WW.....',
        '....rWW..B..',
        'rrrrrXrrrr..',
        '....rWW.....',
        '..F..WW..R..',
        '.....WW..F..',
        '..B..WW.....'
      ],
      [
        '111111111111',
        '111100001111',
        '110000000011',
        '100000001100',
        '000000000000',
        '100000001100',
        '110000000011',
        '111100001111',
        '111111111111'
      ],
      [['rider', 1, 4], ['blade', 2, 5], ['lancer', 0, 4], ['archer', 3, 3], ['sage', 1, 6], ['warden', 2, 4]],
      [['lancerider', 10, 4], ['raider', 9, 3], ['longshot', 11, 2], ['acolyte', 9, 5], ['spearling', 8, 4], ['stinger', 10, 6], ['hexcaller', 11, 6]]),
    def(3, 'Cinder Ruins', 'rout', 'Rout the ruin raiders',
      [
        '.RR....RR...',
        '..R..F..R...',
        '.F..RR..F...',
        '....RR......',
        '..B....E....',
        '....RR..F...',
        '.F..RR..F...',
        '..R..F..R...',
        '.RR....RR...'
      ],
      [
        '333322223333',
        '222211112222',
        '111100001111',
        '100000000100',
        '100000000000',
        '100000000100',
        '111100001111',
        '222211112222',
        '333322223333'
      ],
      [['pyro', 2, 7], ['paladin', 4, 8], ['rogue', 6, 7], ['sniper', 8, 8], ['cleric', 5, 8], ['mage', 7, 7]],
      [['brute', 5, 1], ['shieldbearer', 6, 2], ['raider', 3, 2], ['hexcaller', 8, 1], ['longshot', 9, 2], ['acolyte', 4, 1], ['stinger', 7, 3]]),
    def(4, 'Vent Holdout', 'survive', 'Survive 6 turns on the vents',
      [
        '....EE......',
        '..E....F..B.',
        '.....RR.....',
        '.F..rrrr..F.',
        '....rWW.....',
        '.F..rrrr..F.',
        '.....RR.....',
        '..E....F....',
        '....EE......'
      ],
      [
        '111111111111',
        '111100001111',
        '110000000011',
        '100000000100',
        '100000000000',
        '100000000100',
        '110000000011',
        '111100001111',
        '111111111111'
      ],
      [['warden', 4, 4], ['blade', 5, 3], ['archer', 6, 5], ['cleric', 5, 5], ['lancer', 4, 3], ['sage', 6, 3]],
      [['raider', 0, 0], ['raider', 11, 0], ['stinger', 0, 8], ['stinger', 11, 8], ['brute', 5, 0], ['longshot', 11, 4], ['acolyte', 0, 4], ['spearling', 6, 8]],
      6),
    def(5, 'Twin Beacon Span', 'capture', 'Capture the span point X',
      [
        '..F......F..',
        '.....WW.....',
        '.R...WW...B.',
        '....rWWr....',
        '..B..XWW....',
        '....rWWr....',
        '.F...WW..R..',
        '.....WW.....',
        '..F......F..'
      ],
      [
        '111111111111',
        '111100001111',
        '110000000011',
        '100000000000',
        '100000000000',
        '100000000000',
        '110000000011',
        '111100001111',
        '111111111111'
      ],
      [['rider', 0, 4], ['archer', 2, 3], ['mage', 3, 5], ['blade', 1, 5], ['cleric', 2, 4], ['sniper', 0, 3]],
      [['lancerider', 11, 4], ['deadeye', 10, 2], ['hexcaller', 11, 6], ['longshot', 9, 4], ['shaman', 10, 4], ['raider', 8, 3], ['stinger', 11, 2]]),
    def(6, 'Queen of Cinders', 'boss', 'Defeat the Cinder Queen',
      [
        '.....FF.....',
        '..F......F..',
        '....rWWr....',
        '.B..rWWr..B.',
        '.....XX.....',
        '....rWWr....',
        '.F..rWWr..F.',
        '..F......F..',
        '.....FF.....'
      ],
      [
        '222222222222',
        '111111111111',
        '110000000011',
        '100000000001',
        '100000000001',
        '100000000001',
        '110000000011',
        '111111111111',
        '222222222222'
      ],
      [['sage', 5, 8], ['rider', 3, 7], ['blade', 7, 7], ['archer', 6, 8], ['cleric', 5, 7], ['sniper', 8, 8]],
      [['queen', 6, 1], ['hexcaller', 4, 2], ['hexcaller', 8, 2], ['lancerider', 3, 3], ['lancerider', 9, 3], ['acolyte', 8, 3], ['shaman', 7, 2]]),
    def(7, 'Last Ember Bridge', 'survive', 'Survive 8 turns at the bridge',
      [
        '......WW....',
        '.F....WW..F.',
        '.....rWWr...',
        '..B..rWWr...',
        '....rrXXrr..',
        '..F..rWWr...',
        '.....rWWr...',
        '.F....WW..F.',
        '......WW....'
      ],
      [
        '111111111111',
        '111100001111',
        '110000000011',
        '100000000000',
        '000000000000',
        '100000000000',
        '110000000011',
        '111100001111',
        '111111111111'
      ],
      [['warden', 4, 4], ['paladin', 5, 4], ['archer', 3, 3], ['mage', 5, 5], ['rogue', 2, 5], ['cleric', 4, 5]],
      [['raider', 11, 0], ['raider', 11, 8], ['brute', 10, 4], ['lancerider', 9, 2], ['deadeye', 11, 4], ['stinger', 10, 6], ['stinger', 10, 2], ['shaman', 11, 6]],
      8),
    def(8, 'The Magma Throne', 'boss', 'Defeat the Magma Golem',
      [
        '..EE....EE..',
        '....F..F....',
        '.E...RR...E.',
        '.....BB.....',
        '..F..RR..F..',
        '.....BB.....',
        '.E...RR...E.',
        '....F..F....',
        '..EE....EE..'
      ],
      [
        '333333333333',
        '222222222222',
        '111111111111',
        '100000000001',
        '100000000001',
        '100000000001',
        '111111111111',
        '222222222222',
        '333333333333'
      ],
      [['pyro', 5, 8], ['sage', 7, 8], ['blade', 6, 7], ['rider', 4, 7], ['cleric', 6, 8], ['sniper', 8, 7]],
      [['golem', 6, 1], ['tyrant', 6, 2], ['brute', 4, 2], ['hexcaller', 5, 0], ['hexcaller', 7, 0], ['shieldbearer', 5, 3]])
  ];
  EL.MAP_BY_ID = {};
  EL.MAPS.forEach(function (m) { EL.MAP_BY_ID[m.id] = m; });

  // Parse a map definition into runtime tiles/beacons/spawn lists.
  EL.buildMapData = function (def) {
    var h = def.terrain.length;
    var w = def.terrain[0].length;
    var tiles = [], beacons = [], capture = null;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var ch = def.terrain[y].charAt(x);
        var terrain = 'plain';
        if (ch === 'F') terrain = 'forest';
        else if (ch === 'R') terrain = 'ruin';
        else if (ch === 'r') terrain = 'road';
        else if (ch === 'W') terrain = 'water';
        else if (ch === 'E') terrain = 'vent';
        var hv = parseInt(def.heights[y].charAt(x), 10);
        if (isNaN(hv)) hv = 0;
        tiles.push({ x: x, y: y, terrain: terrain, h: hv, ch: ch });
        if (ch === 'B') beacons.push({ x: x, y: y, hp: 3, maxHp: 3, alive: true });
        if (ch === 'X') capture = { x: x, y: y };
      }
    }
    return {
      id: def.id, name: def.name, w: w, h: h, tiles: tiles, beacons: beacons,
      capture: capture, objective: def.objective, objectiveText: def.objectiveText,
      turnLimit: def.turnLimit || 0, def: def
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
