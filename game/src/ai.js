// Enemy AI: healers patch the worst-wounded ally in reach; everyone else
// advances on the nearest player, stops at their best attack tile, and hits
// the target with the highest previewed expected damage. Beacons are valid
// targets: destroying a relay breaks the player's chain bonus, so the AI
// happily smashes them when no unit is in reach.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  function expectedDamage(pv) { return pv.dmg * pv.hit / 100; }

  // Best tile to stand on (from reach set) for attacking target, or null.
  EL.bestTileVs = function (state, unit, target, reach) {
    var tiles = EL.reachableTiles(state, unit, reach);
    var range = EL.attackRangeOf(unit, state);
    var best = null;
    tiles.forEach(function (t) {
      var dist = EL.manhattan(t.x, t.y, target.x, target.y);
      if (dist < range.min || dist > range.max) return;
      var pv = EL.computePreview(state, unit, target, null, t);
      var score = expectedDamage(pv) - t.cost * 0.05;
      if (!best || score > best.score) best = { x: t.x, y: t.y, cost: t.cost, score: score, preview: pv };
    });
    return best;
  };

  EL.planEnemyTurn = function (state, unit) {
    var plan = { unit: unit, moveTo: null, path: null, target: null, beacon: null, healTarget: null, preview: null };
    var reach = EL.computeReach(state, unit);
    var players = EL.aliveUnits(state, 'player');
    if (!players.length) return plan;

    // Healer first: mend the most wounded ally reachable.
    if (unit.def.healPower) {
      var allies = EL.aliveUnits(state, 'enemy').filter(function (u) { return u.hp < u.maxHp; });
      allies.sort(function (a, b) { return (a.hp / a.maxHp) - (b.hp / b.maxHp); });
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
    tiles.sort(function (a, b) {
      return EL.manhattan(a.x, a.y, nearest.x, nearest.y) - EL.manhattan(b.x, b.y, nearest.x, nearest.y);
    });
    if (tiles.length) {
      plan.moveTo = { x: tiles[0].x, y: tiles[0].y };
      plan.path = EL.pathTo(reach, unit, tiles[0].x, tiles[0].y);
    }
    return plan;
  };
})(typeof window !== 'undefined' ? window : globalThis);
