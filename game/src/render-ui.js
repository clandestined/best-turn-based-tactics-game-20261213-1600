// render-ui.js — top bar, initiative turn-order strip, side panel with the
// damage preview, action buttons, battle log, and full-screen overlays.

import { VIEW_W, VIEW_H, PANEL_X, PANEL_W, COLORS, TERRAIN, manhattan } from './config.js';
import { MAPS } from './maps.js';
import { classOf, effectiveMove } from './units.js';
import { canAttack, forecast, terrainAt, unitAt, livingUnits, weaponRange, abilityTargets, novaTiles } from './rules.js';
import { activeUnit } from './battle.js';
import { fx } from './effects.js';
import { isMuted } from './audio.js';

export const uiButtons = [];

function panelBox(ctx, x, y, w, h, fill = COLORS.panel) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size = 15, color = COLORS.text, align = 'left', weight = 600, maxW = 0) {
  ctx.save();
  let s = size;
  ctx.font = weight + ' ' + s + 'px Georgia, serif';
  while (maxW && ctx.measureText(str).width > maxW && s > 8.5) {
    s -= 0.5;
    ctx.font = weight + ' ' + s + 'px Georgia, serif';
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w;
}

function wrap(ctx, str, x, y, maxW, size, color, lineH = 19, weight = 600) {
  ctx.save();
  ctx.font = weight + ' ' + size + 'px Georgia, serif';
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.fillText(line, x, cy);
      cy += lineH;
      line = word;
    } else line = test;
  }
  if (line) {
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText(line, x, cy);
    cy += lineH;
  }
  ctx.restore();
  return cy;
}

function button(ctx, id, x, y, w, h, label, enabled = true, accent = false) {
  uiButtons.push({ id, x, y, w, h, enabled });
  ctx.save();
  ctx.fillStyle = !enabled ? '#243129' : accent ? '#8a5a1e' : '#274536';
  ctx.strokeStyle = !enabled ? '#3a4a3f' : accent ? COLORS.gold : '#5a8268';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
  ctx.font = '800 16px Georgia, serif';
  ctx.fillStyle = enabled ? '#fff6dd' : '#7d8a7d';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 6);
  ctx.restore();
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = '#101c16';
  ctx.fillRect(0, 0, VIEW_W, 54);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(0, 54, VIEW_W, 2);
  const titleW = text(ctx, 'ASHEN BANNER', 24, 36, 27, COLORS.goldBright, 'left', 800);
  text(ctx, 'turn-based tactics', 24 + titleW + 16, 36, 15, COLORS.textDim, 'left', 600);
  if (state.screen !== 'title') {
    const map = MAPS[state.mapIndex];
    text(ctx, map.name, 486, 24, 17, COLORS.text, 'left', 800, 360);
    text(ctx, 'Objective: ' + map.objective, 486, 44, 14, COLORS.textDim, 'left', 600, 400);
    const foes = livingUnits(state, 'enemy').length;
    const heroes = livingUnits(state, 'hero').length;
    text(ctx, 'ROUND ' + state.round, 1030, 24, 17, COLORS.goldBright, 'right', 800);
    text(ctx, 'Heroes ' + heroes + '  ·  Foes left ' + foes, 1030, 44, 14, COLORS.textDim, 'right');
  }
  button(ctx, 'mute', 1060, 10, 92, 34, isMuted() ? 'SOUND OFF' : 'SOUND ON', true);
  button(ctx, 'help', 1164, 10, 92, 34, 'HELP (H)', true);
}

function drawTurnOrder(ctx, state) {
  if (state.screen === 'title') return;
  const y = 62;
  text(ctx, 'TURN ORDER', 24, y + 16, 13, COLORS.gold, 'left', 800);
  text(ctx, '(by speed)', 24, y + 33, 11.5, COLORS.textDim);
  const units = state.order
    .map((id) => state.units.find((u) => u.id === id))
    .filter(Boolean);
  const chipW = Math.min(74, (PANEL_X - 140) / Math.max(1, units.length));
  units.forEach((u, i) => {
    const x = 132 + i * chipW;
    const isActive = u.id === state.activeId;
    ctx.save();
    ctx.fillStyle = !u.alive ? '#232323' : isActive ? '#5e451a' : u.side === 'hero' ? '#17394a' : '#4a1e20';
    ctx.strokeStyle = isActive ? COLORS.goldBright : u.side === 'hero' ? COLORS.hero : COLORS.enemy;
    ctx.lineWidth = isActive ? 3 : 1.5;
    if (u.acted && u.alive && !isActive) ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.roundRect(x, y, chipW - 5, 42, 8);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 1;
    text(ctx, u.name.slice(0, 8), x + (chipW - 5) / 2, y + 17, 12.5,
      u.alive ? '#ffffff' : '#777777', 'center', 800, chipW - 9);
    text(ctx, !u.alive ? 'FALLEN' : isActive ? '— NOW —'
      : classOf(u).name.replace('Pyromancer', 'Pyro'),
      x + (chipW - 5) / 2, y + 33, 10.5,
      isActive ? COLORS.goldBright : COLORS.textDim, 'center', 700, chipW - 9);
    ctx.restore();
  });
}

function statLine(ctx, state, unit, x, y) {
  const c = classOf(unit);
  const range = weaponRange(state, unit);
  const stats = [
    ['ATK', c.atk + unit.atkBonus], ['DEF', c.def],
    ['MOVE', effectiveMove(unit)], ['RANGE', range.min === range.max ? range.max : range.min + '-' + range.max],
    ['SPEED', c.speed],
  ];
  stats.forEach(([label, value], i) => {
    const sx = x + i * 86;
    text(ctx, label, sx, y, 11, COLORS.textDim, 'left', 800);
    text(ctx, String(value), sx, y + 22, 20, '#ffffff', 'left', 800);
  });
}

function drawActiveCard(ctx, state) {
  const x = PANEL_X;
  const y = 110;
  panelBox(ctx, x, y, PANEL_W, 118);
  const unit = activeUnit(state);
  if (!unit) {
    text(ctx, 'The field holds its breath...', x + 18, y + 40, 17, COLORS.textDim);
    return;
  }
  const c = classOf(unit);
  const sideLabel = unit.side === 'hero' ? 'YOUR TURN' : 'ENEMY TURN';
  text(ctx, sideLabel, x + 18, y + 24, 13, unit.side === 'hero' ? COLORS.hero : COLORS.enemy, 'left', 800);
  const statuses = [];
  if (unit.burn) statuses.push('Burning ' + unit.burn);
  if (unit.venom) statuses.push('Venom ' + unit.venom);
  if (unit.marked) statuses.push('Marked');
  if (unit.slowed) statuses.push('Slowed');
  if (unit.shield) statuses.push('Shield ' + unit.shield);
  text(ctx, statuses.length ? statuses.join(' · ') : 'No status effects',
    x + PANEL_W - 18, y + 24, 12.5, statuses.length ? '#ffb08a' : COLORS.textDim,
    'right', 700, PANEL_W - 150);
  text(ctx, unit.name + ' · ' + c.name, x + 18, y + 52, 24, '#ffffff', 'left', 800, 268);
  text(ctx, c.weapon, x + PANEL_W - 18, y + 52, 14, COLORS.textDim, 'right', 600, 150);
  // HP bar with numbers.
  const barW = PANEL_W - 36;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x + 18, y + 60, barW, 14);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#5ec95e' : frac > 0.25 ? '#e8b44a' : '#e0524d';
  ctx.fillRect(x + 18, y + 60, barW * frac, 14);
  if (unit.shield) {
    ctx.fillStyle = '#8ad8ff';
    ctx.fillRect(x + 18 + barW * frac, y + 60, Math.min(barW * (1 - frac), unit.shield * 6), 14);
  }
  ctx.save();
  ctx.font = '800 12.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(10,16,13,0.9)';
  const hpLabel = 'HP ' + unit.hp + '/' + unit.maxHp + (unit.shield ? '  +Shield ' + unit.shield : '');
  ctx.strokeText(hpLabel, x + 18 + barW / 2, y + 71);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(hpLabel, x + 18 + barW / 2, y + 71);
  ctx.restore();
  statLine(ctx, state, unit, x + 18, y + 88);
}

function previewBox(ctx, state) {
  const x = PANEL_X;
  const y = 238;
  const h = 168;
  panelBox(ctx, x, y, PANEL_W, h, '#1a2a21');
  const unit = activeUnit(state);
  const hoverUnit = state.hover.x >= 0 ? unitAt(state, state.hover.x, state.hover.y) : null;
  const inner = x + 18;
  const maxW = PANEL_W - 36;

  if (!unit || state.screen !== 'battle') {
    text(ctx, 'Damage preview appears here.', inner, y + 34, 16, COLORS.textDim);
    return;
  }

  // Ability targeting preview.
  if (state.mode === 'ability' && unit.side === 'hero') {
    const ab = classOf(unit).ability;
    text(ctx, 'ABILITY · ' + ab.name.toUpperCase(), inner, y + 28, 14, '#ffb060', 'left', 800);
    let cy = wrap(ctx, ab.blurb, inner, y + 52, maxW, 15, COLORS.text, 20);
    if (unit.classId === 'pyromancer' && state.hover.x >= 0
        && abilityTargets(state, unit).some((t) => t.x === state.hover.x && t.y === state.hover.y)) {
      const caught = novaTiles(state, state.hover.x, state.hover.y)
        .map((t) => unitAt(state, t.x, t.y)).filter(Boolean);
      cy = wrap(ctx, 'Blast catches: ' + (caught.length
        ? caught.map((u) => u.name + ' (' + u.hp + ' HP)').join(', ') : 'nobody yet')
        + ' — 7 DMG + Burning. Click to detonate.', inner, cy + 4, maxW, 15,
        caught.some((u) => u.side === 'hero') ? COLORS.bad : COLORS.good, 20, 700);
    } else if (hoverUnit && abilityTargets(state, unit).some((t) => t.unit === hoverUnit)) {
      cy = wrap(ctx, 'Target: ' + hoverUnit.name + ' (' + hoverUnit.hp + '/' + hoverUnit.maxHp +
        ' HP). Click to use ' + ab.name + '.', inner, cy + 4, maxW, 15, COLORS.good, 20, 700);
    } else {
      wrap(ctx, 'Click a highlighted target. Esc / right-click cancels.', inner, cy + 4, maxW, 14, COLORS.textDim, 19);
    }
    return;
  }

  // Attack damage preview — the heart of the panel.
  if (unit.side === 'hero' && hoverUnit && hoverUnit.side === 'enemy') {
    if (canAttack(state, unit, hoverUnit)) {
      const f = forecast(state, unit, hoverUnit);
      text(ctx, 'DAMAGE PREVIEW', inner, y + 24, 14, COLORS.gold, 'left', 800);
      text(ctx, unit.name + '  →  ' + hoverUnit.name + ' (' + classOf(hoverUnit).name + ')',
        inner, y + 48, 19, '#ffffff', 'left', 800, maxW);
      text(ctx, 'Hit ' + Math.round(f.hit) + '%', inner, y + 76, 24,
        f.hit >= 75 ? COLORS.good : f.hit >= 55 ? COLORS.goldBright : COLORS.bad, 'left', 800);
      text(ctx, 'DMG ' + f.dmgMin + '-' + f.dmgMax, inner + 130, y + 76, 24, '#ffffff', 'left', 800);
      text(ctx, 'Crit ' + f.crit + '%', inner + 268, y + 76, 17, COLORS.textDim, 'left', 700);
      text(ctx, 'Foe HP ' + hoverUnit.hp + '/' + hoverUnit.maxHp +
        (hoverUnit.shield ? ' +Shield ' + hoverUnit.shield : '') +
        (f.lethal ? '   LETHAL' : ''), inner, y + 98, 15,
        f.lethal ? COLORS.goldBright : COLORS.text, 'left', 800);
      let cy = y + 116;
      if (f.notes.length) cy = wrap(ctx, f.notes.join(' · '), inner, cy, maxW, 13.5, COLORS.textDim, 16);
      if (f.counter) {
        wrap(ctx, 'Counter: ' + hoverUnit.name + ' strikes back ' +
          Math.round(f.counter.hit) + '% for ~' + f.counter.dmg + ' DMG. Click to strike.',
          inner, cy, maxW, 13.5, '#ffb08a', 16, 700);
      } else {
        wrap(ctx, 'No counterattack from this range. Click to strike.', inner, cy, maxW, 13.5, COLORS.good, 16, 700);
      }
      return;
    }
    const c = classOf(unit);
    const d = manhattan(unit.x, unit.y, hoverUnit.x, hoverUnit.y);
    text(ctx, hoverUnit.name + ' · ' + classOf(hoverUnit).name, inner, y + 30, 19, '#ffc9c2', 'left', 800);
    wrap(ctx, 'HP ' + hoverUnit.hp + '/' + hoverUnit.maxHp + ' · ATK ' + classOf(hoverUnit).atk +
      ' · DEF ' + classOf(hoverUnit).def + ' · Move ' + classOf(hoverUnit).move +
      ' · Range ' + classOf(hoverUnit).rangeMin + '-' + classOf(hoverUnit).rangeMax +
      '. Hunts ' + (hoverUnit.intent || '—') + '.', inner, y + 56, maxW, 15, COLORS.text, 20);
    wrap(ctx, d < c.rangeMin
      ? 'Too close: ' + c.weapon + ' needs range ' + c.rangeMin + '-' + weaponRange(state, unit).max + '. Step back or use an ability.'
      : 'Out of range (' + d + ' tiles; your range is ' + c.rangeMin + '-' + weaponRange(state, unit).max +
        '). Move into the cyan tiles first — red diamonds mark weapon range.',
      inner, y + 100, maxW, 14.5, COLORS.goldBright, 19, 700);
    return;
  }

  // Hovered ally / terrain / plain instructions.
  if (hoverUnit) {
    const c = classOf(hoverUnit);
    text(ctx, hoverUnit.name + ' · ' + c.name + ' (' + c.role + ')', inner, y + 30, 18,
      hoverUnit.side === 'hero' ? '#c9f2fa' : '#ffc9c2', 'left', 800);
    wrap(ctx, 'HP ' + hoverUnit.hp + '/' + hoverUnit.maxHp + ' · ATK ' + (c.atk + hoverUnit.atkBonus) +
      ' · DEF ' + c.def + ' · Move ' + effectiveMove(hoverUnit) +
      ' · Range ' + c.rangeMin + '-' + c.rangeMax + ' · Speed ' + c.speed +
      '. Ability: ' + c.ability.name + (hoverUnit.cooldown ? ' (ready in ' + hoverUnit.cooldown + ')' : ' (ready)') + '.',
      inner, y + 56, maxW, 15, COLORS.text, 20);
    wrap(ctx, c.ability.blurb, inner, y + 102, maxW, 14, COLORS.textDim, 19);
    return;
  }
  if (state.hover.x >= 0) {
    const t = TERRAIN[terrainAt(state, state.hover.x, state.hover.y)];
    text(ctx, t.name.toUpperCase(), inner, y + 30, 15, COLORS.gold, 'left', 800);
    wrap(ctx, t.blurb, inner, y + 54, maxW, 15, COLORS.text, 20);
  }
  if (unit.side === 'hero') {
    const ab = classOf(unit).ability;
    wrap(ctx, unit.moved
      ? 'Moved. Now click a bracketed foe to attack, press A for ' + ab.name + ', or W to Wait.'
      : 'Cyan tiles: where ' + unit.name + ' can move. Red diamonds: weapon range. ' +
        'Hover a foe for the damage preview, then click to strike. A = ' + ab.name + ', W = Wait.',
      inner, y + 104, maxW, 14.5, COLORS.text, 19, 700);
  } else {
    wrap(ctx, unit.name + ' is acting. Enemy chips show who each foe hunts — ' +
      'shield or reposition that hero next round.', inner, y + 104, maxW, 14.5, COLORS.text, 19, 700);
  }
}

function drawActionsAndLegend(ctx, state) {
  const x = PANEL_X;
  const unit = activeUnit(state);
  const heroTurn = state.screen === 'battle' && unit && unit.side === 'hero' && !state.busy;
  const ab = unit ? classOf(unit).ability : null;
  const abReady = heroTurn && unit.cooldown <= 0;
  button(ctx, 'ability', x, 416, 218, 46,
    ab ? (unit.cooldown > 0 ? ab.name + ' (' + unit.cooldown + ')' : 'A · ' + ab.name) : 'Ability',
    !!abReady, state.mode === 'ability');
  button(ctx, 'wait', x + 230, 416, 228, 46, 'W · Wait / End Turn', !!heroTurn);

  panelBox(ctx, x, 472, PANEL_W, 74, '#14211a');
  const lx = x + 16;
  ctx.save();
  ctx.fillStyle = COLORS.moveFill;
  ctx.strokeStyle = COLORS.moveEdge;
  ctx.fillRect(lx, 486, 22, 16);
  ctx.strokeRect(lx, 486, 22, 16);
  ctx.fillStyle = '#ff6a5e';
  ctx.save(); ctx.translate(lx + 124, 494); ctx.rotate(Math.PI / 4); ctx.fillRect(-5, -5, 10, 10); ctx.restore();
  ctx.fillStyle = COLORS.abilityFill;
  ctx.strokeStyle = '#ffb060';
  ctx.fillRect(lx + 264, 486, 22, 16);
  ctx.strokeRect(lx + 264, 486, 22, 16);
  ctx.restore();
  text(ctx, '= move', lx + 28, 499, 13.5, COLORS.text, 'left', 600, 84);
  text(ctx, '= weapon range', lx + 136, 499, 13.5, COLORS.text, 'left', 600, 122);
  text(ctx, '= ability target', lx + 292, 499, 13.5, COLORS.text, 'left', 600, 128);
  wrap(ctx, 'Flanking (ally beside the foe): +12% hit, +2 DMG. Cover and high ground change every shot — check the preview.',
    lx, 522, PANEL_W - 32, 13, COLORS.textDim, 17);
}

function drawLog(ctx, state) {
  const x = PANEL_X;
  const y = 556;
  panelBox(ctx, x, y, PANEL_W, 154, '#101a14');
  text(ctx, 'BATTLE LOG', x + 16, y + 24, 12.5, COLORS.gold, 'left', 800);
  const colors = { gold: COLORS.goldBright, good: COLORS.good, bad: COLORS.bad, hero: '#9adfee', dim: COLORS.textDim };
  const lines = state.log.slice(-5);
  let cy = y + 46;
  for (const entry of lines) {
    if (cy > y + 130) break;
    cy = wrap(ctx, entry.text, x + 16, cy, PANEL_W - 32, 13.5, colors[entry.kind] || COLORS.text, 17);
  }
}

function drawBanner(ctx) {
  if (!fx.banner) return;
  const b = fx.banner;
  const fade = Math.min(1, b.t / 0.25, (b.dur - b.t) / 0.35);
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  ctx.fillStyle = 'rgba(10,16,13,0.78)';
  ctx.fillRect(0, 300, 774, 96);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(0, 300, 774, 2);
  ctx.fillRect(0, 394, 774, 2);
  text(ctx, b.text, 387, 345, 38, COLORS.goldBright, 'center', 800);
  if (b.sub) text(ctx, b.sub, 387, 374, 17, COLORS.text, 'center');
  ctx.restore();
}

function overlayCard(ctx, w, h, dim = 0.72, centerX = VIEW_W / 2, centerY = VIEW_H / 2) {
  ctx.fillStyle = 'rgba(6,10,8,' + dim + ')';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = centerX - w / 2;
  const y = centerY - h / 2;
  panelBox(ctx, x, y, w, h, '#18261e');
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.stroke();
  return { x, y };
}

function drawTitle(ctx, state) {
  const { x, y } = overlayCard(ctx, 760, 560);
  text(ctx, 'ASHEN BANNER', x + 380, y + 78, 58, COLORS.goldBright, 'center', 800);
  text(ctx, 'Five heroes. Three maps. One banner that must not fall.', x + 380, y + 112, 18, COLORS.text, 'center');
  const lines = [
    'Turn order runs by SPEED — heroes and foes interleave, shown up top.',
    'On a hero turn: move on cyan tiles, then attack or use an ability.',
    'Hover any foe for an honest damage preview: hit %, damage, counter.',
    'Terrain is a weapon: thornwood and ruins give cover, high ground',
    'extends range, ember cracks burn, the wayshrine mends. Flank for',
    '+12% hit. Mark, burn, shield and mend — abilities combo.',
    'Enemy chips show who each foe hunts. Protect that hero.',
    'Clear Ember Ford, the Thornwood Ambush and the Ashen Keep.',
  ];
  lines.forEach((line, i) => text(ctx, line, x + 380, y + 156 + i * 27, 17, COLORS.text, 'center'));
  text(ctx, 'Mouse or arrow keys + Enter · A ability · W wait · M mute', x + 380, y + 396, 15, COLORS.textDim, 'center');
  button(ctx, 'start', x + 230, y + 424, 300, 58, 'RAISE THE BANNER', true, true);
  text(ctx, 'A complete tactics campaign in your browser — no downloads, works offline.',
    x + 380, y + 522, 13.5, COLORS.textDim, 'center');
}

function drawEndCard(ctx, state) {
  const s = state.stats;
  const isVictory = state.screen === 'victory';
  const isClear = state.screen === 'mapclear';
  // Compact card parked over the side panel, light dim: the heroes who
  // earned this stay visible on the board beside it.
  const { x, y } = overlayCard(ctx, 520, 430, 0.32, 982, 338);
  text(ctx, isVictory ? 'THE BANNER STANDS' : isClear ? 'MAP CLEARED' : 'THE BANNER FALLS',
    x + 260, y + 64, 38, isVictory || isClear ? COLORS.goldBright : COLORS.bad, 'center', 800, 480);
  text(ctx, isVictory
    ? 'Warlord Kargath is dead and the ford runs clear again.'
    : isClear
      ? MAPS[state.mapIndex].name + ' is yours. Heroes mend 60%, the fallen return, +1 ATK.'
      : 'The Ashen Host holds ' + MAPS[state.mapIndex].name + '. Regroup and try again.',
    x + 260, y + 96, 15.5, COLORS.text, 'center', 600, 472);
  const rows = [
    ['Maps cleared', s.mapsCleared + ' / ' + MAPS.length],
    ['Foes felled', String(s.felled)],
    ['Damage dealt', String(s.dealt)],
    ['Damage taken', String(s.taken)],
    ['Rounds fought', String(s.rounds)],
    ['Heroes standing', livingUnits(state, 'hero').length + ' / 5'],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, x + 96, y + 140 + i * 32, 17, COLORS.textDim);
    text(ctx, value, x + 424, y + 140 + i * 32, 19, '#ffffff', 'right', 800);
  });
  if (isClear) button(ctx, 'next', x + 110, y + 348, 300, 54, 'NEXT MAP →', true, true);
  else if (isVictory) button(ctx, 'restart', x + 110, y + 348, 300, 54, 'PLAY AGAIN', true, true);
  else {
    button(ctx, 'retry', x + 36, y + 348, 216, 54, 'RETRY MAP', true, true);
    button(ctx, 'restart', x + 268, y + 348, 216, 54, 'NEW CAMPAIGN', true);
  }
}

function drawHelp(ctx) {
  const { x, y } = overlayCard(ctx, 820, 590);
  text(ctx, 'HOW TO PLAY', x + 410, y + 56, 36, COLORS.goldBright, 'center', 800);
  const lines = [
    'GOAL — Defeat every foe on each of the 3 maps. If all 5 heroes fall, the map is lost.',
    'TURN ORDER — Initiative by SPEED, interleaved. The strip up top shows who acts next;',
    'the gold chevron marks the active unit. Each activation: move, then one action.',
    'MOVE — Cyan tiles (terrain costs: forest/ruins/high ground cost 2, river and walls block).',
    'ATTACK — Red diamonds = weapon range; bracketed foes can be struck now. Hover for the',
    'preview: hit %, damage range, crit, cover/flank/high-ground notes, and the counterattack.',
    'ABILITIES (A) — Bulwark shields allies · Marking Shot makes a foe take +4 from every hit ·',
    'Cinder Nova blasts a + and burns (friendly fire!) · Mend heals and cleanses · Skewer',
    'pierces into the unit behind. Cooldowns tick down each round.',
    'TERRAIN — Thornwood/ruins: cover. High ground: +1 range, +10% hit, +2 DMG for shooters.',
    'Ember cracks: 3 damage if you end there (brutes knock you in). Wayshrine: heroes heal 5.',
    'STATUSES — Burning/Venom tick at the start of that unit turn. Marked and Slowed fade.',
    'INTENT — The red chip over each foe names the hero it hunts. Shield or move them.',
    'KEYS — Arrows move the cursor, Enter confirms, A ability, W wait, Esc cancels, M mute.',
  ];
  lines.forEach((line, i) => text(ctx, line, x + 48, y + 102 + i * 29, 16.5, COLORS.text));
  button(ctx, 'close-help', x + 310, y + 512, 200, 50, 'CLOSE', true, true);
}

export function drawUI(ctx, state) {
  uiButtons.length = 0;
  drawTopBar(ctx, state);
  drawTurnOrder(ctx, state);
  if (state.screen !== 'title') {
    drawActiveCard(ctx, state);
    previewBox(ctx, state);
    drawActionsAndLegend(ctx, state);
    drawLog(ctx, state);
  }
  drawBanner(ctx);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (['mapclear', 'victory', 'defeat'].includes(state.screen)) drawEndCard(ctx, state);
  if (state.helpOpen) drawHelp(ctx);
}
