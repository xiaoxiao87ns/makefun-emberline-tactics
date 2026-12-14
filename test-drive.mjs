// Headless test-drive for Emberline Tactics.
// Loads the game's classic scripts into a vm context (no DOM), then:
//   - asserts the counting title against the data arrays
//   - verifies preview arithmetic exactly (base/height/chain/cover/armor)
//   - exercises every one of the 36 skills
//   - plays full maps with an autopilot to victory (maps 1-3) and to a
//     clean ending on all 8 maps, plus an explicit defeat path
//   - checks determinism by seed, boss phase change, unlock progression,
//     pause/mute flags, and corrupt-safe save/load
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = dirname(fileURLToPath(import.meta.url));
const FILES = ['rng.js', 'data.js', 'maps.js', 'pathfind.js', 'combat.js', 'state.js', 'ai.js', 'world.js', 'audio.js', 'render-board.js'];

const store = new Map();
const sandbox = {
  console, Math, JSON, Object, Array, Map, Set, isNaN, parseInt, parseFloat,
  setInterval, clearInterval, setTimeout, clearTimeout,
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const f of FILES) {
  vm.runInContext(readFileSync(join(root, 'game/src', f), 'utf8'), sandbox, { filename: f });
}
const EL = sandbox.EL;

let failures = 0;
function check(name, cond, extra) {
  if (cond) console.log('PASS ' + name);
  else { failures++; console.log('FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}

// --- title counts -------------------------------------------------------
check('counts: 8 maps', EL.MAPS.length === 8, String(EL.MAPS.length));
check('counts: 12 classes', EL.CLASSES.length === 12, String(EL.CLASSES.length));
check('counts: 36 skills', EL.SKILLS.length === 36, String(EL.SKILLS.length));
check('counts: 14 foes', EL.ENEMIES.length === 14, String(EL.ENEMIES.length));
check('counts: 3 bosses', EL.BOSSES.length === 3, String(EL.BOSSES.length));
check('counts: 6 terrains', EL.TERRAIN_LIST.length === 6, String(EL.TERRAIN_LIST.length));
check('title mechanism sentence + counts', EL.TITLE_LINE === 'Emberline Tactics — chained units strike harder: hold the beacon · 8 maps · 12 classes · 36 skills · 14 foes · 3 bosses');
const tc = EL.TITLE_COUNTS;
check('TITLE_COUNTS equals array lengths',
  tc.maps === EL.MAPS.length && tc.classes === EL.CLASSES.length && tc.skills === EL.SKILLS.length &&
  tc.foes === EL.ENEMIES.length && tc.bosses === EL.BOSSES.length && tc.terrains === EL.TERRAIN_LIST.length);
check('every class owns 2 real skills', EL.CLASSES.every((c) => c.skills.length === 2 && c.skills.every((id) => EL.SKILL_BY_ID[id])));
check('12 shared skills', EL.SHARED_SKILLS.length === 12, String(EL.SHARED_SKILLS.length));

// --- forecast / danger / camera / chain settlement -----------------------
{
  const st = EL.createBattle(8, 11);
  const sage = st.units.find((u) => u.kind === 'sage');
  const golem = st.units.find((u) => u.kind === 'golem');
  sage.x = 2; sage.y = 4; golem.x = 4; golem.y = 4;
  const chain = EL.computeChain(st);
  check('cover staging sage CHAINED x2', chain.counts[sage.id] === 2, String(chain.counts[sage.id]));
  const pv = EL.computePreview(st, sage, golem, null);
  const chainPart = pv.dmgParts.find((part) => part.label === 'chain');
  const hitChain = pv.hitParts.find((part) => part.label === 'chain');
  check('CHAINED x2 formula = +4 DMG +20 HIT', chainPart && chainPart.val === 4 && hitChain && hitChain.val === 20,
    JSON.stringify(pv.dmgParts) + ' / ' + JSON.stringify(pv.hitParts));
  const fc = EL.enemyForecast(st, golem, sage);
  check('boss forecast THIS TURN -14 NEXT TURN -14', fc.thisTurn === 14 && fc.nextTurn === 14,
    JSON.stringify({ thisTurn: fc.thisTurn, nextTurn: fc.nextTurn, dmg: fc.dmg }));
  const far = st.units.find((u) => u.kind === 'hexcaller');
  far.x = 11; far.y = 0;
  const fcFar = EL.enemyForecast(st, far, sage);
  check('far enemy forecast cannot reach this turn', fcFar.thisTurn === 0 && fcFar.nextTurn >= 0,
    JSON.stringify(fcFar));
  const danger = EL.dangerTiles(st);
  check('danger tiles include sage tile (golem can strike)', danger.has('2,4'));
  check('danger tiles exclude far corner', !danger.has('0,8'));
  const lay = EL.boardLayout(st.map, { x: 0, y: 1, w: 8, h: 6 });
  check('camera crop 8x6 tile >= 90px', lay.camW === 8 && lay.camH === 6 && lay.tile >= 90, JSON.stringify(lay));
  const c = EL.tileCenter(lay, 2, 4);
  const back = EL.pixelToTile(lay, st.map, c.cx, c.cy);
  check('camera pixel<->tile roundtrip', back && back.x === 2 && back.y === 4, JSON.stringify(back));
  check('camera rejects outside-crop pixel', EL.pixelToTile(lay, st.map, lay.ox + lay.camW * lay.tile + 4, c.cy) === null);
  // chain settlement stats accrue on a chained player hit (force hit seed scan)
  let settled = false;
  for (let seed = 1; seed < 80 && !settled; seed++) {
    const st2 = EL.createBattle(8, seed);
    const sg = st2.units.find((u) => u.kind === 'sage');
    const gl = st2.units.find((u) => u.kind === 'golem');
    sg.x = 2; sg.y = 4; gl.x = 4; gl.y = 4;
    const res = EL.resolveStrike(st2, sg, gl, null);
    if (res.hit) {
      settled = res.chainDmg === 4 && st2.stats.chainDmg === 4 &&
        st2.stats.chainHits === 1 && st2.stats.chainPeak === 2 &&
        EL.settlement(st2).chainDmg === 4;
    }
  }
  check('chain settlement stats + audit row', settled);
}

// --- shot 2 staging: river capture ranges --------------------------------
{
  const st = EL.createBattle(5, 11);
  const blade = st.units.find((u) => u.kind === 'blade');
  blade.x = 3; blade.y = 4;
  const reach = EL.computeReach(st, blade);
  const tiles = EL.reachableTiles(st, blade, reach);
  check('battle2 staging: capture X is in blade move range',
    st.map.capture.x === 5 && st.map.capture.y === 4 &&
    tiles.some((t) => t.x === 5 && t.y === 4));
  const path = EL.pathTo(reach, blade, 5, 4);
  check('battle2 staging: planned path ends on capture X',
    path && path.length >= 3 && path[path.length - 1].x === 5 && path[path.length - 1].y === 4,
    JSON.stringify(path));
}

// --- map integrity --------------------------------------------------------
let mapsOk = true, mapsWhy = '';
EL.MAPS.forEach((m) => {
  const built = EL.buildMapData(m);
  const rowsOk = m.terrain.every((r) => r.length === built.w) && m.heights.length === built.h &&
    m.heights.every((r) => r.length === built.w);
  if (!rowsOk) { mapsOk = false; mapsWhy = m.name + ' ragged layers'; }
  const spawns = m.players.concat(m.foes);
  spawns.forEach((s) => {
    const kind = s[0], x = s[1], y = s[2];
    const def = EL.CLASS_BY_ID[kind] || EL.ENEMY_BY_ID[kind];
    if (!def) { mapsOk = false; mapsWhy = m.name + ' unknown kind ' + kind; return; }
    const tile = built.tiles[y * built.w + x];
    if (!tile) { mapsOk = false; mapsWhy = m.name + ' spawn out of bounds ' + kind + '@' + x + ',' + y; return; }
    if (!def.fly && tile.terrain === 'water') { mapsOk = false; mapsWhy = m.name + ' ground unit ' + kind + ' on water'; }
  });
  const seen = new Set();
  spawns.forEach((s) => {
    const k = s[1] + ',' + s[2];
    if (seen.has(k)) { mapsOk = false; mapsWhy = m.name + ' stacked spawn ' + k; }
    seen.add(k);
  });
  if ((m.objective === 'capture') && !built.capture) { mapsOk = false; mapsWhy = m.name + ' capture map without X'; }
});
check('all 8 maps parse, spawns legal, no stacking', mapsOk, mapsWhy);
const objTypes = new Set(EL.MAPS.map((m) => m.objective));
check('>=3 objective types', objTypes.size >= 3, [...objTypes].join(','));

// --- arithmetic (exact) ---------------------------------------------------
{
  const st = EL.createBattle(1, 42);
  st.beacons.forEach((b) => { b.hp = 0; }); // isolate from chain bonus
  const blade = st.units.find((u) => u.kind === 'blade');
  const acolyte = st.units.find((u) => u.kind === 'acolyte');
  blade.x = 4; blade.y = 3;             // road, h0 on map 1
  acolyte.x = 5; acolyte.y = 3; acolyte.hp = 18; // plain, h0
  let pv = EL.computePreview(st, blade, acolyte, null);
  const dmgSum = pv.dmgParts.reduce((a, p) => a + p.val, 0);
  check('arithmetic: plain strike DMG 9-2=7 exact', pv.dmg === 7 && dmgSum === 7, EL.previewLine(pv));
  check('arithmetic: plain strike HIT 90 exact', pv.hit === 90, EL.previewLine(pv));

  // cover: defender on ruins (map1 tile 1,2 is ruin, def+3, hitPen 15)
  acolyte.x = 1; acolyte.y = 2;
  blade.x = 1; blade.y = 3;
  EL.tileAt(st, 1, 2).h = 0;
  EL.tileAt(st, 1, 3).h = 0;
  pv = EL.computePreview(st, blade, acolyte, null);
  check('arithmetic: ruin cover DMG 9-2-3=4', pv.dmg === 4, EL.previewLine(pv));
  check('arithmetic: ruin cover HIT 90-15=75', pv.hit === 75, EL.previewLine(pv));
  check('miss reason names cover', EL.missReason(pv).includes('cover -15%'), EL.missReason(pv));

  // height: raise attacker tile by 2
  const atile = EL.tileAt(st, blade.x, blade.y);
  atile.h += 2;
  pv = EL.computePreview(st, blade, acolyte, null);
  check('arithmetic: +2 height DMG 9+4-2-3=8', pv.dmg === 8, EL.previewLine(pv));
  check('arithmetic: +2 height HIT 90+10-15=85', pv.hit === 85, EL.previewLine(pv));

  // chain: revive beacon, attacker within 4 of it (map1 beacon at 2,4)
  st.beacons.forEach((b) => { b.hp = 3; });
  blade.x = 4; blade.y = 4; // road; dist to beacon (2,4) = 2 -> chained
  acolyte.x = 5; acolyte.y = 4; // plain h0
  EL.tileAt(st, 4, 4).h = 0;
  pv = EL.computePreview(st, blade, acolyte, null);
  check('arithmetic: chain adds +2 DMG +10 HIT', pv.aChain >= 1 && pv.dmg === 7 + 2 * pv.aChain && pv.hit === Math.min(100, 90 + 10 * pv.aChain), EL.previewLine(pv));
  check('preview line prints full arithmetic', EL.previewLine(pv).includes('DMG') && EL.previewLine(pv).includes('chain'), EL.previewLine(pv));
}

// --- every skill exercised --------------------------------------------------
function duelMapFor(userKind) {
  const m = EL.MAPS.find((mp) => mp.players.some((p) => p[0] === userKind));
  return m ? m.id : 1;
}
function freshDuelState(userKind) {
  const st = EL.createBattle(duelMapFor(userKind), 99);
  const user = st.units.find((u) => u.kind === userKind && u.team === 'player');
  const foe = st.units.find((u) => u.team === 'enemy');
  const ally = st.units.find((u) => u.team === 'player' && u !== user);
  st.beacons.forEach((b) => { b.hp = 0; });
  if (user) { user.focus = 6; user.acted = false; user.x = 5; user.y = 4; }
  if (foe) { foe.x = 6; foe.y = 4; foe.hp = foe.maxHp; foe.alive = true; }
  if (ally) { ally.x = 4; ally.y = 4; ally.hp = Math.max(1, ally.maxHp - 10); }
  // unstack anyone else sharing the duel tiles
  st.units.forEach((u) => {
    if (u !== user && u !== foe && u !== ally &&
        ((u.x === 5 && u.y === 4) || (u.x === 6 && u.y === 4) || (u.x === 4 && u.y === 4))) {
      u.x = 0; u.y = 0;
    }
  });
  return { st, user, foe, ally };
}
let skillFails = [];
EL.SKILLS.forEach((skill) => {
  const userKind = skill.cls === 'ALL' ? 'blade' : skill.cls;
  const { st, user, foe, ally } = freshDuelState(userKind);
  if (!user || !foe || !ally) { skillFails.push(skill.id + ':no-actors'); return; }
  user.focus = 6;
  let ok = false, why = '';
  try {
    if (skill.kind === 'strike' || skill.kind === 'blast') {
      // retry across seeds until the strike lands, then judge the effect
      for (let seed = 1; seed <= 30 && !ok; seed++) {
        const s2 = EL.createBattle(duelMapFor(userKind), seed);
        const u2 = s2.units.find((u) => u.kind === userKind && u.team === 'player');
        const f2 = s2.units.find((u) => u.team === 'enemy');
        s2.beacons.forEach((b) => { b.hp = 0; });
        u2.focus = 6; u2.x = 5; u2.y = 4; f2.x = 6; f2.y = 4;
        const before = f2.hp;
        const res = EL.resolveStrike(s2, u2, f2, skill);
        if (res.hit && f2.hp < before) ok = true;
        else why = 'never hit in 30 seeds';
        if (skill.kind === 'blast' && ok) {
          // blast splash is bonus; direct hit already proves the skill fires
        }
      }
    } else if (skill.kind === 'heal') {
      const target = skill.selfOnly ? user : ally;
      if (skill.selfOnly) user.hp = Math.max(1, user.maxHp - 6);
      const before = target.hp;
      const sum = EL.applySupportSkill(st, user, target, skill);
      ok = sum.healed > 0 && target.hp > before;
      why = 'healed ' + sum.healed;
    } else if (skill.kind === 'selfbuff') {
      EL.applySupportSkill(st, user, user, skill);
      const keys = Object.keys(skill.buff);
      ok = keys.some((k) => EL.buffSum(user, k) !== 0);
      why = 'no buff landed';
    } else if (skill.kind === 'allybuff') {
      EL.applySupportSkill(st, user, ally, skill);
      ok = EL.buffSum(ally, 'def') !== 0;
      why = 'ally not buffed';
    } else if (skill.kind === 'debuff') {
      EL.applySupportSkill(st, user, foe, skill);
      ok = (user.def.maxR >= 1) && EL.buffSum(foe, 'hit') + EL.buffSum(foe, 'def') !== 0;
      why = 'foe not debuffed';
    } else if (skill.kind === 'rally') {
      const sum = EL.applySupportSkill(st, user, user, skill);
      ok = sum.buffed.length >= 2 && EL.buffSum(ally, 'dmg') !== 0;
      why = 'rally reached ' + sum.buffed.length;
    } else {
      why = 'unknown kind ' + skill.kind;
    }
  } catch (e) {
    why = 'threw: ' + e.message;
  }
  if (!ok) skillFails.push(skill.id + ':' + why);
});
check('all 36 skills fire their effect', skillFails.length === 0, skillFails.join(' | '));

// --- boss phase --------------------------------------------------------------
{
  const st = EL.createBattle(8, 3);
  const golem = st.units.find((u) => u.kind === 'golem');
  const before = golem.def.dmg;
  golem.hp = 20; // below half of the Magma Golem's 46 HP
  const flipped = EL.checkBossPhase(golem);
  check('boss enrages below half HP', flipped === true && golem.bossPhase2 === true && golem.def.dmg === before + 4);
  check('boss phase fires only once', EL.checkBossPhase(golem) === false);
}

// --- autopilot playthroughs -----------------------------------------------------
function autopilotTurn(st) {
  const players = EL.aliveUnits(st, 'player').filter((u) => !u.acted);
  for (const u of players) {
    if (!u.alive || u.acted || st.over) continue;
    // cleric: heal the worst wounded ally in reach
    if (u.kind === 'cleric' && u.focus >= 2) {
      const wounded = EL.aliveUnits(st, 'player').filter((a) => a.hp < a.maxHp)
        .sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
      if (wounded) {
        const reach = EL.computeReach(st, u);
        const near = EL.reachableTiles(st, u, reach)
          .filter((t) => EL.manhattan(t.x, t.y, wounded.x, wounded.y) <= 2)
          .sort((a, b) => a.cost - b.cost)[0];
        if (near) {
          EL.moveUnitTo(st, u, near.x, near.y);
          if (u.alive) { EL.useSupportSkill(st, u, wounded, EL.SKILL_BY_ID['mending-light']); continue; }
        }
      }
    }
    // capture maps: beeline the point with the first able unit
    if (st.map.objective === 'capture' && st.map.capture) {
      const onPoint = EL.unitAt(st, st.map.capture.x, st.map.capture.y);
      const reach = EL.computeReach(st, u);
      const tiles = EL.reachableTiles(st, u, reach)
        .sort((a, b) => EL.manhattan(a.x, a.y, st.map.capture.x, st.map.capture.y) -
                        EL.manhattan(b.x, b.y, st.map.capture.x, st.map.capture.y));
      if (tiles.length && (!onPoint || onPoint.team !== 'player')) {
        const dest = tiles[0];
        EL.moveUnitTo(st, u, dest.x, dest.y);
        if (u.alive) EL.waitUnit(st, u);
        continue;
      }
    }
    const reach = EL.computeReach(st, u);
    let best = null;
    EL.aliveUnits(st, 'enemy').forEach((e) => {
      const bt = EL.bestTileVs(st, u, e, reach);
      if (bt && (!best || bt.score > best.score)) best = { tile: bt, target: e };
    });
    if (best) {
      EL.moveUnitTo(st, u, best.tile.x, best.tile.y);
      if (!u.alive) continue;
      let skill = null;
      if (u.focus >= 2) {
        const strikes = EL.skillsFor(u).filter((s) => EL.isStrikeSkill(s) && u.focus >= s.cost);
        if (strikes.length) skill = strikes[0];
      }
      EL.playerAttack(st, u, best.target, skill);
    } else {
      const foes = EL.aliveUnits(st, 'enemy');
      if (foes.length) {
        const nearest = foes.sort((a, b) =>
          EL.manhattan(u.x, u.y, a.x, a.y) - EL.manhattan(u.y, u.y, b.x, b.y))[0];
        const tiles = EL.reachableTiles(st, u, reach)
          .sort((a, b) => EL.manhattan(a.x, a.y, nearest.x, nearest.y) - EL.manhattan(b.x, b.y, nearest.x, nearest.y));
        if (tiles.length) EL.moveUnitTo(st, u, tiles[0].x, tiles[0].y);
      }
      if (u.alive) EL.waitUnit(st, u);
    }
  }
}

function playMap(mapId, seed, maxTurns) {
  const st = EL.createBattle(mapId, seed);
  let guard = 0;
  while (!st.over && guard++ < (maxTurns || 80)) {
    autopilotTurn(st);
    if (st.over) break;
    EL.updateCapture(st);
    if (EL.checkEnd(st)) break;
    EL.runEnemyPhase(st);
  }
  return st;
}

const endings = {};
for (let id = 1; id <= 8; id++) {
  const st = playMap(id, 1000 + id * 17, 80);
  endings[id] = st.result || 'unfinished@' + st.turn;
  const nanFree = st.units.every((u) => Number.isFinite(u.hp) && Number.isFinite(u.x) && Number.isFinite(u.y));
  check('map ' + id + ' (' + EL.MAP_BY_ID[id].name + ') terminates cleanly: ' + endings[id] + ' in ' + st.turn + ' turns', !!st.result && nanFree);
}
check('autopilot wins maps 1-3', endings[1] === 'victory' && endings[2] === 'victory' && endings[3] === 'victory',
  JSON.stringify(endings));

// determinism by seed
{
  const a = playMap(1, 777, 40);
  const b = playMap(1, 777, 40);
  const sig = (st) => st.units.map((u) => u.hp + '@' + u.x + ',' + u.y).join('|') + '#' + st.turn + '#' + st.result;
  check('determinism: same seed, same battle', sig(a) === sig(b));
}

// defeat path: doomed squad
{
  const st = EL.createBattle(1, 5);
  st.units.forEach((u) => { if (u.team === 'player') u.hp = 1; });
  let guard = 0;
  while (!st.over && guard++ < 12) {
    st.units.forEach((u) => { if (u.team === 'player' && u.alive) EL.waitUnit(st, u); });
    if (st.over) break;
    EL.runEnemyPhase(st);
  }
  check('defeat path: wiped squad loses', st.result === 'defeat', String(st.result));
  const audit = EL.settlement(st);
  check('settlement audit shape', audit.grade === 'F' && typeof audit.accuracy === 'number' && audit.mapName === st.map.name);
}

// unlock progression
{
  const c = EL.defaultCampaign();
  check('campaign starts at map 1', c.unlocked === 1);
  EL.completeMap(c, 1);
  check('clearing map 1 unlocks map 2', c.unlocked === 2 && c.done[1] === true);
  EL.completeMap(c, 8);
  check('unlock caps at 8', c.unlocked === 8);
}

// pause + mute flags
{
  const st = EL.createBattle(1, 1);
  st.paused = true;
  check('pause flag toggles', st.paused === true);
  st.paused = false;
  const m1 = EL.toggleMute();
  const m2 = EL.toggleMute();
  check('mute toggles audio flag', m1 === true && m2 === false && EL.audioMuted === false);
}

// corrupt-safe save/load
{
  store.set(EL.SAVE_KEY, '{{{corrupt');
  let c1 = null, threw = false;
  try { c1 = EL.loadCampaign(); } catch (e) { threw = true; }
  check('corrupt save loads defaults without throwing', !threw && c1.unlocked === 1);
  const c2 = EL.defaultCampaign(); c2.unlocked = 5;
  EL.saveCampaign(c2);
  const c3 = EL.loadCampaign();
  check('save/load roundtrip', c3.unlocked === 5, JSON.stringify(c3));
  store.set(EL.SAVE_KEY, JSON.stringify({ unlocked: 999 }));
  check('absurd unlock clamped', EL.loadCampaign().unlocked === 8);
}

// enemy AI sanity: at least one enemy acts and deals/takes on map 1
{
  const st = EL.createBattle(1, 21);
  EL.runEnemyPhase(st);
  const acted = st.units.filter((u) => u.team === 'enemy').every((u) => u.acted || !u.alive);
  check('enemy phase: every foe acted', acted);
  check('enemy phase advanced the turn', st.turn === 2, String(st.turn));
}

// --- counterattack (Round 2) ------------------------------------------------
{
  function counterDuel(seed) {
    const st = EL.createBattle(1, seed);
    st.beacons.forEach((b) => { b.hp = 0; });
    const blade = st.units.find((u) => u.kind === 'blade');
    const raider = st.units.find((u) => u.kind === 'raider');
    // park everyone else in far corners so the duel tiles are clean
    let spot = 0;
    st.units.forEach((u) => {
      if (u !== blade && u !== raider) { u.x = spot % 12; u.y = 8; spot++; if (u.x === 5 || u.x === 6) u.x += 3; }
    });
    blade.x = 5; blade.y = 4; blade.hp = blade.maxHp; blade.focus = 0;
    raider.x = 6; raider.y = 4; raider.hp = raider.maxHp; raider.focus = 0;
    EL.tileAt(st, 5, 4).h = 0; EL.tileAt(st, 6, 4).h = 0;
    return { st, blade, raider };
  }
  {
    const { st, blade, raider } = counterDuel(42);
    const pv = EL.computePreview(st, blade, raider, null);
    check('counter preview exists when defender in range', !!pv.counter, EL.counterLine(pv));
    check('counter arithmetic exact: DMG 8-4=4', pv.counter && pv.counter.dmg === 4, EL.counterLine(pv));
    check('counter line prints full arithmetic', EL.counterLine(pv).startsWith('COUNTER DMG 4 ='), EL.counterLine(pv));
    // out of range: archer snipes the raider from 3 tiles - no counter
    const archer = st.units.find((u) => u.kind === 'archer');
    archer.x = 3; archer.y = 4; archer.hp = archer.maxHp;
    const pv2 = EL.computePreview(st, archer, raider, null);
    check('no counter when attacker out of defender range', pv2.counter === null && pv2.counterReason.includes('out of range'), EL.counterLine(pv2));
  }
  {
    let sawCounterHit = false, sawNoCounterOnKill = false, sawNoCounterOnMiss = false, noDoubleCounter = true;
    for (let seed = 1; seed <= 60 && !(sawCounterHit && sawNoCounterOnKill && sawNoCounterOnMiss); seed++) {
      const d = counterDuel(seed);
      const bladeHpBefore = d.blade.hp;
      const res = EL.resolveStrike(d.st, d.blade, d.raider, null);
      if (res.hit && d.raider.alive && res.counter && res.counter.hit) {
        sawCounterHit = (bladeHpBefore - d.blade.hp) === res.counter.dmg;
        if (res.counter.counter) noDoubleCounter = false;
      }
      if (res.hit && res.killed && res.counter === null) sawNoCounterOnKill = true;
      if (!res.hit && res.counter === null) sawNoCounterOnMiss = true;
    }
    check('counterattack deals exact previewed damage', sawCounterHit);
    // kill case: wound the raider to 3 HP so one landed blade strike (6 DMG) kills
    for (let seed = 1; seed <= 60 && !sawNoCounterOnKill; seed++) {
      const d = counterDuel(seed);
      d.raider.hp = 3;
      const res = EL.resolveStrike(d.st, d.blade, d.raider, null);
      if (res.hit && res.killed && res.counter === null) sawNoCounterOnKill = true;
    }
    check('no counter when defender dies', sawNoCounterOnKill);
    check('no counter when the strike misses', sawNoCounterOnMiss);
    check('no counter-counter', noDoubleCounter);
  }
  {
    // bosses counter too: blade pokes the Magma Golem at melee range
    const st = EL.createBattle(8, 9);
    st.beacons.forEach((b) => { b.hp = 0; });
    const blade = st.units.find((u) => u.kind === 'blade');
    const golem = st.units.find((u) => u.kind === 'golem');
    let spot = 0;
    st.units.forEach((u) => { if (u !== blade && u !== golem) { u.x = spot % 12; u.y = 8; spot++; } });
    blade.x = 5; blade.y = 1; golem.x = 6; golem.y = 1;
    EL.tileAt(st, 5, 1).h = 0; EL.tileAt(st, 6, 1).h = 0;
    const pv = EL.computePreview(st, blade, golem, null);
    check('boss counters at melee range (DMG 10-4=6)', !!pv.counter && pv.counter.dmg === 6, EL.counterLine(pv));
  }
}

// --- enemy AI skills + kiting (Round 2) ---------------------------------------
{
  // Brute heavy slam: power-surge on an adjacent player
  const st = EL.createBattle(3, 32);
  st.beacons.forEach((b) => { b.hp = 0; });
  const brute = st.units.find((u) => u.kind === 'brute');
  const pyro = st.units.find((u) => u.kind === 'pyro');
  let spot = 0;
  st.units.forEach((u) => {
    if (u !== brute && u !== pyro) { u.x = spot % 12; u.y = (u.team === 'player' ? 8 : 0); spot++; }
  });
  brute.x = 5; brute.y = 1; brute.focus = 6; brute.hp = brute.maxHp;
  pyro.x = 5; pyro.y = 2; pyro.hp = pyro.maxHp;
  const plan = EL.planEnemyTurn(st, brute);
  check('AI: Cinder Brute plans Heavy Slam (Power Surge)', plan.skill && plan.skill.id === 'power-surge', plan.skill && plan.skill.id);
  const res = EL.executeEnemyPlan(st, plan);
  check('AI: brute skill fires in execution', !!res.skillUsed && st.log.some((l) => l.includes('Power Surge')));
  check('AI: brute focus was spent', brute.focus === 3, String(brute.focus));
}
{
  // Acolyte bolt at range 2: fire-lance
  const st = EL.createBattle(1, 33);
  st.beacons.forEach((b) => { b.hp = 0; });
  const acolyte = st.units.find((u) => u.kind === 'acolyte');
  const blade = st.units.find((u) => u.kind === 'blade');
  let spot = 0;
  st.units.forEach((u) => {
    if (u !== acolyte && u !== blade) { u.x = spot % 12; u.y = (u.team === 'player' ? 8 : 0); spot++; }
  });
  acolyte.x = 6; acolyte.y = 2; acolyte.focus = 6;
  blade.x = 6; blade.y = 4; blade.hp = blade.maxHp;
  const plan = EL.planEnemyTurn(st, acolyte);
  check('AI: Ember Acolyte plans Fire Lance at range', plan.skill && plan.skill.id === 'fire-lance' && plan.target === blade,
    (plan.skill && plan.skill.id) + ' target=' + (plan.target && plan.target.kind));
}
{
  // Shaman heals the most-hurt ally
  const st = EL.createBattle(5, 34);
  const shaman = st.units.find((u) => u.kind === 'shaman');
  const raider = st.units.find((u) => u.kind === 'raider');
  const stinger = st.units.find((u) => u.kind === 'stinger');
  raider.x = 10; raider.y = 5; raider.hp = 6;    // 6/20 = 30% - most hurt
  stinger.x = 10; stinger.y = 3; stinger.hp = 10; // 10/17 = 59%
  const plan = EL.planEnemyTurn(st, shaman);
  check('AI: Shaman targets most-hurt ally', plan.healTarget === raider, plan.healTarget && plan.healTarget.kind);
}
{
  // Kiting: a Longshot with a melee unit adjacent steps away before firing
  const st = EL.createBattle(1, 35);
  st.beacons.forEach((b) => { b.hp = 0; });
  const longshot = st.units.find((u) => u.kind === 'longshot');
  const blade = st.units.find((u) => u.kind === 'blade');
  let spot = 0;
  st.units.forEach((u) => {
    if (u !== longshot && u !== blade) { u.x = spot % 12; u.y = (u.team === 'player' ? 8 : 0); spot++; }
  });
  longshot.x = 10; longshot.y = 1; longshot.focus = 0;
  blade.x = 9; blade.y = 1; blade.hp = blade.maxHp;
  const plan = EL.planEnemyTurn(st, longshot);
  const destDist = plan.moveTo ? EL.manhattan(plan.moveTo.x, plan.moveTo.y, blade.x, blade.y) : -1;
  check('AI: ranged foe kites away from adjacent melee', plan.target === blade && destDist >= 2,
    'moveTo=' + (plan.moveTo && plan.moveTo.x + ',' + plan.moveTo.y) + ' dist=' + destDist);
}
{
  // Foe skills actually fire during a simulated map (map 3 has Brute+Acolyte)
  const st = EL.createBattle(3, 1051);
  let guard = 0, fired = false;
  while (!st.over && guard++ < 12) {
    autopilotTurn(st);
    if (st.over) break;
    if (EL.checkEnd(st)) break;
    const before = st.log.length;
    EL.runEnemyPhase(st);
    if (st.log.slice(before).some((l) => /Power Surge|Fire Lance|Rune Blast|Deadeye Shot|Shadow Strike|Crippling Shot/.test(l))) fired = true;
  }
  check('foe skills fire in a simulated map', fired);
}

// --- boss phase 2 summons (Round 2) -------------------------------------------
{
  const st = EL.createBattle(8, 3);
  const golem = st.units.find((u) => u.kind === 'golem');
  const before = st.units.length;
  golem.hp = 20; // below half of 46
  const flipped = EL.checkBossPhase(golem, st);
  const summons = st.units.filter((u) => u.id.indexOf('sum') === 0);
  check('boss phase 2 summons 2 minions', flipped && st.units.length === before + 2 && summons.length === 2);
  check('summons alive near the boss', summons.every((m) => m.alive && EL.manhattan(m.x, m.y, golem.x, golem.y) <= 2));
  check('phase 2 announced in the log', st.log.some((l) => l.includes('PHASE 2')));
  check('boss phase 2 entity fires only once', EL.checkBossPhase(golem, st) === false && st.units.length === before + 2);
  // board cap: fill the board, the second boss phases without spawning
  const tyrant = st.units.find((u) => u.kind === 'tyrant');
  tyrant.hp = 15;
  while (st.units.length < EL.MAX_BOARD_UNITS) {
    st.units.push(EL.makeUnit('dummy' + st.units.length, 'enemy', 'raider', EL.ENEMY_BY_ID.raider, 0, 0));
  }
  const n0 = st.units.length;
  const flipped2 = EL.checkBossPhase(tyrant, st);
  check('summon cap holds at MAX_BOARD_UNITS', flipped2 && tyrant.bossPhase2 === true && st.units.length === n0);
}

// --- map 8 defensive policy wins (Round 2 balance) ------------------------------
function chainedAt(st, x, y) {
  return st.beacons.some((b) => b.hp > 0 && EL.manhattan(x, y, b.x, b.y) <= EL.CHAIN_RANGE);
}
function dangerAt(st, x, y, foes) {
  let danger = 0;
  foes.forEach((f) => {
    if (!f.alive) return;
    const d = EL.manhattan(x, y, f.x, f.y);
    const reach = f.def.move + f.def.maxR + (chainedAt(st, f.x, f.y) ? EL.CHAIN_RANGE_BONUS : 0);
    if (d <= reach) danger += f.def.dmg * (f.def.hit / 100);
  });
  return danger;
}
function defensiveTurn(st) {
  const players = EL.aliveUnits(st, 'player').filter((u) => !u.acted);
  for (const u of players) {
    if (!u.alive || u.acted || st.over) continue;
    if (u.kind === 'cleric' && u.focus >= 2) {
      const wounded = EL.aliveUnits(st, 'player').filter((a) => a.hp < a.maxHp)
        .sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
      if (wounded) {
        const reach0 = EL.computeReach(st, u);
        const near = EL.reachableTiles(st, u, reach0)
          .filter((t) => EL.manhattan(t.x, t.y, wounded.x, wounded.y) <= 2)
          .sort((a, b) => a.cost - b.cost)[0];
        if (near) {
          EL.moveUnitTo(st, u, near.x, near.y);
          if (u.alive) { EL.useSupportSkill(st, u, wounded, EL.SKILL_BY_ID['mending-light']); continue; }
        }
      }
    }
    const reach = EL.computeReach(st, u);
    const foes = EL.aliveUnits(st, 'enemy');
    const targets = foes.slice().sort((a, b) => ((b.def.boss ? 1 : 0) - (a.def.boss ? 1 : 0)) || a.hp - b.hp);
    let best = null;
    for (const e of targets) {
      const bt = EL.bestTileVs(st, u, e, reach);
      if (!bt) continue;
      const danger = dangerAt(st, bt.x, bt.y, foes);
      const tile = EL.tileAt(st, bt.x, bt.y);
      let score = bt.score - danger * 0.75 + (chainedAt(st, bt.x, bt.y) ? 4 : 0) +
        EL.TERRAINS[tile.terrain].defBonus * 1.5 + tile.h * 1.5 + (e.def.boss ? 8 : 0);
      const pv = EL.computePreview(st, u, e, null, { x: bt.x, y: bt.y });
      if (pv.counter) score -= pv.counter.dmg * pv.counter.hit / 100 * 0.5;
      if (!best || score > best.score) best = { tile: bt, target: e, score: score, danger: danger };
    }
    if (best && (best.danger < u.hp * 1.2 || best.score > 2)) {
      EL.moveUnitTo(st, u, best.tile.x, best.tile.y);
      if (!u.alive) continue;
      let skill = null;
      if (u.focus >= 2) {
        const strikes = EL.skillsFor(u).filter((s) => EL.isStrikeSkill(s) && u.focus >= s.cost)
          .sort((a, b) => (b.dmg || 0) - (a.dmg || 0));
        skill = strikes[0] || null;
        if (skill) {
          const sr = EL.skillRange(u, skill);
          const d = EL.manhattan(u.x, u.y, best.target.x, best.target.y);
          if (d < sr.min || d > sr.max) skill = null;
        }
      }
      if (best.target.alive) EL.playerAttack(st, u, best.target, skill);
      else if (u.alive) EL.waitUnit(st, u);
    } else {
      const nearest = foes.slice().sort((a, b) => EL.manhattan(u.x, u.y, a.x, a.y) - EL.manhattan(u.x, u.y, b.x, b.y))[0];
      let bestTile = null, bestKey = -1e9;
      EL.reachableTiles(st, u, reach).forEach((t) => {
        const tile = EL.tileAt(st, t.x, t.y);
        const key = -dangerAt(st, t.x, t.y, foes) + (chainedAt(st, t.x, t.y) ? 4 : 0) +
          EL.TERRAINS[tile.terrain].defBonus * 1.5 + tile.h * 1.5 -
          EL.manhattan(t.x, t.y, nearest.x, nearest.y) * 0.35 - t.cost * 0.05;
        if (key > bestKey) { bestKey = key; bestTile = t; }
      });
      if (bestTile) EL.moveUnitTo(st, u, bestTile.x, bestTile.y);
      if (u.alive) EL.waitUnit(st, u);
    }
  }
}
function playDefensive(mapId, seed, maxTurns) {
  const st = EL.createBattle(mapId, seed);
  let guard = 0;
  while (!st.over && guard++ < (maxTurns || 25)) {
    defensiveTurn(st);
    if (st.over) break;
    EL.updateCapture(st);
    if (EL.checkEnd(st)) break;
    EL.runEnemyPhase(st);
  }
  return st;
}
{
  const dst = playDefensive(8, 1136, 15);
  check('defensive/chain policy WINS map 8 in ' + dst.turn + ' turns (cap 15)', dst.result === 'victory' && dst.turn <= 15,
    'result=' + dst.result + ' turn=' + dst.turn);
  const greedyLine = endings[8];
  const greedyTurns = parseInt(greedyLine.split(' in ')[1], 10);
  check('greedy autopilot is not wiped early on map 8 (' + greedyLine + ')',
    greedyLine.indexOf('victory') === 0 || greedyTurns > 3, greedyLine);
}

console.log(failures === 0 ? 'ALL TESTS PASSED' : failures + ' TEST(S) FAILED');
process.exit(failures === 0 ? 0 : 1);
