// Movement ranges and paths by Dijkstra over terrain costs.
// Ground units pay each terrain's moveGround (water 99 = impassable);
// fliers pay moveFly everywhere. Enemies block passage entirely; allies
// block landing but not passing through.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  EL.tileAt = function (state, x, y) {
    if (x < 0 || y < 0 || x >= state.map.w || y >= state.map.h) return null;
    return state.map.tiles[y * state.map.w + x];
  };
  EL.unitAt = function (state, x, y) {
    for (var i = 0; i < state.units.length; i++) {
      var u = state.units[i];
      if (u.alive && u.x === x && u.y === y) return u;
    }
    return null;
  };
  EL.moveCostOf = function (unit, tile) {
    var t = EL.TERRAINS[tile.terrain];
    return unit.def.fly ? t.moveFly : t.moveGround;
  };
  EL.moveBudget = function (unit) {
    var buffs = unit.buffs || [];
    var extra = 0;
    for (var i = 0; i < buffs.length; i++) if (buffs[i].move) extra += buffs[i].move;
    return unit.def.move + extra;
  };

  // Returns {cost: Map key->cost, prev: Map key->parentKey} for tiles the
  // unit can reach. Keys are "x,y".
  EL.computeReach = function (state, unit) {
    var budget = EL.moveBudget(unit);
    var startKey = unit.x + ',' + unit.y;
    var cost = {}, prev = {};
    cost[startKey] = 0;
    var frontier = [[0, unit.x, unit.y]];
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (frontier.length) {
      frontier.sort(function (a, b) { return a[0] - b[0]; });
      var cur = frontier.shift();
      var c = cur[0], cx = cur[1], cy = cur[2];
      if (c > (cost[cx + ',' + cy] || 0)) continue;
      for (var d = 0; d < 4; d++) {
        var nx = cx + dirs[d][0], ny = cy + dirs[d][1];
        var tile = EL.tileAt(state, nx, ny);
        if (!tile) continue;
        var step = EL.moveCostOf(unit, tile);
        if (step >= 90) continue;
        var occ = EL.unitAt(state, nx, ny);
        if (occ && occ !== unit && occ.team !== unit.team) continue;
        var nc = c + step;
        if (nc > budget) continue;
        var key = nx + ',' + ny;
        if (cost[key] === undefined || nc < cost[key]) {
          cost[key] = nc;
          prev[key] = cx + ',' + cy;
          frontier.push([nc, nx, ny]);
        }
      }
    }
    return { cost: cost, prev: prev, budget: budget };
  };

  EL.reachableTiles = function (state, unit, reach) {
    var out = [];
    var keys = Object.keys(reach.cost);
    for (var i = 0; i < keys.length; i++) {
      var parts = keys[i].split(',');
      var x = +parts[0], y = +parts[1];
      var occ = EL.unitAt(state, x, y);
      if (occ && occ !== unit) continue;
      out.push({ x: x, y: y, cost: reach.cost[keys[i]] });
    }
    return out;
  };

  EL.pathTo = function (reach, unit, tx, ty) {
    var key = tx + ',' + ty;
    if (reach.cost[key] === undefined) return null;
    var path = [];
    var cur = key;
    while (cur) {
      var p = cur.split(',');
      path.unshift({ x: +p[0], y: +p[1] });
      cur = reach.prev[cur];
    }
    return path;
  };

  EL.manhattan = function (ax, ay, bx, by) { return Math.abs(ax - bx) + Math.abs(ay - by); };
})(typeof window !== 'undefined' ? window : globalThis);
