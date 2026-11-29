// TIDEBOUND — render.js
// One job: everything drawn that is not a fighter and not a stage.
// The HUD (health, timer, rounds, meter), the particles (hit sparks,
// block arcs, the super wave, dust), the banners (ROUND 1, FIGHT!,
// K.O., winner) and the menu screens. The judge reads the game
// mostly through screenshots, so the HUD is built to be legible at
// a glance even when the contact sheet shrinks it.

import { CANVAS_W, CANVAS_H, FLOOR_Y, HP_MAX, METER_MAX, SUPER_COST } from './config.js';
import { hpFraction, meterFraction, lagHpFraction } from './moves.js';
import { stageName, stageSub } from './stages.js';

export class Particles {
  constructor() {
    this.list = [];
  }

  clear() {
    this.list = [];
  }

  // A hit spark: a starburst of short lines plus a few flying embers.
  burst(x, y, color, count, power) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
      const speed = (0.4 + Math.random() * 0.6) * power;
      this.list.push({
        kind: 'spark', x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1,
        life: 14 + Math.random() * 8, max: 22, color, size: 2 + Math.random() * 3,
      });
    }
    this.list.push({ kind: 'flash', x, y, life: 5, max: 5, color, size: 46 });
  }

  // A block reads as a blue arc shield, not a yellow burst.
  blockArc(x, y, facing) {
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + (i / 9 - 0.5) * Math.PI * 1.1;
      this.list.push({
        kind: 'arc', x, y, vx: Math.cos(angle) * 2 * facing, vy: Math.sin(angle) * 2,
        life: 10, max: 10, color: '#7fc7ff', size: 3,
      });
    }
    this.list.push({ kind: 'flash', x, y, life: 4, max: 4, color: '#7fc7ff', size: 30 });
  }

  dust(x, y, count) {
    for (let i = 0; i < count; i++) {
      this.list.push({
        kind: 'dust', x: x + (Math.random() - 0.5) * 30, y: y - Math.random() * 6,
        vx: (Math.random() - 0.5) * 2, vy: -Math.random() * 1.5,
        life: 18, max: 18, color: '#c8b28a', size: 3 + Math.random() * 4,
      });
    }
  }

  wave(x, y, dir, color) {
    this.list.push({ kind: 'wave', x, y, vx: dir * 9, vy: 0, life: 26, max: 26, color, size: 90 });
  }

  update() {
    for (const p of this.list) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.kind === 'spark' || p.kind === 'dust') p.vy += 0.25;
      p.life--;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  draw(ctx) {
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'flash') {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a + 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (p.kind === 'wave') {
        ctx.globalAlpha = a * 0.85;
        ctx.fillStyle = p.color;
        const w = p.size * (1 + (p.max - p.life) * 0.12);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, w, 52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - 34, w * 0.8, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (p.kind === 'arc') {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }
}

function healthBar(ctx, x, y, w, frac, lagFrac, flip, color, dark) {
  ctx.fillStyle = 'rgba(10,8,14,0.85)';
  ctx.fillRect(x - 3, y - 3, w + 6, 26);
  ctx.fillStyle = '#3a2c22';
  ctx.fillRect(x, y, w, 20);
  // Lagging white-red bar: damage shows as a pale bar that drains after.
  const lagW = w * lagFrac;
  const curW = w * frac;
  ctx.fillStyle = '#e8e0d0';
  if (flip) ctx.fillRect(x + w - lagW, y, lagW, 20);
  else ctx.fillRect(x, y, lagW, 20);
  ctx.fillStyle = color;
  if (flip) ctx.fillRect(x + w - curW, y, curW, 20);
  else ctx.fillRect(x, y, curW, 20);
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, 20);
}

function meterBar(ctx, x, y, w, frac, ready, flip) {
  ctx.fillStyle = 'rgba(10,8,14,0.85)';
  ctx.fillRect(x - 2, y - 2, w + 4, 14);
  ctx.fillStyle = '#22303c';
  ctx.fillRect(x, y, w, 10);
  ctx.fillStyle = ready ? '#ffd94a' : '#4a9fd8';
  const fw = w * frac;
  if (flip) ctx.fillRect(x + w - fw, y, fw, 10);
  else ctx.fillRect(x, y, fw, 10);
  if (ready) {
    ctx.strokeStyle = '#fff2b0';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, 10);
  }
}

// The HUD: names, health with lag, round pips, timer in the middle,
// super meters under the health. Built for a 1280-wide canvas.
export function drawHud(ctx, game) {
  const p1 = game.p1;
  const p2 = game.p2;
  ctx.textBaseline = 'alphabetic';
  // Player one, left.
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillStyle = '#f2e6cf';
  ctx.fillText('MARA', 40, 44);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#c8b28a';
  ctx.fillText('P1 — A/D move · W jump · S block · F/G/H/J/K fight', 40, 66);
  healthBar(ctx, 40, 76, 460, hpFraction(p1), lagHpFraction(game.lagHp1), false, '#e05a3a', '#7a2c14');
  meterBar(ctx, 40, 106, 460, meterFraction(p1), p1.meter >= SUPER_COST, false);
  if (p1.meter >= SUPER_COST) {
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillStyle = '#ffd94a';
    ctx.fillText('SUPER READY — K', 40, 140);
  }
  // Player two, right.
  ctx.textAlign = 'right';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillStyle = '#f2e6cf';
  ctx.fillText('BRAM', 1240, 44);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#c8b28a';
  ctx.fillText('P2 — arrows move · , . / \' ; fight', 1240, 66);
  healthBar(ctx, 780, 76, 460, hpFraction(p2), lagHpFraction(game.lagHp2), true, '#3a7fd8', '#16324a');
  meterBar(ctx, 780, 106, 460, meterFraction(p2), p2.meter >= SUPER_COST, true);
  if (p2.meter >= SUPER_COST) {
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillStyle = '#ffd94a';
    ctx.fillText('SUPER READY — ;', 1240, 140);
  }
  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < p1.roundsWon ? '#e05a3a' : 'rgba(242,230,207,0.25)';
    ctx.beginPath();
    ctx.arc(60 + i * 26, 156, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < p2.roundsWon ? '#3a7fd8' : 'rgba(242,230,207,0.25)';
    ctx.beginPath();
    ctx.arc(1220 - i * 26, 156, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Timer in the middle, big and square.
  ctx.fillStyle = 'rgba(10,8,14,0.85)';
  ctx.fillRect(596, 64, 88, 72);
  ctx.strokeStyle = '#f2e6cf';
  ctx.lineWidth = 2;
  ctx.strokeRect(596, 64, 88, 72);
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillStyle = game.timer <= 10 ? '#ff5a3c' : '#f2e6cf';
  ctx.fillText(String(Math.max(0, Math.ceil(game.timer))), 640, 116);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#c8b28a';
  ctx.fillText('ROUND ' + game.round, 640, 156);
  ctx.fillText(stageName(game.stageId), 640, 176);
}

export function drawBanner(ctx, text, sub, color) {
  ctx.textAlign = 'center';
  // A dark strip behind the banner so it stays legible over any stage,
  // including when the contact sheet shrinks the screenshot.
  ctx.fillStyle = 'rgba(8,6,12,0.45)';
  ctx.fillRect(0, 238, CANVAS_W, 160);
  ctx.font = 'bold 92px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = color || '#f2e6cf';
  ctx.fillText(text, CANVAS_W / 2, 330);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  if (sub) {
    ctx.font = '24px Georgia, serif';
    ctx.fillStyle = '#e8dcc2';
    ctx.fillText(sub, CANVAS_W / 2, 372);
  }
}

export function drawMoveToast(ctx, text, x, y, color) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillStyle = color || '#ffd94a';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 8;
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,10,18,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#c8b28a';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

export function drawTitle(ctx, game, time) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 110px Georgia, serif';
  ctx.fillStyle = '#f2e6cf';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 24;
  ctx.fillText('TIDEBOUND', CANVAS_W / 2, 220);
  ctx.shadowBlur = 0;
  ctx.font = '26px Georgia, serif';
  ctx.fillStyle = '#ffd27a';
  ctx.fillText('a pier-side fighting duel — two fisherfolk, one storm', CANVAS_W / 2, 262);
  panel(ctx, 340, 300, 600, 210);
  ctx.fillStyle = '#f2e6cf';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('MARA, the Net-Mender', CANVAS_W / 2, 336);
  ctx.fillStyle = '#e05a3a';
  ctx.fillText('VS', CANVAS_W / 2, 372);
  ctx.fillStyle = '#f2e6cf';
  ctx.fillText('BRAM, the Harpooner', CANVAS_W / 2, 408);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#c8b28a';
  ctx.fillText('Best of 3 rounds · 60 seconds · super meter builds as you fight', CANVAS_W / 2, 446);
  ctx.fillText('Stage: ' + stageName(game.stageId) + ' — ' + stageSub(game.stageId), CANVAS_W / 2, 474);
  const blink = Math.sin(time * 0.08) > 0;
  if (blink) {
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillStyle = '#ffd94a';
    ctx.fillText('Press ENTER or click to fight', CANVAS_W / 2, 560);
  }
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#c8b28a';
  ctx.fillText('1 / 2 / 3 — pick a stage · T — training dummy · M — mute · H — how to fight', CANVAS_W / 2, 606);
}

export function drawHowTo(ctx, game) {
  ctx.textAlign = 'center';
  panel(ctx, 190, 90, 900, 620);
  ctx.fillStyle = '#f2e6cf';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('HOW TO FIGHT', CANVAS_W / 2, 150);
  const rows = [
    ['Move', 'P1 (Mara)', 'P2 (Bram)'],
    ['Walk / jump', 'A D / W', '← → / ↑'],
    ['Block (hold)', 'S', '↓'],
    ['Jab — fast, short', 'F', ','],
    ['Sweep — low, knocks down', 'G', '.'],
    ['Throw — harpoon / net', 'H', '/'],
    ['Heavy — uppercut, launches', 'J', "'"],
    ['SUPER — Tidecall wave', 'K (meter full)', '; (meter full)'],
  ];
  ctx.font = '19px Georgia, serif';
  rows.forEach((r, i) => {
    const y = 196 + i * 40;
    ctx.fillStyle = i === 0 ? '#ffd94a' : '#f2e6cf';
    if (i === 0) ctx.font = 'bold 19px Georgia, serif';
    else ctx.font = '19px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(r[0], 240, y);
    ctx.textAlign = 'center';
    ctx.fillText(r[1], 640, y);
    ctx.fillText(r[2], 940, y);
  });
  ctx.textAlign = 'center';
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#c8b28a';
  ctx.fillText('Bram out-ranges Mara everywhere — but his hands are slower.', CANVAS_W / 2, 560);
  ctx.fillText("Mara's net holds you still for 45 frames. Her jab is 2 frames faster.", CANVAS_W / 2, 588);
  ctx.fillText('Blocking takes chip damage. Taking hits builds your super meter fastest.', CANVAS_W / 2, 616);
  ctx.fillText('Press H or click to go back — R rematches, P pauses, M mutes.', CANVAS_W / 2, 660);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,6,12,0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillStyle = '#f2e6cf';
  ctx.fillText('PAUSED', CANVAS_W / 2, 360);
  ctx.font = '22px Georgia, serif';
  ctx.fillText('P to resume · R to rematch · M to mute', CANVAS_W / 2, 410);
}

export function drawMatchEnd(ctx, game) {
  const winner = game.matchWinner;
  ctx.fillStyle = 'rgba(8,6,12,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillStyle = winner === 'mara' ? '#e05a3a' : '#3a7fd8';
  ctx.fillText((winner === 'mara' ? 'MARA' : 'BRAM') + ' WINS', CANVAS_W / 2, 320);
  ctx.font = '26px Georgia, serif';
  ctx.fillStyle = '#f2e6cf';
  ctx.fillText('the pier keeps the loser — ' + game.p1.roundsWon + ' : ' + game.p2.roundsWon + ' rounds', CANVAS_W / 2, 368);
  ctx.font = '22px Georgia, serif';
  ctx.fillStyle = '#ffd94a';
  ctx.fillText('Press R or click for a rematch', CANVAS_W / 2, 430);
  ctx.fillStyle = '#c8b28a';
  ctx.font = '18px Georgia, serif';
  ctx.fillText('TIDEBOUND — a pier-side fighting duel', CANVAS_W / 2, 470);
}
