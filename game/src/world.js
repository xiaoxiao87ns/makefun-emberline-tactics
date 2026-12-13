// Turn flow and action execution shared by the UI and the headless tests:
// moving (with ember-vent burns), striking, skill use, beacon smashing,
// enemy-phase execution, and phase transitions with buff/focus upkeep.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  EL.moveUnitTo = function (state, unit, x, y) {
    unit.x = x; unit.y = y;
    unit.moved = true;
    var tile = EL.tileAt(state, x, y);
    if (tile && tile.terrain === 'vent' && !unit.def.fly && unit.alive) {
      var burn = EL.TERRAINS.vent.ventDamage;
      unit.hp -= burn;
      EL.log(state, unit.name + ' is burned by the Ember Vent (-' + burn + ' HP)');
      if (unit.hp <= 0) {
        unit.hp = 0;
        unit.alive = false;
        if (unit.team === 'player') state.stats.unitsLost++;
        EL.log(state, unit.name + ' fell to the vent flames');
      }
    }
    EL.checkEnd(state);
    return unit;
  };

  EL.attackBeacon = function (state, attacker, beacon) {
    var dmg = attacker.def.dmg + EL.buffSum(attacker, 'dmg');
    beacon.hp -= dmg;
    var destroyed = beacon.hp <= 0;
    if (destroyed) {
      beacon.hp = 0;
      beacon.alive = false;
      EL.log(state, attacker.name + ' shattered an Ember Relay beacon');
    } else {
      EL.log(state, attacker.name + ' cracked a beacon (-' + dmg + ' HP)');
    }
    attacker.acted = true;
    return { dmg: dmg, destroyed: destroyed };
  };

  function logCounter(state, defender, attacker, result) {
    if (!result.counter) return;
    var c = result.counter;
    if (c.hit) {
      EL.log(state, defender.name + ' COUNTERED ' + attacker.name + ' for ' + c.dmg + (c.crit ? ' CRIT' : ''));
    } else {
      EL.log(state, defender.name + ' counter missed - ' + c.missReason);
    }
  }

  EL.playerAttack = function (state, attacker, defender, skill) {
    if (skill) attacker.focus -= skill.cost;
    var result = EL.resolveStrike(state, attacker, defender, skill);
    attacker.acted = true;
    EL.log(state, attacker.name + ' ' + (skill ? 'used ' + skill.name + ' on ' : 'struck ') + defender.name +
      (result.hit ? ' for ' + result.dmg + (result.crit ? ' CRIT' : '') : ' - ' + result.missReason));
    logCounter(state, defender, attacker, result);
    EL.checkEnd(state);
    return result;
  };

  EL.useSupportSkill = function (state, user, target, skill) {
    user.focus -= skill.cost;
    var summary = EL.applySupportSkill(state, user, target, skill);
    if (skill.kind === 'heal') {
      state.stats.healsDone += summary.healed;
      EL.log(state, user.name + ' healed ' + target.name + ' (+' + summary.healed + ' HP)');
    } else if (skill.kind === 'rally') {
      EL.log(state, user.name + ' rallied ' + summary.buffed.length + ' allies');
    } else if (skill.kind === 'debuff') {
      EL.log(state, user.name + ' cursed ' + target.name);
    } else {
      EL.log(state, user.name + ' used ' + skill.name);
    }
    user.acted = true;
    return summary;
  };

  EL.waitUnit = function (state, unit) {
    unit.acted = true;
    EL.updateCapture(state);
    EL.checkEnd(state);
  };

  // Execute one enemy's planned turn (move, then heal/strike/smash/wait).
  EL.executeEnemyPlan = function (state, plan) {
    var unit = plan.unit;
    if (!unit.alive) return null;
    if (plan.moveTo && (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y)) {
      EL.moveUnitTo(state, unit, plan.moveTo.x, plan.moveTo.y);
      if (!unit.alive) return { moved: true, died: true };
    }
    var result = { moved: true };
    if (plan.healTarget && plan.healTarget.alive && unit.def.healPower) {
      var amt = Math.min(unit.def.healPower, plan.healTarget.maxHp - plan.healTarget.hp);
      plan.healTarget.hp += amt;
      result.healed = amt;
      EL.log(state, unit.name + ' healed ' + plan.healTarget.name + ' (+' + amt + ')');
    } else if (plan.beacon && plan.beacon.hp > 0) {
      result.beaconHit = EL.attackBeacon(state, unit, plan.beacon);
    } else if (plan.target && plan.target.alive) {
      var skill = plan.skill || null;
      if (skill) unit.focus = Math.max(0, unit.focus - skill.cost);
      result.skillUsed = skill;
      result.strike = EL.resolveStrike(state, unit, plan.target, skill);
      EL.log(state, unit.name + ' ' + (skill ? 'used ' + skill.name + ' on ' : 'struck ') + plan.target.name +
        (result.strike.hit ? ' for ' + result.strike.dmg + (result.strike.crit ? ' CRIT' : '') : ' - ' + result.strike.missReason));
      logCounter(state, plan.target, unit, result.strike);
    }
    unit.acted = true;
    EL.checkEnd(state);
    return result;
  };

  EL.startPlayerPhase = function (state) {
    state.phase = 'player';
    state.units.forEach(function (u) {
      if (u.team !== 'player' || !u.alive) return;
      u.acted = false;
      u.moved = false;
      u.focus = Math.min(6, u.focus + 1);
      EL.tickBuffs(u);
    });
    EL.updateCapture(state, true);
    EL.checkEnd(state);
  };

  EL.startEnemyPhase = function (state) {
    state.phase = 'enemy';
    state.units.forEach(function (u) {
      if (u.team !== 'enemy' || !u.alive) return;
      u.acted = false;
      u.focus = Math.min(6, (u.focus || 0) + 1);
      EL.tickBuffs(u);
    });
  };

  // Run a whole enemy phase instantly (headless tests, fast-forward).
  EL.runEnemyPhase = function (state) {
    EL.startEnemyPhase(state);
    var foes = EL.aliveUnits(state, 'enemy');
    for (var i = 0; i < foes.length; i++) {
      if (state.over) break;
      var plan = EL.planEnemyTurn(state, foes[i]);
      EL.executeEnemyPlan(state, plan);
    }
    if (!state.over) {
      state.turn += 1;
      EL.startPlayerPhase(state);
    }
    return state;
  };
})(typeof window !== 'undefined' ? window : globalThis);
