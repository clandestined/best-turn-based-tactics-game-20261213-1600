// main.js — boot, render loop, and mouse/keyboard input for Ashen Banner.

import { VIEW_W, VIEW_H, BOARD_X, BOARD_Y, TILE, COLS, ROWS } from './config.js';
import {
  newCampaign, startMap, nextMap, retryMap, activeUnit,
  heroMoveTo, heroAttack, heroAbility, heroWait, updateAnimations,
} from './battle.js';
import { abilityTargets, canAttack, unitAt } from './rules.js';
import { classOf } from './units.js';
import { drawBoard } from './render-board.js';
import { drawUnits } from './render-units.js';
import { drawUI, uiButtons } from './render-ui.js';
import { fx, updateFx, drawFx } from './effects.js';
import { sfx, toggleMute } from './audio.js';
import { stageShot, stageBackdrop } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const state = newCampaign(seedParam ? Number(seedParam) : undefined);
const shot = params.get('shot');
if (shot && stageShot(state, shot)) {
  // Deterministic screenshot scene; no AI runs behind it.
} else {
  stageBackdrop(state);
}
// Exposed for automated play-testing; harmless in normal play.
window.__ashen = { state };

let viewScale = 1;
let viewOX = 0;
let viewOY = 0;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  viewScale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  viewOX = (canvas.width - VIEW_W * viewScale) / 2;
  viewOY = (canvas.height - VIEW_H * viewScale) / 2;
}
window.addEventListener('resize', resize);
resize();

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  const dpr = canvas.width / rect.width;
  const px = (event.clientX - rect.left) * dpr;
  const py = (event.clientY - rect.top) * dpr;
  return { x: (px - viewOX) / viewScale, y: (py - viewOY) / viewScale };
}

function tileAtPoint(p) {
  const x = Math.floor((p.x - BOARD_X) / TILE);
  const y = Math.floor((p.y - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

function startCampaign() {
  const fresh = newCampaign(state.seed ?? undefined);
  Object.assign(state, fresh);
  startMap(state, 0, null);
  sfx.banner();
}

function pressAbility() {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'hero' || state.busy || state.screen !== 'battle') return;
  if (unit.cooldown > 0) return;
  const ab = classOf(unit).ability;
  if (ab.kind === 'self') {
    heroAbility(state, unit);
    return;
  }
  state.mode = state.mode === 'ability' ? 'move' : 'ability';
  sfx.select();
}

function handleButton(id) {
  sfx.click();
  switch (id) {
    case 'start': startCampaign(); break;
    case 'next': nextMap(state); break;
    case 'retry': retryMap(state); break;
    case 'restart': startCampaign(); break;
    case 'ability': pressAbility(); break;
    case 'wait': heroWait(state); break;
    case 'help': state.helpOpen = true; break;
    case 'close-help': state.helpOpen = false; break;
    case 'mute': toggleMute(); break;
    default: break;
  }
}

function handleTile(tile) {
  if (!tile || state.screen !== 'battle' || state.busy || state.helpOpen) return;
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'hero') return;
  state.cursor = { ...tile };

  if (state.mode === 'ability') {
    const target = abilityTargets(state, unit)
      .find((t) => t.x === tile.x && t.y === tile.y);
    if (target) {
      const ab = classOf(unit).ability;
      heroAbility(state, ab.kind === 'tile' ? { x: tile.x, y: tile.y } : target.unit);
    } else {
      state.mode = 'move';
    }
    return;
  }

  const clicked = unitAt(state, tile.x, tile.y);
  if (clicked && clicked.side === 'enemy' && canAttack(state, unit, clicked)) {
    heroAttack(state, clicked);
    return;
  }
  if (!unit.moved && state.moveTiles.has(tile.x + ',' + tile.y)) {
    heroMoveTo(state, tile);
    return;
  }
  if (clicked) state.inspectId = clicked.id;
}

canvas.addEventListener('mousemove', (event) => {
  const tile = tileAtPoint(toGameCoords(event));
  state.hover = tile || { x: -1, y: -1 };
  if (tile) state.cursor = { ...tile };
});

canvas.addEventListener('click', (event) => {
  const p = toGameCoords(event);
  const btn = [...uiButtons].reverse()
    .find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) {
    if (btn.enabled) handleButton(btn.id);
    return;
  }
  handleTile(tileAtPoint(p));
});

canvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  state.mode = 'move';
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { toggleMute(); return; }
  if (key === 'h' || key === '?') { state.helpOpen = !state.helpOpen; return; }
  if (key === 'escape') { state.mode = 'move'; state.helpOpen = false; return; }
  if (state.screen === 'title' && (key === 'enter' || key === ' ')) { startCampaign(); return; }
  if (state.screen !== 'battle' || state.helpOpen) return;
  const moves = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0],
    w: null, a: null };
  if (key === 'a') { pressAbility(); return; }
  if (key === 'w' || key === ' ') { event.preventDefault(); heroWait(state); return; }
  if (moves[key]) {
    event.preventDefault();
    const [dx, dy] = moves[key];
    state.cursor = {
      x: Math.max(0, Math.min(COLS - 1, state.cursor.x + dx)),
      y: Math.max(0, Math.min(ROWS - 1, state.cursor.y + dy)),
    };
    state.hover = { ...state.cursor };
    return;
  }
  if (key === 'enter') handleTile({ ...state.cursor });
});

let lastTime = performance.now();
let lastStatus = '';

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  updateFx(dt);
  updateAnimations(dt);
  for (const u of state.units) u.flash = Math.max(0, (u.flash || 0) - dt);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1210';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const shakeX = fx.shake ? (Math.random() - 0.5) * fx.shake : 0;
  const shakeY = fx.shake ? (Math.random() - 0.5) * fx.shake : 0;
  ctx.setTransform(viewScale, 0, 0, viewScale,
    viewOX + shakeX * viewScale, viewOY + shakeY * viewScale);

  // Backdrop gradient behind board and panel.
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#16241c');
  grad.addColorStop(1, '#0d1712');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  drawBoard(ctx, state);
  drawUnits(ctx, state);
  drawFx(ctx);
  drawUI(ctx, state);

  if (state.lastEvent && state.lastEvent !== lastStatus) {
    lastStatus = state.lastEvent;
    statusEl.textContent = state.lastEvent;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
