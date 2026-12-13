// Screenshot staging: ?shot=cover|map|battle2|settlement&seed=N puts the
// game into a composed mid-battle scene so screenshots are real renders of
// actual game state (units really moved, previews really computed).
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  function findUnit(state, kind) {
    for (var i = 0; i < state.units.length; i++) if (state.units[i].kind === kind) return state.units[i];
    return null;
  }

  EL.stageShot = function (app, shot, seed) {
    if (shot === 'map') {
      app.screen = 'select';
      return;
    }
    if (shot === 'cover') {
      var st = EL.createBattle(1, seed || 7);
      st.turn = 3;
      var blade = findUnit(st, 'blade');
      var lancer = findUnit(st, 'lancer');
      var mage = findUnit(st, 'mage');
      var warden = findUnit(st, 'warden');
      var acolyte = findUnit(st, 'acolyte');
      var raider = findUnit(st, 'raider');
      blade.x = 5; blade.y = 3; blade.moved = true;
      lancer.x = 4; lancer.y = 4;
      mage.x = 3; mage.y = 3;
      warden.x = 5; warden.y = 5;
      acolyte.x = 6; acolyte.y = 3; acolyte.hp = 14;
      raider.x = 5; raider.y = 2; raider.hp = 12;
      app.startBattleState(st);
      app.selectUnit(blade, true);
      app.hoverTile = { x: acolyte.x, y: acolyte.y };
      app.refreshHover();
      app.message = 'Chain the beacon, take the high ground, then strike.';
      return;
    }
    if (shot === 'battle2') {
      var st2 = EL.createBattle(8, seed || 11);
      st2.turn = 5;
      var sage = findUnit(st2, 'sage');
      var pyro = findUnit(st2, 'pyro');
      var golem = findUnit(st2, 'golem');
      var tyrant = findUnit(st2, 'tyrant');
      var brute = null;
      st2.units.forEach(function (u) { if (u.kind === 'brute' && !brute) brute = u; });
      sage.x = 5; sage.y = 4; sage.moved = true; sage.focus = 5;
      pyro.x = 4; pyro.y = 5;
      brute.x = 6; brute.y = 4; brute.hp = 18;
      golem.hp = 64;
      tyrant.x = 7; tyrant.y = 3; tyrant.hp = 40;
      app.startBattleState(st2);
      app.selectUnit(sage, true);
      app.skillIndex = 0;
      app.chosenSkill = EL.SKILL_BY_ID['rune-blast'];
      app.mode = 'acting';
      app.hoverTile = { x: brute.x, y: brute.y };
      app.refreshHover();
      app.message = 'Relay chain active: sage chained to both beacons.';
      return;
    }
    if (shot === 'settlement') {
      var st3 = EL.createBattle(3, seed || 5);
      st3.turn = 9;
      st3.units.forEach(function (u) {
        if (u.team === 'enemy') { u.hp = 0; u.alive = false; }
      });
      st3.units[0].hp = 17;
      if (st3.units[1]) st3.units[1].hp = 9;
      st3.stats = { attacksMade: 31, hitsLanded: 24, dmgDealt: 212, dmgTaken: 96, unitsLost: 1, healsDone: 18 };
      EL.checkEnd(st3);
      app.startBattleState(st3);
      app.screen = 'settlement';
      app.audit = EL.settlement(st3);
      return;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
