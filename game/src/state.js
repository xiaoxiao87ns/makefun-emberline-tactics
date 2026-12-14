// Battle and campaign state: unit creation, turn bookkeeping, win/lose
// checks, settlement stats, and corrupt-safe save/load in localStorage.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  EL.SAVE_KEY = 'emberline-tactics-save-v1';

  function makeUnit(id, team, kind, def, x, y, name) {
    return {
      id: id, team: team, kind: kind, def: def, x: x, y: y,
      name: name || def.name,
      hp: def.hp, maxHp: def.hp,
      alive: true, acted: false, moved: false,
      focus: 3, xp: 0, level: 1, leveledUp: false,
      buffs: [], bossPhase2: false, flash: 0, bobPhase: Math.random() * 6.28
    };
  }
  EL.makeUnit = makeUnit;

  EL.createBattle = function (mapId, seed) {
    var def = EL.MAP_BY_ID[mapId];
    var map = EL.buildMapData(def);
    var units = [], n = 0;
    def.players.forEach(function (p) {
      units.push(makeUnit('p' + (n++), 'player', p[0], EL.CLASS_BY_ID[p[0]], p[1], p[2]));
    });
    def.foes.forEach(function (p) {
      units.push(makeUnit('e' + (n++), 'enemy', p[0], EL.ENEMY_BY_ID[p[0]], p[1], p[2]));
    });
    var state = {
      map: map, units: units, beacons: map.beacons,
      turn: 1, phase: 'player', over: false, result: null,
      rng: EL.makeRng(seed || 1),
      seed: seed || 1,
      log: [],
      stats: { attacksMade: 0, hitsLanded: 0, dmgDealt: 0, dmgTaken: 0, unitsLost: 0, healsDone: 0, chainDmg: 0, chainHits: 0, chainPeak: 0 },
      paused: false, muted: false,
      captureProgress: 0
    };
    return state;
  };

  EL.log = function (state, text) {
    state.log.push(text);
    if (state.log.length > 60) state.log.shift();
  };

  EL.aliveUnits = function (state, team) {
    return state.units.filter(function (u) { return u.alive && (!team || u.team === team); });
  };

  // Win/lose evaluation after any action. Returns 'victory' | 'defeat' | null.
  EL.checkEnd = function (state) {
    if (state.over) return state.result;
    var players = EL.aliveUnits(state, 'player');
    var foes = EL.aliveUnits(state, 'enemy');
    var result = null;
    if (players.length === 0) {
      result = 'defeat';
    } else if (state.map.objective === 'rout' && foes.length === 0) {
      result = 'victory';
    } else if (state.map.objective === 'boss') {
      var bossAlive = foes.some(function (u) { return u.def.boss; });
      if (!bossAlive) result = 'victory';
    } else if (state.map.objective === 'capture' && state.captureProgress >= 1) {
      result = 'victory';
    } else if (state.map.objective === 'survive' && state.map.turnLimit > 0 && state.turn > state.map.turnLimit) {
      result = 'victory';
    }
    if (result) {
      state.over = true;
      state.result = result;
    }
    return result;
  };

  // Capture: a player unit must END its activation on X and still be
  // standing there when the next player phase begins (i.e. survive one
  // enemy phase on the point). Only the phase-start call may complete it.
  EL.updateCapture = function (state, atPhaseStart) {
    if (!atPhaseStart) return;
    if (state.map.objective !== 'capture' || !state.map.capture) return;
    var holder = EL.unitAt(state, state.map.capture.x, state.map.capture.y);
    if (holder && holder.team === 'player' && holder.alive) {
      state.captureProgress = 1;
    }
  };

  EL.settlement = function (state) {
    var total = state.stats;
    var acc = total.attacksMade > 0 ? Math.round(100 * total.hitsLanded / Math.max(1, total.attacksMade)) : 0;
    var grade = 'C';
    if (state.result === 'victory') {
      var score = 0;
      score += Math.max(0, 30 - state.turn * 2);
      score += Math.max(0, 30 - total.unitsLost * 10);
      score += Math.min(25, Math.round(acc / 4));
      score += Math.min(15, Math.round(total.dmgDealt / 12));
      grade = score >= 80 ? 'S' : score >= 62 ? 'A' : score >= 45 ? 'B' : 'C';
    } else {
      grade = 'F';
    }
    return {
      result: state.result, grade: grade, turns: state.turn,
      dmgDealt: total.dmgDealt, dmgTaken: total.dmgTaken,
      accuracy: acc, unitsLost: total.unitsLost,
      chainDmg: total.chainDmg || 0, chainHits: total.chainHits || 0,
      chainPeak: total.chainPeak || 0,
      survivors: EL.aliveUnits(state, 'player').length,
      mapName: state.map.name
    };
  };

  // --- campaign save: progress only (highest unlocked map). Battle state
  // itself is never saved mid-fight, which keeps saves tiny and safe.
  EL.defaultCampaign = function () { return { unlocked: 1, done: {} }; };

  EL.saveCampaign = function (campaign) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(EL.SAVE_KEY, JSON.stringify(campaign));
      }
    } catch (e) { /* file:// or private mode: play without saving */ }
  };
  EL.loadCampaign = function () {
    try {
      if (typeof localStorage === 'undefined') return EL.defaultCampaign();
      var raw = localStorage.getItem(EL.SAVE_KEY);
      if (!raw) return EL.defaultCampaign();
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.unlocked !== 'number') return EL.defaultCampaign();
      parsed.unlocked = Math.max(1, Math.min(EL.MAPS.length, Math.floor(parsed.unlocked)));
      if (!parsed.done || typeof parsed.done !== 'object') parsed.done = {};
      return parsed;
    } catch (e) {
      return EL.defaultCampaign();
    }
  };
  EL.completeMap = function (campaign, mapId) {
    campaign.done[mapId] = true;
    campaign.unlocked = Math.max(campaign.unlocked, Math.min(EL.MAPS.length, mapId + 1));
    EL.saveCampaign(campaign);
    return campaign;
  };
})(typeof window !== 'undefined' ? window : globalThis);
