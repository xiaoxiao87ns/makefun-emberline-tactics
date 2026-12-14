// Battle HUD: top bar (map, objective, turn), turn-order portrait strip,
// selected-unit card, the big attack-preview arithmetic, the action
// toolbar with named buttons and hitboxes, the event log, and the footer
// count strip that repeats the title numbers word for word.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  EL.PANEL = { x: 764, y: 100, w: 508, h: 564 };
  EL.FOOTER_Y = 672;
  EL.hudButtons = [];

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  // Top bar: map + objective + phase on row one, the turn-order icon
  // strip across the full width on row two (selected unit ringed NOW).
  EL.drawTopBar = function (ctx, state, selected) {
    ctx.save();
    ctx.fillStyle = '#17100a';
    ctx.fillRect(0, 0, 1280, 92);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(state.map.name, 14, 34);
    var nameW = ctx.measureText(state.map.name).width;
    ctx.font = 'bold 19px sans-serif';
    ctx.fillStyle = '#fff';
    var obj = 'OBJECTIVE: ' + state.map.objectiveText;
    if (state.map.objective === 'survive') obj += '  (turn ' + Math.min(state.turn, state.map.turnLimit) + '/' + state.map.turnLimit + ')';
    ctx.fillText(obj, Math.max(330, 38 + nameW), 34);
    ctx.textAlign = 'right';
    ctx.fillStyle = state.phase === 'player' ? '#27e0ff' : '#ff7a5e';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText((state.phase === 'player' ? 'PLAYER TURN' : 'ENEMY TURN') + ' · Turn ' + state.turn, 1266, 34);
    // turn-order icon strip
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cfd8ff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('TURN ORDER', 14, 76);
    var units = state.units.filter(function (u) { return u.alive; });
    var chip = 42, gap = 7, cx = 128, cy = 66;
    units.forEach(function (u) {
      if (cx + chip > 1266) return;
      ctx.save();
      if ((u.team === 'player' && u.acted) || (state.phase === 'enemy' && u.team === 'player')) ctx.globalAlpha = 0.45;
      EL.drawPortrait(ctx, u, cx + chip / 2, cy, chip - 6);
      ctx.restore();
      if (selected && selected.id === u.id) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx + chip / 2, cy, chip / 2 + 2, 0, 6.29); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(cx + chip / 2 - 6, cy - chip / 2 - 7);
        ctx.lineTo(cx + chip / 2 + 6, cy - chip / 2 - 7);
        ctx.lineTo(cx + chip / 2, cy - chip / 2 - 1);
        ctx.closePath(); ctx.fill();
      }
      cx += chip + gap;
    });
    ctx.restore();
  };

  EL.drawTurnStrip = function (ctx, state, x, y, w) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    rr(ctx, x, y, w, 64, 10); ctx.fill();
    ctx.fillStyle = '#cfd8ff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TURN ORDER', x + 10, y + 18);
    var units = state.units.filter(function (u) { return u.alive; });
    var chip = 44, gap = 6;
    var cx = x + 10, cy = y + 30;
    units.forEach(function (u) {
      if (cx + chip > x + w - 8) return;
      ctx.save();
      if (u.team === 'player' && u.acted) ctx.globalAlpha = 0.45;
      EL.drawPortrait(ctx, u, cx + chip / 2, cy + chip / 2 - 6, chip - 8);
      ctx.restore();
      cx += chip + gap;
    });
    ctx.restore();
  };

  function wrapLines(ctx, text, maxWidth, font) {
    ctx.font = font;
    var words = text.split(' ');
    var lines = [], line = '';
    words.forEach(function (w) {
      var test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
      else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }

  // view: {selected, hoverUnit, preview, mode, skill, message, canUndo}
  EL.drawPanel = function (ctx, state, view) {
    var P = EL.PANEL;
    var x = P.x, y = P.y, w = P.w;
    ctx.save();
    ctx.fillStyle = '#1d150d';
    rr(ctx, x, y, w, P.h, 14); ctx.fill();
    ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 2; ctx.stroke();
    var cy = y + 16;


    // objective reminder + chain status
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(state.map.objectiveText, x + 16, cy + 22);
    cy += 30;
    var chain = EL.computeChain(state);
    var pChain = 0;
    state.units.forEach(function (u) { if (u.team === 'player' && u.alive && (chain.counts[u.id] || 0) > 0) pChain++; });
    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = '#ffb03e';
    ctx.fillText('Ember Relay: ' + pChain + ' of your units chained to a beacon', x + 16, cy + 18);
    cy += 28;
    // big CHAINED badge for the focus unit, arithmetic aligned with preview
    var focusChain = 0;
    var focusUnit = view.selected || view.previewTarget || view.hoverUnit;
    if (focusUnit) focusChain = chain.counts[focusUnit.id] || 0;
    ctx.save();
    if (focusChain > 0) {
      ctx.fillStyle = '#c2571d';
      rr(ctx, x + 12, cy, w - 24, 40, 9); ctx.fill();
      ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CHAINED x' + focusChain + '  =  +' + (EL.CHAIN_DMG * focusChain) + ' DMG · +' +
        (EL.CHAIN_HIT * focusChain) + ' HIT · +1 RNG', x + w / 2, cy + 27);
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      rr(ctx, x + 12, cy, w - 24, 40, 9); ctx.fill();
      ctx.fillStyle = '#ffb03e';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('NOT CHAINED — hold the beacon', x + w / 2, cy + 27);
      ctx.textAlign = 'left';
    }
    ctx.restore();
    cy += 50;

    // selected / hovered unit card
    var focus = view.previewTarget || view.selected || view.hoverUnit;
    if (focus) {
      var fx = x + 16, fy = cy;
      EL.drawPortrait(ctx, focus, fx + 34, fy + 36, 68);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(focus.name, fx + 82, fy + 26);
      ctx.font = '17px sans-serif';
      ctx.fillStyle = '#cfd8ff';
      var line2 = 'Lv ' + focus.level + ' · HP ' + focus.hp + '/' + focus.maxHp + ' · DMG ' + focus.def.dmg +
        ' · HIT ' + focus.def.hit + '% · DEF ' + focus.def.def + ' · RES ' + focus.def.res;
      ctx.fillText(line2, fx + 82, fy + 52);
      var tile = EL.tileAt(state, focus.x, focus.y);
      var chainN = chain.counts[focus.id] || 0;
      ctx.fillStyle = '#ffb03e';
      ctx.fillText('Terrain: ' + EL.TERRAINS[tile.terrain].name + ' (height ^' + tile.h + ')' +
        (chainN ? ' · CHAINED x' + chainN : ' · not chained'), fx + 82, fy + 76);
      cy += 84;
    } else {
      ctx.fillStyle = '#cfd8ff';
      ctx.font = '18px sans-serif';
      ctx.fillText('Click a blue unit, then a blue tile to move.', x + 16, cy + 24);
      cy += 40;
    }

    // attack preview arithmetic, BIG (incl. the defender's COUNTER line)
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    rr(ctx, x + 12, cy, w - 24, 196, 10); ctx.fill();
    ctx.strokeStyle = '#ffb03e'; ctx.lineWidth = 1.5; ctx.stroke();
    function fitFont(text, startPx, minPx, weight) {
      var px = startPx;
      ctx.font = weight + ' ' + px + 'px sans-serif';
      while (px > minPx && ctx.measureText(text).width > w - 52) {
        px -= 2;
        ctx.font = weight + ' ' + px + 'px sans-serif';
      }
      return px;
    }
    if (view.preview) {
      var pv = view.preview;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fff';
      var head = (pv.skill ? pv.skill.name + ': ' : '') + pv.attacker.name + ' -> ' + pv.defender.name;
      fitFont(head, 21, 15, 'bold');
      ctx.fillText(head, x + 24, cy + 30);
      var dmgLine = 'DMG ' + pv.dmg + ' = ' + EL.formatParts(pv.dmgParts);
      fitFont(dmgLine, 27, 15, 'bold');
      ctx.fillStyle = '#ffd23e';
      ctx.fillText(dmgLine, x + 24, cy + 64);
      var hitLine = 'HIT ' + pv.hit + '% = ' + EL.formatParts(pv.hitParts);
      fitFont(hitLine, 27, 15, 'bold');
      ctx.fillStyle = '#7fe8ff';
      ctx.fillText(hitLine, x + 24, cy + 98);
      var critLine = 'CRIT ' + pv.crit + '% = ' + Math.round(pv.dmg * 1.8) + ' DMG · range ' + pv.dist;
      fitFont(critLine, 27, 15, 'bold');
      ctx.fillStyle = '#ff9ad5';
      ctx.fillText(critLine, x + 24, cy + 132);
      var chainLine = pv.aChain > 0
        ? 'CHAIN SETTLEMENT x' + pv.aChain + ': +' + (EL.CHAIN_DMG * pv.aChain * ((pv.skill && pv.skill.chainDouble) ? 2 : 1)) +
          ' DMG · +' + (EL.CHAIN_HIT * pv.aChain * ((pv.skill && pv.skill.chainDouble) ? 2 : 1)) + ' HIT'
        : 'CHAIN SETTLEMENT: no beacon link';
      fitFont(chainLine, 20, 13, 'bold');
      ctx.fillStyle = '#ffb03e';
      ctx.fillText(chainLine, x + 24, cy + 160);
      var counterLine = EL.counterLine(pv);
      fitFont(counterLine, 20, 13, 'bold');
      if (pv.counter) {
        ctx.strokeStyle = '#1a0d05'; ctx.lineWidth = 4;
        ctx.strokeText(counterLine, x + 24, cy + 186);
      }
      ctx.fillStyle = pv.counter ? '#ffb03e' : '#8a93ad';
      ctx.fillText(counterLine, x + 24, cy + 186);
    } else {
      ctx.fillStyle = '#cfd8ff';
      ctx.font = '18px sans-serif';
      ctx.fillText('Hover an enemy in range to preview the strike.', x + 24, cy + 34);
      ctx.fillText('Every number is printed: base, skill, height,', x + 24, cy + 62);
      ctx.fillText('chain, cover and armor - no hidden math.', x + 24, cy + 90);
    }
    cy += 208;

    // mode + message line
    ctx.fillStyle = '#27e0ff';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(view.modeText || '', x + 16, cy + 20);
    cy += 36;
    if (view.message) {
      ctx.fillStyle = '#ffe9a8';
      ctx.font = '16px sans-serif';
      var mLines = wrapLines(ctx, view.message, w - 32, '16px sans-serif');
      mLines.slice(0, 2).forEach(function (ln, i) { ctx.fillText(ln, x + 16, cy + 14 + i * 19); });
      cy += 44;
    } else cy += 10;

    // enemy forecast totals against the selected unit
    if (view.selected && view.selected.alive) {
      var thisTotal = 0, nextTotal = 0;
      state.units.forEach(function (u) {
        if (u.team !== 'enemy' || !u.alive) return;
        var fc = EL.enemyForecast(state, u, view.selected);
        if (fc) { thisTotal += fc.thisTurn; nextTotal += fc.nextTurn; }
      });
      ctx.fillStyle = thisTotal > 0 ? '#ff7a5e' : '#8a93ad';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('FORECAST vs ' + view.selected.name + ': THIS -' + thisTotal +
        ' · NEXT -' + nextTotal, x + 16, cy + 16);
      cy += 28;
    }

    // toolbar buttons with hitboxes
    EL.hudButtons = [];
    var buttons = view.buttons || [];
    var bw = 112, bh = 46, gap = 6;
    var bx = x + 16;
    buttons.forEach(function (btn) {
      var disabled = !!btn.disabled;
      ctx.fillStyle = disabled ? '#3a332a' : (btn.hot ? '#c2571d' : '#4a3823');
      rr(ctx, bx, cy, bw, bh, 8); ctx.fill();
      ctx.strokeStyle = btn.hot ? '#ffd23e' : '#8a6a3b'; ctx.lineWidth = btn.hot ? 2.5 : 1.5; ctx.stroke();
      ctx.fillStyle = disabled ? '#8a8578' : '#fff';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(btn.label, bx + bw / 2, cy + 21);
      ctx.font = '12px sans-serif';
      ctx.fillStyle = disabled ? '#8a8578' : '#ffd9a8';
      ctx.fillText(btn.sub || '', bx + bw / 2, cy + 39);
      EL.hudButtons.push({ id: btn.id, x: bx, y: cy, w: bw, h: bh });
      bx += bw + gap;
    });
    cy += bh + 14;

    // event log (last lines)
    ctx.textAlign = 'left';
    ctx.font = '15px sans-serif';
    var logLines = state.log.slice(-3);
    logLines.forEach(function (ln, i) {
      ctx.fillStyle = i === logLines.length - 1 ? '#ffe9a8' : '#b8c0d8';
      ctx.fillText(ln.slice(0, 62), x + 16, cy + i * 21);
    });
    ctx.restore();
  };

  EL.drawFooter = function (ctx) {
    ctx.save();
    ctx.fillStyle = '#17100a';
    ctx.fillRect(0, EL.FOOTER_Y, 1280, 48);
    ctx.fillStyle = '#ffd23e';
    var fpx = 21;
    ctx.font = 'bold ' + fpx + 'px sans-serif';
    while (fpx > 12 && ctx.measureText(EL.FOOTER_LINE).width > 1240) {
      fpx -= 1;
      ctx.font = 'bold ' + fpx + 'px sans-serif';
    }
    ctx.textAlign = 'center';
    ctx.fillText(EL.FOOTER_LINE, 640, EL.FOOTER_Y + 31);
    ctx.restore();
  };

  // Expanding impact rings on the target tile; crits get a double ring
  // plus a rotating starburst so they read as a distinct event.
  EL.drawImpactFx = function (ctx, fx, layout) {
    if (!fx || !fx.length) return;
    var t = layout.tile;
    ctx.save();
    fx.forEach(function (f) {
      var frac = Math.min(1, f.t / f.dur);
      var c = EL.tileCenter(layout, f.x, f.y);
      var cy = c.cy - t * 0.05;
      var r = t * (0.18 + frac * (f.crit ? 0.55 : 0.4));
      ctx.globalAlpha = Math.max(0, 1 - frac);
      ctx.strokeStyle = f.color;
      ctx.lineWidth = Math.max(2, t * (f.crit ? 0.09 : 0.055));
      ctx.beginPath(); ctx.ellipse(c.cx, cy, r, r * 0.72, 0, 0, 6.29); ctx.stroke();
      if (f.crit) {
        ctx.beginPath(); ctx.ellipse(c.cx, cy, r * 0.62, r * 0.45, 0, 0, 6.29); ctx.stroke();
        ctx.lineWidth = Math.max(2, t * 0.05);
        for (var i = 0; i < 8; i++) {
          var a = i * Math.PI / 4 + frac * 0.6;
          ctx.beginPath();
          ctx.moveTo(c.cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.5);
          ctx.lineTo(c.cx + Math.cos(a) * r * 1.15, cy + Math.sin(a) * r * 0.85);
          ctx.stroke();
        }
      }
    });
    ctx.restore();
  };

  // Projectile streaks for ranged attacks: a bright head with a fading
  // tail travelling attacker -> target over the lunge duration.
  EL.drawStreaks = function (ctx, streaks, layout) {
    if (!streaks || !streaks.length) return;
    var t = layout.tile;
    ctx.save();
    ctx.lineCap = 'round';
    streaks.forEach(function (s) {
      var frac = Math.min(1, s.t / s.dur);
      var a = EL.tileCenter(layout, s.ax, s.ay), b = EL.tileCenter(layout, s.bx, s.by);
      var ay = a.cy - t * 0.25, by = b.cy - t * 0.25;
      var hx = a.cx + (b.cx - a.cx) * frac, hy = ay + (by - ay) * frac;
      var tailFrac = Math.max(0, frac - 0.45);
      var txp = a.cx + (b.cx - a.cx) * tailFrac, typ = ay + (by - ay) * tailFrac;
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(2, t * 0.07);
      ctx.beginPath(); ctx.moveTo(txp, typ); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, t * 0.035);
      ctx.beginPath(); ctx.moveTo(txp, typ); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = s.color;
      ctx.beginPath(); ctx.arc(hx, hy, Math.max(2, t * (s.crit ? 0.1 : 0.07)), 0, 6.29); ctx.fill();
    });
    ctx.restore();
  };

  EL.drawDamagePops = function (ctx, pops, layout) {
    ctx.save();
    ctx.textAlign = 'center';
    pops.forEach(function (p) {
      var c = EL.tileCenter(layout, p.x, p.y);
      var rise = (1 - p.life) * 46;
      var px = c.cx + (p.dx || 0), py = c.cy - 18 - rise;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6));
      if (p.crit) {
        // gold starburst behind the bigger crit number
        ctx.save();
        ctx.translate(px, py - 12);
        ctx.fillStyle = 'rgba(255,180,20,0.55)';
        ctx.beginPath();
        for (var i = 0; i < 16; i++) {
          var a = i * Math.PI / 8;
          var rr2 = i % 2 === 0 ? 52 : 30;
          var sx = Math.cos(a) * rr2, sy = Math.sin(a) * rr2 * 0.62;
          if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.font = 'bold ' + (p.crit ? 40 : p.big ? 34 : 24) + 'px sans-serif';
      ctx.fillStyle = p.color || '#fff';
      ctx.strokeStyle = 'rgba(10,8,4,0.85)';
      ctx.lineWidth = 5;
      ctx.strokeText(p.text, px, py);
      ctx.fillText(p.text, px, py);
    });
    ctx.restore();
  };
})(typeof window !== 'undefined' ? window : globalThis);
