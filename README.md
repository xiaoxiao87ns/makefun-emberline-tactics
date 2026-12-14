# Emberline Tactics — chained units strike harder: hold the beacon · 8 maps · 12 classes · 36 skills · 14 foes · 3 bosses

[![Best Turn-Based Tactics Game](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![Rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xiaoxiao87ns/makefun-emberline-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![Reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xiaoxiao87ns/makefun-emberline-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete original turn-based tactics game for the desktop browser. Command
six units per map across an 8-map campaign: rout enemy forces, capture relay
points, hold out against waves, and bring down three enraging bosses. Every
strike prints its full arithmetic - base, skill, height, chain, cover and
armor - so every decision is made with the numbers on the table.

## How to play

- **Click a blue unit**, then click a highlighted tile to move (the path is
  drawn as you hover). Click an enemy in range to attack directly.
- **Camera:** the board is cropped to about 8x6 tiles around the current
  unit, its target and the nearest beacon, so units stay big; press `C`
  to toggle the full-map view. Blue tiles are the selected unit's move
  range, red diamonds its attack range, and a red corner tick marks a
  danger tile an enemy can strike in the coming enemy phase. Every visible
  enemy carries a `THIS TURN -X / NEXT TURN -Y` forecast against your
  selected unit, and bosses wear a nameplate.
- **Hover an enemy** to see the exact preview: `DMG 14 = 9 base +3 height
  +4 chain -2 armor`, `HIT 85% = 90 base -20 cover +15 height ...` and a
  separate big `CRIT` line. A `CHAINED x2` badge means two linked beacons:
  exactly `+4 DMG`, `+20 HIT` and `+1 range` in the printed arithmetic.
  Misses explain themselves (`MISSED: cover -20%, ...`). A surviving
  defender inside whose range you stand **counterattacks once** - the
  `COUNTER` line prices that reply before you commit.
- **Toolbar / keys:** `1` Attack · `2` Skill · `3` Wait · `4` Undo move ·
  `Tab` cycles skills · arrow keys move the cursor · `Enter` confirms ·
  right-click cancels · `Esc`/`P` pause · `M` mute · `F` fullscreen · `C` camera zoom.
- **Focus:** skills cost Focus (shown on the toolbar). Units gain 1 Focus
  per turn, max 6.
- **Objectives:** rout every foe, capture the gold X, survive the stated
  turns, or defeat the boss. Clearing a map unlocks the next; each map ends
  with a settlement audit (grade S/A/B/C/F, turns, damage, accuracy, losses).

## The Ember Relay (signature mechanism)

Glowing crystal **beacons** stand on the board as physical entities. Any unit
within 4 tiles of a beacon joins the relay chain - linked by animated energy
lines - and gains **+2 DMG, +10 HIT and +1 range per linked beacon**.
Destroy a beacon (3 HP, attack it like a unit) and every chain through it
dies. Height, cover, terrain costs and chains stack into the previewed
numbers, so positioning is the whole game.

Terrain matters: forests and ruins soak damage and tax attackers; roads are
fast; water blocks ground units (fliers cross freely); ember vents burn
ground units that end their move on them; height adds damage and accuracy.

## Contents (exact counts, verified by tests)

- **8 maps** - Ember Landing, River Relay, Cinder Ruins, Vent Holdout,
  Twin Beacon Span, Queen of Cinders, Last Ember Bridge, The Magma Throne
- **12 classes** - Blade Dancer, Lancer, Longbow Archer, Ember Mage, Frost
  Cleric, Shield Warden, Sky Rider, Shadow Rogue, Rune Sage, Hammer Paladin,
  Crossbow Sniper, Pyro Knight
- **36 skills** - 24 class skills (2 per class) + 12 shared tactics skills
- **14 foes** - 11 enemy kinds (Raider to Deadeye) plus **3 bosses**:
  Ember Tyrant, Cinder Queen, Magma Golem (each enrages below half HP
  and summons minions onto marked tiles; foe brutes slam, acolytes bolt,
  shamans mend their most-hurt ally, ranged foes kite away from melee)
- **6 terrains** - Plain, Forest, Ruins, Road, Water, Ember Vent

## Source layout

| File | Job |
| --- | --- |
| `game/src/data.js` | Classes, skills, foes, terrains, counting title |
| `game/src/maps.js` | The 8 maps: terrain/height layers, placements, objectives |
| `game/src/rng.js` | Seeded RNG (mulberry32) for reproducible battles |
| `game/src/pathfind.js` | Dijkstra movement ranges and paths |
| `game/src/combat.js` | Attack previews with full arithmetic, strikes, skills, chains, boss phases |
| `game/src/state.js` | Battle/campaign state, win-lose checks, settlement, save/load |
| `game/src/ai.js` | Enemy planning: advance, heal, best-tile attacks, beacon smashing |
| `game/src/world.js` | Turn flow: moves, vent burns, enemy phase execution |
| `game/src/audio.js` | Synthesized Web Audio SFX and music loop |
| `game/src/render-units.js` | Procedural unit sprites, one silhouette per class/foe |
| `game/src/render-board.js` | Tiles, beacons, chain lines, range overlays |
| `game/src/render-hud.js` | Top bar, turn strip, preview panel, toolbar, footer |
| `game/src/render-screens.js` | Campaign select, settlement audit, pause |
| `game/src/shots.js` | `?shot=` screenshot staging scenes |
| `game/src/input.js` | Mouse/keyboard translation into app actions |
| `game/src/main.js` | Controller: screens, state machine, animation queues, loop |
| `main.ts` | Hand-in program: copies game/ + screenshots/, writes dossier.json |
| `serve.ts` | Local static server for play-testing |

## Run and test

```bash
node serve.ts            # play at http://localhost:8080
node test-drive.mjs      # headless autopilot: full maps, counts, arithmetic, save/load
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build dossier.json
```

The game is plain static files under `game/` (classic scripts, no build
step, no network requests) and also runs from `file://` offline.
