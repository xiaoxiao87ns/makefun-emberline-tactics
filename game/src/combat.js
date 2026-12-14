// Combat math: the single source of truth for attack previews and hits.
// computePreview returns every additive part so the HUD can print the full
// arithmetic ("DMG 14 = 9 base +3 height +4 chain -2 armor") and so a miss
// can say exactly which term sank it. Ember Relay beacons are physical
// board entities: units in range of a beacon form a glowing chain and gain
// damage/range/hit; destroy the beacon and the chain bonus dies with it.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  EL.CHAIN_RANGE = 4;      // beacon links to units within this distance
  EL.CHAIN_DMG = 2;        // per linked beacon (a unit can link to several)
  EL.CHAIN_HIT = 10;       // hit bonus per linked beacon
  EL.CHAIN_RANGE_BONUS = 1; // max-range bonus while chained at all

  EL.buffSum = function (unit, key) {
    var total = 0, buffs = unit.buffs || [];
    for (var i = 0; i < buffs.length; i++) total += buffs[i][key] || 0;
    return total;
  };
  EL.addBuff = function (unit, buff, turns) {
    var b = {};
    for (var k in buff) b[k] = buff[k];
    b.turnsLeft = turns;
    unit.buffs = unit.buffs || [];
    unit.buffs.push(b);
    return b;
  };
  EL.tickBuffs = function (unit) {
    if (!unit.buffs) return;
    unit.buffs = unit.buffs.filter(function (b) {
      b.turnsLeft -= 1;
      return b.turnsLeft > 0;
    });
  };

  // Chain graph: beacon -> unit links within CHAIN_RANGE, unit -> unit links
  // within 3 tiles when both already touch the network. Returns links as
  // {ax,ay,bx,by,kind} plus a per-unit linked-beacon count.
  EL.computeChain = function (state) {
    var links = [];
    var counts = {};
    var beacons = state.beacons.filter(function (b) { return b.hp > 0; });
    var units = state.units.filter(function (u) { return u.alive; });
    var chained = {};
    units.forEach(function (u) {
      var n = 0;
      beacons.forEach(function (b) {
        if (EL.manhattan(u.x, u.y, b.x, b.y) <= EL.CHAIN_RANGE) {
          n++;
          links.push({ ax: b.x, ay: b.y, bx: u.x, by: u.y, kind: 'beacon' });
        }
      });
      counts[u.id] = n;
      if (n > 0) chained[u.id] = true;
    });
    for (var i = 0; i < units.length; i++) {
      for (var j = i + 1; j < units.length; j++) {
        var a = units[i], b2 = units[j];
        if (chained[a.id] && chained[b2.id] && EL.manhattan(a.x, a.y, b2.x, b2.y) <= 3) {
          links.push({ ax: a.x, ay: a.y, bx: b2.x, by: b2.y, kind: 'unit' });
        }
      }
    }
    return { links: links, counts: counts };
  };

  function signed(n) { return (n >= 0 ? '+' : '') + n; }

  // Full preview of attacker striking defender (optionally with a skill).
  // Positions are the attacker's current tile unless overrideFrom is given
  // (used while planning a move: height/chain/range then use the new tile).
  // The returned preview also carries the defender's counterattack preview
  // (or the reason there is none) so the panel can print COUNTER arithmetic.
  EL.computePreview = function (state, attacker, defender, skill, overrideFrom, opts) {
    var from = overrideFrom || attacker;
    var aDef = attacker.def, dDef = defender.def;
    var aTile = EL.tileAt(state, from.x, from.y);
    var dTile = EL.tileAt(state, defender.x, defender.y);
    var dist = EL.manhattan(from.x, from.y, defender.x, defender.y);
    var chain = EL.computeChain(state);
    var aChain = overrideFrom ? 0 : (chain.counts[attacker.id] || 0);
    if (overrideFrom) {
      state.beacons.forEach(function (b) {
        if (b.hp > 0 && EL.manhattan(from.x, from.y, b.x, b.y) <= EL.CHAIN_RANGE) aChain++;
      });
    }
    var chainMult = (skill && skill.chainDouble) ? 2 : 1;

    var dmgParts = [{ label: 'base', val: aDef.dmg }];
    var skillDmg = (skill && skill.dmg) || 0;
    if (skillDmg) dmgParts.push({ label: 'skill', val: skillDmg });
    var selfDmg = EL.buffSum(attacker, 'dmg');
    if (selfDmg) dmgParts.push({ label: 'buff', val: selfDmg });
    var heightDiff = (aTile ? aTile.h : 0) - (dTile ? dTile.h : 0);
    if (heightDiff !== 0) dmgParts.push({ label: 'height', val: heightDiff * 2 });
    if (aChain > 0) dmgParts.push({ label: 'chain', val: EL.CHAIN_DMG * aChain * chainMult });
    var effAtk = (skill && skill.magic) ? 'magic' : attacker.def.atk;
    var armorRaw = effAtk === 'magic' ? dDef.res : dDef.def;
    var defArmor = EL.buffSum(defender, 'def');
    var armor = armorRaw + defArmor;
    if (skill && skill.ignoreArmor) armor = Math.round(armor * (1 - skill.ignoreArmor));
    var terrainDef = dTile ? EL.TERRAINS[dTile.terrain].defBonus : 0;
    if (terrainDef) dmgParts.push({ label: 'cover', val: -terrainDef });
    dmgParts.push({ label: 'armor', val: -armor });
    var dmgTotal = 0;
    dmgParts.forEach(function (p) { dmgTotal += p.val; });
    dmgTotal = Math.max(1, dmgTotal);

    var hitParts = [{ label: 'base', val: aDef.hit }];
    var skillHit = (skill && skill.hit) || 0;
    if (skillHit) hitParts.push({ label: 'skill', val: skillHit });
    var selfHit = EL.buffSum(attacker, 'hit');
    if (selfHit) hitParts.push({ label: 'buff', val: selfHit });
    if (heightDiff !== 0) hitParts.push({ label: 'height', val: heightDiff * 5 });
    if (aChain > 0) hitParts.push({ label: 'chain', val: EL.CHAIN_HIT * aChain * chainMult });
    var coverPenalty = dTile ? EL.TERRAINS[dTile.terrain].hitPenalty : 0;
    if (coverPenalty) hitParts.push({ label: 'cover', val: -coverPenalty });
    var rangePenalty = Math.max(0, dist - aDef.maxR) * 5;
    if (rangePenalty) hitParts.push({ label: 'range', val: -rangePenalty });
    var foeHitDebuff = EL.buffSum(defender, 'hit');
    if (foeHitDebuff) hitParts.push({ label: 'foe-focus', val: -foeHitDebuff });
    var hitTotal = 0;
    hitParts.forEach(function (p) { hitTotal += p.val; });
    hitTotal = Math.max(5, Math.min(100, hitTotal));

    var crit = aDef.crit + ((skill && skill.crit) || 0);
    var pv = {
      attacker: attacker, defender: defender, skill: skill || null,
      dist: dist, dmgParts: dmgParts, hitParts: hitParts,
      dmg: dmgTotal, hit: hitTotal, crit: crit,
      aChain: aChain, heightDiff: heightDiff, coverPenalty: coverPenalty,
      armor: armor, terrainDef: terrainDef,
      counter: null, counterReason: null
    };
    if (!opts || !opts.skipCounter) {
      if (!defender.alive) {
        pv.counterReason = 'target down';
      } else {
        var dRange = EL.attackRangeOf(defender, state);
        if (dist >= dRange.min && dist <= dRange.max) {
          pv.counter = EL.computePreview(state, defender, attacker, null, null, { skipCounter: true });
        } else {
          pv.counterReason = 'out of range (' + dist + ' vs ' + dRange.min + '-' + dRange.max + ')';
        }
      }
    }
    return pv;
  };

  EL.formatParts = function (parts) {
    return parts.map(function (p) {
      return (p.val >= 0 ? '+' : '') + p.val + ' ' + p.label;
    }).join(' ');
  };
  EL.previewLine = function (pv) {
    var head = 'DMG ' + pv.dmg + ' = ' + EL.formatParts(pv.dmgParts);
    var head2 = 'HIT ' + pv.hit + '% = ' + EL.formatParts(pv.hitParts);
    return head + '  ·  ' + head2;
  };
  EL.counterLine = function (pv) {
    if (pv.counter) {
      return 'COUNTER DMG ' + pv.counter.dmg + ' = ' + EL.formatParts(pv.counter.dmgParts) +
        ' · HIT ' + pv.counter.hit + '%';
    }
    return 'COUNTER: none (' + (pv.counterReason || 'no counter') + ')';
  };

  // Enemy forecast against one focus unit: the exact preview damage the
  // enemy would deal if it can move into range in the coming enemy phase
  // (THIS TURN) or the one after (NEXT TURN). 0 means it cannot reach yet.
  // Reach uses move budget + chained attack range; terrain blocking can
  // only make the real threat smaller, never bigger than printed.
  EL.enemyForecast = function (state, enemy, focus) {
    if (!enemy || !focus || !enemy.alive || !focus.alive) return null;
    var pv = EL.computePreview(state, enemy, focus, null, null, { skipCounter: true });
    var dist = EL.manhattan(enemy.x, enemy.y, focus.x, focus.y);
    var range = EL.attackRangeOf(enemy, state);
    var move = EL.moveBudget(enemy);
    var canThis = dist <= move + range.max;
    var canNext = dist <= move * 2 + range.max;
    return {
      enemy: enemy, focus: focus, dist: dist, dmg: pv.dmg, hit: pv.hit,
      crit: pv.crit, chain: pv.aChain,
      thisTurn: canThis ? pv.dmg : 0,
      nextTurn: canNext ? pv.dmg : 0,
      canThis: canThis, canNext: canNext
    };
  };

  // Danger tiles: every tile any living enemy can strike in the coming
  // enemy phase (reachable move tiles expanded by its attack ring).
  // Returned as a Set of "x,y" keys for the board renderer.
  EL.dangerTiles = function (state) {
    var danger = new Set();
    state.units.forEach(function (u) {
      if (!u.alive || u.team !== 'enemy') return;
      var range = EL.attackRangeOf(u, state);
      var reach = EL.computeReach(state, u);
      var from = EL.reachableTiles(state, u, reach);
      from.push({ x: u.x, y: u.y });
      from.forEach(function (t) {
        for (var y = Math.max(0, t.y - range.max); y <= Math.min(state.map.h - 1, t.y + range.max); y++) {
          for (var x = Math.max(0, t.x - range.max); x <= Math.min(state.map.w - 1, t.x + range.max); x++) {
            var d = EL.manhattan(t.x, t.y, x, y);
            if (d >= range.min && d <= range.max) danger.add(x + ',' + y);
          }
        }
      });
    });
    return danger;
  };

  EL.missReason = function (pv) {
    var bits = [];
    if (pv.coverPenalty) bits.push('cover -' + pv.coverPenalty + '%');
    if (pv.heightDiff < 0) bits.push('low ground ' + (pv.heightDiff * 5) + '%');
    if (pv.dist > pv.attacker.def.maxR) bits.push('range -' + ((pv.dist - pv.attacker.def.maxR) * 5) + '%');
    bits.push('base ' + pv.attacker.def.hit + '%');
    return 'MISSED: ' + bits.join(', ');
  };

  // Bosses enrage below half health: more damage, longer reach, capped once.
  // Phase 2 is also a visible board event: the boss summons minions onto
  // marked tiles around it (capped so the board never explodes). When no
  // state is passed (legacy callers/tests) only the stat boost applies.
  EL.MAX_BOARD_UNITS = 26;
  EL.BOSS_SUMMONS = {
    tyrant: ['raider', 'acolyte'],
    queen: ['stinger', 'hexcaller'],
    golem: ['raider', 'spearling']
  };

  EL.summonBossMinions = function (state, boss) {
    var kinds = EL.BOSS_SUMMONS[boss.kind] || ['raider', 'raider'];
    var room = EL.MAX_BOARD_UNITS - state.units.length;
    var want = Math.min(2, kinds.length, Math.max(0, room));
    if (want <= 0) return [];
    var cands = [];
    for (var dy = -2; dy <= 2; dy++) {
      for (var dx = -2; dx <= 2; dx++) {
        var dist = Math.abs(dx) + Math.abs(dy);
        if (dist === 0 || dist > 2) continue;
        var tx = boss.x + dx, ty = boss.y + dy;
        var tile = EL.tileAt(state, tx, ty);
        if (!tile || tile.terrain === 'water') continue;
        if (EL.unitAt(state, tx, ty)) continue;
        cands.push({ x: tx, y: ty, dist: dist });
      }
    }
    cands.sort(function (a, b) {
      return (a.dist - b.dist) || (a.y - b.y) || (a.x - b.x);
    });
    var spawned = [];
    boss.phase2Spawns = [];
    for (var i = 0; i < want && i < cands.length; i++) {
      var kind = kinds[i % kinds.length];
      var minion = EL.makeUnit('sum' + boss.id + '-' + i + '-' + (state.summonSeq = (state.summonSeq || 0) + 1),
        'enemy', kind, EL.ENEMY_BY_ID[kind], cands[i].x, cands[i].y);
      state.units.push(minion);
      spawned.push(minion);
      boss.phase2Spawns.push({ x: cands[i].x, y: cands[i].y });
    }
    return spawned;
  };

  EL.checkBossPhase = function (unit, state) {
    if (!unit.def.boss || unit.bossPhase2 || !unit.alive) return false;
    if (unit.hp * 2 <= unit.maxHp) {
      unit.bossPhase2 = true;
      unit.def = Object.assign({}, unit.def, {
        dmg: unit.def.dmg + 4,
        maxR: unit.def.maxR + 1
      });
      if (state) {
        var spawned = EL.summonBossMinions(state, unit);
        if (spawned.length) {
          EL.log(state, 'PHASE 2: ' + unit.name + ' enrages and summons ' + spawned.length +
            ' minions (' + spawned.map(function (m) { return m.name; }).join(' + ') + ')!');
        } else {
          EL.log(state, 'PHASE 2: ' + unit.name + ' enrages!');
        }
      }
      return true;
    }
    return false;
  };

  function applyDamage(state, target, amount, attacker) {
    target.hp -= amount;
    state.stats.dmgDealt += amount;
    if (target.team === 'player') state.stats.dmgTaken += amount;
    if (attacker && attacker.team === 'player') state.stats.hitsLanded++;
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      if (target.team === 'player') state.stats.unitsLost++;
      if (attacker) {
        attacker.xp = (attacker.xp || 0) + 30;
        maybeLevelUp(attacker);
      }
    }
    EL.checkBossPhase(target, state);
  }

  function maybeLevelUp(unit) {
    var need = 100;
    while (unit.xp >= need) {
      unit.xp -= need;
      unit.level = (unit.level || 1) + 1;
      unit.maxHp += 3;
      unit.hp = Math.min(unit.maxHp, unit.hp + 4);
      unit.def = Object.assign({}, unit.def, {
        dmg: unit.def.dmg + 1,
        def: unit.def.def + (unit.level % 2 === 0 ? 1 : 0)
      });
      unit.leveledUp = true;
      need = 100 + unit.level * 20;
    }
  }

  // Resolve one strike. Returns a result object the renderer animates:
  // {hit, dmg, crit, killed, missReason, blastHits:[...], counter:...}.
  // A surviving defender who was actually hit answers with ONE basic
  // counterattack when the attacker stands inside the defender's range
  // (previewed arithmetic in pv.counter). Counters never counter back.
  function strikeInternal(state, attacker, defender, skill, allowCounter) {
    var pv = EL.computePreview(state, attacker, defender, skill);
    var rng = state.rng;
    state.stats.attacksMade++;
    var result = { hit: false, dmg: 0, crit: false, killed: false, preview: pv, blastHits: [], counter: null };
    if (!rng.chance(pv.hit)) {
      result.missReason = EL.missReason(pv);
      return result;
    }
    var isCrit = rng.chance(pv.crit);
    var dmg = isCrit ? Math.round(pv.dmg * 1.8) : pv.dmg;
    result.hit = true;
    result.crit = isCrit;
    result.dmg = dmg;
    var chainPart = null;
    pv.dmgParts.forEach(function (part) { if (part.label === 'chain') chainPart = part.val; });
    result.chainDmg = chainPart || 0;
    if (attacker.team === 'player' && result.chainDmg > 0) {
      state.stats.chainDmg = (state.stats.chainDmg || 0) + result.chainDmg;
      state.stats.chainHits = (state.stats.chainHits || 0) + 1;
      state.stats.chainPeak = Math.max(state.stats.chainPeak || 0, pv.aChain);
    }
    applyDamage(state, defender, dmg, attacker);
    result.killed = !defender.alive;
    if (attacker.team === 'player') attacker.xp = (attacker.xp || 0) + 12;
    maybeLevelUp(attacker);
    if (skill && skill.debuff && defender.alive) {
      EL.addBuff(defender, skill.debuff, skill.turns || 2);
      result.debuffApplied = true;
    }
    if (skill && skill.kind === 'blast' && skill.splash) {
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      dirs.forEach(function (d) {
        var other = EL.unitAt(state, defender.x + d[0], defender.y + d[1]);
        if (other && other.team !== attacker.team && other !== defender) {
          applyDamage(state, other, skill.splash, attacker);
          result.blastHits.push({ unit: other, dmg: skill.splash });
        }
      });
    }
    if (allowCounter && result.hit && defender.alive && pv.counter) {
      var cres = strikeInternal(state, defender, attacker, null, false);
      result.counter = cres;
      result.counterKilledAttacker = !attacker.alive;
    }
    return result;
  }

  EL.resolveStrike = function (state, attacker, defender, skill) {
    return strikeInternal(state, attacker, defender, skill, true);
  };

  // Non-strike skill effects (heals, buffs, debuffs, rally). Strike/blast
  // skills go through resolveStrike. Returns an effect summary for the log.
  EL.applySupportSkill = function (state, user, target, skill) {
    var summary = { healed: 0, buffed: [], debuffed: false };
    if (skill.kind === 'heal') {
      var amt = Math.min(skill.heal, target.maxHp - target.hp);
      target.hp += amt;
      summary.healed = amt;
      if (user.team === 'player') user.xp = (user.xp || 0) + 8;
      maybeLevelUp(user);
    } else if (skill.kind === 'selfbuff') {
      EL.addBuff(user, skill.buff, skill.turns || 2);
      summary.buffed.push(user);
    } else if (skill.kind === 'allybuff') {
      EL.addBuff(target, skill.buff, skill.turns || 2);
      summary.buffed.push(target);
    } else if (skill.kind === 'debuff') {
      EL.addBuff(target, skill.debuff, skill.turns || 2);
      summary.debuffed = true;
    } else if (skill.kind === 'rally') {
      state.units.forEach(function (u) {
        if (u.alive && u.team === user.team && EL.manhattan(u.x, u.y, user.x, user.y) <= (skill.radius || 3)) {
          EL.addBuff(u, skill.buff, skill.turns || 2);
          summary.buffed.push(u);
        }
      });
    }
    return summary;
  };

  EL.isStrikeSkill = function (skill) {
    return skill.kind === 'strike' || skill.kind === 'blast';
  };
  EL.skillRange = function (unit, skill) {
    var base = unit.def;
    if (EL.isStrikeSkill(skill)) {
      return { min: Math.max(1, base.minR + (skill.rangeBonus && skill.rangeBonus < 0 ? skill.rangeBonus : 0)), max: base.maxR + (skill.rangeBonus || 0) };
    }
    if (skill.kind === 'heal') return { min: 0, max: skill.selfOnly ? 0 : 2 };
    if (skill.kind === 'allybuff') return { min: 0, max: skill.range || 2 };
    if (skill.kind === 'debuff') return { min: 1, max: skill.range || 3 };
    return { min: 0, max: 0 };
  };
  EL.attackRangeOf = function (unit, state) {
    var chain = state ? (EL.computeChain(state).counts[unit.id] || 0) : 0;
    return {
      min: unit.def.minR,
      max: unit.def.maxR + (chain > 0 ? EL.CHAIN_RANGE_BONUS : 0)
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
