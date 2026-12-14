// effects.js — particles, floating combat text, projectiles and screen shake.

import { tileCenter } from './config.js';

export const fx = {
  particles: [],
  floaters: [],
  projectiles: [],
  shake: 0,
  banner: null, // {text, sub, t, dur}
  time: 0,
};

export function resetFx() {
  fx.particles = [];
  fx.floaters = [];
  fx.projectiles = [];
  fx.shake = 0;
  fx.banner = null;
}

export function burst(x, y, color, count = 16, speed = 130) {
  const { px, py } = tileCenter(x, y);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    fx.particles.push({
      x: px, y: py - 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.55 + Math.random() * 0.4, age: 0, color,
      size: 2 + Math.random() * 3.5, gravity: 260,
    });
  }
}

export function ring(x, y, color) {
  const { px, py } = tileCenter(x, y);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    fx.particles.push({
      x: px, y: py, vx: Math.cos(a) * 95, vy: Math.sin(a) * 42,
      life: 0.5, age: 0, color, size: 3, gravity: 0,
    });
  }
}

export function floatText(x, y, text, color = '#ffffff', big = false) {
  const { px, py } = tileCenter(x, y);
  // Stacked floaters on one tile (MISS + its reason, damage + shield)
  // step downward so each line stays readable instead of overprinting.
  const stacked = fx.floaters.filter((f) => f.tileX === x && f.tileY === y && f.age < 0.7).length;
  fx.floaters.push({
    x: px, y: py - 46 + stacked * 27, text, color, big,
    age: 0, life: big ? 1.5 : 1.15, tileX: x, tileY: y,
  });
}

export function shootProjectile(from, to, color, arc = 46) {
  const a = tileCenter(from.x, from.y);
  const b = tileCenter(to.x, to.y);
  fx.projectiles.push({
    x0: a.px, y0: a.py - 26, x1: b.px, y1: b.py - 20,
    t: 0, dur: 0.34, color, arc,
  });
}

export function showBanner(text, sub = '', dur = 1.6) {
  fx.banner = { text, sub, t: 0, dur };
}

export function addShake(amount) {
  fx.shake = Math.max(fx.shake, amount);
}

export function updateFx(dt) {
  fx.time += dt;
  fx.shake = Math.max(0, fx.shake - dt * 26);
  for (const p of fx.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
  }
  fx.particles = fx.particles.filter((p) => p.age < p.life);
  for (const f of fx.floaters) {
    f.age += dt;
    f.y -= dt * 34;
  }
  fx.floaters = fx.floaters.filter((f) => f.age < f.life);
  for (const pr of fx.projectiles) pr.t += dt / pr.dur;
  fx.projectiles = fx.projectiles.filter((pr) => pr.t < 1);
  if (fx.banner) {
    fx.banner.t += dt;
    if (fx.banner.t > fx.banner.dur) fx.banner = null;
  }
}

export function drawFx(ctx) {
  for (const pr of fx.projectiles) {
    const t = Math.min(1, pr.t);
    const x = pr.x0 + (pr.x1 - pr.x0) * t;
    const y = pr.y0 + (pr.y1 - pr.y0) * t - Math.sin(t * Math.PI) * pr.arc;
    ctx.save();
    ctx.fillStyle = pr.color;
    ctx.shadowColor = pr.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const p of fx.particles) {
    const alpha = 1 - p.age / p.life;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.textAlign = 'center';
  for (const f of fx.floaters) {
    const alpha = f.age < f.life - 0.3 ? 1 : (f.life - f.age) / 0.3;
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = (f.big ? '800 30px' : '800 21px') + ' Georgia, serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10,16,13,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();
}
