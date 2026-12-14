// Emberline Tactics controller: screens, selection/acting state machine,
// move + combat animation queues, enemy-phase stepping, and the render
// loop. All rules live in combat/pathfind/ai/world; this file only drives.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  var W = 1280, H = 720;

  var app = {
    canvas: null, ctx: null, time: 0, lastTs: 0,
    screen: 'select', campaign: EL.defaultCampaign(),
    state: null, audit: null,
    selected: null, mode: 'idle',
    reach: null, reachSet: null, attackSet: null,
    path: null, hoverTile: null, hoverUnit: null, preview: null,
    chosenSkill: null, skillIndex: 0,
    undoPos: null, message: '', busy: false,
    pops: [], tweens: [], unitPositions: {},
    hitStopMs: 0, shake: 0, fx: [], streaks: [],
    enemyQueue: [], enemyTimer: 0,
    cursorTile: { x: 5, y: 4 },
    camera: null, cameraFull: false,
    dangerCache: { sig: '', tiles: null }, forecastCache: { sig: '', list: null }
  };
  EL.app = app;

  function layout() { return EL.boardLayout(app.state.map, app.cameraFull ? null : app.camera); }

  // Camera: crop about 8x6 tiles around the current unit, its target and
  // the nearest beacon. Only recenters when a focus point leaves frame.
  app.frameCamera = function (points, force) {
    if (!app.state) return;
    var map = app.state.map;
    var cw = Math.min(8, map.w), ch = Math.min(6, map.h);
    var pts = (points || []).filter(function (pt) { return pt; });
    if (!pts.length) pts = [{ x: Math.floor(map.w / 2), y: Math.floor(map.h / 2) }];
    if (!force && app.camera &&
        pts.every(function (pt) {
          return pt.x >= app.camera.x && pt.x < app.camera.x + cw &&
                 pt.y >= app.camera.y && pt.y < app.camera.y + ch;
        })) return;
    var minX = Math.min.apply(null, pts.map(function (pt) { return pt.x; }));
    var maxX = Math.max.apply(null, pts.map(function (pt) { return pt.x; }));
    var minY = Math.min.apply(null, pts.map(function (pt) { return pt.y; }));
    var maxY = Math.max.apply(null, pts.map(function (pt) { return pt.y; }));
    var cx = Math.round((minX + maxX) / 2 - cw / 2 + 0.5);
    var cy = Math.round((minY + maxY) / 2 - ch / 2 + 0.5);
    cx = Math.max(0, Math.min(map.w - cw, Math.min(cx, minX)));
    cy = Math.max(0, Math.min(map.h - ch, Math.min(cy, minY)));
    if (maxX >= cx + cw) cx = Math.max(0, Math.min(map.w - cw, maxX - cw + 1));
    if (maxY >= cy + ch) cy = Math.max(0, Math.min(map.h - ch, maxY - ch + 1));
    app.camera = { x: cx, y: cy, w: cw, h: ch };
  };
  app.focusPoints = function (extra) {
    var pts = [];
    if (app.selected) pts.push(app.selected);
    if (app.preview) pts.push(app.preview.defender);
    if (extra) pts.push(extra);
    if (app.state && app.selected) {
      var best = null, bestD = 1e9;
      app.state.beacons.forEach(function (b) {
        if (b.hp <= 0) return;
        var d = EL.manhattan(app.selected.x, app.selected.y, b.x, b.y);
        if (d < bestD) { bestD = d; best = b; }
      });
      if (best) pts.push(best);
    }
    return pts;
  };
  app.onCameraKey = function () {
    app.cameraFull = !app.cameraFull;
    app.message = app.cameraFull ? 'Full-map camera (C to zoom back).' : 'Action camera 8x6 (C for full map).';
  };
  function tileCenterPx(x, y) { var l = layout(); return EL.tileCenter(l, x, y); }

  app.addPop = function (x, y, text, color, big, crit) {
    app.pops.push({ x: x, y: y, text: text, color: color || '#fff', big: !!big, crit: !!crit, life: 1, dx: (Math.random() - 0.5) * 18 });
  };

  // --- feel layer (visual only: timers never touch logic or the game RNG) ---
  app.addHitStop = function (ms) { app.hitStopMs = Math.max(app.hitStopMs, ms); };
  app.addShake = function (amt) { app.shake = Math.min(1, app.shake + amt); };
  app.addImpact = function (x, y, color, crit) {
    app.fx.push({ x: x, y: y, t: 0, dur: crit ? 360 : 260, color: color || '#fff', crit: !!crit });
    if (app.fx.length > 24) app.fx.splice(0, app.fx.length - 24);
  };
  app.addStreak = function (ax, ay, bx, by, color, crit) {
    app.streaks.push({ ax: ax, ay: ay, bx: bx, by: by, t: 0, dur: 240, color: color || '#fff', crit: !!crit });
    if (app.streaks.length > 12) app.streaks.splice(0, app.streaks.length - 12);
  };

  // One strike's worth of impact feedback: a travelling streak for ranged
  // shots, an expanding ring on the target tile for hits, and hit-stop +
  // trauma shake on crits, boss hits and kills.
  function strikeFx(attacker, target, hit, crit, killed) {
    var dist = EL.manhattan(attacker.x, attacker.y, target.x, target.y);
    if (dist >= 2) {
      app.addStreak(attacker.x, attacker.y, target.x, target.y,
        crit ? '#ffd23e' : (attacker.team === 'player' ? '#7fe8ff' : '#ff8a7a'), crit);
    }
    if (!hit) return;
    app.addImpact(target.x, target.y, crit ? '#ffd23e' : '#ffffff', crit);
    var isBoss = !!(target.def && target.def.boss);
    if (crit) { app.addHitStop(60); app.addShake(0.5); }
    if (isBoss) { app.addHitStop(50); app.addShake(0.35); }
    if (killed) { app.addHitStop(70); app.addShake(isBoss ? 1 : 0.75); }
  }

  // Attack lunge: a short visual dash toward the target and back (logic
  // position untouched; only the render position in app.unitPositions).
  app.lunge = function (unit, tx, ty) {
    var dx = tx - unit.x, dy = ty - unit.y;
    if (!dx && !dy) return;
    var ux = unit.x, uy = unit.y;
    app.tweens.push({
      unitId: unit.id, t: 0, dur: 240,
      path: [{ x: ux, y: uy }, { x: ux + dx * 0.45, y: uy + dy * 0.45 }, { x: ux, y: uy }],
      onDone: function () {}
    });
  };

  function counterPops(appRef, defenderUnit, attackerUnit, strikeResult) {
    if (!strikeResult || !strikeResult.counter) return;
    var c = strikeResult.counter;
    if (c.hit) {
      attackerUnit.flash = 1;
      EL.sfx(c.crit ? 'crit' : 'hit');
      strikeFx(defenderUnit, attackerUnit, true, c.crit, !attackerUnit.alive);
      appRef.addPop(attackerUnit.x, attackerUnit.y, (c.crit ? 'CRIT ' : '') + '-' + c.dmg + ' COUNTER', '#ff9a5e', c.crit, c.crit);
      if (!attackerUnit.alive) { EL.sfx('death'); appRef.addPop(attackerUnit.x, attackerUnit.y, 'KO', '#ff4040', true); }
    } else {
      appRef.addPop(attackerUnit.x, attackerUnit.y, 'COUNTER MISS', '#7fe8ff', false);
    }
  }

  app.startBattleState = function (state) {
    app.state = state;
    app.screen = 'battle';
    app.selected = null; app.mode = 'idle';
    app.reach = null; app.reachSet = null; app.attackSet = null;
    app.path = null; app.preview = null; app.hoverUnit = null;
    app.chosenSkill = null; app.skillIndex = 0;
    app.undoPos = null; app.busy = false;
    app.pops = []; app.tweens = []; app.unitPositions = {};
    app.hitStopMs = 0; app.shake = 0; app.fx = []; app.streaks = [];
    app.enemyQueue = []; app.enemyTimer = 0;
    app.cursorTile = { x: 5, y: 4 };
    app.camera = null; app.cameraFull = false;
    app.dangerCache = { sig: '', tiles: null };
    app.forecastCache = { sig: '', list: null };
    var firstPlayer = state.units.filter(function (u) { return u.team === 'player' && u.alive; })[0];
    app.frameCamera(firstPlayer ? [firstPlayer] : [], true);
    app.message = 'Click a blue unit, then a blue tile. Hover an enemy to preview.';
  };

  app.startMap = function (mapId, seed) {
    app.startBattleState(EL.createBattle(mapId, seed || ((Math.random() * 1e9) | 0)));
    EL.sfx('turn');
  };

  app.selectUnit = function (unit, alreadyMoved) {
    app.selected = unit;
    app.undoPos = null;
    app.chosenSkill = null;
    app.skillIndex = 0;
    if (alreadyMoved || unit.moved) {
      app.mode = 'acting';
      app.reach = null; app.reachSet = null;
      app.attackSet = app.computeAttackTiles(unit, unit.x, unit.y, null);
    } else {
      app.mode = 'selected';
      app.reach = EL.computeReach(app.state, unit);
      app.reachSet = {};
      EL.reachableTiles(app.state, unit, app.reach).forEach(function (t) { app.reachSet[t.x + ',' + t.y] = true; });
      app.attackSet = app.computeAttackTiles(unit, unit.x, unit.y, null, app.reach);
    }
    app.path = null;
    app.frameCamera(app.focusPoints(unit));
    app.refreshHover();
    EL.sfx('select');
  };

  app.computeAttackTiles = function (unit, fromX, fromY, skill, reach) {
    var set = {};
    var range = skill && EL.isStrikeSkill(skill) ? EL.skillRange(unit, skill) : EL.attackRangeOf(unit, app.state);
    var tiles = reach ? EL.reachableTiles(app.state, unit, reach) : [{ x: fromX, y: fromY }];
    tiles.forEach(function (t) {
      for (var y = 0; y < app.state.map.h; y++) {
        for (var x = 0; x < app.state.map.w; x++) {
          var d = EL.manhattan(t.x, t.y, x, y);
          if (d >= range.min && d <= range.max) set[x + ',' + y] = true;
        }
      }
    });
    return set;
  };

  app.refreshHover = function () {
    var st = app.state;
    app.hoverUnit = null;
    app.preview = null;
    app.path = null;
    if (!st || !app.hoverTile) return;
    var u = EL.unitAt(st, app.hoverTile.x, app.hoverTile.y);
    if (u) app.hoverUnit = u;
    var sel = app.selected;
    if (sel && sel.alive && !sel.acted && app.reach && app.reachSet &&
        app.reachSet[app.hoverTile.x + ',' + app.hoverTile.y] && !sel.moved) {
      app.path = EL.pathTo(app.reach, sel, app.hoverTile.x, app.hoverTile.y);
    }
    if (sel && u && u.team === 'enemy' && u.alive && !sel.acted) {
      var skill = (app.mode === 'targeting' && app.chosenSkill && EL.isStrikeSkill(app.chosenSkill)) ? app.chosenSkill : null;
      var range = skill ? EL.skillRange(sel, skill) : EL.attackRangeOf(sel, st);
      var d = EL.manhattan(sel.x, sel.y, u.x, u.y);
      if (d >= range.min && d <= range.max) {
        app.preview = EL.computePreview(st, sel, u, skill);
        app.frameCamera(app.focusPoints(u));
      }
    }
  };

  app.affordableSkills = function (unit) {
    return EL.skillsFor(unit).filter(function (s) { return unit.focus >= s.cost; });
  };
  app.currentSkill = function () {
    var sel = app.selected;
    if (!sel) return null;
    if (app.chosenSkill && sel.focus >= app.chosenSkill.cost) return app.chosenSkill;
    var list = app.affordableSkills(sel);
    if (!list.length) return null;
    app.skillIndex = Math.min(app.skillIndex, list.length - 1);
    return list[app.skillIndex];
  };

  app.deselect = function () {
    app.selected = null; app.mode = 'idle';
    app.reach = null; app.reachSet = null; app.attackSet = null;
    app.path = null; app.preview = null; app.undoPos = null;
    app.chosenSkill = null;
  };

  function inStrikeRange(unit, target, skill) {
    var range = skill ? EL.skillRange(unit, skill) : EL.attackRangeOf(unit, app.state);
    var d = EL.manhattan(unit.x, unit.y, target.x, target.y);
    return d >= range.min && d <= range.max;
  }

  app.doMove = function (tx, ty) {
    var sel = app.selected, st = app.state;
    var path = EL.pathTo(app.reach, sel, tx, ty);
    if (!path) return;
    app.undoPos = { x: sel.x, y: sel.y };
    app.busy = true;
    app.mode = 'acting';
    EL.sfx('move');
    app.tweens.push({
      unitId: sel.id, path: path, t: 0, dur: Math.max(120, (path.length - 1) * 130),
      onDone: function () {
        EL.moveUnitTo(st, sel, tx, ty);
        app.busy = false;
        app.reach = null; app.reachSet = null;
        app.attackSet = app.computeAttackTiles(sel, sel.x, sel.y, null);
        if (!sel.alive) {
          app.addPop(sel.x, sel.y, 'BURNED', '#ff7a1d', true);
          app.deselect();
          app.afterPlayerAction();
          return;
        }
        app.message = sel.name + ' moved. Attack (1), Skill (2), Wait (3), Undo (4).';
        app.refreshHover();
      }
    });
  };

  app.doStrike = function (target, skill) {
    var sel = app.selected, st = app.state;
    // Focus is charged once, inside EL.playerAttack.
    var wasPhase2 = !!target.bossPhase2;
    var result = EL.playerAttack(st, sel, target, skill);
    sel.acted = true;
    app.lunge(sel, target.x, target.y);
    if (!wasPhase2 && target.bossPhase2 && target.alive) {
      app.addShake(0.4); app.addHitStop(50);
      app.addPop(target.x, target.y, 'PHASE 2!', '#ff2e2e', true);
      (target.phase2Spawns || []).forEach(function (sp) { app.addPop(sp.x, sp.y, 'SUMMON', '#ff2e2e', false); });
    }
    if (result.hit) {
      target.flash = 1;
      EL.sfx(result.crit ? 'crit' : 'hit');
      app.addPop(target.x, target.y, (result.crit ? 'CRIT ' : '') + '-' + result.dmg, result.crit ? '#ffd23e' : '#fff', result.crit, result.crit);
      if (result.killed) { EL.sfx('death'); app.addPop(target.x, target.y, 'KO', '#ff4040', true); }
      result.blastHits.forEach(function (bh) {
        bh.unit.flash = 1;
        app.addImpact(bh.unit.x, bh.unit.y, '#ffb03e', false);
        app.addPop(bh.unit.x, bh.unit.y, '-' + bh.dmg, '#ffb03e', false);
      });
    } else {
      EL.sfx('miss');
      app.addPop(target.x, target.y, 'MISS', '#7fe8ff', false);
      app.addPop(target.x, target.y, result.missReason, '#7fe8ff', false);
    }
    strikeFx(sel, target, result.hit, result.crit, result.killed);
    counterPops(app, target, sel, result);
    if (sel.leveledUp) { sel.leveledUp = false; EL.sfx('levelup'); app.addPop(sel.x, sel.y, 'LEVEL UP!', '#3ee06e', true); }
    app.message = result.hit ? (result.crit ? 'Critical hit! ' : 'Hit for ' + result.dmg + '.') : result.missReason;
    if (result.counter && result.counter.hit) app.message += ' Countered for ' + result.counter.dmg + '.';
    app.afterPlayerAction();
  };

  app.doSupport = function (target, skill) {
    var sel = app.selected, st = app.state;
    var summary = EL.useSupportSkill(st, sel, target, skill);
    sel.acted = true;
    if (skill.kind === 'heal') {
      EL.sfx('heal');
      app.addPop(target.x, target.y, '+' + summary.healed + ' HP', '#3ee06e', true);
    } else if (skill.kind === 'rally') {
      EL.sfx('turn');
      summary.buffed.forEach(function (u) { app.addPop(u.x, u.y, 'DMG+2', '#ffd23e', false); });
    } else if (skill.kind === 'debuff') {
      EL.sfx('miss');
      app.addPop(target.x, target.y, 'CURSED', '#b04ae8', false);
    } else {
      EL.sfx('select');
      app.addPop(sel.x, sel.y, skill.name.toUpperCase(), '#ffd23e', false);
    }
    if (sel.leveledUp) { sel.leveledUp = false; EL.sfx('levelup'); app.addPop(sel.x, sel.y, 'LEVEL UP!', '#3ee06e', true); }
    app.message = skill.name + ' used.';
    app.afterPlayerAction();
  };

  app.afterPlayerAction = function () {
    var st = app.state;
    EL.updateCapture(st);
    if (EL.checkEnd(st)) { app.finishBattle(); return; }
    app.deselect();
    var remaining = st.units.some(function (u) { return u.alive && u.team === 'player' && !u.acted; });
    if (!remaining) app.beginEnemyPhase();
    else app.message = 'Choose the next unit.';
  };

  app.beginEnemyPhase = function () {
    var st = app.state;
    EL.startEnemyPhase(st);
    app.enemyQueue = EL.aliveUnits(st, 'enemy').map(function (u) { return u.id; });
    app.enemyTimer = 0;
    app.message = 'Enemy phase...';
    EL.sfx('turn');
  };

  app.stepEnemy = function () {
    var st = app.state;
    if (st.over) { app.finishBattle(); return; }
    if (!app.enemyQueue.length) {
      st.turn += 1;
      EL.startPlayerPhase(st);
      app.message = 'Player turn ' + st.turn + '.';
      EL.sfx('turn');
      if (EL.checkEnd(st)) app.finishBattle();
      return;
    }
    var id = app.enemyQueue.shift();
    var unit = null;
    st.units.forEach(function (u) { if (u.id === id) unit = u; });
    if (!unit || !unit.alive) return;
    var plan = EL.planEnemyTurn(st, unit);
    app.frameCamera([unit, plan.target]);
    var finish = function () {
      var res = EL.executeEnemyPlan(st, plan);
      if (res) {
        if (res.strike) {
          var tgt = plan.target;
          app.lunge(unit, tgt.x, tgt.y);
          if (res.strike.hit) {
            tgt.flash = 1;
            EL.sfx(res.strike.crit ? 'crit' : 'hit');
            strikeFx(unit, tgt, true, res.strike.crit, res.strike.killed);
            app.addPop(tgt.x, tgt.y, (res.strike.crit ? 'CRIT ' : '') + '-' + res.strike.dmg, '#ff8a7a', res.strike.crit, res.strike.crit);
            if (res.strike.killed) { EL.sfx('death'); app.addPop(tgt.x, tgt.y, 'KO', '#ff4040', true); }
          } else {
            EL.sfx('miss');
            strikeFx(unit, tgt, false, false, false);
            app.addPop(tgt.x, tgt.y, 'MISS', '#7fe8ff', false);
            app.addPop(tgt.x, tgt.y, res.strike.missReason, '#7fe8ff', false);
          }
          counterPops(app, tgt, unit, res.strike);
          if (unit.leveledUp) { unit.leveledUp = false; app.addPop(unit.x, unit.y, 'LEVEL UP!', '#ff7a5e', true); }
        } else if (res.healed) {
          EL.sfx('heal');
          app.addPop(plan.healTarget.x, plan.healTarget.y, '+' + res.healed + ' HP', '#ff9ad5', false);
        } else if (res.beaconHit) {
          EL.sfx('beacon');
          app.addPop(plan.beacon.x, plan.beacon.y, res.beaconHit.destroyed ? 'BEACON DOWN' : '-' + res.beaconHit.dmg, '#ffb03e', res.beaconHit.destroyed);
        }
        if (unit.bossPhase2 && plan.bossWasPhase2 !== true && unit.def.boss) {
          app.addShake(0.4); app.addHitStop(50);
          app.addPop(unit.x, unit.y, 'PHASE 2: ENRAGED!', '#ff2e2e', true);
          (unit.phase2Spawns || []).forEach(function (sp) {
            app.addPop(sp.x, sp.y, 'SUMMON', '#ff2e2e', false);
          });
        }
      }
      app.enemyTimer = 380;
      if (EL.checkEnd(st)) app.finishBattle();
    };
    plan.bossWasPhase2 = unit.bossPhase2;
    if (plan.path && plan.path.length > 1 && plan.moveTo) {
      app.busy = true;
      EL.sfx('move');
      app.tweens.push({
        unitId: unit.id, path: plan.path, t: 0, dur: Math.max(140, (plan.path.length - 1) * 110),
        onDone: function () { app.busy = false; finish(); }
      });
    } else {
      finish();
    }
  };

  app.finishBattle = function () {
    var st = app.state;
    if (st.result === 'victory') {
      EL.completeMap(app.campaign, st.map.id);
      EL.sfx('victory');
    } else {
      EL.sfx('defeat');
    }
    app.audit = EL.settlement(st);
    app.screen = 'settlement';
    app.enemyQueue = [];
  };

  // --- input handlers -------------------------------------------------
  app.onHoverPixel = function (px, py) {
    if (app.screen !== 'battle' || !app.state) return;
    var t = EL.pixelToTile(layout(), app.state.map, px, py);
    app.hoverTile = t;
    app.refreshHover();
  };

  app.onClickPixel = function (px, py) {
    EL.unlockAudio();
    EL.startMusic();
    if (app.screen === 'select') {
      for (var i = 0; i < EL.mapSelectButtons.length; i++) {
        var b = EL.mapSelectButtons[i];
        if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
          app.startMap(b.mapId);
          return;
        }
      }
      return;
    }
    if (app.screen === 'settlement') { app.screen = 'select'; return; }
    if (app.screen !== 'battle' || app.busy || app.state.paused || app.hitStopMs > 0) return;
    // HUD buttons first
    for (var j = 0; j < EL.hudButtons.length; j++) {
      var hb = EL.hudButtons[j];
      if (px >= hb.x && px <= hb.x + hb.w && py >= hb.y && py <= hb.y + hb.h) {
        app.onActionKey(hb.id);
        return;
      }
    }
    var t = EL.pixelToTile(layout(), app.state.map, px, py);
    if (!t) return;
    app.hoverTile = t;
    app.cursorTile = t;
    app.handleTileClick(t.x, t.y);
  };

  app.handleTileClick = function (x, y) {
    var st = app.state;
    if (st.phase !== 'player' || st.over) return;
    var clicked = EL.unitAt(st, x, y);
    var sel = app.selected;

    // targeting resolution
    if (sel && app.mode === 'targeting' && app.chosenSkill) {
      var sk = app.chosenSkill;
      if (EL.isStrikeSkill(sk) && clicked && clicked.team === 'enemy' && clicked.alive && inStrikeRange(sel, clicked, sk)) {
        app.doStrike(clicked, sk);
        return;
      }
      if (sk.kind === 'heal' && clicked && clicked.team === 'player' && clicked.alive &&
          EL.manhattan(sel.x, sel.y, x, y) <= EL.skillRange(sel, sk).max) {
        app.doSupport(clicked, sk);
        return;
      }
      if (sk.kind === 'allybuff' && clicked && clicked.team === 'player' && clicked.alive &&
          EL.manhattan(sel.x, sel.y, x, y) <= EL.skillRange(sel, sk).max) {
        app.doSupport(clicked, sk);
        return;
      }
      if (sk.kind === 'debuff' && clicked && clicked.team === 'enemy' && clicked.alive &&
          EL.manhattan(sel.x, sel.y, x, y) <= EL.skillRange(sel, sk).max) {
        app.doSupport(clicked, sk);
        return;
      }
      app.message = 'Invalid target for ' + sk.name + '. Right-click to cancel.';
      return;
    }

    // beacon attack
    if (sel && !sel.acted) {
      var beacon = null;
      st.beacons.forEach(function (b) { if (b.x === x && b.y === y && b.hp > 0) beacon = b; });
      if (beacon && EL.manhattan(sel.x, sel.y, x, y) >= sel.def.minR &&
          EL.manhattan(sel.x, sel.y, x, y) <= EL.attackRangeOf(sel, st).max) {
        var res = EL.attackBeacon(st, sel, beacon);
        EL.sfx('beacon');
        app.addPop(x, y, res.destroyed ? 'BEACON DOWN' : '-' + res.dmg, '#ffb03e', res.destroyed);
        app.afterPlayerAction();
        return;
      }
    }

    // enemy click: direct attack from current position
    if (sel && clicked && clicked.team === 'enemy' && clicked.alive && !sel.acted && inStrikeRange(sel, clicked, null)) {
      app.doStrike(clicked, null);
      return;
    }

    // player unit click: select (or reselect after undoing a move)
    if (clicked && clicked.team === 'player' && clicked.alive && !clicked.acted) {
      if (sel && app.undoPos && sel.id !== clicked.id) {
        sel.x = app.undoPos.x; sel.y = app.undoPos.y; sel.moved = false;
      }
      app.selectUnit(clicked, false);
      return;
    }

    // empty tile: move
    if (sel && !sel.moved && app.reachSet && app.reachSet[x + ',' + y]) {
      app.doMove(x, y);
      return;
    }

    if (clicked && clicked.team === 'enemy') {
      app.message = clicked.name + ' - out of range. Move closer first.';
    } else if (!sel) {
      app.message = 'Select a blue unit first.';
    }
    app.refreshHover();
  };

  app.onActionKey = function (action) {
    if (app.screen !== 'battle' || app.busy || app.state.paused || app.hitStopMs > 0) return;
    var st = app.state, sel = app.selected;
    if (action === 'undo') {
      if (sel && app.undoPos && !sel.acted) {
        sel.x = app.undoPos.x; sel.y = app.undoPos.y; sel.moved = false;
        app.undoPos = null;
        app.mode = 'selected';
        app.reach = EL.computeReach(st, sel);
        app.reachSet = {};
        EL.reachableTiles(st, sel, app.reach).forEach(function (t) { app.reachSet[t.x + ',' + t.y] = true; });
        app.attackSet = app.computeAttackTiles(sel, sel.x, sel.y, null, app.reach);
        app.message = 'Move undone.';
        EL.sfx('select');
      }
      return;
    }
    if (!sel || sel.acted || st.phase !== 'player') return;
    if (action === 'wait') {
      EL.waitUnit(st, sel);
      app.message = sel.name + ' waits.';
      app.afterPlayerAction();
      return;
    }
    if (action === 'attack') {
      var tgt = (app.preview && app.preview.defender) || (app.hoverUnit && app.hoverUnit.team === 'enemy' ? app.hoverUnit : null);
      if (tgt && inStrikeRange(sel, tgt, null)) { app.doStrike(tgt, null); }
      else app.message = 'No enemy in range. Hover one to preview, then press 1.';
      return;
    }
    if (action === 'skill') {
      var sk = app.currentSkill();
      if (!sk) { app.message = 'Not enough Focus for any skill.'; return; }
      app.chosenSkill = sk;
      if (EL.isStrikeSkill(sk)) {
        var t2 = app.preview ? app.preview.defender : (app.hoverUnit && app.hoverUnit.team === 'enemy' ? app.hoverUnit : null);
        app.mode = 'targeting';
        app.attackSet = app.computeAttackTiles(sel, sel.x, sel.y, sk, app.reach);
        if (t2 && inStrikeRange(sel, t2, sk)) { app.doStrike(t2, sk); }
        else app.message = sk.name + ' (cost ' + sk.cost + '): click an enemy in range.';
      } else if (sk.kind === 'heal' && sk.selfOnly) {
        app.doSupport(sel, sk);
      } else if (sk.kind === 'selfbuff' || sk.kind === 'rally') {
        app.doSupport(sel, sk);
      } else {
        app.mode = 'targeting';
        app.message = sk.name + ' (cost ' + sk.cost + '): click a ' + (sk.kind === 'debuff' ? 'enemy' : 'ally') + '.';
      }
      app.refreshHover();
      return;
    }
  };

  app.onCycleSkill = function () {
    var sel = app.selected;
    if (!sel || app.screen !== 'battle') return;
    var list = app.affordableSkills(sel);
    if (!list.length) return;
    app.skillIndex = (app.skillIndex + 1) % list.length;
    app.chosenSkill = list[app.skillIndex];
    app.message = 'Skill: ' + app.chosenSkill.name + ' (cost ' + app.chosenSkill.cost + ') - ' + app.chosenSkill.desc;
    if (app.mode === 'acting') app.attackSet = app.computeAttackTiles(sel, sel.x, sel.y, EL.isStrikeSkill(app.chosenSkill) ? app.chosenSkill : null);
    app.refreshHover();
  };

  app.onCancel = function () {
    if (app.screen !== 'battle') return;
    if (app.mode === 'targeting') { app.mode = app.selected && app.selected.moved ? 'acting' : 'selected'; app.chosenSkill = null; app.message = 'Skill cancelled.'; }
    else if (app.selected && app.undoPos && !app.selected.acted) { app.onActionKey('undo'); }
    else app.deselect();
  };

  app.onPauseKey = function () {
    if (app.screen === 'battle' && app.state) app.state.paused = !app.state.paused;
  };
  app.onMuteKey = function () {
    var m = EL.toggleMute();
    if (app.state) app.state.muted = m;
    app.message = m ? 'Sound muted (M).' : 'Sound on (M).';
  };
  app.onFullscreenKey = function () {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    } catch (e) { /* headless */ }
  };
  app.onConfirmKey = function () {
    if (app.screen === 'settlement') { app.screen = 'select'; return; }
    if (app.screen === 'select') return;
    if (app.screen === 'battle' && app.hoverTile && !app.busy && !app.state.paused && !app.hitStopMs) {
      app.handleTileClick(app.hoverTile.x, app.hoverTile.y);
    }
  };
  app.onCursorMove = function (dx, dy) {
    if (app.screen !== 'battle' || !app.state) return;
    var t = app.hoverTile || app.cursorTile;
    app.cursorTile = {
      x: Math.max(0, Math.min(app.state.map.w - 1, t.x + dx)),
      y: Math.max(0, Math.min(app.state.map.h - 1, t.y + dy))
    };
    app.hoverTile = app.cursorTile;
    app.frameCamera([app.cursorTile, app.selected]);
    app.refreshHover();
  };

  // --- per-frame update ------------------------------------------------
  app.update = function (dtMs) {
    // Hit-stop: burn real milliseconds first; the sim/visual clocks below
    // only advance by the remainder, so a 60ms freeze delays animation
    // without changing any logic outcome. Shake trauma decays in real time.
    var effDt = dtMs;
    if (app.hitStopMs > 0) {
      var consumed = Math.min(app.hitStopMs, dtMs);
      app.hitStopMs -= consumed;
      effDt = dtMs - consumed;
    }
    if (app.shake > 0) app.shake = Math.max(0, app.shake - dtMs / 320);
    if (effDt <= 0) return;
    app.time += effDt;
    // tweens
    for (var i = app.tweens.length - 1; i >= 0; i--) {
      var tw = app.tweens[i];
      tw.t += effDt;
      var frac = Math.min(1, tw.t / tw.dur);
      var segFloat = frac * (tw.path.length - 1);
      var seg = Math.floor(segFloat);
      var segFrac = segFloat - seg;
      var a = tw.path[seg], b = tw.path[Math.min(seg + 1, tw.path.length - 1)];
      app.unitPositions[tw.unitId] = {
        x: a.x + (b.x - a.x) * segFrac,
        y: a.y + (b.y - a.y) * segFrac
      };
      if (frac >= 1) {
        delete app.unitPositions[tw.unitId];
        app.tweens.splice(i, 1);
        if (tw.onDone) tw.onDone();
      }
    }
    // pops decay
    for (var j = app.pops.length - 1; j >= 0; j--) {
      app.pops[j].life -= effDt / 1100;
      if (app.pops[j].life <= 0) app.pops.splice(j, 1);
    }
    // impact rings + projectile streaks decay
    for (var k = app.fx.length - 1; k >= 0; k--) {
      app.fx[k].t += effDt;
      if (app.fx[k].t >= app.fx[k].dur) app.fx.splice(k, 1);
    }
    for (var m = app.streaks.length - 1; m >= 0; m--) {
      app.streaks[m].t += effDt;
      if (app.streaks[m].t >= app.streaks[m].dur) app.streaks.splice(m, 1);
    }
    // unit flashes decay
    if (app.state) app.state.units.forEach(function (u) { if (u.flash > 0) u.flash = Math.max(0, u.flash - effDt / 300); });
    // enemy phase stepping
    if (app.screen === 'battle' && app.state && app.state.phase === 'enemy' && !app.state.paused && !app.busy && !app.state.over) {
      app.enemyTimer -= effDt;
      if (app.enemyTimer <= 0) app.stepEnemy();
    }
  };

  // --- rendering --------------------------------------------------------
  function buildButtons() {
    var sel = app.selected, st = app.state;
    var btns = [];
    if (!sel || st.phase !== 'player') {
      btns.push({ id: 'wait', label: 'END TURN', sub: 'all acted', disabled: true });
      return btns;
    }
    var sk = app.currentSkill();
    btns.push({ id: 'attack', label: 'ATTACK', sub: 'key 1 · basic strike', hot: !!app.preview });
    btns.push({
      id: 'skill', label: sk ? sk.name.toUpperCase() : 'SKILL',
      sub: sk ? ('key 2 · cost ' + sk.cost + ' Focus') : 'no Focus', hot: app.mode === 'targeting', disabled: !sk
    });
    btns.push({ id: 'wait', label: 'WAIT', sub: 'key 3 · end unit' });
    btns.push({ id: 'undo', label: 'UNDO', sub: 'key 4 · undo move', disabled: !(app.undoPos && !sel.acted) });
    return btns;
  }

  function modeText() {
    var st = app.state;
    if (!st) return '';
    if (st.phase === 'enemy') return 'ENEMY PHASE';
    if (app.mode === 'targeting' && app.chosenSkill) return 'TARGET: ' + app.chosenSkill.name + ' - click target, right-click cancels';
    if (app.mode === 'acting' && app.selected) return app.selected.name + ' moved - attack, skill, wait or undo';
    if (app.mode === 'selected' && app.selected) return app.selected.name + ' selected - click a blue tile or an enemy';
    return 'Player turn - select a unit';
  }

  app.draw = function () {
    var ctx = app.ctx;
    ctx.clearRect(0, 0, W, H);
    if (app.screen === 'select') {
      EL.drawMapSelect(ctx, app.campaign, app.time);
      return;
    }
    if (!app.state) return;
    var st = app.state;
    var lay = layout();
    // trauma shake: whole scene offset, capped at 4px, visual only
    ctx.save();
    if (app.shake > 0) {
      var mag = Math.min(4, app.shake * 4);
      ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
    }
    // background outside board
    ctx.fillStyle = '#241a10';
    ctx.fillRect(0, 0, W, H);
    var reachSet = null;
    if (app.reachSet && app.mode === 'selected') {
      reachSet = new Set(Object.keys(app.reachSet));
    }
    var attackSet = null;
    if (app.attackSet && app.selected && !app.selected.acted) {
      attackSet = new Set(Object.keys(app.attackSet));
      // Blue move tiles already say "you can stand here"; red is only the
      // ring you can strike beyond them.
      if (reachSet) reachSet.forEach(function (k) { attackSet.delete(k); });
    }
    var sig = st.turn + '|' + st.phase + '|' + st.units.map(function (u) {
      return u.id + ':' + u.x + ',' + u.y + ',' + u.hp + ',' + (u.alive ? 1 : 0);
    }).join(';') + '|' + st.beacons.map(function (b) { return b.hp; }).join(',');
    if (app.dangerCache.sig !== sig) {
      app.dangerCache = { sig: sig, tiles: EL.dangerTiles(st) };
    }
    var focus = app.selected || st.units.filter(function (u) { return u.team === 'player' && u.alive; })[0];
    var fsig = sig + '|' + (focus ? focus.id : '');
    if (app.forecastCache.sig !== fsig) {
      app.forecastCache = {
        sig: fsig,
        list: focus ? st.units.filter(function (u) { return u.team === 'enemy' && u.alive; })
          .map(function (e) { return EL.enemyForecast(st, e, focus); }).filter(Boolean) : []
      };
    }
    EL.drawBoard(ctx, {
      state: st, layout: lay, time: app.time,
      reach: reachSet, attackTiles: attackSet,
      dangerTiles: app.dangerCache.tiles,
      forecasts: app.forecastCache.list,
      path: app.path, hover: app.hoverTile,
      selected: app.selected,
      previewTarget: app.preview ? app.preview.defender : null,
      unitPositions: app.unitPositions
    });
    EL.drawStreaks(ctx, app.streaks, lay);
    EL.drawImpactFx(ctx, app.fx, lay);
    EL.drawTopBar(ctx, st, app.selected);
    EL.drawPanel(ctx, st, {
      selected: app.selected, hoverUnit: app.hoverUnit,
      preview: app.preview, modeText: modeText(),
      message: app.message, buttons: buildButtons()
    });
    EL.drawDamagePops(ctx, app.pops, lay);
    EL.drawFooter(ctx);
    if (st.paused) EL.drawPause(ctx);
    if (app.screen === 'settlement') {
      EL.drawSettlement(ctx, app.audit, EL.MAP_BY_ID[st.map.id]);
      EL.drawFooter(ctx);
    }
    ctx.restore();
  };

  app.loop = function (ts) {
    var dt = app.lastTs ? Math.min(100, ts - app.lastTs) : 16;
    app.lastTs = ts;
    if (!app.state || !app.state.paused) app.update(dt);
    app.draw();
    requestAnimationFrame(app.loop);
  };

  app.renderToText = function () {
    var out = {
      screen: app.screen, time: Math.round(app.time),
      hitStopMs: Math.round(app.hitStopMs || 0), shake: +(app.shake || 0).toFixed(2),
      fx: app.fx.length, streaks: app.streaks.length
    };
    if (app.state) {
      out.map = app.state.map.name;
      out.turn = app.state.turn;
      out.phase = app.state.phase;
      out.over = app.state.over;
      out.result = app.state.result;
      out.units = app.state.units.filter(function (u) { return u.alive; }).map(function (u) {
        return u.team + ':' + u.kind + '@' + u.x + ',' + u.y + ' hp' + u.hp;
      });
      out.selected = app.selected ? app.selected.id : null;
      out.mode = app.mode;
      out.preview = app.preview ? EL.previewLine(app.preview) : null;
      out.camera = app.cameraFull ? 'full' : app.camera;
    }
    return JSON.stringify(out);
  };

  app.boot = function () {
    app.canvas = document.getElementById('game');
    app.ctx = app.canvas.getContext('2d');
    app.campaign = EL.loadCampaign();
    EL.bindInput(app.canvas, app);
    var params = new URLSearchParams(location.search);
    var shot = params.get('shot');
    var seed = parseInt(params.get('seed') || '1', 10);
    if (shot) EL.stageShot(app, shot, seed);
    if (typeof window !== 'undefined') {
      window.render_game_to_text = app.renderToText;
      window.advanceTime = function (ms) { app.update(ms); app.draw(); };
      window.EL = EL;
    }
    requestAnimationFrame(app.loop);
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', app.boot);
    else app.boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
