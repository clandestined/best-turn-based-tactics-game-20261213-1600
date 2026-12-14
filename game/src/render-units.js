// render-units.js — hand-drawn vector silhouettes per class, HP bars,
// status pips, enemy intent chips and the active-unit marker.

import { BOARD_X, BOARD_Y, TILE, COLORS } from './config.js';
import { classOf } from './units.js';
import { fx } from './effects.js';

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function body(ctx, c, bulk = 1) {
  // Cloak / torso trapezoid with a belt.
  ctx.fillStyle = c.main;
  ctx.beginPath();
  ctx.moveTo(-13 * bulk, 16);
  ctx.lineTo(-9 * bulk, -12);
  ctx.lineTo(9 * bulk, -12);
  ctx.lineTo(13 * bulk, 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.trim;
  ctx.fillRect(-10 * bulk, 2, 20 * bulk, 4);
}

function head(ctx, c, r = 9) {
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(0, -20, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c2420';
  ctx.beginPath();
  ctx.arc(3.5, -20, 1.7, 0, Math.PI * 2);
  ctx.fill();
}

const PAINTERS = {
  vanguard(ctx, c) {
    body(ctx, c, 1.15);
    head(ctx, c);
    // Steel helm with gold plume.
    ctx.fillStyle = '#9fb4c4';
    ctx.beginPath(); ctx.arc(0, -22, 10.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(-10.5, -23, 21, 4);
    ctx.fillStyle = c.trim;
    ctx.beginPath();
    ctx.moveTo(-2, -32); ctx.quadraticCurveTo(-16, -38, -19, -26);
    ctx.quadraticCurveTo(-9, -29, -2, -27); ctx.closePath(); ctx.fill();
    // Tower shield up front.
    ctx.fillStyle = '#3f6d94';
    ctx.strokeStyle = c.trim; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(8, -14); ctx.lineTo(24, -14); ctx.lineTo(24, 6);
    ctx.quadraticCurveTo(24, 18, 16, 22); ctx.quadraticCurveTo(8, 18, 8, 6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.trim;
    ctx.beginPath(); ctx.arc(16, 0, 4, 0, Math.PI * 2); ctx.fill();
    // Sword behind.
    limb(ctx, -12, -4, -24, -22, 4, '#dfe8ee');
    limb(ctx, -16, -10, -10, -16, 3, c.trim);
  },
  archer(ctx, c) {
    body(ctx, c, 0.92);
    head(ctx, c, 8.5);
    // Hood.
    ctx.fillStyle = '#2c6e3e';
    ctx.beginPath();
    ctx.moveTo(-11, -14); ctx.quadraticCurveTo(-12, -32, 2, -33);
    ctx.quadraticCurveTo(13, -31, 11, -14); ctx.quadraticCurveTo(0, -19, -11, -14);
    ctx.fill();
    // Longbow, drawn.
    ctx.strokeStyle = '#7d5a33'; ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(14, -8, 21, -Math.PI * 0.62, Math.PI * 0.62);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,0.9)'; ctx.lineWidth = 1.4;
    const bx = 14 + Math.cos(Math.PI * 0.62) * 21;
    ctx.beginPath();
    ctx.moveTo(bx, -8 - Math.sin(Math.PI * 0.62) * 21);
    ctx.lineTo(2, -8);
    ctx.lineTo(bx, -8 + Math.sin(Math.PI * 0.62) * 21);
    ctx.stroke();
    limb(ctx, 0, -8, 26, -8, 2.5, '#e8dcc0');
    limb(ctx, -8, -2, 2, -8, 5, c.main);
  },
  pyromancer(ctx, c) {
    body(ctx, c, 0.95);
    head(ctx, c, 8.5);
    // Tall bent hat.
    ctx.fillStyle = '#8a3d20';
    ctx.beginPath();
    ctx.moveTo(-13, -24); ctx.lineTo(13, -24); ctx.lineTo(4, -40);
    ctx.quadraticCurveTo(14, -44, 16, -37); ctx.lineTo(8, -35);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.trim;
    ctx.fillRect(-13, -26, 26, 4);
    // Ember staff with living flame.
    limb(ctx, 14, 18, 18, -30, 4, '#5e4028');
    const flick = Math.sin(fx.time * 9) * 2;
    ctx.fillStyle = '#ff9a4d';
    ctx.shadowColor = '#ff7a3c'; ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(18, -44 - flick);
    ctx.quadraticCurveTo(26, -34, 18, -28);
    ctx.quadraticCurveTo(10, -34, 18, -44 - flick);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(18, -34, 3.4, 0, Math.PI * 2); ctx.fill();
    limb(ctx, -9, -4, -18, 6, 5, c.main);
  },
  cleric(ctx, c) {
    body(ctx, c, 1.0);
    head(ctx, c, 8.5);
    // Circlet + dawn emblem.
    ctx.strokeStyle = c.trim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -23, 9, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.fillStyle = c.trim;
    ctx.beginPath(); ctx.arc(0, -6, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = c.trim; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 7, -6 + Math.sin(a) * 7);
      ctx.lineTo(Math.cos(a) * 10.5, -6 + Math.sin(a) * 10.5);
      ctx.stroke();
    }
    // Mace raised.
    limb(ctx, 10, -4, 20, -18, 4, '#8a6a44');
    ctx.fillStyle = '#d9c9a8';
    ctx.beginPath(); ctx.arc(22, -21, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.trim;
    ctx.beginPath(); ctx.arc(22, -21, 3, 0, Math.PI * 2); ctx.fill();
  },
  lancer(ctx, c) {
    body(ctx, c, 0.98);
    head(ctx, c, 8.5);
    // Crested helm.
    ctx.fillStyle = '#8d99b8';
    ctx.beginPath(); ctx.arc(0, -22, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = c.trim;
    ctx.beginPath();
    ctx.moveTo(-9, -29); ctx.quadraticCurveTo(0, -38, 10, -29);
    ctx.lineTo(10, -25); ctx.quadraticCurveTo(0, -31, -9, -25);
    ctx.closePath(); ctx.fill();
    // Banner spear, taller than the unit.
    limb(ctx, 15, 20, 19, -41, 3.5, '#6e5233');
    ctx.fillStyle = '#dfe8ee';
    ctx.beginPath();
    ctx.moveTo(19, -50); ctx.lineTo(23, -39); ctx.lineTo(15, -39);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.trim;
    ctx.beginPath();
    ctx.moveTo(19, -37);
    ctx.quadraticCurveTo(34 + Math.sin(fx.time * 5) * 2, -34, 19, -27);
    ctx.closePath(); ctx.fill();
    limb(ctx, 8, -2, 16, -12, 5, c.main);
  },
  brute(ctx, c) {
    body(ctx, c, 1.45);
    head(ctx, c, 10);
    // Horns + underbite.
    ctx.fillStyle = '#e8dcc0';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 8, -27);
      ctx.quadraticCurveTo(s * 20, -34, s * 19, -20);
      ctx.quadraticCurveTo(s * 13, -24, s * 8, -21);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(2, -13); ctx.lineTo(5, -18); ctx.lineTo(8, -13);
    ctx.closePath(); ctx.fill();
    // Split maul overhead.
    limb(ctx, 14, -6, 26, -26, 5, '#5e4028');
    ctx.fillStyle = '#6b6f78';
    ctx.save();
    ctx.translate(29, -30); ctx.rotate(0.5);
    ctx.fillRect(-8, -9, 17, 18);
    ctx.fillStyle = '#565b63';
    ctx.fillRect(-8, -2, 17, 4);
    ctx.restore();
    limb(ctx, -14, -4, -24, 8, 7, c.skin);
  },
  stinger(ctx, c) {
    // Crouched knife-runner.
    ctx.fillStyle = c.main;
    ctx.beginPath();
    ctx.moveTo(-14, 16); ctx.quadraticCurveTo(-16, -8, -2, -14);
    ctx.lineTo(10, -10); ctx.quadraticCurveTo(16, 4, 13, 16);
    ctx.closePath(); ctx.fill();
    head(ctx, c, 8);
    ctx.fillStyle = '#2c2c38';
    ctx.fillRect(-9, -26, 18, 7); // mask band
    ctx.fillStyle = '#ff6a5e';
    ctx.beginPath(); ctx.arc(3.5, -22.5, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.trim;
    ctx.beginPath();
    ctx.moveTo(-8, -26); ctx.quadraticCurveTo(-20, -20, -21, -8);
    ctx.quadraticCurveTo(-13, -14, -8, -18); ctx.closePath(); ctx.fill();
    limb(ctx, 10, -4, 22, 2, 4.5, c.main);
    limb(ctx, 22, 2, 30, -4, 3, '#dfe8ee');
    limb(ctx, -10, 0, -20, 8, 4.5, c.main);
    limb(ctx, -20, 8, -27, 3, 3, '#dfe8ee');
  },
  hexer(ctx, c) {
    body(ctx, c, 0.9);
    head(ctx, c, 8.5);
    // Wide witch hat.
    ctx.fillStyle = '#3c2649';
    ctx.beginPath(); ctx.ellipse(0, -25, 19, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-10, -25); ctx.quadraticCurveTo(-6, -42, 8, -44);
    ctx.quadraticCurveTo(4, -34, 10, -25); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.trim;
    ctx.beginPath(); ctx.arc(8, -43, 3.4, 0, Math.PI * 2); ctx.fill();
    // Venom vial.
    limb(ctx, 9, -4, 19, -12, 4.5, c.main);
    ctx.fillStyle = '#9ee26e';
    ctx.shadowColor = '#9ee26e'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(22, -15, 6, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#5e4028';
    ctx.fillRect(20, -24, 4.5, 5);
  },
  shaman(ctx, c) {
    body(ctx, c, 1.05);
    head(ctx, c, 9);
    // Antler mask.
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 6, -27);
      ctx.quadraticCurveTo(s * 16, -35, s * 15, -43);
      ctx.moveTo(s * 11, -33); ctx.lineTo(s * 19, -37);
      ctx.moveTo(s * 14, -39); ctx.lineTo(s * 21, -41);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8e0cc';
    ctx.beginPath(); ctx.ellipse(0, -19, 8, 9.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c2420';
    ctx.beginPath(); ctx.arc(-3.4, -21, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(3.4, -21, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-3, -13, 6, 2);
    // Bone staff.
    limb(ctx, 15, 18, 18, -28, 4, '#d9c9a8');
    ctx.fillStyle = '#e8e0cc';
    ctx.beginPath(); ctx.arc(18, -33, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c2420';
    ctx.beginPath(); ctx.arc(16, -34, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20.5, -34, 1.6, 0, Math.PI * 2); ctx.fill();
  },
  warlord(ctx, c) {
    // Cape first, then the biggest silhouette on the field.
    ctx.fillStyle = '#5e2126';
    ctx.beginPath();
    ctx.moveTo(-8, -14); ctx.quadraticCurveTo(-30, 2, -24, 22);
    ctx.lineTo(-6, 18); ctx.closePath(); ctx.fill();
    body(ctx, c, 1.35);
    head(ctx, c, 9.5);
    ctx.fillStyle = '#565b63';
    ctx.beginPath(); ctx.arc(0, -22, 11, Math.PI, 0); ctx.fill();
    ctx.fillRect(-11, -23, 22, 5);
    ctx.fillStyle = '#e8dcc0';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 9, -28);
      ctx.quadraticCurveTo(s * 24, -40, s * 25, -24);
      ctx.quadraticCurveTo(s * 16, -28, s * 10, -22);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = c.trim;
    ctx.beginPath(); ctx.arc(0, -4, 5.5, 0, Math.PI * 2); ctx.fill();
    // Ashen greatsword, point down.
    limb(ctx, 16, -8, 24, 14, 6, '#c8d2da');
    limb(ctx, 11, -13, 21, -3, 3.5, c.trim);
    limb(ctx, -14, -6, -23, 6, 7, c.main);
  },
};

// Status pills sit in a compact row inside the unit's own tile, just above
// the name plate, clamped so they never spill into a neighbouring tile.
function statusPips(ctx, unit, tileX, topY) {
  const pips = [];
  if (unit.burn > 0) pips.push(['BURN' + unit.burn, '#ff7a3c']);
  if (unit.venom > 0) pips.push(['VENOM' + unit.venom, '#7ac74f']);
  if (unit.marked > 0) pips.push(['MARKED', '#e8b44a']);
  if (unit.slowed > 0) pips.push(['SLOWED', '#9a86d8']);
  if (unit.shield > 0) pips.push(['SHIELD' + unit.shield, '#4aa8d8']);
  if (!pips.length) return;
  ctx.font = '800 9px Georgia, serif';
  const widths = pips.map(([label]) => ctx.measureText(label).width + 8);
  // Wrap into rows that fit the tile; extra rows stack upward inside it.
  const rows = [[]];
  let rowW = 0;
  pips.forEach((pip, i) => {
    const w = widths[i] + (rows[rows.length - 1].length ? 3 : 0);
    if (rowW + w > TILE - 2 && rows[rows.length - 1].length) { rows.push([]); rowW = 0; }
    rows[rows.length - 1].push(i);
    rowW += widths[i] + 3;
  });
  rows.forEach((row, r) => {
    const total = row.reduce((a, i) => a + widths[i], 0) + (row.length - 1) * 3;
    let x = Math.max(tileX + 1, Math.min(tileX + TILE - 1 - total, tileX + TILE / 2 - total / 2));
    const y = topY - (rows.length - 1 - r) * 13;
    for (const i of row) {
      const [label, color] = pips[i];
      const w = widths[i];
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, y, w, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#101a17';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + w / 2, y + 9.5);
      x += w + 3;
    }
  });
}

export function drawUnits(ctx, state) {
  const sorted = [...state.units].filter((u) => u.alive)
    .sort((a, b) => (a.ry ?? a.y) - (b.ry ?? b.y));
  for (const unit of sorted) {
    // Every label lives inside this tile: intent chip at the top, status
    // pills above the name plate, name + HP plate along the bottom edge.
    const tileX = BOARD_X + (unit.rx ?? unit.x) * TILE;
    const tileY = BOARD_Y + (unit.ry ?? unit.y) * TILE;
    const cx = tileX + TILE / 2;
    const baseY = tileY + 52;
    const isActive = state.activeId === unit.id && state.screen === 'battle';
    const bob = Math.sin(fx.time * 2.2 + unit.bobSeed) * 1.2;

    // Ground ring: cyan for heroes, red for the Ashen Host.
    ctx.save();
    ctx.strokeStyle = unit.side === 'hero' ? COLORS.hero : COLORS.enemy;
    ctx.lineWidth = isActive ? 4 : 2.5;
    ctx.globalAlpha = isActive ? 0.95 : 0.75;
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 1, 24, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (isActive) {
      const pulse = 27 + Math.sin(fx.time * 5) * 2.5;
      ctx.strokeStyle = '#ffd97a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, baseY + 1, pulse, pulse * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Shadow + silhouette.
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 2, 20, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(cx, tileY + 40 + bob);
    const bulk = unit.classId === 'warlord' ? 1.18 : unit.classId === 'brute' ? 1.08 : 0.98;
    ctx.scale(unit.facing * bulk, bulk);
    if (unit.acted && state.screen === 'battle') ctx.globalAlpha = 0.72;
    PAINTERS[unit.classId](ctx, classOf(unit).colors);
    if (unit.flash > 0) {
      ctx.globalAlpha = Math.min(0.75, unit.flash * 2);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, -12, 24, 34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Bouncing chevron on the active unit, inside its tile: centred for a
    // hero, tucked under the intent chip's left end for a foe.
    if (isActive) {
      const foe = unit.side === 'enemy' && unit.intent;
      const chX = foe ? tileX + 10 : cx;
      const chY = (foe ? tileY + 19 : tileY + 2) + Math.sin(fx.time * 5) * 2;
      ctx.save();
      ctx.fillStyle = '#ffd97a';
      ctx.strokeStyle = 'rgba(10,16,13,0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(chX - 7, chY); ctx.lineTo(chX + 7, chY); ctx.lineTo(chX, chY + 9);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    statusPips(ctx, unit, tileX, tileY + 41);

    // Name + HP plate along the tile's bottom edge, so adjacent units'
    // labels stay separated by their own plates.
    ctx.save();
    ctx.fillStyle = 'rgba(8,14,11,0.85)';
    ctx.strokeStyle = unit.side === 'hero' ? 'rgba(57,194,215,0.65)' : 'rgba(224,82,77,0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(tileX + 2, tileY + 54, TILE - 4, 20, 4);
    ctx.fill(); ctx.stroke();
    const barW = TILE - 12;
    const barX = tileX + 6;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(barX, tileY + 56.5, barW, 4);
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#5ec95e' : frac > 0.25 ? '#e8b44a' : '#e0524d';
    ctx.fillRect(barX, tileY + 56.5, barW * frac, 4);
    if (unit.shield > 0) {
      ctx.fillStyle = '#8ad8ff';
      ctx.fillRect(barX + barW * frac, tileY + 56.5,
        Math.min(barW * (1 - frac), unit.shield * 3), 4);
    }
    const label = unit.name + ' ' + unit.hp + '/' + unit.maxHp;
    let size = 11;
    ctx.font = '800 ' + size + 'px Georgia, serif';
    while (ctx.measureText(label).width > TILE - 8 && size > 8.5) {
      size -= 0.5;
      ctx.font = '800 ' + size + 'px Georgia, serif';
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = unit.side === 'hero' ? '#c9f2fa' : '#ffc9c2';
    ctx.fillText(label, cx, tileY + 71.5);
    ctx.restore();

    // Enemy intent chip at the top of its own tile: who this foe hunts.
    if (unit.side === 'enemy' && unit.intent && state.screen === 'battle') {
      ctx.save();
      ctx.font = '800 9.5px Georgia, serif';
      const text = 'hunts ' + unit.intent;
      const w = Math.min(TILE - 2, ctx.measureText(text).width + 19);
      const x = Math.max(tileX + 1, Math.min(tileX + TILE - 1 - w, cx - w / 2));
      const y = tileY + 2;
      ctx.fillStyle = 'rgba(46,16,18,0.92)';
      ctx.strokeStyle = '#e0524d';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, w, 14, 7);
      ctx.fill(); ctx.stroke();
      // Crosshair glyph.
      ctx.strokeStyle = '#ff8a7a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x + 8, y + 7, 3.4, 0, Math.PI * 2);
      ctx.moveTo(x + 8, y + 1.5); ctx.lineTo(x + 8, y + 4.5);
      ctx.moveTo(x + 8, y + 9.5); ctx.lineTo(x + 8, y + 12.5);
      ctx.stroke();
      ctx.fillStyle = '#ffd9d2';
      ctx.textAlign = 'left';
      ctx.fillText(text, x + 15, y + 10.5);
      ctx.restore();
    }
  }
}
