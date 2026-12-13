// Board rendering: terrain tiles with height shading and decor, the Ember
// Relay beacons as physical crystal entities, glowing chain links, move /
// attack range overlays (translucent, never hiding the board), the planned
// path, and capture/threat markers.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  EL.BOARD_AREA = { x: 12, y: 56, w: 744, h: 552 };

  EL.boardLayout = function (map) {
    var area = EL.BOARD_AREA;
    var tile = Math.floor(Math.min(area.w / map.w, area.h / map.h));
    var bw = tile * map.w, bh = tile * map.h;
    return {
      tile: tile,
      ox: area.x + Math.floor((area.w - bw) / 2),
      oy: area.y + Math.floor((area.h - bh) / 2)
    };
  };
  EL.tileCenter = function (layout, x, y) {
    return { cx: layout.ox + x * layout.tile + layout.tile / 2, cy: layout.oy + y * layout.tile + layout.tile / 2 };
  };
  EL.pixelToTile = function (layout, map, px, py) {
    var x = Math.floor((px - layout.ox) / layout.tile);
    var y = Math.floor((py - layout.oy) / layout.tile);
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) return null;
    return { x: x, y: y };
  };

  function drawTileDecor(ctx, tile, px, py, t) {
    var kind = tile.terrain;
    ctx.save();
    if (kind === 'forest') {
      ctx.fillStyle = '#2e7d3f';
      [[0.28, 0.62], [0.5, 0.5], [0.72, 0.66]].forEach(function (p) {
        var cx = px + p[0] * t, cy = py + p[1] * t;
        ctx.beginPath();
        ctx.moveTo(cx, cy - t * 0.28); ctx.lineTo(cx - t * 0.16, cy + t * 0.1); ctx.lineTo(cx + t * 0.16, cy + t * 0.1);
        ctx.closePath(); ctx.fill();
      });
    } else if (kind === 'ruin') {
      ctx.fillStyle = '#9a8663';
      ctx.fillRect(px + t * 0.22, py + t * 0.3, t * 0.14, t * 0.45);
      ctx.fillRect(px + t * 0.62, py + t * 0.42, t * 0.14, t * 0.33);
      ctx.fillRect(px + t * 0.18, py + t * 0.24, t * 0.22, t * 0.09);
      ctx.fillStyle = '#b39b72';
      ctx.fillRect(px + t * 0.4, py + t * 0.62, t * 0.3, t * 0.12);
    } else if (kind === 'road') {
      ctx.fillStyle = 'rgba(122,90,50,0.55)';
      ctx.fillRect(px + t * 0.42, py, t * 0.16, t);
      ctx.fillRect(px, py + t * 0.42, t, t * 0.16);
    } else if (kind === 'water') {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = Math.max(1.5, t * 0.04);
      for (var i = 0; i < 2; i++) {
        var wy = py + t * (0.35 + i * 0.3);
        ctx.beginPath();
        ctx.moveTo(px + t * 0.12, wy);
        ctx.quadraticCurveTo(px + t * 0.35, wy - t * 0.08, px + t * 0.55, wy);
        ctx.quadraticCurveTo(px + t * 0.75, wy + t * 0.08, px + t * 0.9, wy);
        ctx.stroke();
      }
    } else if (kind === 'vent') {
      ctx.fillStyle = '#7a2a0e';
      ctx.beginPath();
      ctx.ellipse(px + t * 0.5, py + t * 0.55, t * 0.3, t * 0.18, 0, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = '#ff7a1d';
      ctx.beginPath();
      ctx.ellipse(px + t * 0.5, py + t * 0.52, t * 0.2, t * 0.11, 0, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.ellipse(px + t * 0.5, py + t * 0.5, t * 0.1, t * 0.055, 0, 0, 6.29);
      ctx.fill();
    } else {
      // plain: grass tufts
      ctx.strokeStyle = 'rgba(46,125,63,0.8)';
      ctx.lineWidth = Math.max(1.5, t * 0.035);
      [[0.3, 0.65], [0.62, 0.45], [0.75, 0.75]].forEach(function (p) {
        var gx = px + p[0] * t, gy = py + p[1] * t;
        ctx.beginPath();
        ctx.moveTo(gx, gy); ctx.lineTo(gx - t * 0.05, gy - t * 0.14);
        ctx.moveTo(gx, gy); ctx.lineTo(gx + t * 0.02, gy - t * 0.17);
        ctx.moveTo(gx, gy); ctx.lineTo(gx + t * 0.08, gy - t * 0.12);
        ctx.stroke();
      });
    }
    ctx.restore();
  }

  function drawBeacon(ctx, beacon, layout, time) {
    var c = EL.tileCenter(layout, beacon.x, beacon.y);
    var t = layout.tile;
    var pulse = 0.5 + 0.5 * Math.sin(time * 0.005 + beacon.x);
    ctx.save();
    // glow pool
    var grad = ctx.createRadialGradient(c.cx, c.cy, t * 0.1, c.cx, c.cy, t * 0.85);
    grad.addColorStop(0, 'rgba(255,170,40,' + (0.35 + pulse * 0.25) + ')');
    grad.addColorStop(1, 'rgba(255,170,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(c.cx, c.cy, t * 0.85, 0, 6.29); ctx.fill();
    // crystal obelisk
    ctx.fillStyle = '#3a2a18';
    ctx.fillRect(c.cx - t * 0.22, c.cy + t * 0.28, t * 0.44, t * 0.14);
    ctx.fillStyle = '#ff9a1d';
    ctx.strokeStyle = '#241a12';
    ctx.lineWidth = Math.max(1.5, t * 0.04);
    ctx.beginPath();
    ctx.moveTo(c.cx - t * 0.2, c.cy + t * 0.3);
    ctx.lineTo(c.cx - t * 0.08, c.cy - t * 0.28);
    ctx.lineTo(c.cx + t * 0.06, c.cy - t * 0.52);
    ctx.lineTo(c.cx + t * 0.2, c.cy - t * 0.1);
    ctx.lineTo(c.cx + t * 0.16, c.cy + t * 0.3);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(c.cx + t * 0.01, c.cy - t * 0.05);
    ctx.lineTo(c.cx + t * 0.06, c.cy - t * 0.42);
    ctx.lineTo(c.cx + t * 0.12, c.cy - t * 0.08);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    // HP pips
    ctx.save();
    for (var i = 0; i < beacon.maxHp; i++) {
      ctx.fillStyle = i < beacon.hp ? '#ffd23e' : 'rgba(40,30,10,0.6)';
      ctx.beginPath();
      ctx.arc(c.cx - t * 0.18 + i * t * 0.18, c.cy - t * 0.62, t * 0.07, 0, 6.29);
      ctx.fill();
    }
    ctx.restore();
  }

  // view: {state, layout, reach:Set "x,y", attackTiles:Set, path:[], hover:{x,y}, selected:unit, previewTarget:unit, time}
  EL.drawBoard = function (ctx, view) {
    var state = view.state, map = state.map, layout = view.layout;
    var t = layout.tile;
    // board backdrop
    ctx.save();
    ctx.fillStyle = '#2b2118';
    ctx.fillRect(layout.ox - 6, layout.oy - 6, map.w * t + 12, map.h * t + 12);
    ctx.restore();

    for (var y = 0; y < map.h; y++) {
      for (var x = 0; x < map.w; x++) {
        var tile = map.tiles[y * map.w + x];
        var td = EL.TERRAINS[tile.terrain];
        var px = layout.ox + x * t, py = layout.oy + y * t;
        ctx.fillStyle = td.base;
        ctx.fillRect(px, py, t, t);
        // height shading: higher = lighter top edge + step shadow at bottom
        if (tile.h > 0) {
          ctx.fillStyle = 'rgba(255,255,255,' + (tile.h * 0.07) + ')';
          ctx.fillRect(px, py, t, t * 0.3);
          ctx.fillStyle = 'rgba(0,0,0,' + (tile.h * 0.09) + ')';
          ctx.fillRect(px, py + t * 0.82, t, t * 0.18);
          if (tile.h >= 1) {
            ctx.fillStyle = 'rgba(30,20,10,0.85)';
            ctx.font = 'bold ' + Math.max(11, t * 0.26) + 'px sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText('^' + tile.h, px + 3, py + t * 0.27);
          }
        }
        drawTileDecor(ctx, tile, px, py, t);
        ctx.strokeStyle = 'rgba(30,22,12,0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
      }
    }

    // capture point marker (big, unmissable)
    if (map.capture) {
      var cp = EL.tileCenter(layout, map.capture.x, map.capture.y);
      ctx.save();
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = Math.max(3, t * 0.07);
      ctx.beginPath();
      ctx.moveTo(cp.cx - t * 0.3, cp.cy - t * 0.3);
      ctx.lineTo(cp.cx + t * 0.3, cp.cy + t * 0.3);
      ctx.moveTo(cp.cx + t * 0.3, cp.cy - t * 0.3);
      ctx.lineTo(cp.cx - t * 0.3, cp.cy + t * 0.3);
      ctx.stroke();
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold ' + Math.max(12, t * 0.26) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('X', cp.cx, cp.cy - t * 0.36);
      ctx.restore();
    }

    // range overlays (translucent)
    if (view.attackTiles) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,60,40,0.20)';
      view.attackTiles.forEach(function (key) {
        var p = key.split(','); var ax = +p[0], ay = +p[1];
        ctx.fillRect(layout.ox + ax * t, layout.oy + ay * t, t, t);
      });
      ctx.restore();
    }
    if (view.reach) {
      ctx.save();
      ctx.fillStyle = 'rgba(40,180,255,0.28)';
      view.reach.forEach(function (key) {
        var p = key.split(','); var rx = +p[0], ry = +p[1];
        ctx.fillRect(layout.ox + rx * t + 2, layout.oy + ry * t + 2, t - 4, t - 4);
      });
      ctx.restore();
    }

    // beacons (entities above tiles, below units)
    state.beacons.forEach(function (b) { if (b.hp > 0) drawBeacon(ctx, b, layout, view.time || 0); });

    // chain links: glowing lines beacon->unit and unit->unit
    var chain = EL.computeChain(state);
    ctx.save();
    ctx.lineCap = 'round';
    chain.links.forEach(function (l) {
      var a = EL.tileCenter(layout, l.ax, l.ay), b = EL.tileCenter(layout, l.bx, l.by);
      ctx.strokeStyle = 'rgba(255,150,20,0.85)';
      ctx.lineWidth = Math.max(2, t * 0.06);
      ctx.setLineDash([t * 0.18, t * 0.12]);
      ctx.lineDashOffset = -(view.time || 0) * 0.05;
      ctx.beginPath(); ctx.moveTo(a.cx, a.cy - t * 0.1); ctx.lineTo(b.cx, b.cy - t * 0.1); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,230,150,0.9)';
      ctx.lineWidth = Math.max(1, t * 0.025);
      ctx.beginPath(); ctx.moveTo(a.cx, a.cy - t * 0.1); ctx.lineTo(b.cx, b.cy - t * 0.1); ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.restore();

    // planned path
    if (view.path && view.path.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2.5, t * 0.06);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      view.path.forEach(function (p, i) {
        var c = EL.tileCenter(layout, p.x, p.y);
        if (i === 0) ctx.moveTo(c.cx, c.cy); else ctx.lineTo(c.cx, c.cy);
      });
      ctx.stroke();
      ctx.strokeStyle = '#27e0ff';
      ctx.lineWidth = Math.max(1.5, t * 0.03);
      ctx.stroke();
      ctx.restore();
    }

    // boss phase-2 summon markers: red rings on the marked spawn tiles
    state.units.forEach(function (u) {
      if (!u.phase2Spawns) return;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,46,46,0.95)';
      ctx.lineWidth = Math.max(2, t * 0.06);
      u.phase2Spawns.forEach(function (sp) {
        var c = EL.tileCenter(layout, sp.x, sp.y);
        ctx.beginPath();
        ctx.ellipse(c.cx, c.cy + t * 0.3, t * 0.34, t * 0.13, 0, 0, 6.29);
        ctx.stroke();
      });
      ctx.restore();
    });

    // units
    var sorted = state.units.slice().sort(function (a, b) { return a.y - b.y; });
    sorted.forEach(function (u) {
      if (!u.alive) return;
      var pos = (view.unitPositions && view.unitPositions[u.id]) || { x: u.x, y: u.y };
      var c = EL.tileCenter(layout, pos.x, pos.y);
      var isSel = view.selected && view.selected.id === u.id;
      if (isSel) {
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(2.5, t * 0.06);
        ctx.strokeRect(layout.ox + u.x * t + 2, layout.oy + u.y * t + 2, t - 4, t - 4);
        ctx.restore();
      }
      EL.drawUnit(ctx, u, c.cx, c.cy, t, { time: view.time || 0, ghost: !!view.ghost });
    });

    // threat marker on previewed enemy: big arrow + label, never center-covering
    if (view.previewTarget && view.previewTarget.alive) {
      var pt = EL.tileCenter(layout, view.previewTarget.x, view.previewTarget.y);
      ctx.save();
      ctx.fillStyle = '#ff2020';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      var ay = pt.cy - t * 0.95 - Math.sin((view.time || 0) * 0.006) * 4;
      ctx.beginPath();
      ctx.moveTo(pt.cx - t * 0.16, ay);
      ctx.lineTo(pt.cx + t * 0.16, ay);
      ctx.lineTo(pt.cx, ay + t * 0.3);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.font = 'bold ' + Math.max(11, t * 0.24) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff4040';
      ctx.strokeStyle = '#1a0d05';
      ctx.lineWidth = 4;
      var label = 'THREAT';
      ctx.strokeText(label, pt.cx, pt.cy - t * 1.02);
      ctx.fillText(label, pt.cx, pt.cy - t * 1.02);
      ctx.restore();
    }

    // hover cursor
    if (view.hover) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(layout.ox + view.hover.x * t + 1.5, layout.oy + view.hover.y * t + 1.5, t - 3, t - 3);
      ctx.restore();
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
