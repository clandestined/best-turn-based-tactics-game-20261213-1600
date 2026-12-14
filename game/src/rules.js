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

// Dijkstra distance field over terrain costs from one tile, ignoring units.
// Used by the AI so rivers and walls route movement instead of Manhattan
// distance trapping units against them. Impassable tiles stay Infinity.
export function pathDistances(state, fromX, fromY) {
  const dist = Array.from({ length: ROWS }, () => Array(COLS).fill(Infinity));
  dist[fromY][fromX] = 0;
  const queue = [{ x: fromX, y: fromY, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > dist[cur.y][cur.x]) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const step = TERRAIN[terrainAt(state, nx, ny)].cost;
      if (step >= 99) continue;
      const cost = cur.cost + step;
      if (cost >= dist[ny][nx]) continue;
      dist[ny][nx] = cost;
      queue.push({ x: nx, y: ny, cost });
    }
  }
  return dist;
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
export function isFlanked(state, attacker, defender, defX = defender.x, defY = defender.y) {
  return livingUnits(state, attacker.side).some(
    (u) => u !== attacker && manhattan(u.x, u.y, defX, defY) === 1,
  );
}

// One strike's maths, attacker at (ax, ay) hitting defender at (dx, dy).
// forecast() and the counterattack preview both run through this, and
// battle.js resolves strikes from forecast(), so previews cannot lie.
function strikeMath(state, attacker, defender, ax, ay, dx, dy) {
  const ac = classOf(attacker);
  const dc = classOf(defender);
  const defTerrain = TERRAIN[terrainAt(state, dx, dy)];
  const onHill = terrainAt(state, ax, ay) === 'H';
  const flanked = isFlanked(state, attacker, defender, dx, dy);
  const dist = manhattan(ax, ay, dx, dy);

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
  return { hit, dmg, notes, flanked };
}

// The full combat forecast shown in the damage preview panel.
export function forecast(state, attacker, defender, opts = {}) {
  const fromX = opts.fromX ?? attacker.x;
  const fromY = opts.fromY ?? attacker.y;
  const main = strikeMath(state, attacker, defender, fromX, fromY, defender.x, defender.y);

  // Counterattack forecast: the defender strikes back with the very same
  // maths (cover, flank, high ground, mark, long shot, charge), scaled
  // to 70% exactly as battle.js resolves the counter strike.
  let counter = null;
  if (!opts.noCounter) {
    const probe = { ...attacker, x: fromX, y: fromY };
    if (canAttack(state, defender, probe)) {
      const c = strikeMath(state, defender, attacker, defender.x, defender.y, fromX, fromY);
      counter = { hit: c.hit, dmg: Math.max(1, Math.round(c.dmg * 0.7)), notes: c.notes };
    }
  }
  return {
    hit: main.hit, dmgMin: Math.max(1, main.dmg - 1), dmgMax: main.dmg + 1, dmg: main.dmg,
    crit: 10, notes: main.notes, counter, flanked: main.flanked,
    lethal: main.dmg - 1 >= defender.hp + defender.shield,
  };
}

// Ability reach from a tile: ranged abilities (Mark, Venom, Mend, Nova)
// gain +1 range on high ground and need line of sight past keep walls,
// exactly like ranged weapons. Melee abilities are adjacent, so LOS is moot.
export function canUseAbilityAt(state, unit, tx, ty, fromX = unit.x, fromY = unit.y) {
  const ab = classOf(unit).ability;
  if (ab.kind === 'self') return tx === fromX && ty === fromY;
  let max = ab.rangeMax;
  if (classOf(unit).ranged && terrainAt(state, fromX, fromY) === 'H') max += 1;
  const d = manhattan(fromX, fromY, tx, ty);
  if (d < ab.rangeMin || d > max) return false;
  if (ab.rangeMax > 1 && !hasLineOfSight(state, fromX, fromY, tx, ty)) return false;
  return true;
}

// Tiles an ability can target from the unit's current position.
export function abilityTargets(state, unit) {
  const ab = classOf(unit).ability;
  const out = [];
  if (ab.kind === 'self') return [{ x: unit.x, y: unit.y, unit }];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!canUseAbilityAt(state, unit, x, y)) continue;
      if (ab.kind === 'tile') {
        if (TERRAIN[terrainAt(state, x, y)].cost < 99) out.push({ x, y, unit: unitAt(state, x, y) });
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
