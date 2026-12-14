// battle.js — campaign state, initiative turn order, and action resolution:
// movement, attacks with counters, abilities, statuses, win/lose checks.

import { TERRAIN, manhattan, makeRng } from './config.js';
import { MAPS } from './maps.js';
import { makeUnit, classOf } from './units.js';
import { reachableTiles, canAttack, canUseAbilityAt, forecast, terrainAt, unitAt, livingUnits, novaTiles } from './rules.js';
import { planEnemyTurn, refreshIntents } from './ai.js';
import { burst, ring, floatText, shootProjectile, showBanner, addShake } from './effects.js';
import { sfx } from './audio.js';

// --- tiny animation clock, advanced by the render loop ---------------------
const animations = [];
export function animate(dur, fn) {
  return new Promise((resolve) => {
    animations.push({ t: 0, dur, fn, resolve });
  });
}
export function waitSeconds(s) {
  return animate(s, () => {});
}
export function updateAnimations(dt) {
  for (const a of [...animations]) {
    a.t += dt;
    const k = Math.min(1, a.t / a.dur);
    a.fn(k);
    if (k >= 1) {
      animations.splice(animations.indexOf(a), 1);
      a.resolve();
    }
  }
}
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

// --- state ------------------------------------------------------------------
export function newCampaign(seed) {
  return {
    screen: 'title', // title | battle | mapclear | victory | defeat
    mapIndex: 0,
    grid: [],
    units: [],
    round: 1,
    order: [],
    turnIndex: 0,
    activeId: null,
    mode: 'move', // move | ability
    hover: { x: -1, y: -1 },
    cursor: { x: 1, y: 3 },
    helpOpen: false,
    busy: false,
    log: [],
    stats: { dealt: 0, taken: 0, felled: 0, rounds: 0, mapsCleared: 0 },
    rng: makeRng(seed ?? ((Date.now() % 2147483647) || 7)),
    seed: seed ?? null,
    moveTiles: new Map(),
    lastEvent: '',
  };
}

export function logMsg(state, text, kind = '') {
  state.log.push({ text, kind });
  if (state.log.length > 40) state.log.shift();
  state.lastEvent = text;
}

export function activeUnit(state) {
  return state.units.find((u) => u.id === state.activeId) || null;
}

export function startMap(state, mapIndex, carry) {
  const map = MAPS[mapIndex];
  state.mapIndex = mapIndex;
  state.grid = map.grid.map((row) => row.split(''));
  state.units = [];
  map.heroes.forEach(([classId, x, y], i) => {
    const u = makeUnit(classId, 'hero', x, y);
    if (carry && carry[i]) {
      u.atkBonus = carry[i].atkBonus;
      u.hp = Math.max(1, Math.min(u.maxHp, carry[i].hp));
    }
    u.rx = x; u.ry = y;
    state.units.push(u);
  });
  for (const [classId, x, y, name] of map.enemies) {
    const u = makeUnit(classId, 'enemy', x, y, name);
    u.rx = x; u.ry = y;
    state.units.push(u);
  }
  state.round = 1;
  state.screen = 'battle';
  state.log = [];
  logMsg(state, map.name + ' — ' + map.objective + '.', 'gold');
  logMsg(state, map.brief, 'dim');
  beginRound(state, true);
}

function initiativeOrder(state) {
  return livingUnits(state)
    .sort((a, b) => classOf(b).speed - classOf(a).speed
      || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1))
    .map((u) => u.id);
}

export function beginRound(state, first = false) {
  state.order = initiativeOrder(state);
  state.turnIndex = 0;
  for (const u of livingUnits(state)) {
    u.cooldown = Math.max(0, u.cooldown - (first ? 0 : 1));
    u.moved = false;
    u.movedTiles = 0;
    u.acted = false;
  }
  refreshIntents(state);
  if (!first) {
    state.stats.rounds++;
    showBanner('Round ' + state.round, 'Initiative order reshuffles by speed', 1.1);
    sfx.banner();
  }
  startActivation(state);
}

async function startActivation(state) {
  // Skip the dead; wrap into a new round when the order is spent.
  while (state.turnIndex < state.order.length) {
    const u = state.units.find((x) => x.id === state.order[state.turnIndex]);
    if (u && u.alive) break;
    state.turnIndex++;
  }
  if (state.turnIndex >= state.order.length) {
    state.round++;
    beginRound(state);
    return;
  }
  const unit = state.units.find((x) => x.id === state.order[state.turnIndex]);
  state.activeId = unit.id;
  state.mode = 'move';
  state.cursor = { x: unit.x, y: unit.y };

  // Status ticks at the start of the unit's own activation.
  state.busy = true;
  if (unit.burn > 0) {
    unit.burn--;
    await tickDamage(state, unit, 3, 'Burning', '#ff9a4d');
    if (!unit.alive) { state.busy = false; return advanceTurn(state); }
  }
  if (unit.venom > 0) {
    unit.venom--;
    await tickDamage(state, unit, 3, 'Venom', '#9ee26e');
    if (!unit.alive) { state.busy = false; return advanceTurn(state); }
  }
  if (unit.marked > 0) unit.marked--;
  if (unit.slowed > 0) unit.slowed--;

  if (unit.side === 'hero') {
    state.busy = false;
    state.moveTiles = reachableTiles(state, unit);
    logMsg(state, unit.name + ' the ' + classOf(unit).name + ' — move, then act.', 'hero');
  } else {
    state.moveTiles = new Map();
    await runEnemyActivation(state, unit);
  }
}

async function tickDamage(state, unit, amount, label, color) {
  floatText(unit.x, unit.y, label + ' -' + amount, color);
  burst(unit.x, unit.y, color, 10, 80);
  logMsg(state, unit.name + ' suffers ' + amount + ' ' + label.toLowerCase() + ' damage.', 'bad');
  await waitSeconds(0.45);
  applyDamage(state, unit, amount, null, true);
}

export function applyDamage(state, target, amount, source, ignoreShield = false) {
  let remaining = amount;
  if (!ignoreShield && target.shield > 0) {
    const absorbed = Math.min(target.shield, remaining);
    target.shield -= absorbed;
    remaining -= absorbed;
    if (absorbed > 0) floatText(target.x, target.y, 'Shield -' + absorbed, '#8ad8ff');
  }
  target.hp -= remaining;
  target.flash = 0.35;
  if (source && source.side === 'hero' && target.side === 'enemy') state.stats.dealt += amount;
  if (source && source.side === 'enemy' && target.side === 'hero') state.stats.taken += amount;
  if (target.hp <= 0 && target.alive) {
    target.hp = 0;
    target.alive = false;
    burst(target.x, target.y, target.side === 'hero' ? '#39c2d7' : '#e0524d', 30, 170);
    floatText(target.x, target.y, target.name + ' falls!', target.side === 'hero' ? '#ff8a7a' : '#ffd97a', true);
    logMsg(state, target.name + ' the ' + classOf(target).name + ' has fallen.', target.side === 'hero' ? 'bad' : 'gold');
    if (target.side === 'enemy') state.stats.felled++;
    sfx.death();
  }
  return remaining;
}

function checkBattleEnd(state) {
  if (state.screen !== 'battle') return true;
  const heroes = livingUnits(state, 'hero').length;
  const foes = livingUnits(state, 'enemy').length;
  if (foes === 0) {
    state.stats.mapsCleared = Math.max(state.stats.mapsCleared, state.mapIndex + 1);
    state.screen = state.mapIndex >= MAPS.length - 1 ? 'victory' : 'mapclear';
    showBanner(state.screen === 'victory' ? 'THE BANNER STANDS' : 'MAP CLEARED',
      state.screen === 'victory' ? 'Kargath has fallen. The ford is free.' : 'Your heroes catch their breath.', 2.4);
    sfx.victory();
    logMsg(state, 'Victory on ' + MAPS[state.mapIndex].name + '!', 'gold');
    return true;
  }
  if (heroes === 0) {
    state.screen = 'defeat';
    showBanner('THE BANNER FALLS', 'The Ashen Host holds the field... this time.', 2.4);
    sfx.defeat();
    return true;
  }
  return false;
}

async function advanceTurn(state) {
  if (checkBattleEnd(state)) { state.busy = false; return; }
  refreshIntents(state);
  state.turnIndex++;
  await startActivation(state);
}

// End-of-activation terrain: ember burns, the wayshrine mends.
async function terrainAtTurnEnd(state, unit) {
  if (!unit.alive) return;
  const t = terrainAt(state, unit.x, unit.y);
  if (t === 'E') {
    floatText(unit.x, unit.y, 'Embers -3', '#ff9a4d');
    burst(unit.x, unit.y, '#ff7a3c', 14, 100);
    logMsg(state, unit.name + ' ends on ember cracks and burns for 3.', 'bad');
    await waitSeconds(0.4);
    applyDamage(state, unit, 3, null, true);
  } else if (t === 'S' && unit.side === 'hero'
      && (unit.hp < unit.maxHp || unit.burn > 0 || unit.venom > 0)) {
    // The wayshrine answers heroes only — foes camping it gain nothing,
    // so a 1v1 against a mender can never stall forever. It cleanses
    // even at full HP.
    const healed = Math.min(5, unit.maxHp - unit.hp);
    unit.hp += healed;
    unit.burn = 0; unit.venom = 0;
    floatText(unit.x, unit.y, healed > 0 ? 'Shrine +' + healed : 'Shrine cleanses', '#7ee2a0');
    ring(unit.x, unit.y, '#7ee2a0');
    logMsg(state, healed > 0
      ? 'The wayshrine mends ' + unit.name + ' for ' + healed + ' and cleanses.'
      : 'The wayshrine cleanses ' + unit.name + '.', 'good');
    sfx.heal();
    await waitSeconds(0.4);
  }
}

export async function finishActivation(state, unit) {
  state.busy = true;
  await terrainAtTurnEnd(state, unit);
  state.busy = false;
  await advanceTurn(state);
}

// --- movement ----------------------------------------------------------------
export async function moveAlongPath(state, unit, path) {
  if (!path || path.length < 2) return;
  unit.facing = path[path.length - 1].x >= unit.x ? 1 : -1;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1];
    const to = path[i];
    sfx.step();
    await animate(0.16, (k) => {
      unit.rx = from.x + (to.x - from.x) * easeInOut(k);
      unit.ry = from.y + (to.y - from.y) * easeInOut(k);
    });
  }
  unit.x = path[path.length - 1].x;
  unit.y = path[path.length - 1].y;
  unit.rx = unit.x;
  unit.ry = unit.y;
  unit.moved = true;
  unit.movedTiles = path.length - 1;
}

export async function heroMoveTo(state, tile) {
  const unit = activeUnit(state);
  if (!unit || state.busy || unit.moved) return;
  const node = state.moveTiles.get(tile.x + ',' + tile.y);
  if (!node || node.cost === 0) return;
  state.busy = true;
  await moveAlongPath(state, unit, node.path);
  state.busy = false;
  state.moveTiles = new Map();
  const t = TERRAIN[terrainAt(state, unit.x, unit.y)];
  logMsg(state, unit.name + ' moves to ' + t.name.toLowerCase() + '. Now attack, use ' +
    classOf(unit).ability.name + ', or Wait.', 'hero');
}

// --- attacks -------------------------------------------------------------------
async function strike(state, attacker, defender, opts = {}) {
  const f = forecast(state, attacker, defender, { noCounter: opts.noCounter });
  attacker.facing = defender.x >= attacker.x ? 1 : -1;
  const ranged = classOf(attacker).ranged;
  if (ranged) {
    shootProjectile(attacker, defender, attacker.side === 'hero' ? '#ffd97a' : '#c99aff');
    sfx.arrow();
    await waitSeconds(0.36);
  } else {
    const ox = attacker.rx, oy = attacker.ry;
    const dx = Math.sign(defender.x - attacker.x) * 0.32;
    const dy = Math.sign(defender.y - attacker.y) * 0.32;
    sfx.sword();
    await animate(0.22, (k) => {
      const lunge = Math.sin(k * Math.PI);
      attacker.rx = ox + dx * lunge;
      attacker.ry = oy + dy * lunge;
    });
    attacker.rx = ox; attacker.ry = oy;
  }

  const roll = state.rng() * 100;
  if (roll > f.hit) {
    // Name the real negative modifier: cover first, then a long shot.
    const why = f.notes.find((n) => n.includes('cover'))
      || f.notes.find((n) => n.includes('Long shot'))
      || 'a sidestep';
    floatText(defender.x, defender.y, 'MISS', '#d8e2d0', true);
    floatText(defender.x, defender.y, why, '#b9c4b2');
    logMsg(state, attacker.name + ' misses ' + defender.name + ' (' + Math.round(f.hit) +
      '% to hit — ' + why + ').', 'dim');
    sfx.miss();
    await waitSeconds(0.5);
    return { hit: false, dmg: 0 };
  }

  const crit = state.rng() * 100 < f.crit;
  let dmg = f.dmg + Math.floor(state.rng() * 3) - 1;
  if (opts.dmgScale) dmg = Math.max(1, Math.round(dmg * opts.dmgScale));
  if (crit) dmg = Math.round(dmg * 1.5);
  dmg = Math.max(1, dmg);
  burst(defender.x, defender.y, crit ? '#ffd97a' : '#ff8a7a', crit ? 26 : 16, 150);
  floatText(defender.x, defender.y, (crit ? 'CRIT ' : '') + '-' + dmg, crit ? '#ffd97a' : '#ffffff', crit);
  addShake(crit ? 5 : 2.5);
  logMsg(state, attacker.name + ' hits ' + defender.name + ' for ' + dmg +
    (crit ? ' (critical!)' : '') + (f.flanked ? ' — flanked.' : '.'),
    attacker.side === 'hero' ? 'good' : 'bad');
  sfx.hurt();
  applyDamage(state, defender, dmg, attacker);
  await waitSeconds(0.5);
  return { hit: true, dmg };
}

export async function performAttack(state, attacker, defender) {
  state.busy = true;
  const result = await strike(state, attacker, defender);
  // Counterattack: a surviving defender in range strikes back once.
  if (defender.alive && attacker.alive && canAttack(state, defender, attacker)) {
    floatText(defender.x, defender.y, 'Counter!', '#8ad8ff');
    logMsg(state, defender.name + ' counterattacks!', 'dim');
    await waitSeconds(0.3);
    await strike(state, defender, attacker, { noCounter: true, dmgScale: 0.7 });
  }
  attacker.acted = true;
  state.busy = false;
  return result;
}

export async function heroAttack(state, defender) {
  const unit = activeUnit(state);
  if (!unit || state.busy || !canAttack(state, unit, defender)) return;
  await performAttack(state, unit, defender);
  await finishActivation(state, unit);
}

// --- abilities -------------------------------------------------------------------
export async function performAbility(state, unit, target) {
  const ab = classOf(unit).ability;
  state.busy = true;
  unit.cooldown = ab.cooldown;
  unit.acted = true;
  floatText(unit.x, unit.y, ab.name + '!', '#ffd97a', true);
  logMsg(state, unit.name + ' uses ' + ab.name + '.', unit.side === 'hero' ? 'hero' : 'bad');
  await waitSeconds(0.45);

  switch (unit.classId) {
    case 'vanguard': { // Bulwark
      const allies = livingUnits(state, unit.side)
        .filter((u) => manhattan(u.x, u.y, unit.x, unit.y) <= 1);
      for (const ally of allies) {
        ally.shield += 7;
        ring(ally.x, ally.y, '#8ad8ff');
        floatText(ally.x, ally.y, 'Shield +7', '#8ad8ff');
      }
      logMsg(state, 'Bulwark shields ' + allies.map((a) => a.name).join(', ') + '.', 'good');
      sfx.shield();
      await waitSeconds(0.55);
      break;
    }
    case 'archer': { // Marking Shot
      shootProjectile(unit, target, '#ffe28a');
      sfx.arrow();
      await waitSeconds(0.36);
      target.marked = 2;
      floatText(target.x, target.y, 'MARKED +4', '#ffe28a', true);
      ring(target.x, target.y, '#ffe28a');
      logMsg(state, target.name + ' is Marked: +4 damage from every hit for 2 rounds.', 'good');
      applyDamage(state, target, 3, unit);
      await waitSeconds(0.5);
      break;
    }
    case 'pyromancer': { // Cinder Nova on a tile
      const tiles = novaTiles(state, target.x, target.y);
      shootProjectile(unit, target, '#ff9a4d', 70);
      sfx.fire();
      await waitSeconds(0.38);
      addShake(6);
      for (const t of tiles) burst(t.x, t.y, '#ff7a3c', 18, 160);
      const caught = tiles.map((t) => unitAt(state, t.x, t.y)).filter(Boolean);
      for (const victim of caught) {
        victim.burn = Math.max(victim.burn, 2);
        floatText(victim.x, victim.y, '-7 Burning', '#ff9a4d');
        applyDamage(state, victim, 7, unit);
      }
      logMsg(state, 'Cinder Nova catches ' + (caught.length
        ? caught.map((c) => c.name).join(', ') : 'empty ground') + '.', 'good');
      await waitSeconds(0.6);
      break;
    }
    case 'cleric':
    case 'shaman': { // Mend / Bone Mend
      const amount = unit.classId === 'cleric' ? 12 : 10;
      const healed = Math.min(amount, target.maxHp - target.hp);
      target.hp += healed;
      target.burn = 0; target.venom = 0; target.marked = 0;
      ring(target.x, target.y, '#7ee2a0');
      floatText(target.x, target.y, '+' + healed + ' HP', '#7ee2a0', true);
      logMsg(state, unit.name + ' mends ' + target.name + ' for ' + healed + ' and cleanses.', 'good');
      sfx.heal();
      await waitSeconds(0.55);
      break;
    }
    case 'lancer': { // Skewer: target + the unit directly behind it
      const dx = Math.sign(target.x - unit.x);
      const dy = Math.sign(target.y - unit.y);
      await strike(state, unit, target, { noCounter: true });
      const behind = unitAt(state, target.x + dx, target.y + dy);
      if (behind && behind.side !== unit.side) {
        floatText(behind.x, behind.y, 'Skewered!', '#c9b8ff');
        await strike(state, unit, behind, { noCounter: true, dmgScale: 0.7 });
      }
      break;
    }
    case 'brute': { // Slam with knockback
      const res = await strike(state, unit, target, { noCounter: true, dmgScale: 1.15 });
      if (res.hit && target.alive) {
        const dx = Math.sign(target.x - unit.x);
        const dy = Math.sign(target.y - unit.y);
        const nx = target.x + dx, ny = target.y + dy;
        if (nx >= 0 && ny >= 0 && nx < 10 && ny < 8
            && TERRAIN[terrainAt(state, nx, ny)].cost < 99 && !unitAt(state, nx, ny)) {
          floatText(target.x, target.y, 'Knocked back!', '#ffb08a');
          await animate(0.25, (k) => {
            target.rx = target.x + dx * k;
            target.ry = target.y + dy * k;
          });
          target.x = nx; target.y = ny; target.rx = nx; target.ry = ny;
          if (terrainAt(state, nx, ny) === 'E') {
            floatText(nx, ny, 'Into the embers -3', '#ff9a4d');
            applyDamage(state, target, 3, unit, true);
          }
        } else {
          floatText(target.x, target.y, 'Slammed into stone -2', '#ffb08a');
          applyDamage(state, target, 2, unit);
        }
        await waitSeconds(0.4);
      }
      break;
    }
    case 'stinger': { // Hamstring
      const res = await strike(state, unit, target, { noCounter: true, dmgScale: 0.8 });
      if (res.hit && target.alive) {
        target.slowed = 2;
        floatText(target.x, target.y, 'Slowed -2 Move', '#c9b8ff');
        logMsg(state, target.name + ' is hamstrung: -2 Move.', 'bad');
      }
      break;
    }
    case 'hexer': { // Venom Hex
      shootProjectile(unit, target, '#9ee26e');
      sfx.poison();
      await waitSeconds(0.36);
      target.venom = 3;
      floatText(target.x, target.y, 'VENOM 3/turn', '#9ee26e', true);
      burst(target.x, target.y, '#9ee26e', 14, 100);
      logMsg(state, target.name + ' is poisoned for 3 rounds. Mend or a shrine cleanses it.', 'bad');
      applyDamage(state, target, 2, unit);
      await waitSeconds(0.5);
      break;
    }
    case 'warlord': { // Cleave
      const foes = livingUnits(state, 'hero')
        .filter((h) => manhattan(h.x, h.y, unit.x, unit.y) === 1);
      sfx.sword();
      addShake(6);
      ring(unit.x, unit.y, '#e0524d');
      for (const foe of foes) {
        floatText(foe.x, foe.y, 'Cleaved -8', '#ff8a7a');
        burst(foe.x, foe.y, '#e0524d', 14, 140);
        applyDamage(state, foe, 8, unit);
      }
      logMsg(state, 'Kargath cleaves ' + foes.map((f) => f.name).join(', ') + '!', 'bad');
      await waitSeconds(0.6);
      break;
    }
    default:
      break;
  }
  state.busy = false;
}

export async function heroAbility(state, target) {
  const unit = activeUnit(state);
  if (!unit || state.busy || unit.cooldown > 0) return;
  state.mode = 'move';
  await performAbility(state, unit, target);
  await finishActivation(state, unit);
}

export async function heroWait(state) {
  const unit = activeUnit(state);
  if (!unit || state.busy) return;
  logMsg(state, unit.name + ' holds position and waits.', 'dim');
  unit.acted = true;
  await finishActivation(state, unit);
}

// --- enemy activation --------------------------------------------------------------
async function runEnemyActivation(state, unit) {
  state.busy = true;
  await waitSeconds(0.42);
  if (!unit.alive || state.screen !== 'battle') { state.busy = false; return advanceTurn(state); }
  const plan = planEnemyTurn(state, unit);
  if (plan.moveTo) {
    await moveAlongPath(state, unit, plan.moveTo.path);
    await waitSeconds(0.18);
  }
  if (plan.action.kind === 'attack' && plan.action.target.alive
      && canAttack(state, unit, plan.action.target)) {
    await performAttack(state, unit, plan.action.target);
  } else if (plan.action.kind === 'ability') {
    const target = plan.action.target;
    const inRange = target && canUseAbilityAt(state, unit, target.x, target.y);
    if (inRange && unit.cooldown <= 0) await performAbility(state, unit, target);
    else if (target && target.alive && canAttack(state, unit, target)) {
      await performAttack(state, unit, target);
    }
  } else {
    logMsg(state, unit.name + ' advances, hunting ' + (unit.intent || 'the banner') + '.', 'dim');
  }
  state.busy = false;
  await finishActivation(state, unit);
}

// --- campaign flow -------------------------------------------------------------------
export function carryHeroes(state) {
  // Between maps: heal 60%, fallen heroes return, +1 ATK (banner raised).
  return state.units.filter((u) => u.side === 'hero').map((u) => ({
    atkBonus: u.atkBonus + 1,
    hp: u.alive
      ? Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.6))
      : Math.round(u.maxHp * 0.65),
  }));
}

export function nextMap(state) {
  const carry = carryHeroes(state);
  startMap(state, state.mapIndex + 1, carry);
  showBanner(MAPS[state.mapIndex].name, 'Banner raised: +1 ATK, heroes mended', 1.8);
  sfx.banner();
}

export function retryMap(state) {
  const carry = state.units.filter((u) => u.side === 'hero')
    .map((u) => ({ atkBonus: u.atkBonus, hp: u.maxHp }));
  startMap(state, state.mapIndex, carry);
}
