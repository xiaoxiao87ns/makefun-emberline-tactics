// Emberline Tactics - static data tables.
// Every number in the counting title is the length of one of these arrays;
// test-drive.mjs asserts the title counts against them so they can never drift.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  // The six terrain kinds. moveGround/moveFly are pathfinding costs,
  // defBonus soaks damage for a defender standing here, hitPenalty is the
  // attacker's hit tax against such a defender, ventDamage bites ground
  // units that end their move on an ember vent.
  EL.TERRAINS = {
    plain:  { id: 'plain',  name: 'Plain',       moveGround: 1, moveFly: 1, defBonus: 0, hitPenalty: 0,  ventDamage: 0, base: '#9ed08a', dark: '#7cb868', glyph: '' },
    forest: { id: 'forest', name: 'Forest',      moveGround: 2, moveFly: 1, defBonus: 2, hitPenalty: 20, ventDamage: 0, base: '#4fae62', dark: '#3d8f4f', glyph: 'trees' },
    ruin:   { id: 'ruin',   name: 'Ruins',       moveGround: 2, moveFly: 1, defBonus: 3, hitPenalty: 15, ventDamage: 0, base: '#c9b48a', dark: '#a8946a', glyph: 'columns' },
    road:   { id: 'road',   name: 'Road',        moveGround: 1, moveFly: 1, defBonus: 0, hitPenalty: 0,  ventDamage: 0, base: '#d9c49a', dark: '#c2ab7e', glyph: 'path' },
    water:  { id: 'water',  name: 'Water',       moveGround: 99, moveFly: 1, defBonus: 0, hitPenalty: 0, ventDamage: 0, base: '#5db4e8', dark: '#479ad4', glyph: 'waves' },
    vent:   { id: 'vent',   name: 'Ember Vent',  moveGround: 3, moveFly: 1, defBonus: 0, hitPenalty: 0,  ventDamage: 3, base: '#f0a35e', dark: '#dd8438', glyph: 'vent' }
  };
  EL.TERRAIN_LIST = ['plain', 'forest', 'ruin', 'road', 'water', 'vent'];

  // Twelve playable classes. skills lists the two class skills each one owns;
  // the twelve shared tactics skills further down can be used by anyone.
  EL.CLASSES = [
    { id: 'blade',   name: 'Blade Dancer',  move: 5, minR: 1, maxR: 1, dmg: 9,  hit: 90, def: 4, res: 3, crit: 15, hp: 24, atk: 'phys',  fly: false, color: '#e8452c', accent: '#ffd23e', weapon: 'twin-blades', helm: 'scarf',  skills: ['twin-fang', 'riposte-stance'], desc: 'Fast twin blades. High crit, fragile.' },
    { id: 'lancer',  name: 'Lancer',        move: 5, minR: 1, maxR: 1, dmg: 11, hit: 82, def: 5, res: 2, crit: 5,  hp: 28, atk: 'phys',  fly: false, color: '#2c7de8', accent: '#e8f4ff', weapon: 'spear',       helm: 'crest',  skills: ['piercing-thrust', 'skyward-leap'], desc: 'Long spear strikes ignore armor.' },
    { id: 'archer',  name: 'Longbow Archer',move: 5, minR: 2, maxR: 3, dmg: 9,  hit: 88, def: 3, res: 3, crit: 10, hp: 22, atk: 'phys',  fly: false, color: '#3fae4a', accent: '#ffe9a8', weapon: 'longbow',     helm: 'hood',   skills: ['deadeye-shot', 'volley'], desc: 'Long range arrows from any tile.' },
    { id: 'mage',    name: 'Ember Mage',    move: 5, minR: 1, maxR: 2, dmg: 11, hit: 85, def: 2, res: 6, crit: 5,  hp: 21, atk: 'magic', fly: false, color: '#f2741d', accent: '#fff3b0', weapon: 'orb-staff',   helm: 'pointy', skills: ['fire-lance', 'ember-blast'], desc: 'Fire magic melts armor, not people.' },
    { id: 'cleric',  name: 'Frost Cleric',  move: 5, minR: 1, maxR: 2, dmg: 7,  hit: 88, def: 3, res: 6, crit: 0,  hp: 23, atk: 'magic', fly: false, color: '#7fd4e8', accent: '#ffffff', weapon: 'mace-staff',  helm: 'hood',   skills: ['mending-light', 'frost-bolt'], desc: 'Heals allies, chills foes.' },
    { id: 'warden',  name: 'Shield Warden', move: 4, minR: 1, maxR: 1, dmg: 8,  hit: 80, def: 9, res: 4, crit: 0,  hp: 34, atk: 'phys',  fly: false, color: '#5b7de8', accent: '#cfd8ff', weapon: 'shield',      helm: 'greathelm', skills: ['bulwark', 'shield-bash'], desc: 'A walking wall. Soaks every hit.' },
    { id: 'rider',   name: 'Sky Rider',     move: 7, minR: 1, maxR: 1, dmg: 10, hit: 85, def: 4, res: 3, crit: 10, hp: 25, atk: 'phys',  fly: true,  color: '#b04ae8', accent: '#f3d9ff', weapon: 'lance',       helm: 'wingcap', skills: ['dive-strike', 'tailwind'], desc: 'Flies over water and vents. Move 7.' },
    { id: 'rogue',   name: 'Shadow Rogue',  move: 6, minR: 1, maxR: 1, dmg: 10, hit: 92, def: 3, res: 3, crit: 25, hp: 22, atk: 'phys',  fly: false, color: '#3a3f5e', accent: '#ff5e8a', weapon: 'dagger',      helm: 'mask',   skills: ['shadow-strike', 'smoke-step'], desc: 'Crit machine. Move 6, hits like a truck.' },
    { id: 'sage',    name: 'Rune Sage',     move: 5, minR: 1, maxR: 3, dmg: 10, hit: 84, def: 2, res: 7, crit: 5,  hp: 21, atk: 'magic', fly: false, color: '#2ce8c8', accent: '#eafffb', weapon: 'rune-book',   helm: 'crown',  skills: ['rune-blast', 'chain-spark-sage'], desc: 'Long-range runes. Loves relay chains.' },
    { id: 'paladin', name: 'Hammer Paladin',move: 4, minR: 1, maxR: 1, dmg: 13, hit: 76, def: 7, res: 5, crit: 5,  hp: 30, atk: 'phys',  fly: false, color: '#ffd23e', accent: '#fff7d6', weapon: 'hammer',      helm: 'greathelm', skills: ['judgement', 'consecrate'], desc: 'Slow, huge hits, shrugs off magic.' },
    { id: 'sniper',  name: 'Crossbow Sniper',move: 5, minR: 3, maxR: 4, dmg: 12, hit: 86, def: 2, res: 2, crit: 15, hp: 20, atk: 'phys', fly: false, color: '#8a6d3b', accent: '#ffe1a8', weapon: 'crossbow',    helm: 'cap',    skills: ['long-shot', 'marked-target'], desc: 'Range 3-4. One shot, one lesson.' },
    { id: 'pyro',    name: 'Pyro Knight',   move: 5, minR: 1, maxR: 1, dmg: 12, hit: 80, def: 6, res: 3, crit: 10, hp: 27, atk: 'phys',  fly: false, color: '#d92626', accent: '#ffb03e', weapon: 'flame-sword', helm: 'horns',  skills: ['flame-cleave', 'immolate-stance'], desc: 'Burning blade. Splashes nearby foes.' }
  ];
  EL.CLASS_BY_ID = {};
  EL.CLASSES.forEach(function (c) { EL.CLASS_BY_ID[c.id] = c; });

  // 36 skills total: 24 class skills (2 each) + 12 shared tactics skills.
  // kind drives the engine in combat.js: strike / blast / heal / selfbuff /
  // allybuff / rally / debuff. cost is Focus, the per-unit resource.
  EL.SKILLS = [
    { id: 'twin-fang', name: 'Twin Fang', cls: 'blade', kind: 'strike', cost: 2, dmg: 4, hit: 0, crit: 10, desc: '+4 DMG, +10 CRIT strike.' },
    { id: 'riposte-stance', name: 'Riposte Stance', cls: 'blade', kind: 'selfbuff', cost: 2, buff: { def: 3 }, turns: 2, desc: '+3 DEF for 2 rounds.' },
    { id: 'piercing-thrust', name: 'Piercing Thrust', cls: 'lancer', kind: 'strike', cost: 3, dmg: 2, hit: 0, ignoreArmor: 0.5, desc: 'Strike ignoring half armor.' },
    { id: 'skyward-leap', name: 'Skyward Leap', cls: 'lancer', kind: 'strike', cost: 2, dmg: 1, hit: 5, rangeBonus: 1, desc: 'Strike at +1 range.' },
    { id: 'deadeye-shot', name: 'Deadeye Shot', cls: 'archer', kind: 'strike', cost: 2, dmg: 3, hit: 10, crit: 10, desc: '+3 DMG +10 HIT +10 CRIT.' },
    { id: 'volley', name: 'Volley', cls: 'archer', kind: 'blast', cost: 4, dmg: 4, hit: -5, splash: 5, desc: 'Hit + splash 5 to neighbors.' },
    { id: 'fire-lance', name: 'Fire Lance', cls: 'mage', kind: 'strike', cost: 2, dmg: 5, hit: 0, desc: '+5 DMG fire strike.' },
    { id: 'ember-blast', name: 'Ember Blast', cls: 'mage', kind: 'blast', cost: 4, dmg: 5, hit: -5, splash: 6, desc: 'Big hit + splash 6.' },
    { id: 'mending-light', name: 'Mending Light', cls: 'cleric', kind: 'heal', cost: 2, heal: 9, desc: 'Heal an ally for 9 HP.' },
    { id: 'frost-bolt', name: 'Frost Bolt', cls: 'cleric', kind: 'strike', cost: 2, dmg: 3, hit: 10, debuff: { hit: -15 }, turns: 2, desc: '+3 DMG, foe -15 HIT.' },
    { id: 'bulwark', name: 'Bulwark', cls: 'warden', kind: 'selfbuff', cost: 3, buff: { def: 4, res: 2 }, turns: 2, desc: '+4 DEF +2 RES for 2 rounds.' },
    { id: 'shield-bash', name: 'Shield Bash', cls: 'warden', kind: 'strike', cost: 2, dmg: 3, hit: 5, debuff: { dmg: -3 }, turns: 2, desc: '+3 DMG, foe -3 DMG.' },
    { id: 'dive-strike', name: 'Dive Strike', cls: 'rider', kind: 'strike', cost: 2, dmg: 4, hit: 5, desc: '+4 DMG diving strike.' },
    { id: 'tailwind', name: 'Tailwind', cls: 'rider', kind: 'selfbuff', cost: 2, buff: { move: 2 }, turns: 2, desc: '+2 MOVE for 2 rounds.' },
    { id: 'shadow-strike', name: 'Shadow Strike', cls: 'rogue', kind: 'strike', cost: 2, dmg: 2, hit: 5, crit: 25, desc: '+2 DMG, +25 CRIT.' },
    { id: 'smoke-step', name: 'Smoke Step', cls: 'rogue', kind: 'selfbuff', cost: 2, buff: { hit: 15, def: 2 }, turns: 2, desc: '+15 HIT +2 DEF.' },
    { id: 'rune-blast', name: 'Rune Blast', cls: 'sage', kind: 'strike', cost: 3, dmg: 6, hit: -5, desc: '+6 DMG rune strike.' },
    { id: 'chain-spark-sage', name: 'Chain Spark', cls: 'sage', kind: 'strike', cost: 3, dmg: 2, hit: 10, chainDouble: true, desc: 'Chain bonus doubled.' },
    { id: 'judgement', name: 'Judgement', cls: 'paladin', kind: 'strike', cost: 3, dmg: 6, hit: -5, crit: 10, desc: '+6 DMG hammer strike.' },
    { id: 'consecrate', name: 'Consecrate', cls: 'paladin', kind: 'allybuff', cost: 3, buff: { def: 2, res: 2 }, turns: 2, range: 2, desc: 'Ally +2 DEF +2 RES.' },
    { id: 'long-shot', name: 'Long Shot', cls: 'sniper', kind: 'strike', cost: 3, dmg: 4, hit: 5, rangeBonus: 2, desc: 'Strike at +2 range.' },
    { id: 'marked-target', name: 'Marked Target', cls: 'sniper', kind: 'debuff', cost: 2, debuff: { def: -3, hit: -10 }, turns: 2, range: 4, desc: 'Foe -3 DEF -10 HIT.' },
    { id: 'flame-cleave', name: 'Flame Cleave', cls: 'pyro', kind: 'blast', cost: 3, dmg: 4, hit: 0, splash: 4, desc: '+4 DMG + splash 4.' },
    { id: 'immolate-stance', name: 'Immolate Stance', cls: 'pyro', kind: 'selfbuff', cost: 3, buff: { dmg: 3 }, turns: 2, desc: '+3 DMG for 2 rounds.' },
    { id: 'rallying-cry', name: 'Rallying Cry', cls: 'ALL', kind: 'rally', cost: 3, buff: { dmg: 2 }, turns: 2, radius: 3, desc: 'Allies in 3 tiles +2 DMG.' },
    { id: 'field-mend', name: 'Field Mend', cls: 'ALL', kind: 'heal', cost: 2, heal: 7, desc: 'Heal an ally for 7 HP.' },
    { id: 'keen-eye', name: 'Keen Eye', cls: 'ALL', kind: 'selfbuff', cost: 2, buff: { hit: 10 }, turns: 2, desc: '+10 HIT for 2 rounds.' },
    { id: 'iron-skin', name: 'Iron Skin', cls: 'ALL', kind: 'selfbuff', cost: 2, buff: { def: 2 }, turns: 2, desc: '+2 DEF for 2 rounds.' },
    { id: 'swift-boots', name: 'Swift Boots', cls: 'ALL', kind: 'selfbuff', cost: 2, buff: { move: 2 }, turns: 2, desc: '+2 MOVE for 2 rounds.' },
    { id: 'power-surge', name: 'Power Surge', cls: 'ALL', kind: 'strike', cost: 3, dmg: 4, hit: 0, desc: '+4 DMG strike.' },
    { id: 'focus-bolt', name: 'Focus Bolt', cls: 'ALL', kind: 'strike', cost: 2, dmg: 3, hit: 5, magic: true, desc: '+3 DMG magic strike.' },
    { id: 'crippling-shot', name: 'Crippling Shot', cls: 'ALL', kind: 'strike', cost: 3, dmg: 2, hit: 5, debuff: { dmg: -3 }, turns: 2, desc: '+2 DMG, foe -3 DMG.' },
    { id: 'smoke-veil', name: 'Smoke Veil', cls: 'ALL', kind: 'debuff', cost: 2, debuff: { hit: -15, def: -1 }, turns: 2, range: 3, desc: 'Foe -15 HIT -1 DEF.' },
    { id: 'second-wind', name: 'Second Wind', cls: 'ALL', kind: 'heal', cost: 3, heal: 8, selfOnly: true, desc: 'Heal self for 8 HP.' },
    { id: 'chain-spark', name: 'Chain Spark', cls: 'ALL', kind: 'strike', cost: 3, dmg: 2, hit: 10, chainDouble: true, desc: 'Chain bonus doubled.' },
    { id: 'last-stand', name: 'Last Stand', cls: 'ALL', kind: 'selfbuff', cost: 3, buff: { dmg: 3, def: 2 }, turns: 2, desc: '+3 DMG +2 DEF.' }
  ];
  EL.SKILL_BY_ID = {};
  EL.SKILLS.forEach(function (s) { EL.SKILL_BY_ID[s.id] = s; });
  EL.SHARED_SKILLS = EL.SKILLS.filter(function (s) { return s.cls === 'ALL'; });

  // Fourteen foe kinds; the last three are the campaign bosses. Bosses get a
  // phase change at half health in combat.js (bossPhase2 flag + stat boost).
  EL.ENEMIES = [
    { id: 'raider', name: 'Ember Raider', move: 5, minR: 1, maxR: 1, dmg: 8,  hit: 82, def: 3, res: 2, crit: 5,  hp: 20, atk: 'phys',  fly: false, color: '#c22e2e', accent: '#ffb03e', weapon: 'axe',      helm: 'horns',  desc: 'Basic melee raider.' },
    { id: 'spearling', name: 'Spearling', move: 5, minR: 1, maxR: 1, dmg: 9,  hit: 80, def: 4, res: 2, crit: 5,  hp: 22, atk: 'phys',  fly: false, color: '#a83ec2', accent: '#ffd9ff', weapon: 'spear',    helm: 'crest',  desc: 'Patient spear fighter.' },
    { id: 'longshot', name: 'Longshot', move: 5, minR: 2, maxR: 3, dmg: 8,  hit: 84, def: 2, res: 2, crit: 10, hp: 18, atk: 'phys',  fly: false, color: '#c2a12e', accent: '#fff3b0', weapon: 'longbow',  helm: 'hood',   desc: 'Ranged harrier.' },
    { id: 'acolyte', name: 'Ember Acolyte', move: 5, minR: 1, maxR: 2, dmg: 9, hit: 82, def: 2, res: 5, crit: 5,  hp: 18, atk: 'magic', fly: false, color: '#e85e2c', accent: '#ffe1c2', weapon: 'orb-staff',helm: 'pointy', desc: 'Fire acolyte. Burns armor.' },
    { id: 'brute', name: 'Cinder Brute', move: 4, minR: 1, maxR: 1, dmg: 9, hit: 74, def: 5, res: 2, crit: 5,  hp: 24, atk: 'phys',  fly: false, color: '#8a3324', accent: '#ffb03e', weapon: 'maul',     helm: 'horns',  desc: 'Slow giant. Huge hits.' },
    { id: 'stinger', name: 'Stinger', move: 6, minR: 1, maxR: 1, dmg: 7,  hit: 90, def: 2, res: 2, crit: 15, hp: 17, atk: 'phys',  fly: false, color: '#2cb87a', accent: '#d9ffe9', weapon: 'dagger',   helm: 'mask',   desc: 'Fast, stingy, fragile.' },
    { id: 'hexcaller', name: 'Hexcaller', move: 5, minR: 1, maxR: 2, dmg: 9, hit: 80, def: 2, res: 6, crit: 5,  hp: 18, atk: 'magic', fly: false, color: '#7a2ce8', accent: '#e3d9ff', weapon: 'rune-book',helm: 'crown',  desc: 'Hexes from range 2.' },
    { id: 'shieldbearer', name: 'Shieldbearer', move: 4, minR: 1, maxR: 1, dmg: 7,  hit: 80, def: 8, res: 4, crit: 0,  hp: 27, atk: 'phys',  fly: false, color: '#546e8a', accent: '#cfd8ff', weapon: 'shield',   helm: 'greathelm', desc: 'Living wall. DEF 8.' },
    { id: 'shaman', name: 'Ember Shaman', move: 5, minR: 1, maxR: 2, dmg: 6,  hit: 84, def: 2, res: 5, crit: 0,  hp: 19, atk: 'magic', fly: false, color: '#e82c8a', accent: '#ffd9ec', weapon: 'mace-staff', helm: 'hood',   healPower: 8, desc: 'Heals wounded allies.' },
    { id: 'lancerider', name: 'Lancerider', move: 7, minR: 1, maxR: 1, dmg: 10, hit: 84, def: 4, res: 3, crit: 10, hp: 24, atk: 'phys',  fly: true,  color: '#8a2ce8', accent: '#ffd9ff', weapon: 'lance',    helm: 'wingcap', desc: 'Flying lancer. Move 7.' },
    { id: 'deadeye', name: 'Deadeye', move: 5, minR: 3, maxR: 4, dmg: 11, hit: 84, def: 2, res: 2, crit: 15, hp: 19, atk: 'phys',  fly: false, color: '#6e5a2c', accent: '#ffe1a8', weapon: 'crossbow', helm: 'cap',    desc: 'Snipes from range 4.' },
    { id: 'tyrant', name: 'Ember Tyrant', move: 5, minR: 1, maxR: 2, dmg: 10, hit: 85, def: 6, res: 5, crit: 10, hp: 40, atk: 'magic', fly: false, color: '#ff2e2e', accent: '#ffd23e', weapon: 'flame-sword', helm: 'horns', boss: true, desc: 'BOSS. Enrages below half HP.' },
    { id: 'queen', name: 'Cinder Queen', move: 6, minR: 2, maxR: 3, dmg: 11, hit: 88, def: 4, res: 7, crit: 15, hp: 50, atk: 'magic', fly: true, color: '#ff5e8a', accent: '#ffd23e', weapon: 'orb-staff', helm: 'crown', boss: true, desc: 'BOSS. Flying. Enrages below half HP.' },
    { id: 'golem', name: 'Magma Golem', move: 4, minR: 1, maxR: 1, dmg: 10, hit: 80, def: 5, res: 4, crit: 5, hp: 46, atk: 'phys', fly: false, color: '#b33a1a', accent: '#ffc23e', weapon: 'maul', helm: 'greathelm', boss: true, desc: 'BOSS. A walking volcano.' }
  ];
  EL.ENEMY_BY_ID = {};
  EL.ENEMIES.forEach(function (e) { EL.ENEMY_BY_ID[e.id] = e; });
  EL.BOSSES = EL.ENEMIES.filter(function (e) { return e.boss; });

  // The counting title. Footer strips in every screenshot print exactly this.
  EL.TITLE_COUNTS = {
    maps: 8, classes: 12, skills: 36, foes: 14, bosses: 3, terrains: 6
  };
  EL.TITLE_LINE = 'Emberline Tactics — chained units strike harder: hold the beacon · 8 maps · 12 classes · 36 skills · 14 foes · 3 bosses';
  EL.FOOTER_LINE = EL.TITLE_LINE;

  EL.classOf = function (unit) {
    return unit.team === 'player' ? EL.CLASS_BY_ID[unit.kind] : EL.ENEMY_BY_ID[unit.kind];
  };
  EL.skillsFor = function (unit) {
    var out = [];
    var def = EL.CLASS_BY_ID[unit.kind];
    if (def) def.skills.forEach(function (id) { out.push(EL.SKILL_BY_ID[id]); });
    EL.SHARED_SKILLS.forEach(function (s) { out.push(s); });
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
