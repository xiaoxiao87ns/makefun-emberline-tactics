// Non-battle screens: campaign map select with roster counts, the
// post-map settlement audit, pause overlay, and victory/defeat banners.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  EL.mapSelectButtons = [];

  EL.drawMapSelect = function (ctx, campaign, time) {
    ctx.save();
    var grad = ctx.createLinearGradient(0, 0, 0, 720);
    grad.addColorStop(0, '#241608');
    grad.addColorStop(0.6, '#3a2410');
    grad.addColorStop(1, '#17100a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 720);

    // drifting ember motes
    ctx.fillStyle = 'rgba(255,170,60,0.8)';
    for (var i = 0; i < 40; i++) {
      var ex = ((i * 173 + time * 0.02 * (1 + (i % 5))) % 1280 + 1280) % 1280;
      var ey = 700 - ((i * 97 + time * 0.03 * (1 + (i % 3))) % 700);
      ctx.beginPath(); ctx.arc(ex, ey, 2 + (i % 3), 0, 6.29); ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText('EMBERLINE TACTICS', 640, 76);
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = '#ffb03e';
    ctx.fillText('Chained units strike harder: hold the beacon.', 640, 108);

    // roster counts panel
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    rr(ctx, 340, 128, 600, 54, 10); ctx.fill();
    ctx.strokeStyle = '#8a6a3b'; ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(EL.TITLE_LINE.split('· ').slice(1).join('· '), 640, 162);

    EL.mapSelectButtons = [];
    var cols = 4, bw = 282, bh = 168, gapx = 24, gapy = 22;
    var totalW = cols * bw + (cols - 1) * gapx;
    var ox = (1280 - totalW) / 2, oy = 206;
    EL.MAPS.forEach(function (m, idx) {
      var cx = ox + (idx % cols) * (bw + gapx);
      var cy2 = oy + Math.floor(idx / cols) * (bh + gapy);
      var unlocked = m.id <= campaign.unlocked;
      var done = !!campaign.done[m.id];
      ctx.fillStyle = unlocked ? '#2e2114' : '#1a1510';
      rr(ctx, cx, cy2, bw, bh, 12); ctx.fill();
      ctx.strokeStyle = done ? '#ffd23e' : unlocked ? '#8a6a3b' : '#4a4034';
      ctx.lineWidth = done ? 3 : 2; ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillStyle = unlocked ? '#fff' : '#6e6658';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText((done ? '★ ' : '') + m.id + '. ' + m.name, cx + 16, cy2 + 34);
      ctx.font = '16px sans-serif';
      ctx.fillStyle = unlocked ? '#ffb03e' : '#6e6658';
      ctx.fillText(m.objectiveText, cx + 16, cy2 + 62);
      // campaign atlas thumbnail: real terrain grid, beacons, capture, boss
      var data = EL.buildMapData(m);
      var tw = 132, th = 84, tx = cx + bw - tw - 14, ty = cy2 + 66;
      var cellW = tw / data.w, cellH = th / data.h;
      data.tiles.forEach(function (tile) {
        ctx.fillStyle = EL.TERRAINS[tile.terrain].base;
        ctx.fillRect(tx + tile.x * cellW, ty + tile.y * cellH, cellW - 0.5, cellH - 0.5);
      });
      ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(tx, ty, tw, th);
      data.beacons.forEach(function (b) {
        ctx.fillStyle = '#ff9a1d';
        ctx.beginPath(); ctx.arc(tx + (b.x + 0.5) * cellW, ty + (b.y + 0.5) * cellH, 4, 0, 6.29); ctx.fill();
        ctx.strokeStyle = '#ffd23e'; ctx.stroke();
      });
      if (data.capture) {
        ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2;
        var qx = tx + (data.capture.x + 0.5) * cellW, qy = ty + (data.capture.y + 0.5) * cellH;
        ctx.beginPath();
        ctx.moveTo(qx - 4, qy - 4); ctx.lineTo(qx + 4, qy + 4);
        ctx.moveTo(qx + 4, qy - 4); ctx.lineTo(qx - 4, qy + 4);
        ctx.stroke();
      }
      m.foes.forEach(function (f) {
        var foe = EL.ENEMY_BY_ID[f[0]];
        ctx.fillStyle = foe && foe.boss ? '#ff2020' : 'rgba(120,20,20,0.85)';
        ctx.beginPath();
        ctx.arc(tx + (f[1] + 0.5) * cellW, ty + (f[2] + 0.5) * cellH, foe && foe.boss ? 5 : 2.6, 0, 6.29);
        ctx.fill();
      });
      m.players.forEach(function (pl) {
        ctx.fillStyle = '#00e5ff';
        ctx.beginPath();
        ctx.arc(tx + (pl[1] + 0.5) * cellW, ty + (pl[2] + 0.5) * cellH, 2.6, 0, 6.29);
        ctx.fill();
      });
      ctx.fillStyle = unlocked ? '#cfd8ff' : '#6e6658';
      ctx.font = '15px sans-serif';
      ctx.fillText(m.players.length + ' units vs ' + m.foes.length + ' foes', cx + 16, cy2 + 88);
      var kinds = {};
      var bossNames = [];
      m.foes.forEach(function (f) {
        kinds[f[0]] = true;
        if (EL.ENEMY_BY_ID[f[0]] && EL.ENEMY_BY_ID[f[0]].boss) bossNames.push(EL.ENEMY_BY_ID[f[0]].name);
      });
      var bossName = bossNames.length > 1 ? bossNames.length + ' BOSSES'
        : bossNames.length ? bossNames[0].split(' ').slice(-1)[0].toUpperCase() : '';
      ctx.fillText(Object.keys(kinds).length + ' enemy kinds', cx + 16, cy2 + 110);
      if (bossName) {
        ctx.fillStyle = '#ff7a5e';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText(bossNames.length > 1 ? bossName : 'BOSS: ' + bossName, cx + 16, cy2 + 130);
      }
      ctx.font = 'bold 16px sans-serif';
      ctx.fillStyle = done ? '#3ee06e' : unlocked ? '#27e0ff' : '#6e6658';
      ctx.fillText(done ? 'CLEARED' : unlocked ? 'CLICK TO PLAY' : 'LOCKED', cx + 16, cy2 + 154);
      if (unlocked) EL.mapSelectButtons.push({ mapId: m.id, x: cx, y: cy2, w: bw, h: bh });
    });

    // class roster strip along the bottom (two lines so it never clips)
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfd8ff';
    ctx.font = 'bold 15px sans-serif';
    var half = Math.ceil(EL.CLASSES.length / 2);
    ctx.fillText(EL.CLASSES.slice(0, half).map(function (c) { return c.name; }).join('  ·  '), 640, 648);
    ctx.fillText(EL.CLASSES.slice(half).map(function (c) { return c.name; }).join('  ·  '), 640, 670);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#ffb03e';
    ctx.fillText('Keys: click unit + tile · 1 Attack · 2 Skill · 3 Wait · Esc pause · M mute · F fullscreen', 640, 688);
    ctx.restore();
  };

  EL.drawSettlement = function (ctx, audit, mapDef) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,6,3,0.82)';
    ctx.fillRect(0, 0, 1280, 720);
    var w = 620, h = 470, x = (1280 - w) / 2, y = 110;
    ctx.fillStyle = '#241a10';
    rr(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = audit.result === 'victory' ? '#3ee06e' : '#ff5e4a';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(audit.result === 'victory' ? 'VICTORY' : 'DEFEAT', 640, y + 62);
    ctx.fillStyle = '#fff';
    ctx.font = '22px sans-serif';
    ctx.fillText(mapDef.name + ' - ' + audit.result, 640, y + 96);

    // grade stamp
    ctx.save();
    ctx.translate(x + w - 78, y + 72);
    ctx.rotate(-0.18);
    ctx.strokeStyle = audit.grade === 'S' ? '#ffd23e' : '#cfd8ff';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, 6.29); ctx.stroke();
    ctx.fillStyle = audit.grade === 'S' ? '#ffd23e' : '#cfd8ff';
    ctx.font = 'bold 50px sans-serif';
    ctx.fillText(audit.grade, 0, 19);
    ctx.restore();

    var rows = [
      ['Turns taken', audit.turns],
      ['Damage dealt', audit.dmgDealt],
      ['Chain bonus damage', '+' + (audit.chainDmg || 0) + ' (' + (audit.chainHits || 0) + ' hits, peak x' + (audit.chainPeak || 0) + ')'],
      ['Damage taken', audit.dmgTaken],
      ['Hit accuracy', audit.accuracy + '%'],
      ['Units lost', audit.unitsLost],
      ['Units surviving', audit.survivors]
    ];
    ctx.font = '22px sans-serif';
    rows.forEach(function (r, i) {
      var ry = y + 142 + i * 37;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#cfd8ff';
      ctx.fillText(r[0], x + 60, ry);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(String(r[1]), x + w - 60, ry);
      ctx.font = '22px sans-serif';
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.beginPath(); ctx.moveTo(x + 60, ry + 12); ctx.lineTo(x + w - 60, ry + 12); ctx.stroke();
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb03e';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(audit.result === 'victory' ? 'Next map unlocked. Press Enter for campaign map.' : 'Press Enter to retry this map.', 640, y + h - 28);
    ctx.restore();
  };

  EL.drawPause = function (ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(8,6,3,0.72)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText('PAUSED', 640, 320);
    ctx.fillStyle = '#fff';
    ctx.font = '22px sans-serif';
    ctx.fillText('Esc / P to resume · M mute · F fullscreen', 640, 366);
    ctx.fillText('Destroy beacons to break enemy chains. Height and cover decide fights.', 640, 400);
    ctx.restore();
  };
})(typeof window !== 'undefined' ? window : globalThis);
