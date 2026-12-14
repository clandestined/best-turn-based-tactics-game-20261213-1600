// rules.js — movement ranges, line of sight, hit/damage maths and previews.
// Every number the HUD shows comes from here, so previews never lie.

import { COLS, ROWS, TERRAIN, inBoard, manhattan, clamp } from './config.js';
import { classOf, effectiveMove } from './units.js';

export function terrainAt(state, x, y) {
  return state.grid[y][x];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function livingUnits(state, side) {
  return state.units.filter((u) => u.alive && (!side || u.side === side));
}

// Dijkstra over terrain costs. Returns Map "x,y" -> {x, y, cost, path:[{x,y}...]}.
// Allies can be passed through; enemies block; nobody may stop on a unit.
export function reachableTiles(state, unit) {
  const budget = effectiveMove(unit);
  const key = (x, y) => x + ',' + y;
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const step = TERRAIN[terrainAt(state, nx, ny)].cost;
      if (step >= 99) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const prev = best.get(key(nx, ny));
      if (prev && prev.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
      best.set(key(nx, ny), node);
      queue.push(node);
    }
  }
  // Cannot stop on any occupied tile (including allies).
  for (const [k, node] of [...best]) {
    const occ = unitAt(state, node.x, node.y);
    if (occ && occ !== unit) best.delete(k);
  }
  return best;
}

// Walls block shots: sample the line between tile centres.
export function hasLineOfSight(state, ax, ay, bx, by) {
  const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = Math.round(ax + (bx - ax) * t);
    const y = Math.round(ay + (by - ay) * t);
    if ((x === ax && y === ay) || (x === bx && y === by)) continue;
    if (terrainAt(state, x, y) === '#') return false;
  }
  return true;
}

export function weaponRange(state, unit) {
  const c = classOf(unit);
  let max = c.rangeMax;
  if (c.ranged && terrainAt(state, unit.x, unit.y) === 'H') max += 1;
  return { min: c.rangeMin, max };
}

export function canAttack(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  if (!defender.alive || defender.side === attacker.side) return false;
  const c = classOf(attacker);
  let max = c.rangeMax;
  if (c.ranged && terrainAt(state, fromX, fromY) === 'H') max += 1;
  const d = manhattan(fromX, fromY, defender.x, defender.y);
  if (d < c.rangeMin || d > max) return false;
  if (c.ranged && !hasLineOfSight(state, fromX, fromY, defender.x, defender.y)) return false;
  return true;
}

// Flanking: an ally of the attacker stands beside the defender (not the attacker).
export function isFlanked(state, attacker, defender) {
  return livingUnits(state, attacker.side).some(
    (u) => u !== attacker && manhattan(u.x, u.y, defender.x, defender.y) === 1,
  );
}

// The full combat forecast shown in the damage preview panel.
export function forecast(state, attacker, defender, opts = {}) {
  const ac = classOf(attacker);
  const dc = classOf(defender);
  const fromX = opts.fromX ?? attacker.x;
  const fromY = opts.fromY ?? attacker.y;
  const defTerrain = TERRAIN[terrainAt(state, defender.x, defender.y)];
  const onHill = terrainAt(state, fromX, fromY) === 'H';
  const flanked = isFlanked(state, attacker, defender);
  const dist = manhattan(fromX, fromY, defender.x, defender.y);

  const notes = [];
  let hit = ac.ranged ? 85 : 92;
  if (defTerrain.evade) { hit -= defTerrain.evade; notes.push(defTerrain.name + ' cover -' + defTerrain.evade + '%'); }
  if (flanked) { hit += 12; notes.push('Flanked +12%'); }
  if (ac.ranged && onHill) { hit += 10; notes.push('High ground +10%'); }
  if (ac.ranged && dist >= 4) { hit -= 10; notes.push('Long shot -10%'); }
  if (attacker.classId === 'lancer' && attacker.movedTiles >= 3) notes.push('Charge momentum +3 DMG');
  if (defender.marked > 0) notes.push('Marked +4 DMG');
  if (defTerrain.def > 0) notes.push(defTerrain.name + ' +' + defTerrain.def + ' DEF');
  hit = clamp(hit, 40, 98);

  let dmg = ac.atk + attacker.atkBonus - dc.def - defTerrain.def;
  if (ac.ranged && onHill) dmg += 2;
  if (flanked) dmg += 2;
  if (attacker.classId === 'lancer' && attacker.movedTiles >= 3) dmg += 3;
  if (defender.marked > 0) dmg += 4;
  dmg = Math.max(1, dmg);

  // Counterattack forecast: defender strikes back if the attacker is in its range.
  let counter = null;
  if (!opts.noCounter && canAttack(state, defender, attacker, defender.x, defender.y)
      && manhattan(defender.x, defender.y, fromX, fromY) >= dc.rangeMin
      && manhattan(defender.x, defender.y, fromX, fromY) <= weaponRange(state, defender).max) {
    const cHit = clamp((dc.ranged ? 85 : 92) - TERRAIN[terrainAt(state, fromX, fromY)].evade, 40, 98);
    const cDmg = Math.max(1, Math.round((dc.atk + defender.atkBonus - ac.def
      - TERRAIN[terrainAt(state, fromX, fromY)].def) * 0.7));
    counter = { hit: cHit, dmg: cDmg };
  }
  return {
    hit, dmgMin: Math.max(1, dmg - 1), dmgMax: dmg + 1, dmg,
    crit: 10, notes, counter, flanked,
    lethal: dmg - 1 >= defender.hp + defender.shield,
  };
}

// Tiles an ability can target from the unit's current position.
export function abilityTargets(state, unit) {
  const ab = classOf(unit).ability;
  const out = [];
  if (ab.kind === 'self') return [{ x: unit.x, y: unit.y, unit }];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = manhattan(unit.x, unit.y, x, y);
      if (d < ab.rangeMin || d > ab.rangeMax) continue;
      if (ab.kind === 'tile') {
        if (terrainAt(state, x, y) !== '#' && hasLineOfSight(state, unit.x, unit.y, x, y)) {
          out.push({ x, y, unit: unitAt(state, x, y) });
        }
      } else {
        const u = unitAt(state, x, y);
        if (!u) continue;
        if (ab.kind === 'enemy' && u.side !== unit.side) out.push({ x, y, unit: u });
        if (ab.kind === 'ally' && u.side === unit.side) out.push({ x, y, unit: u });
      }
    }
  }
  return out;
}

// The + shaped blast of Cinder Nova.
export function novaTiles(state, cx, cy) {
  return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: cx + dx, y: cy + dy }))
    .filter((t) => inBoard(t.x, t.y) && terrainAt(state, t.x, t.y) !== '#');
}
