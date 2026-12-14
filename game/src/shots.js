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
function buildScene(state, mapIndex, placements, activeName, round) {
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
  state.stats = { dealt: 74, taken: 41, felled: 5, rounds: round, mapsCleared: mapIndex };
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
    ], 'Tobin', 3);
    state.hover = { x: 7, y: 2 };
    logMsg(state, 'Sef sets Ghor the Brute Burning — 3 damage a turn.', 'good');
    logMsg(state, 'Mara raises Bulwark: shield +7 on the front line.', 'hero');
    logMsg(state, 'Tobin marks Morvain: +4 damage from every hit.', 'good');
    logMsg(state, 'Tobin the Archer — move, then act.', 'hero');
    return archer;
  }
  if (name === 'nova') {
    // Cinder Nova targeting: three foes in the blast — and Piotr too.
    const pyro = buildScene(state, 1, [
      ['vanguard', 'hero', 2, 3, 29, { atkBonus: 1 }],
      ['lancer', 'hero', 4, 3, 19, { atkBonus: 1, slowed: 2 }],
      ['archer', 'hero', 1, 2, 16, { atkBonus: 1 }],
      ['pyromancer', 'hero', 3, 4, 20, { atkBonus: 1 }],
      ['cleric', 'hero', 2, 6, 22, { atkBonus: 1 }],
      ['brute', 'enemy', 5, 3, 27, null],
      ['stinger', 'enemy', 5, 2, 14, null],
      ['hexer', 'enemy', 6, 3, 18, null],
      ['shaman', 'enemy', 8, 4, 18, null],
      ['stinger', 'enemy', 7, 5, 19, { name: 'Nyx' }],
    ], 'Sef', 2);
    state.mode = 'ability';
    state.hover = { x: 5, y: 3 };
    state.cursor = { x: 5, y: 3 };
    logMsg(state, 'Tobin misses Vex (65% to hit — thornwood cover -20%).', 'dim');
    logMsg(state, 'Vex hamstrings Piotr: -2 Move.', 'bad');
    logMsg(state, 'Sef the Pyromancer — move, then act.', 'hero');
    floatText(5, 2, 'MISS', '#d8e2d0', true);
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
    ], 'Piotr', 4);
    state.hover = { x: 7, y: 3 };
    logMsg(state, 'Kargath cleaves Mara and Piotr for 8!', 'bad');
    logMsg(state, 'Ilsa mends Piotr for 12 and cleanses.', 'good');
    logMsg(state, 'Tobin marks Kargath: +4 damage from every hit.', 'good');
    logMsg(state, 'Piotr the Lancer — move, then act.', 'hero');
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
    state.stats = { dealt: 231, taken: 118, felled: 17, rounds: 14, mapsCleared: 3 };
    logMsg(state, 'Piotr hits Kargath for 16 (critical!) — flanked.', 'good');
    logMsg(state, 'Kargath the Warlord has fallen.', 'gold');
    logMsg(state, 'Victory on Map 3 · The Ashen Keep!', 'gold');
    return hero;
  }
  return null;
}
