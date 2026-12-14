// Board rendering: terrain tiles with height shading and decor, the Ember
// Relay beacons as physical crystal entities, glowing chain links, move /
// attack range overlays (translucent, never hiding the board), the planned
// path, and capture/threat markers.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  EL.BOARD_AREA = { x: 12, y: 100, w: 744, h: 552 };

  // Camera crop: about 8x6 tiles around the action so units render big.
  // camera = {x, y, w, h} in tile coords; omitted = whole map.
  EL.boardLayout = function (map, camera) {
    var area = EL.BOARD_AREA;
    var cam = camera || { x: 0, y: 0, w: map.w, h: map.h };
    var cw = Math.max(1, Math.min(map.w, cam.w || map.w));
    var ch = Math.max(1, Math.min(map.h, cam.h || map.h));
    var cx = Math.max(0, Math.min(map.w - cw, cam.x || 0));
    var cy = Math.max(0, Math.min(map.h - ch, cam.y || 0));
    var tile = Math.floor(Math.min(area.w / cw, area.h / ch));
    var bw = tile * cw, bh = tile * ch;
    return {
      tile: tile,
      ox: area.x + Math.floor((area.w - bw) / 2),
      oy: area.y + Math.floor((area.h - bh) / 2),
      camX: cx, camY: cy, camW: cw, camH: ch
    };
  };
  EL.tileCenter = function (layout, x, y) {
    return {
      cx: layout.ox + (x - layout.camX) * layout.tile + layout.tile / 2,
      cy: layout.oy + (y - layout.camY) * layout.tile + layout.tile / 2
    };
  };
  EL.pixelToTile = function (layout, map, px, py) {
    var x = layout.camX + Math.floor((px - layout.ox) / layout.tile);
    var y = layout.camY + Math.floor((py - layout.oy) / layout.tile);
    if (x < layout.camX || y < layout.camY ||
        x >= layout.camX + layout.camW || y >= layout.camY + layout.camH ||
        x < 0 || y < 0 || x >= map.w || y >= map.h) return null;
    return { x: x, y: y };
  };
  EL.inCamera = function (layout, x, y) {
    return x >= layout.camX - 0.6 && y >= layout.camY - 0.6 &&
      x < layout.camX + layout.camW - 0.4 && y < layout.camY + layout.camH - 0.4;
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
    var grad = ctx.createRadialGradient(c.cx, c.cy, t * 0.1, c.cx, c.cy, t * 1.2);
    grad.addColorStop(0, 'rgba(255,170,40,' + (0.5 + pulse * 0.3) + ')');
    grad.addColorStop(1, 'rgba(255,170,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(c.cx, c.cy, t * 1.2, 0, 6.29); ctx.fill();
    // crystal obelisk
    ctx.fillStyle = '#3a2a18';
    ctx.fillRect(c.cx - t * 0.3, c.cy + t * 0.34, t * 0.6, t * 0.17);
    ctx.fillStyle = '#ff9a1d';
    ctx.strokeStyle = '#241a12';
    ctx.lineWidth = Math.max(1.5, t * 0.04);
    ctx.beginPath();
    ctx.moveTo(c.cx - t * 0.28, c.cy + t * 0.36);
    ctx.lineTo(c.cx - t * 0.11, c.cy - t * 0.38);
    ctx.lineTo(c.cx + t * 0.08, c.cy - t * 0.72);
    ctx.lineTo(c.cx + t * 0.28, c.cy - t * 0.14);
    ctx.lineTo(c.cx + t * 0.22, c.cy + t * 0.36);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(c.cx + t * 0.01, c.cy - t * 0.07);
    ctx.lineTo(c.cx + t * 0.08, c.cy - t * 0.58);
    ctx.lineTo(c.cx + t * 0.17, c.cy - t * 0.11);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    // HP pips
    ctx.save();
    for (var i = 0; i < beacon.maxHp; i++) {
      ctx.fillStyle = i < beacon.hp ? '#ffd23e' : 'rgba(40,30,10,0.6)';
      ctx.beginPath();
      ctx.arc(c.cx - t * 0.2 + i * t * 0.2, c.cy - t * 0.84, t * 0.085, 0, 6.29);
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
    ctx.fillRect(layout.ox - 6, layout.oy - 6, layout.camW * t + 12, layout.camH * t + 12);
    ctx.restore();

    for (var y = layout.camY; y < layout.camY + layout.camH; y++) {
      for (var x = layout.camX; x < layout.camX + layout.camW; x++) {
        var tile = map.tiles[y * map.w + x];
        var td = EL.TERRAINS[tile.terrain];
        var px = layout.ox + (x - layout.camX) * t, py = layout.oy + (y - layout.camY) * t;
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

    // danger tiles: red wash + hatch where an enemy can strike next phase
    if (view.dangerTiles) {
      ctx.save();
      view.dangerTiles.forEach(function (key) {
        var p = key.split(','); var dx = +p[0], dy = +p[1];
        if (!EL.inCamera(layout, dx, dy)) return;
        var px2 = layout.ox + (dx - layout.camX) * t, py2 = layout.oy + (dy - layout.camY) * t;
        // Corner tick only: a full hatch over every threatened tile hides
        // terrain, height labels and the range overlays drawn above it.
        ctx.fillStyle = 'rgba(255,32,32,0.13)';
        ctx.fillRect(px2, py2, t, t);
        ctx.fillStyle = 'rgba(255,46,46,0.9)';
        ctx.beginPath();
        ctx.moveTo(px2 + t - 3, py2 + 3);
        ctx.lineTo(px2 + t - 3, py2 + t * 0.34);
        ctx.lineTo(px2 + t * 0.66, py2 + 3);
        ctx.closePath(); ctx.fill();
      });
      ctx.restore();
    }

    // range overlays (translucent)
    if (view.attackTiles) {
      ctx.save();
      view.attackTiles.forEach(function (key) {
        var p = key.split(','); var ax = +p[0], ay = +p[1];
        if (!EL.inCamera(layout, ax, ay)) return;
        var px4 = layout.ox + (ax - layout.camX) * t, py4 = layout.oy + (ay - layout.camY) * t;
        ctx.fillStyle = 'rgba(255,60,40,0.10)';
        ctx.fillRect(px4, py4, t, t);
        // Diamond only on the range boundary: a diamond on every tile
        // turns a long-range unit's overlay into wallpaper.
        var edge = !view.attackTiles.has((ax + 1) + ',' + ay) ||
          !view.attackTiles.has((ax - 1) + ',' + ay) ||
          !view.attackTiles.has(ax + ',' + (ay + 1)) ||
          !view.attackTiles.has(ax + ',' + (ay - 1));
        if (!edge) return;
        ctx.strokeStyle = 'rgba(255,84,54,0.95)';
        ctx.lineWidth = Math.max(2, t * 0.045);
        ctx.beginPath();
        ctx.moveTo(px4 + t / 2, py4 + t * 0.14);
        ctx.lineTo(px4 + t * 0.86, py4 + t / 2);
        ctx.lineTo(px4 + t / 2, py4 + t * 0.86);
        ctx.lineTo(px4 + t * 0.14, py4 + t / 2);
        ctx.closePath(); ctx.stroke();
      });
      ctx.restore();
    }
    if (view.reach) {
      ctx.save();
      view.reach.forEach(function (key) {
        var p = key.split(','); var rx = +p[0], ry = +p[1];
        if (!EL.inCamera(layout, rx, ry)) return;
        var px5 = layout.ox + (rx - layout.camX) * t, py5 = layout.oy + (ry - layout.camY) * t;
        ctx.fillStyle = 'rgba(30,170,255,0.22)';
        ctx.fillRect(px5 + 2, py5 + 2, t - 4, t - 4);
        ctx.strokeStyle = 'rgba(190,240,255,0.9)';
        ctx.lineWidth = Math.max(1.5, t * 0.03);
        ctx.strokeRect(px5 + 3, py5 + 3, t - 6, t - 6);
      });
      ctx.restore();
    }

    // capture point marker (big, unmissable)
    if (map.capture && EL.inCamera(layout, map.capture.x, map.capture.y)) {
      var cp = EL.tileCenter(layout, map.capture.x, map.capture.y);
      ctx.save();
      ctx.strokeStyle = '#241a12';
      ctx.lineWidth = Math.max(7, t * 0.13);
      ctx.beginPath();
      ctx.moveTo(cp.cx - t * 0.3, cp.cy - t * 0.3);
      ctx.lineTo(cp.cx + t * 0.3, cp.cy + t * 0.3);
      ctx.moveTo(cp.cx + t * 0.3, cp.cy - t * 0.3);
      ctx.lineTo(cp.cx - t * 0.3, cp.cy + t * 0.3);
      ctx.stroke();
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
      ctx.strokeStyle = '#241a12'; ctx.lineWidth = 4;
      ctx.strokeText('CAPTURE X', cp.cx, cp.cy - t * 0.4);
      ctx.fillText('CAPTURE X', cp.cx, cp.cy - t * 0.4);
      ctx.restore();
    }


    // beacons (entities above tiles, below units)
    state.beacons.forEach(function (b) { if (b.hp > 0 && EL.inCamera(layout, b.x, b.y)) drawBeacon(ctx, b, layout, view.time || 0); });

    // chain links: glowing lines beacon->unit and unit->unit
    var chain = EL.computeChain(state);
    ctx.save();
    ctx.lineCap = 'round';
    chain.links.forEach(function (l) {
      if (!EL.inCamera(layout, l.ax, l.ay) && !EL.inCamera(layout, l.bx, l.by)) return;
      var a = EL.tileCenter(layout, l.ax, l.ay), b = EL.tileCenter(layout, l.bx, l.by);
      var ay2 = a.cy - t * 0.18, by2 = b.cy - t * 0.18;
      var isBeaconLink = l.kind === 'beacon';
      var emphasized = (view.selected && l.bx === view.selected.x && l.by === view.selected.y) ||
        (view.previewTarget && l.bx === view.previewTarget.x && l.by === view.previewTarget.y);
      // Only the selected unit's and target's chains glow; the rest of the
      // relay stays as faint context so the board does not turn to string.
      if (!emphasized) ctx.globalAlpha = 0.16;
      ctx.setLineDash([]);
      ctx.strokeStyle = isBeaconLink ? 'rgba(255,120,10,0.38)' : 'rgba(255,150,20,0.16)';
      ctx.lineWidth = isBeaconLink ? Math.max(5, t * 0.17) : Math.max(2, t * 0.05);
      ctx.beginPath(); ctx.moveTo(a.cx, ay2); ctx.lineTo(b.cx, by2); ctx.stroke();
      ctx.strokeStyle = isBeaconLink ? 'rgba(255,150,20,0.95)' : 'rgba(255,170,60,0.35)';
      ctx.lineWidth = isBeaconLink ? Math.max(3, t * 0.095) : Math.max(1.5, t * 0.035);
      ctx.setLineDash([t * 0.2, t * 0.11]);
      ctx.lineDashOffset = -(view.time || 0) * 0.06;
      ctx.beginPath(); ctx.moveTo(a.cx, ay2); ctx.lineTo(b.cx, by2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = isBeaconLink ? 'rgba(255,240,180,0.98)' : 'rgba(255,240,180,0.30)';
      ctx.lineWidth = isBeaconLink ? Math.max(1.5, t * 0.04) : 1;
      ctx.beginPath(); ctx.moveTo(a.cx, ay2); ctx.lineTo(b.cx, by2); ctx.stroke();
      ctx.fillStyle = '#ffd23e';
      [a, b].forEach(function (pt) {
        ctx.beginPath(); ctx.arc(pt.cx, pt.cy - t * 0.18, Math.max(3, t * 0.055), 0, 6.29); ctx.fill();
      });
      ctx.globalAlpha = 1;
    });
    ctx.setLineDash([]);
    ctx.restore();

    // planned path
    if (view.path && view.path.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(4, t * 0.09);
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
      u.phase2Spawns.forEach(function (sp) { if (!EL.inCamera(layout, sp.x, sp.y)) return;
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
      if (!EL.inCamera(layout, pos.x, pos.y)) return;
      var c = EL.tileCenter(layout, pos.x, pos.y);
      var isSel = view.selected && view.selected.id === u.id;
      if (isSel) {
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(2.5, t * 0.06);
        ctx.strokeRect(layout.ox + (u.x - layout.camX) * t + 2, layout.oy + (u.y - layout.camY) * t + 2, t - 4, t - 4);
        ctx.restore();
      }
      EL.drawUnit(ctx, u, c.cx, c.cy, t, { time: view.time || 0, ghost: !!view.ghost, scale: (u.def.boss ? 1.28 : 1) * (isSel ? 1.08 : 1) });
    });

    // Boss nameplates: the objective foe reads by name at thumbnail size,
    // not just by a bigger doll silhouette.
    sorted.forEach(function (u) {
      if (!u.alive || !u.def.boss || !EL.inCamera(layout, u.x, u.y)) return;
      var bc = EL.tileCenter(layout, u.x, u.y);
      var label2 = u.def.name.toUpperCase();
      ctx.save();
      ctx.font = 'bold ' + Math.max(13, t * 0.2) + 'px sans-serif';
      var bw2 = ctx.measureText(label2).width + 18;
      var bx2 = Math.max(layout.ox + 2, Math.min(layout.ox + layout.camW * t - bw2 - 2, bc.cx - bw2 / 2));
      var by2 = bc.cy + t * 0.52;
      ctx.fillStyle = 'rgba(40,8,4,0.92)';
      ctx.strokeStyle = '#ff7a1d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx2, by2, bw2, t * 0.34, 6); else ctx.rect(bx2, by2, bw2, t * 0.34);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd23e';
      ctx.textAlign = 'center';
      ctx.fillText(label2, bx2 + bw2 / 2, by2 + t * 0.26);
      ctx.restore();
    });

    // threat marker on previewed enemy: big arrow + label, never center-covering
    if (view.previewTarget && view.previewTarget.alive && !view.forecasts) {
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

    // enemy forecast pills: THIS TURN / NEXT TURN damage vs the focus unit
    if (view.forecasts) {
      // Four loudest threats get pills; the panel total still sums all.
      var pills = view.forecasts.slice().sort(function (a, b) {
        return (b.thisTurn + b.nextTurn) - (a.thisTurn + a.nextTurn);
      }).slice(0, 4);
      pills.forEach(function (fc) {
        var e = fc.enemy;
        if (!e.alive || !EL.inCamera(layout, e.x, e.y)) return;
        var c = EL.tileCenter(layout, e.x, e.y);
        var pw = Math.max(126, t * 1.42), ph = Math.max(42, t * 0.5);
        var px3 = Math.max(layout.ox + 2, Math.min(layout.ox + layout.camW * t - pw - 2, c.cx - pw / 2));
        var py3 = Math.max(layout.oy + 2, c.cy - t * 1.86);
        ctx.save();
        ctx.fillStyle = fc.thisTurn > 0 ? 'rgba(90,8,8,0.92)' : 'rgba(20,16,12,0.88)';
        ctx.strokeStyle = fc.thisTurn > 0 ? '#ff4040' : '#ffb03e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(px3, py3, pw, ph, 8); else ctx.rect(px3, py3, pw, ph);
        ctx.fill(); ctx.stroke();
        ctx.textAlign = 'center';
        ctx.font = 'bold ' + Math.max(14, t * 0.175) + 'px sans-serif';
        ctx.fillStyle = fc.thisTurn > 0 ? '#ffffff' : '#cfd8ff';
        ctx.fillText('THIS TURN -' + fc.thisTurn, px3 + pw / 2, py3 + ph * 0.42);
        ctx.fillStyle = '#ffb03e';
        ctx.fillText('NEXT TURN -' + fc.nextTurn, px3 + pw / 2, py3 + ph * 0.84);
        ctx.restore();
      });
    }

    // hover cursor
    if (view.hover) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      if (EL.inCamera(layout, view.hover.x, view.hover.y)) ctx.strokeRect(layout.ox + (view.hover.x - layout.camX) * t + 1.5, layout.oy + (view.hover.y - layout.camY) * t + 1.5, t - 3, t - 3);
      ctx.restore();
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
