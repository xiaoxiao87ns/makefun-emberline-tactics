// Procedural unit portraits painted on canvas: each class/foe gets a
// distinct silhouette (weapon + headgear + body color) drawn as a chunky
// chibi figure with a grounded shadow, team ring and HP bar. One unified
// vector style, bright fills and dark ink outlines so units read at 200px.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.max(0, Math.min(255, (n >> 16) + amt));
    var gg = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    var b = Math.max(0, Math.min(255, (n & 255) + amt));
    return '#' + ((r << 16) | (gg << 8) | b).toString(16).padStart(6, '0');
  }

  function weapon(ctx, kind, color, accent, x, y, s, flip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -s : s, s);
    ctx.lineWidth = 0.14;
    ctx.strokeStyle = '#241a12';
    if (kind === 'twin-blades') {
      ctx.fillStyle = '#dfe9f5';
      ctx.beginPath(); ctx.moveTo(0.3, -0.9); ctx.lineTo(0.75, -1.7); ctx.lineTo(0.95, -1.55); ctx.lineTo(0.55, -0.75); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0.55, -0.4); ctx.lineTo(1.25, -1.15); ctx.lineTo(1.45, -0.95); ctx.lineTo(0.8, -0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7a4a21'; ctx.fillRect(0.15, -0.95, 0.5, 0.18);
    } else if (kind === 'spear' || kind === 'lance') {
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 0.18;
      ctx.beginPath(); ctx.moveTo(0.2, 0.7); ctx.lineTo(0.85, -1.6); ctx.stroke();
      ctx.fillStyle = '#dfe9f5'; ctx.beginPath(); ctx.moveTo(0.85, -2.05); ctx.lineTo(1.15, -1.5); ctx.lineTo(0.65, -1.45); ctx.closePath(); ctx.fill();
      ctx.fillStyle = accent; ctx.beginPath(); ctx.moveTo(0.85, -1.5); ctx.lineTo(1.5, -1.85); ctx.lineTo(1.3, -1.15); ctx.closePath(); ctx.fill();
    } else if (kind === 'longbow') {
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 0.16;
      ctx.beginPath(); ctx.arc(0.55, -0.5, 1.15, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = '#f5ecd7'; ctx.lineWidth = 0.06;
      ctx.beginPath(); ctx.moveTo(0.55 + 1.15 * Math.cos(-1.25), -0.5 + 1.15 * Math.sin(-1.25));
      ctx.lineTo(0.55 + 1.15 * Math.cos(1.25), -0.5 + 1.15 * Math.sin(1.25)); ctx.stroke();
    } else if (kind === 'orb-staff' || kind === 'mace-staff') {
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 0.16;
      ctx.beginPath(); ctx.moveTo(0.25, 0.7); ctx.lineTo(0.7, -1.5); ctx.stroke();
      ctx.fillStyle = kind === 'orb-staff' ? '#ff8c1d' : '#7fd4e8';
      ctx.beginPath(); ctx.arc(0.78, -1.75, 0.42, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#241a12'; ctx.lineWidth = 0.1; ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0.62, -1.9, 0.13, 0, 6.29); ctx.fill();
    } else if (kind === 'shield') {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0.1, -1.3); ctx.lineTo(1.3, -1.3); ctx.lineTo(1.3, 0.2);
      ctx.quadraticCurveTo(1.3, 1.0, 0.7, 1.35);
      ctx.quadraticCurveTo(0.1, 1.0, 0.1, 0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0.7, -0.35, 0.34, 0, 6.29); ctx.fill(); ctx.stroke();
    } else if (kind === 'dagger') {
      ctx.fillStyle = '#dfe9f5';
      ctx.beginPath(); ctx.moveTo(0.35, -0.7); ctx.lineTo(0.95, -1.75); ctx.lineTo(1.15, -1.6); ctx.lineTo(0.6, -0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#241a12'; ctx.fillRect(0.2, -0.8, 0.45, 0.16);
    } else if (kind === 'rune-book') {
      ctx.fillStyle = accent;
      ctx.fillRect(0.15, -1.5, 1.05, 1.35);
      ctx.strokeRect(0.15, -1.5, 1.05, 1.35);
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(0.68, -0.85, 0.3, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(0.6, -1.15, 0.16, 0.6); ctx.fillRect(0.42, -0.93, 0.52, 0.16);
    } else if (kind === 'hammer' || kind === 'maul') {
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 0.2;
      ctx.beginPath(); ctx.moveTo(0.3, 0.5); ctx.lineTo(0.8, -1.3); ctx.stroke();
      ctx.fillStyle = '#9aa7b8';
      ctx.fillRect(0.35, -2.0, 1.15, 0.75); ctx.strokeRect(0.35, -2.0, 1.15, 0.75);
      ctx.fillStyle = accent; ctx.fillRect(0.8, -2.0, 0.25, 0.75);
    } else if (kind === 'crossbow') {
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 0.18;
      ctx.beginPath(); ctx.moveTo(0.2, 0.3); ctx.lineTo(0.95, -1.1); ctx.stroke();
      ctx.lineWidth = 0.13;
      ctx.beginPath(); ctx.moveTo(0.95, -1.1); ctx.lineTo(0.15, -1.55); ctx.moveTo(0.95, -1.1); ctx.lineTo(1.75, -1.55); ctx.stroke();
      ctx.strokeStyle = '#f5ecd7'; ctx.lineWidth = 0.05;
      ctx.beginPath(); ctx.moveTo(0.15, -1.55); ctx.lineTo(1.75, -1.55); ctx.stroke();
    } else if (kind === 'flame-sword') {
      ctx.fillStyle = '#ff7a1d';
      ctx.beginPath(); ctx.moveTo(0.3, -0.8); ctx.lineTo(0.8, -2.1); ctx.lineTo(1.15, -1.9); ctx.lineTo(0.62, -0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath(); ctx.moveTo(0.45, -1.15); ctx.lineTo(0.78, -1.85); ctx.lineTo(0.95, -1.6); ctx.lineTo(0.62, -1.0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5e2a10'; ctx.fillRect(0.15, -0.9, 0.5, 0.18);
    } else if (kind === 'axe') {
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 0.2;
      ctx.beginPath(); ctx.moveTo(0.3, 0.6); ctx.lineTo(0.8, -1.4); ctx.stroke();
      ctx.fillStyle = '#c8d4e2';
      ctx.beginPath(); ctx.arc(0.95, -1.55, 0.55, -1.2, 1.4); ctx.lineTo(0.7, -1.2); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function headgear(ctx, kind, color, accent, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineWidth = 0.12;
    ctx.strokeStyle = '#241a12';
    if (kind === 'scarf') {
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.moveTo(-0.62, -0.25); ctx.quadraticCurveTo(0, -1.05, 0.62, -0.25); ctx.lineTo(0.5, 0.15); ctx.lineTo(-0.5, 0.15); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-0.55, -0.1); ctx.lineTo(-1.25, 0.35); ctx.lineTo(-0.45, 0.4); ctx.closePath(); ctx.fill();
    } else if (kind === 'crest') {
      ctx.fillStyle = accent;
      ctx.fillRect(-0.12, -1.35, 0.24, 0.8);
      ctx.beginPath(); ctx.arc(0, -0.5, 0.55, 3.14, 6.28); ctx.fill(); ctx.stroke();
    } else if (kind === 'hood') {
      ctx.fillStyle = shade(color, -25);
      ctx.beginPath(); ctx.arc(0, -0.35, 0.78, 3.0, 6.42); ctx.lineTo(0.55, 0.35); ctx.lineTo(-0.55, 0.35); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (kind === 'pointy') {
      ctx.fillStyle = shade(color, -20);
      ctx.beginPath(); ctx.moveTo(-0.6, 0.1); ctx.lineTo(0.25, -1.7); ctx.lineTo(0.7, 0.1); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0.12, 0.85, 0.2, 0, 0, 6.29); ctx.fill(); ctx.stroke();
    } else if (kind === 'greathelm') {
      ctx.fillStyle = '#aebdd2';
      ctx.fillRect(-0.58, -1.05, 1.16, 1.15);
      ctx.strokeRect(-0.58, -1.05, 1.16, 1.15);
      ctx.fillStyle = '#241a12'; ctx.fillRect(-0.42, -0.62, 0.84, 0.18);
      ctx.fillStyle = accent; ctx.fillRect(-0.08, -1.05, 0.16, 1.15);
    } else if (kind === 'wingcap') {
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, -0.45, 0.6, 3.14, 6.28); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-0.5, -0.6); ctx.lineTo(-1.35, -1.15); ctx.lineTo(-0.95, -0.35); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0.5, -0.6); ctx.lineTo(1.35, -1.15); ctx.lineTo(0.95, -0.35); ctx.closePath(); ctx.fill();
    } else if (kind === 'mask') {
      ctx.fillStyle = shade(color, -30);
      ctx.beginPath(); ctx.arc(0, -0.4, 0.72, 3.14, 6.28); ctx.lineTo(0.6, 0.3); ctx.lineTo(-0.6, 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.ellipse(-0.28, -0.5, 0.16, 0.1, -0.4, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0.28, -0.5, 0.16, 0.1, 0.4, 0, 6.29); ctx.fill();
    } else if (kind === 'crown') {
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath(); ctx.moveTo(-0.6, 0.05); ctx.lineTo(-0.6, -0.7); ctx.lineTo(-0.3, -0.3); ctx.lineTo(0, -0.85); ctx.lineTo(0.3, -0.3); ctx.lineTo(0.6, -0.7); ctx.lineTo(0.6, 0.05); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (kind === 'cap') {
      ctx.fillStyle = shade(color, -20);
      ctx.beginPath(); ctx.arc(0, -0.35, 0.68, 3.14, 6.28); ctx.fill(); ctx.stroke();
      ctx.fillRect(0.3, -0.55, 0.65, 0.16);
    } else if (kind === 'horns') {
      ctx.fillStyle = '#f5ecd7';
      ctx.beginPath(); ctx.moveTo(-0.55, -0.55); ctx.quadraticCurveTo(-1.25, -0.9, -1.1, -1.55); ctx.quadraticCurveTo(-0.7, -1.0, -0.35, -0.75); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0.55, -0.55); ctx.quadraticCurveTo(1.25, -0.9, 1.1, -1.55); ctx.quadraticCurveTo(0.7, -1.0, 0.35, -0.75); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = shade(color, -25);
      ctx.beginPath(); ctx.arc(0, -0.5, 0.6, 3.14, 6.28); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  // Draw one unit centered at (cx, cy) where cy is the tile center.
  // tile = tile pixel size. opts: {selected, flash, ghost, scale}
  EL.drawUnit = function (ctx, unit, cx, cy, tile, opts) {
    opts = opts || {};
    var def = unit.def;
    var s = tile * 0.21 * (opts.scale || 1);
    var bob = Math.sin((unit.bobPhase || 0) + (opts.time || 0) * 0.004) * tile * 0.015;
    var gy = cy + tile * 0.34;

    // grounded shadow
    ctx.save();
    ctx.fillStyle = 'rgba(20,16,8,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, gy, tile * 0.34, tile * 0.11, 0, 0, 6.29);
    ctx.fill();
    ctx.restore();

    // team ring
    ctx.save();
    ctx.strokeStyle = unit.team === 'player' ? '#27e0ff' : '#ff4040';
    ctx.lineWidth = Math.max(2, tile * 0.045);
    ctx.beginPath();
    ctx.ellipse(cx, gy - tile * 0.02, tile * 0.36, tile * 0.13, 0, 0, 6.29);
    ctx.stroke();
    ctx.restore();

    if (def.fly) {
      // wings + hover disc for fliers
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.strokeStyle = '#241a12';
      ctx.lineWidth = Math.max(1.5, tile * 0.03);
      var flap = Math.sin((opts.time || 0) * 0.012 + (unit.bobPhase || 0)) * 0.18;
      ctx.beginPath();
      ctx.moveTo(cx - tile * 0.1, cy - tile * 0.05 + bob);
      ctx.quadraticCurveTo(cx - tile * 0.55, cy - tile * (0.35 + flap), cx - tile * 0.62, cy - tile * (0.05 + flap));
      ctx.quadraticCurveTo(cx - tile * 0.3, cy + tile * 0.08, cx - tile * 0.08, cy + tile * 0.12);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + tile * 0.1, cy - tile * 0.05 + bob);
      ctx.quadraticCurveTo(cx + tile * 0.55, cy - tile * (0.35 + flap), cx + tile * 0.62, cy - tile * (0.05 + flap));
      ctx.quadraticCurveTo(cx + tile * 0.3, cy + tile * 0.08, cx + tile * 0.08, cy + tile * 0.12);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    if (opts.ghost) ctx.globalAlpha = 0.55;
    ctx.translate(cx, cy + bob - (def.fly ? tile * 0.08 : 0));
    if (unit.flash > 0) {
      ctx.globalCompositeOperation = 'lighter';
    }
    // legs / boots
    ctx.fillStyle = '#3a2a18';
    ctx.fillRect(-0.55 * s, 0.95 * s, 0.42 * s, 0.75 * s);
    ctx.fillRect(0.13 * s, 0.95 * s, 0.42 * s, 0.75 * s);
    ctx.strokeStyle = '#241a12';
    ctx.lineWidth = 0.1 * s;
    ctx.strokeRect(-0.55 * s, 0.95 * s, 0.42 * s, 0.75 * s);
    ctx.strokeRect(0.13 * s, 0.95 * s, 0.42 * s, 0.75 * s);
    // torso
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.moveTo(-0.85 * s, 1.0 * s);
    ctx.lineTo(-0.7 * s, -0.45 * s);
    ctx.lineTo(0.7 * s, -0.45 * s);
    ctx.lineTo(0.85 * s, 1.0 * s);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // belt + trim
    ctx.fillStyle = shade(def.color, -45);
    ctx.fillRect(-0.8 * s, 0.55 * s, 1.6 * s, 0.3 * s);
    ctx.fillStyle = def.accent;
    ctx.fillRect(-0.7 * s, -0.45 * s, 1.4 * s, 0.22 * s);
    // head
    ctx.fillStyle = '#ffd9b0';
    ctx.beginPath(); ctx.arc(0, -0.95 * s, 0.62 * s, 0, 6.29); ctx.fill(); ctx.stroke();
    // eyes (bosses get angry brows)
    ctx.fillStyle = '#241a12';
    ctx.beginPath(); ctx.arc(-0.24 * s, -0.95 * s, 0.09 * s, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(0.24 * s, -0.95 * s, 0.09 * s, 0, 6.29); ctx.fill();
    if (def.boss) {
      ctx.strokeStyle = '#241a12'; ctx.lineWidth = 0.13 * s;
      ctx.beginPath(); ctx.moveTo(-0.42 * s, -1.25 * s); ctx.lineTo(-0.08 * s, -1.08 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0.42 * s, -1.25 * s); ctx.lineTo(0.08 * s, -1.08 * s); ctx.stroke();
    }
    ctx.restore();

    // headgear + weapon in world space (untranslated helper coords)
    ctx.save();
    ctx.translate(cx, cy + bob - (def.fly ? tile * 0.08 : 0));
    headgear(ctx, def.helm, def.color, def.accent, 0, -0.95 * s, s);
    var flip = unit.team === 'enemy';
    weapon(ctx, def.weapon, def.color, def.accent, 0.55 * s, 0.1 * s, s, flip);
    ctx.restore();

    // flash overlay when hit
    if (unit.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.7, unit.flash * 2.2);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(cx, cy - tile * 0.05, tile * 0.38, 0, 6.29); ctx.fill();
      ctx.restore();
    }

    // boss phase-2 aura
    if (unit.bossPhase2 && unit.alive) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,90,20,0.9)';
      ctx.lineWidth = Math.max(2, tile * 0.05);
      ctx.setLineDash([tile * 0.12, tile * 0.1]);
      ctx.beginPath(); ctx.arc(cx, cy - tile * 0.05, tile * 0.46, 0, 6.29); ctx.stroke();
      ctx.restore();
    }

    // HP bar (only when damaged or boss)
    if (unit.alive && (unit.hp < unit.maxHp || def.boss)) {
      var bw = tile * 0.62, bh = Math.max(4, tile * 0.1);
      var bx = cx - bw / 2, by = cy - tile * 0.62;
      ctx.save();
      ctx.fillStyle = 'rgba(10,10,14,0.8)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      var frac = Math.max(0, unit.hp / unit.maxHp);
      ctx.fillStyle = frac > 0.5 ? '#3ee06e' : frac > 0.25 ? '#ffb03e' : '#ff4040';
      ctx.fillRect(bx, by, bw * frac, bh);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold ' + Math.max(9, tile * 0.2) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(unit.hp), cx, by - 2);
      ctx.restore();
    }

    // acted dimming for player units
    if (unit.team === 'player' && unit.acted && unit.alive && !opts.ghost) {
      ctx.save();
      ctx.fillStyle = 'rgba(30,30,40,0.35)';
      ctx.beginPath(); ctx.arc(cx, cy - tile * 0.05, tile * 0.42, 0, 6.29); ctx.fill();
      ctx.restore();
    }
  };

  // Small portrait chip for the turn-order strip / unit cards.
  EL.drawPortrait = function (ctx, unit, x, y, size) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, size / 2, 0, 6.29);
    ctx.clip();
    ctx.fillStyle = shade(unit.def.color, -30);
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
    ctx.restore();
    EL.drawUnit(ctx, unit, x, y + size * 0.08, size * 1.15, {});
    ctx.save();
    ctx.strokeStyle = unit.team === 'player' ? '#27e0ff' : '#ff4040';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, size / 2, 0, 6.29); ctx.stroke();
    ctx.restore();
  };
})(typeof window !== 'undefined' ? window : globalThis);
