// shots.js — deterministic staged battle scenes for screenshots (?shot=cover
// etc.). Each scene is a real, legal game state built with the same units,
// rules and overlays as play; only the positions and round are arranged.

import { MAPS } from './maps.js';
import { makeUnit, classOf } from './units.js';
import { reachableTiles } from './rules.js';
import { refreshIntents } from './ai.js';
import { logMsg } from './battle.js';
import { floatText, resetFx } from './effects.js';

// placements: [classId, side, x, y, hpOrNull, tweaks]
function buildScene(state, mapIndex, placements, activeName, round, stats = {}) {
  const map = MAPS[mapIndex];
  state.mapIndex = mapIndex;
  state.grid = map.grid.map((row) => row.split(''));
  state.units = placements.map(([classId, side, x, y, hp, tweaks]) => {
    const u = makeUnit(classId, side, x, y);
    u.rx = x;
    u.ry = y;
    if (hp != null) u.hp = hp;
    if (tweaks) Object.assign(u, tweaks);
    return u;
  });
  state.round = round;
  state.screen = 'battle';
  state.busy = false;
  state.mode = 'move';
  state.log = [];
  state.stats = { dealt: 74, taken: 41, felled: 5, rounds: round, mapsCleared: mapIndex, ...stats };
  const living = state.units.filter((u) => u.alive);
  const active = living.find((u) => u.name === activeName) || living[0];
  // Initiative strip in true speed order; earlier units have already acted.
  const ordered = [...living].sort((a, b) => classOf(b).speed - classOf(a).speed
    || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1));
  state.order = ordered.map((u) => u.id);
  state.turnIndex = ordered.indexOf(active);
  ordered.forEach((u, i) => { u.acted = i < state.turnIndex; });
  state.activeId = active.id;
  state.cursor = { x: active.x, y: active.y };
  state.moveTiles = active.side === 'hero' ? reachableTiles(state, active) : new Map();
  refreshIntents(state);
  resetFx();
  return active;
}

export function stageBackdrop(state) {
  const map = MAPS[0];
  const placements = [
    ...map.heroes.map(([c, x, y]) => [c, 'hero', x, y, null, null]),
    ...map.enemies.map(([c, x, y]) => [c, 'enemy', x, y, null, null]),
  ];
  buildScene(state, 0, placements, 'Mara', 1);
  state.screen = 'title';
}

export function stageShot(state, name) {
  if (name === 'cover') {
    // Thornwood, round 3: Tobin lines up a shot on the marked hexer while
    // the burning brute closes in and every foe shows who it hunts.
    const archer = buildScene(state, 1, [
      ['vanguard', 'hero', 2, 3, 26, { shield: 7, atkBonus: 1 }],
      ['lancer', 'hero', 3, 4, 21, { atkBonus: 1 }],
      ['archer', 'hero', 4, 2, 18, { atkBonus: 1 }],
      ['pyromancer', 'hero', 2, 5, 20, { atkBonus: 1 }],
      ['cleric', 'hero', 3, 6, 24, { atkBonus: 1 }],
      ['hexer', 'enemy', 7, 2, 13, { marked: 2 }],
      ['brute', 'enemy', 6, 3, 24, { burn: 2 }],
      ['stinger', 'enemy', 6, 5, 19, null],
      ['shaman', 'enemy', 8, 4, 21, null],
      ['stinger', 'enemy', 7, 6, 15, { name: 'Nyx' }],
      ['brute', 'enemy', 8, 6, 32, { name: 'Brakk' }],
    ], 'Tobin', 3, { dealt: 152, taken: 63, felled: 5, rounds: 6 });
    state.hover = { x: 7, y: 2 };
    logMsg(state, 'Ghor is Burning — 3 damage at his turn.', 'bad');
    logMsg(state, 'Mara raises Bulwark: shield +7.', 'hero');
    logMsg(state, 'Tobin marks Morvain: +4 damage from every hit.', 'good');
    logMsg(state, 'Tobin the Archer — move, then act.', 'hero');
    return archer;
  }
  if (name === 'nova') {
    // Ember Ford, round 2: the fight is on the bridge. Sef lines up a
    // Cinder Nova on Ghor — the blast catches Vex and Nyx too, and Piotr
    // on the bridge planks. Full Map 1 roster: all 5 foes still standing.
    const pyro = buildScene(state, 0, [
      ['vanguard', 'hero', 3, 3, 31, null],
      ['lancer', 'hero', 4, 4, 24, { slowed: 2 }],
      ['archer', 'hero', 2, 2, 20, null],
      ['pyromancer', 'hero', 3, 5, 20, null],
      ['cleric', 'hero', 2, 6, 24, null],
      ['brute', 'enemy', 5, 4, 27, null],
      ['stinger', 'enemy', 5, 3, 14, null],
      ['stinger', 'enemy', 6, 4, 16, { name: 'Nyx' }],
      ['hexer', 'enemy', 6, 3, 18, null],
      ['brute', 'enemy', 8, 6, 32, { name: 'Brakk' }],
    ], 'Sef', 2, { dealt: 24, taken: 26, felled: 0, rounds: 1, mapsCleared: 0 });
    state.mode = 'ability';
    state.hover = { x: 5, y: 4 };
    state.cursor = { x: 5, y: 4 };
    // Ghor (adjacent, no cover, no flank) really does miss at 92%.
    logMsg(state, 'Ghor misses Piotr (92% to hit — a sidestep).', 'dim');
    logMsg(state, 'Piotr is hamstrung: -2 Move.', 'bad');
    logMsg(state, 'Sef the Pyromancer — move, then act.', 'hero');
    floatText(4, 4, 'MISS', '#d8e2d0', true);
    floatText(4, 4, 'a sidestep', '#b9c4b2');
    return pyro;
  }
  if (name === 'boss') {
    // The Ashen Keep: Piotr flanks the marked Warlord; the preview shows
    // the flank bonus and Kargath's counterattack before committing.
    const lancer = buildScene(state, 2, [
      ['vanguard', 'hero', 8, 3, 22, { shield: 4, atkBonus: 2 }],
      ['lancer', 'hero', 6, 3, 17, { atkBonus: 2, moved: true, movedTiles: 3 }],
      ['archer', 'hero', 4, 2, 15, { atkBonus: 2 }],
      ['pyromancer', 'hero', 4, 5, 12, { atkBonus: 2 }],
      ['cleric', 'hero', 5, 6, 19, { atkBonus: 2 }],
      ['warlord', 'enemy', 7, 3, 29, { marked: 2 }],
      ['brute', 'enemy', 6, 5, 20, { burn: 1 }],
      ['hexer', 'enemy', 9, 2, 11, null],
      ['shaman', 'enemy', 8, 5, 21, null],
      ['stinger', 'enemy', 5, 4, 9, null],
    ], 'Piotr', 4, { dealt: 341, taken: 96, felled: 12, rounds: 12 });
    state.hover = { x: 7, y: 3 };
    logMsg(state, 'Kargath cleaves Mara and Piotr for 8!', 'bad');
    logMsg(state, 'Piotr charges in — charge momentum +3 DMG.', 'hero');
    logMsg(state, 'Tobin marks Kargath: +4 damage from every hit.', 'good');
    logMsg(state, 'Piotr has moved — now strike, Skewer, or Wait.', 'hero');
    return lancer;
  }
  if (name === 'victory') {
    const hero = buildScene(state, 2, [
      ['vanguard', 'hero', 6, 3, 14, { atkBonus: 2 }],
      ['lancer', 'hero', 7, 4, 11, { atkBonus: 2 }],
      ['archer', 'hero', 5, 2, 15, { atkBonus: 2 }],
      ['pyromancer', 'hero', 5, 5, 8, { atkBonus: 2 }],
      ['cleric', 'hero', 6, 5, 19, { atkBonus: 2 }],
      ['warlord', 'enemy', 7, 3, 0, { alive: false }],
      ['brute', 'enemy', 6, 4, 0, { alive: false }],
    ], 'Mara', 6);
    state.screen = 'victory';
    // 17 foes hold 416 HP in total; 468 dealt covers overkill and shields.
    state.stats = { dealt: 468, taken: 118, felled: 17, rounds: 14, mapsCleared: 3 };
    logMsg(state, 'Piotr hits Kargath for 24 (critical!) — flanked.', 'good');
    logMsg(state, 'Kargath the Warlord has fallen.', 'gold');
    logMsg(state, 'Victory on Map 3 · The Ashen Keep!', 'gold');
    return hero;
  }
  return null;
}
