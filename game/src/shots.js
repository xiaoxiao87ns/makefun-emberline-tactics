// Screenshot staging: ?shot=cover|battle2|map|settlement&seed=N puts the
// game into a composed mid-battle scene so screenshots are real renders of
// actual game state (units really placed, previews/forecasts really computed).
// Order: 1 Boss forecast, 2 chain settlement, 3 campaign atlas, 4 victory.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  function findUnit(state, kind) {
    for (var i = 0; i < state.units.length; i++) if (state.units[i].kind === kind) return state.units[i];
    return null;
  }
  function place(unit, x, y, hp) {
    if (!unit) return;
    unit.x = x; unit.y = y;
    if (hp) unit.hp = hp;
  }

  EL.stageShot = function (app, shot, seed) {
    if (shot === 'map') {
      // Campaign atlas: five maps cleared, the rest unlocked and readable.
      app.campaign = { unlocked: 8, done: { 1: true, 2: true, 3: true, 4: true, 5: true } };
      app.screen = 'select';
      app.time = 1200;
      return;
    }
    if (shot === 'cover') {
      // Boss forecast: Rune Sage chained x2 previews the Magma Golem while
      // every visible enemy prints THIS TURN / NEXT TURN damage overhead.
      var st = EL.createBattle(8, seed || 11);
      st.turn = 5;
      var sage = findUnit(st, 'sage');
      place(sage, 2, 4); sage.moved = true; sage.focus = 5;
      place(findUnit(st, 'blade'), 3, 5);
      place(findUnit(st, 'pyro'), 2, 6);
      place(findUnit(st, 'rider'), 3, 3);
      place(findUnit(st, 'cleric'), 1, 5);
      place(findUnit(st, 'sniper'), 0, 3);
      var golem = findUnit(st, 'golem');
      place(golem, 4, 4, 34);
      place(findUnit(st, 'tyrant'), 7, 2, 26);
      place(findUnit(st, 'brute'), 7, 5, 18);
      place(findUnit(st, 'hexcaller'), 9, 4);
      app.startBattleState(st);
      app.selectUnit(sage, true);
      app.hoverTile = { x: golem.x, y: golem.y };
      app.refreshHover();
      app.frameCamera([sage, golem, { x: 7, y: 2 },
        { x: 5, y: 3 }, { x: 6, y: 5 }], true);
      app.message = 'Boss forecast: chained x2, hold the beacon.';
      app.time = 1200;
      return;
    }
    if (shot === 'battle2') {
      // Chain settlement: same relay, Ember Tyrant target, the preview box
      // settles DMG / HIT / CRIT and the exact chain contribution.
      var st2 = EL.createBattle(8, seed || 11);
      st2.turn = 6;
      var sage2 = findUnit(st2, 'sage');
      place(sage2, 2, 5); sage2.moved = true; sage2.focus = 5;
      place(findUnit(st2, 'pyro'), 3, 6);
      place(findUnit(st2, 'blade'), 3, 4);
      place(findUnit(st2, 'rider'), 1, 3);
      place(findUnit(st2, 'cleric'), 1, 6);
      place(findUnit(st2, 'sniper'), 0, 4);
      var tyrant = findUnit(st2, 'tyrant');
      place(tyrant, 4, 5, 26);
      place(findUnit(st2, 'golem'), 7, 3, 30);
      place(findUnit(st2, 'brute'), 7, 6, 18);
      place(findUnit(st2, 'hexcaller'), 9, 4);
      app.startBattleState(st2);
      app.selectUnit(sage2, true);
      app.hoverTile = { x: tyrant.x, y: tyrant.y };
      app.refreshHover();
      app.frameCamera([sage2, tyrant, { x: 7, y: 2 },
        { x: 5, y: 3 }, { x: 6, y: 6 }], true);
      app.message = 'Chain settlement: every bonus printed.';
      app.time = 1200;
      return;
    }
    if (shot === 'settlement') {
      var st3 = EL.createBattle(8, seed || 5);
      st3.turn = 7;
      st3.units.forEach(function (u) {
        if (u.team === 'enemy') { u.hp = 0; u.alive = false; }
      });
      st3.units[0].hp = 19;
      if (st3.units[1]) st3.units[1].hp = 14;
      st3.stats = {
        attacksMade: 28, hitsLanded: 23, dmgDealt: 246, dmgTaken: 88,
        unitsLost: 0, healsDone: 16, chainDmg: 52, chainHits: 13, chainPeak: 2
      };
      EL.checkEnd(st3);
      app.startBattleState(st3);
      app.screen = 'settlement';
      app.audit = EL.settlement(st3);
      app.time = 1200;
      return;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
