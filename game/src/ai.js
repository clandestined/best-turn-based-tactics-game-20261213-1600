// ai.js — enemy planning: each foe weighs every reachable tile and target,
// favouring kills, wounded heroes, cover and high ground, and shunning
// tiles where several heroes can hit it back.

import { TERRAIN, manhattan } from './config.js';
import { classOf } from './units.js';
import { reachableTiles, canAttack, canUseAbilityAt, forecast, terrainAt, livingUnits, pathDistances } from './rules.js';

// True travel cost between tiles (rivers/walls route around), falling back
// to a heavy Manhattan penalty when no path exists at all.
function travelCost(field, state, x, y, tx, ty) {
  const d = field[y][x];
  return Number.isFinite(d) ? d : 24 + manhattan(x, y, tx, ty);
}

// Who this enemy means to hunt next; shown above its head as an intent marker.
export function computeIntent(state, enemy) {
  const heroes = livingUnits(state, 'hero');
  if (!heroes.length) return null;
  const field = pathDistances(state, enemy.x, enemy.y);
  let best = null;
  let bestScore = -Infinity;
  for (const h of heroes) {
    const dist = travelCost(field, state, h.x, h.y, enemy.x, enemy.y);
    const score = (1 - h.hp / h.maxHp) * 30 - dist * 2 + (h.classId === 'cleric' ? 4 : 0);
    if (score > bestScore) { bestScore = score; best = h; }
  }
  return best ? best.name : null;
}

export function refreshIntents(state) {
  for (const e of livingUnits(state, 'enemy')) e.intent = computeIntent(state, e);
}

function dangerAt(heroFields, x, y) {
  let danger = 0;
  for (const { hero, field } of heroFields) {
    const reach = classOf(hero).move + classOf(hero).rangeMax;
    if (field[y][x] <= reach) danger += classOf(hero).atk * 0.55;
  }
  return danger;
}

// Returns { moveTo:{x,y,path}|null, action:{kind:'attack'|'ability'|'wait', target} }
export function planEnemyTurn(state, unit) {
  const heroes = livingUnits(state, 'hero');
  const tiles = [...reachableTiles(state, unit).values()];
  const cls = classOf(unit);
  const heroFields = heroes.map((hero) => ({ hero, field: pathDistances(state, hero.x, hero.y) }));

  // Mend the most wounded ally when the ability is ready (shaman).
  if (cls.ability.kind === 'ally' && unit.cooldown <= 0) {
    const wounded = livingUnits(state, 'enemy')
      .filter((u) => u.hp < u.maxHp * 0.6)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded) {
      const spot = tiles
        .filter((t) => canUseAbilityAt(state, unit, wounded.x, wounded.y, t.x, t.y))
        .sort((a, b) => a.cost - b.cost)[0];
      if (spot) {
        return {
          moveTo: spot.cost > 0 ? spot : null,
          action: { kind: 'ability', target: wounded },
        };
      }
    }
  }

  // Warlord cleaves when two or more heroes can be caught beside him.
  if (unit.classId === 'warlord' && unit.cooldown <= 0) {
    const spot = tiles
      .map((t) => ({ t, n: heroes.filter((h) => manhattan(t.x, t.y, h.x, h.y) === 1).length }))
      .filter((s) => s.n >= 2)
      .sort((a, b) => b.n - a.n || a.t.cost - b.t.cost)[0];
    if (spot) {
      return { moveTo: spot.t.cost > 0 ? spot.t : null, action: { kind: 'ability', target: unit } };
    }
  }

  let best = null;
  for (const tile of tiles) {
    const terrain = TERRAIN[terrainAt(state, tile.x, tile.y)];
    const shelter = terrain.def * 2.2 + terrain.evade * 0.06
      + (cls.ranged && terrainAt(state, tile.x, tile.y) === 'H' ? 5 : 0)
      - (terrainAt(state, tile.x, tile.y) === 'E' ? 9 : 0);
    const danger = dangerAt(heroFields, tile.x, tile.y) * 0.5;

    for (const hero of heroes) {
      if (!canAttack(state, unit, hero, tile.x, tile.y)) continue;
      const ghost = { ...unit, x: tile.x, y: tile.y };
      const f = forecast(state, ghost, hero, { fromX: tile.x, fromY: tile.y });
      let score = (f.hit / 100) * f.dmg * 2.4 + shelter - danger;
      if (f.dmg >= hero.hp + hero.shield) score += 26; // secure the kill
      score += (1 - hero.hp / hero.maxHp) * 9; // finish the wounded
      if (hero.classId === 'cleric') score += 3;
      if (f.counter) score -= (f.counter.hit / 100) * f.counter.dmg * 0.8;
      // Signature abilities beat a plain swing when they are ready.
      let kind = 'attack';
      if (unit.cooldown <= 0 && cls.ability.kind === 'enemy'
          && canUseAbilityAt(state, unit, hero.x, hero.y, tile.x, tile.y)) {
        kind = 'ability';
        score += unit.classId === 'hexer' && hero.venom === 0 ? 7 : 4;
      }
      if (!best || score > best.score) {
        best = { score, moveTo: tile.cost > 0 ? tile : null, action: { kind, target: hero } };
      }
    }
  }
  if (best) return best;

  // Nothing in reach: advance on the intended hero by true path cost
  // (bridge and wall gaps route correctly), preferring cover.
  const prey = heroes.find((h) => h.name === unit.intent) || heroes[0];
  const preyField = pathDistances(state, prey.x, prey.y);
  const advance = tiles
    .map((t) => ({
      t,
      score: -travelCost(preyField, state, t.x, t.y, prey.x, prey.y) * 3
        + TERRAIN[terrainAt(state, t.x, t.y)].def * 2
        + TERRAIN[terrainAt(state, t.x, t.y)].evade * 0.05
        - (terrainAt(state, t.x, t.y) === 'E' ? 10 : 0),
    }))
    .sort((a, b) => b.score - a.score)[0];
  return {
    moveTo: advance && advance.t.cost > 0 ? advance.t : null,
    action: { kind: 'wait', target: null },
  };
}
