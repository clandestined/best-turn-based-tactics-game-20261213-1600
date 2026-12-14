// config.js — board geometry, palette and shared constants for Ashen Banner.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const COLS = 10;
export const ROWS = 8;
export const TILE = 75;
export const BOARD_X = 24;
export const BOARD_Y = 110;
export const PANEL_X = 798;
export const PANEL_W = 458;

export const COLORS = {
  ink: '#101a17',
  parchment: '#f2e3c2',
  parchmentDim: '#c9b489',
  panel: '#17251f',
  panelEdge: '#3d5a4a',
  gold: '#e8b44a',
  goldBright: '#ffd97a',
  hero: '#39c2d7',
  heroDark: '#16697a',
  enemy: '#e0524d',
  enemyDark: '#7e2a2e',
  moveFill: 'rgba(64, 190, 220, 0.20)',
  moveEdge: 'rgba(150, 235, 255, 0.9)',
  attackFill: 'rgba(224, 82, 77, 0.30)',
  abilityFill: 'rgba(255, 150, 60, 0.15)',
  healFill: 'rgba(110, 220, 140, 0.34)',
  text: '#f4ecd8',
  textDim: '#b9c4b2',
  good: '#7ee2a0',
  bad: '#ff8a7a',
};

export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, evade: 0, blurb: 'Open ground.' },
  F: { name: 'Thornwood', cost: 2, def: 1, evade: 20, blurb: 'Cover: +1 DEF, attackers -20% hit. Costs 2 to enter.' },
  H: { name: 'High Ground', cost: 2, def: 1, evade: 0, blurb: '+1 DEF. Ranged attacks from here: +1 range, +10% hit, +2 DMG.' },
  R: { name: 'Ruins', cost: 2, def: 2, evade: 15, blurb: 'Stone cover: +2 DEF, attackers -15% hit. Costs 2 to enter.' },
  '~': { name: 'River', cost: 99, def: 0, evade: 0, blurb: 'Impassable. Cross at the bridge.' },
  B: { name: 'Bridge', cost: 1, def: 0, evade: 0, blurb: 'A narrow crossing. No cover here.' },
  E: { name: 'Ember Crack', cost: 1, def: 0, evade: 0, blurb: 'Ending a turn here burns for 3. Knock foes in!' },
  S: { name: 'Wayshrine', cost: 1, def: 1, evade: 0, blurb: 'Ending a turn here heals 5 and cleanses.' },
  '#': { name: 'Keep Wall', cost: 99, def: 0, evade: 0, blurb: 'Solid stone. Blocks movement and shots.' },
};

export function tileCenter(x, y) {
  return { px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 };
}

export function inBoard(x, y) {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Small deterministic PRNG so screenshot scenes and replays are reproducible.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
