// Enemy AI: healers patch the worst-wounded ally in reach; everyone else
// advances on the nearest player, stops at their best attack tile, and hits
// the target with the highest previewed expected damage. Beacons are valid
// targets: destroying a relay breaks the player's chain bonus, so the AI
// happily smashes them when no unit is in reach.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  function expectedDamage(pv) { return pv.dmg * pv.hit / 100; }

  // Foe signature skills: brute slams adjacent, acolyte bolts at range,
  // hexcaller casts, snipers use their long shots. Focus-gated like the
  // player's skills; enemies regain 1 Focus per enemy phase (world.js).
  EL.AI_SKILLS = {
    brute: 'power-surge', raider: 'power-surge', spearling: 'crippling-shot',
    acolyte: 'fire-lance', hexcaller: 'rune-blast', longshot: 'deadeye-shot',
    deadeye: 'long-shot', stinger: 'shadow-strike', tyrant: 'power-surge'
  };

  // Best tile to stand on (from reach set) for attacking target, or null.
  // Ranged enemies KITE: a tile adjacent to any player unit takes a heavy
  // penalty, so archers/mages step away before shooting when a safe tile
  // in range exists. (Player units planning with this helper are exempt.)
  EL.bestTileVs = function (state, unit, target, reach) {
    var tiles = EL.reachableTiles(state, unit, reach);
    var range = EL.attackRangeOf(unit, state);
    var best = null;
    var isRangedFoe = unit.team === 'enemy' && unit.def.maxR >= 2;
    var players = isRangedFoe ? EL.aliveUnits(state, 'player') : [];
    tiles.forEach(function (t) {
      var dist = EL.manhattan(t.x, t.y, target.x, target.y);
      if (dist < range.min || dist > range.max) return;
      var pv = EL.computePreview(state, unit, target, null, t);
      var score = expectedDamage(pv) - t.cost * 0.05;
      if (isRangedFoe) {
        for (var i = 0; i < players.length; i++) {
          if (EL.manhattan(t.x, t.y, players[i].x, players[i].y) <= 1) { score -= 40; break; }
        }
      }
      if (!best || score > best.score) best = { x: t.x, y: t.y, cost: t.cost, score: score, preview: pv };
    });
    return best;
  };

  EL.planEnemyTurn = function (state, unit) {
    var plan = { unit: unit, moveTo: null, path: null, target: null, beacon: null, healTarget: null, preview: null, skill: null };
    var reach = EL.computeReach(state, unit);
    var players = EL.aliveUnits(state, 'player');
    if (!players.length) return plan;

    // Healer first: mend the MOST-HURT ally reachable (lowest HP fraction,
    // ties broken by largest missing chunk).
    if (unit.def.healPower) {
      var allies = EL.aliveUnits(state, 'enemy').filter(function (u) { return u.hp < u.maxHp; });
      allies.sort(function (a, b) {
        return ((a.hp / a.maxHp) - (b.hp / b.maxHp)) || ((b.maxHp - b.hp) - (a.maxHp - a.hp));
      });
      for (var i = 0; i < allies.length; i++) {
        var a = allies[i];
        var near = EL.reachableTiles(state, unit, reach).filter(function (t) {
          return EL.manhattan(t.x, t.y, a.x, a.y) <= 2;
        });
        if (near.length) {
          near.sort(function (x, y) { return x.cost - y.cost; });
          plan.moveTo = { x: near[0].x, y: near[0].y };
          plan.path = EL.pathTo(reach, unit, near[0].x, near[0].y);
          plan.healTarget = a;
          return plan;
        }
      }
    }

    // Attack planning: for each player, find the best tile; take the best.
    var bestOverall = null;
    players.forEach(function (p) {
      var bt = EL.bestTileVs(state, unit, p, reach);
      if (bt && (!bestOverall || bt.score > bestOverall.score)) {
        bestOverall = { tile: bt, target: p };
      }
    });
    if (bestOverall) {
      plan.moveTo = { x: bestOverall.tile.x, y: bestOverall.tile.y };
      plan.path = EL.pathTo(reach, unit, bestOverall.tile.x, bestOverall.tile.y);
      plan.target = bestOverall.target;
      plan.preview = bestOverall.preview;
      // Signature skill when Focus covers it and the target sits inside the
      // skill's own range from the chosen tile.
      var sid = EL.AI_SKILLS[unit.kind];
      if (sid && unit.focus >= EL.SKILL_BY_ID[sid].cost) {
        var sk = EL.SKILL_BY_ID[sid];
        var sr = EL.skillRange(unit, sk);
        var sd = EL.manhattan(plan.moveTo.x, plan.moveTo.y, plan.target.x, plan.target.y);
        if (sd >= sr.min && sd <= sr.max) {
          plan.skill = sk;
          plan.preview = EL.computePreview(state, unit, plan.target, sk, plan.moveTo);
        }
      }
      return plan;
    }

    // No attack available: smash a beacon if reachable, else advance
    // toward the nearest player as far as movement allows.
    var beaconHit = null;
    state.beacons.forEach(function (b) {
      if (b.hp <= 0) return;
      EL.reachableTiles(state, unit, reach).forEach(function (t) {
        var d = EL.manhattan(t.x, t.y, b.x, b.y);
        if (d >= unit.def.minR && d <= unit.def.maxR && !beaconHit) beaconHit = { tile: t, beacon: b };
      });
    });
    if (beaconHit) {
      plan.moveTo = { x: beaconHit.tile.x, y: beaconHit.tile.y };
      plan.path = EL.pathTo(reach, unit, beaconHit.tile.x, beaconHit.tile.y);
      plan.beacon = beaconHit.beacon;
      return plan;
    }

    var nearest = players[0], nd = 1e9;
    players.forEach(function (p) {
      var d = EL.manhattan(unit.x, unit.y, p.x, p.y);
      if (d < nd) { nd = d; nearest = p; }
    });
    var tiles = EL.reachableTiles(state, unit, reach);
    // Ranged foes advance to standoff distance instead of hugging melee.
    var ranged = unit.def.maxR >= 2;
    tiles.sort(function (a, b) {
      var da = EL.manhattan(a.x, a.y, nearest.x, nearest.y);
      var db = EL.manhattan(b.x, b.y, nearest.x, nearest.y);
      if (ranged) {
        var ka = (da <= 1 ? 100 : 0) + Math.abs(da - 2);
        var kb = (db <= 1 ? 100 : 0) + Math.abs(db - 2);
        return ka - kb;
      }
      return da - db;
    });
    if (tiles.length) {
      plan.moveTo = { x: tiles[0].x, y: tiles[0].y };
      plan.path = EL.pathTo(reach, unit, tiles[0].x, tiles[0].y);
    }
    return plan;
  };
})(typeof window !== 'undefined' ? window : globalThis);
