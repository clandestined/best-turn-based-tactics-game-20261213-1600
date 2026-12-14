// render-board.js — terrain tiles, grid, and the move/attack/ability overlays.

import { BOARD_X, BOARD_Y, TILE, COLS, ROWS, COLORS } from './config.js';
import { terrainAt, unitAt, canAttack, abilityTargets, novaTiles } from './rules.js';
import { activeUnit } from './battle.js';
import { fx } from './effects.js';

function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}

const TILE_BASE = {
  '.': ['#33513c', '#2d4a36'],
  F: ['#274434', '#223d2e'],
  H: ['#5a5a3d', '#525236'],
  R: ['#4a4f4a', '#434843'],
  '~': ['#1d4e63', '#1a4659'],
  B: ['#6e5233', '#654b2e'],
  E: ['#3d2c28', '#372824'],
  S: ['#3c5244', '#364c3f'],
  '#': ['#3a3f47', '#343942'],
};

function drawPine(ctx, px, py, s, tone) {
  ctx.fillStyle = '#4a3626';
  ctx.fillRect(px - 2 * s, py + 8 * s, 4 * s, 8 * s);
  ctx.fillStyle = tone;
  for (let i = 0; i < 3; i++) {
    const w = (15 - i * 3.6) * s;
    const y = py + 10 * s - i * 10 * s;
    ctx.beginPath();
    ctx.moveTo(px - w, y);
    ctx.lineTo(px + w, y);
    ctx.lineTo(px, y - 15 * s);
    ctx.closePath();
    ctx.fill();
  }
}

function drawTerrainArt(ctx, t, x, y, px, py) {
  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  if (t === '.' || t === 'S') {
    ctx.strokeStyle = 'rgba(140,200,130,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const gx = px + 12 + hash(x, y, i) * 56;
      const gy = py + 16 + hash(y, x, i + 9) * 50;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 3, gy - 8);
      ctx.moveTo(gx + 4, gy);
      ctx.lineTo(gx + 6, gy - 9);
      ctx.stroke();
    }
  }
  if (t === 'F') {
    drawPine(ctx, px + 24, py + 30, 1.05, '#1d4a33');
    drawPine(ctx, px + 54, py + 24, 0.9, '#256040');
    drawPine(ctx, px + 40, py + 52, 1.15, '#1a4230');
    ctx.fillStyle = 'rgba(255,217,122,0.85)';
    ctx.font = '700 11px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText('COVER', px + TILE - 5, py + TILE - 6);
  }
  if (t === 'H') {
    ctx.fillStyle = '#6b6b48';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 14, 34, 20, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242,227,194,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 12, 24, 13, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, cy + 8, 14, 7, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.fillStyle = '#ffd97a';
    ctx.font = '700 11px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText('HIGH +RNG', px + TILE - 5, py + TILE - 6);
  }
  if (t === 'R') {
    ctx.fillStyle = '#8b9189';
    ctx.fillRect(px + 14, py + 22, 11, 38);
    ctx.fillRect(px + 11, py + 17, 17, 7);
    ctx.fillStyle = '#767d75';
    ctx.fillRect(px + 50, py + 34, 11, 26);
    ctx.fillRect(px + 47, py + 29, 17, 7);
    ctx.fillStyle = '#9aa198';
    ctx.beginPath();
    ctx.moveTo(px + 30, py + 64); ctx.lineTo(px + 46, py + 52); ctx.lineTo(px + 58, py + 64);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,217,122,0.9)';
    ctx.font = '700 11px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText('COVER', px + TILE - 5, py + TILE - 6);
  }
  if (t === '~') {
    ctx.strokeStyle = 'rgba(150,220,240,0.65)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const wy = py + 20 + i * 20;
      const off = Math.sin(fx.time * 1.6 + x + i * 2) * 5;
      ctx.beginPath();
      ctx.moveTo(px + 8 + off, wy);
      ctx.quadraticCurveTo(px + 26 + off, wy - 6, px + 42 + off, wy);
      ctx.quadraticCurveTo(px + 58 + off, wy + 6, px + 72 + off, wy);
      ctx.stroke();
    }
  }
  if (t === 'B') {
    ctx.fillStyle = '#7d5f3a';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 4, py + 6 + i * 15, TILE - 8, 11);
    ctx.fillStyle = 'rgba(40,26,14,0.7)';
    ctx.fillRect(px + 10, py + 2, 5, TILE - 4);
    ctx.fillRect(px + TILE - 15, py + 2, 5, TILE - 4);
  }
  if (t === 'E') {
    const glow = 0.65 + Math.sin(fx.time * 3 + x * 2 + y) * 0.3;
    ctx.strokeStyle = 'rgba(255,' + Math.round(110 + glow * 60) + ',50,' + glow + ')';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#ff7a3c';
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 58);
    ctx.lineTo(px + 30, py + 40);
    ctx.lineTo(px + 26, py + 24);
    ctx.moveTo(px + 30, py + 40);
    ctx.lineTo(px + 52, py + 34);
    ctx.lineTo(px + 68, py + 46);
    ctx.moveTo(px + 44, py + 66);
    ctx.lineTo(px + 52, py + 34);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffb08a';
    ctx.font = '700 11px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText('BURNS 3', px + TILE - 5, py + TILE - 6);
  }
  if (t === 'S') {
    ctx.fillStyle = '#a8b8a4';
    ctx.fillRect(px + 32, py + 20, 16, 34);
    ctx.fillRect(px + 27, py + 14, 26, 8);
    ctx.fillStyle = '#7ee2a0';
    ctx.shadowColor = '#7ee2a0';
    ctx.shadowBlur = 10 + Math.sin(fx.time * 2.4) * 4;
    ctx.beginPath();
    ctx.arc(cx, py + 36, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#b8f2c8';
    ctx.font = '700 11px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText('HERO +5', px + TILE - 5, py + TILE - 6);
  }
  if (t === '#') {
    ctx.fillStyle = '#4b515b';
    ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.strokeStyle = 'rgba(16,20,26,0.75)';
    ctx.lineWidth = 2;
    for (let r = 0; r < 4; r++) {
      const yy = py + 8 + r * 18;
      ctx.beginPath(); ctx.moveTo(px + 4, yy + 14); ctx.lineTo(px + TILE - 4, yy + 14); ctx.stroke();
      const off = r % 2 ? 20 : 42;
      ctx.beginPath(); ctx.moveTo(px + off, yy); ctx.lineTo(px + off, yy + 14); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(200,212,224,0.25)';
    ctx.fillRect(px + 3, py + 3, TILE - 6, 5);
  }
}

export function drawBoard(ctx, state) {
  // Board frame with a soft drop shadow.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#141f1a';
  ctx.fillRect(BOARD_X - 6, BOARD_Y - 6, COLS * TILE + 12, ROWS * TILE + 12);
  ctx.restore();

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const px = BOARD_X + x * TILE;
      const py = BOARD_Y + y * TILE;
      const t = terrainAt(state, x, y);
      ctx.fillStyle = TILE_BASE[t][(x + y) % 2];
      ctx.fillRect(px, py, TILE, TILE);
      drawTerrainArt(ctx, t, x, y, px, py);
      ctx.strokeStyle = 'rgba(10,18,14,0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }

  const unit = activeUnit(state);
  const heroTurn = state.screen === 'battle' && unit && unit.side === 'hero' && !state.busy;

  if (heroTurn && state.mode === 'move' && !unit.moved) {
    // Move range: cyan wash that never hides the terrain beneath.
    for (const node of state.moveTiles.values()) {
      if (node.cost === 0) continue;
      const px = BOARD_X + node.x * TILE;
      const py = BOARD_Y + node.y * TILE;
      ctx.fillStyle = COLORS.moveFill;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = COLORS.moveEdge;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
      ctx.fillStyle = 'rgba(220,250,255,0.95)';
      ctx.beginPath();
      ctx.arc(px + TILE / 2, py + TILE / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Path preview to the hovered destination.
    const hoverNode = state.moveTiles.get(state.hover.x + ',' + state.hover.y);
    if (hoverNode && hoverNode.cost > 0) {
      ctx.fillStyle = '#ffffff';
      for (const step of hoverNode.path.slice(1)) {
        ctx.beginPath();
        ctx.arc(BOARD_X + step.x * TILE + TILE / 2, BOARD_Y + step.y * TILE + TILE / 2, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  if (heroTurn && state.mode === 'move') {
    // Attack range markers, shown before AND after moving (from the unit's
    // current tile): red diamonds on empty tiles in weapon range, corner
    // brackets only on actual foes that can be struck right now. Allies in
    // range get no marker at all.
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const occupant = unitAt(state, x, y);
        if (occupant && occupant.side !== 'enemy') continue;
        const probe = occupant || { x, y, side: 'enemy', alive: true };
        if (!canAttack(state, unit, probe)) continue;
        const px = BOARD_X + x * TILE;
        const py = BOARD_Y + y * TILE;
        if (occupant) {
          ctx.strokeStyle = '#ff6a5e';
          ctx.lineWidth = 4;
          const L = 18;
          for (const [cx, cy, sx, sy] of [[px + 3, py + 3, 1, 1], [px + TILE - 3, py + 3, -1, 1],
            [px + 3, py + TILE - 3, 1, -1], [px + TILE - 3, py + TILE - 3, -1, -1]]) {
            ctx.beginPath();
            ctx.moveTo(cx + sx * L, cy);
            ctx.lineTo(cx, cy);
            ctx.lineTo(cx, cy + sy * L);
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = 'rgba(255,106,94,0.75)';
          ctx.save();
          ctx.translate(px + TILE - 12, py + 12);
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-4, -4, 8, 8);
          ctx.restore();
        }
      }
    }
  }

  if (heroTurn && state.mode === 'ability') {
    for (const target of abilityTargets(state, unit)) {
      const px = BOARD_X + target.x * TILE;
      const py = BOARD_Y + target.y * TILE;
      ctx.fillStyle = COLORS.abilityFill;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#ffb060';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
    // Cinder Nova blast preview follows the hovered tile.
    if (unit.classId === 'pyromancer' && state.hover.x >= 0) {
      const targets = abilityTargets(state, unit);
      if (targets.some((t) => t.x === state.hover.x && t.y === state.hover.y)) {
        for (const t of novaTiles(state, state.hover.x, state.hover.y)) {
          const px = BOARD_X + t.x * TILE;
          const py = BOARD_Y + t.y * TILE;
          ctx.fillStyle = 'rgba(255,90,40,0.5)';
          ctx.fillRect(px + 5, py + 5, TILE - 10, TILE - 10);
          ctx.strokeStyle = '#ffcf7a';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 5.5, py + 5.5, TILE - 11, TILE - 11);
        }
      }
    }
  }

  // Hover + keyboard cursor outlines.
  if (state.hover.x >= 0 && state.screen === 'battle') {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(BOARD_X + state.hover.x * TILE + 2, BOARD_Y + state.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (state.screen === 'battle') {
    ctx.strokeStyle = 'rgba(255,217,122,0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(BOARD_X + state.cursor.x * TILE + 6, BOARD_Y + state.cursor.y * TILE + 6, TILE - 12, TILE - 12);
    ctx.setLineDash([]);
  }
}
