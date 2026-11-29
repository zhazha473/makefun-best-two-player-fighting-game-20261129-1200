// TIDEBOUND — stages.js
// One job: the three stages. Each one draws its own sky, sea, light
// and floor in code, with slow parallax so the stage feels deep but
// never fights the sprites: the fighters always stand on a flat,
// high-contrast band of pier, and the busy detail stays behind them.

import { STAGES, CANVAS_W, CANVAS_H, FLOOR_Y } from './config.js';
import { mulberry32, range } from './random.js';

function skyGradient(ctx, stage) {
  const g = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  g.addColorStop(0, stage.skyTop);
  g.addColorStop(0.55, stage.skyMid);
  g.addColorStop(1, stage.skyLow);
  return g;
}

function drawStars(ctx, rng, count, alpha) {
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  for (let i = 0; i < count; i++) {
    const x = rng() * CANVAS_W;
    const y = rng() * 260;
    const s = 1 + rng() * 2;
    ctx.fillRect(x, y, s, s);
  }
}

function drawGulls(ctx, rng, time, count) {
  ctx.strokeStyle = 'rgba(20,16,24,0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < count; i++) {
    const baseX = rng() * CANVAS_W;
    const baseY = 60 + rng() * 130;
    const x = ((baseX + time * (0.2 + rng() * 0.2)) % (CANVAS_W + 80)) - 40;
    const flap = Math.sin(time * 0.12 + i * 2.4) * 4;
    ctx.beginPath();
    ctx.moveTo(x - 9, baseY + flap);
    ctx.quadraticCurveTo(x, baseY - 5, x, baseY);
    ctx.quadraticCurveTo(x, baseY - 5, x + 9, baseY + flap);
    ctx.stroke();
  }
}

function drawSea(ctx, stage, time, rng) {
  ctx.fillStyle = stage.sea;
  ctx.fillRect(0, FLOOR_Y + 96, CANVAS_W, CANVAS_H - FLOOR_Y - 96);
  // A pale foam line where the sea meets the pier's piles.
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(0, FLOOR_Y + 96, CANVAS_W, 3);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const y = FLOOR_Y + 116 + i * 12;
    ctx.beginPath();
    for (let x = 0; x <= CANVAS_W; x += 32) {
      const wave = Math.sin((x + time * (1 + i * 0.3) + i * 60) * 0.02) * 3;
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
}

function drawPierFloor(ctx, stage, time) {
  // The fighting surface: wide planks with gaps, a rope edge, and a
  // pale band right where the fighters stand so they stay readable.
  ctx.fillStyle = stage.wood;
  ctx.fillRect(0, FLOOR_Y, CANVAS_W, 96);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fillRect(0, FLOOR_Y, CANVAS_W, 10);
  ctx.strokeStyle = stage.woodDark;
  ctx.lineWidth = 3;
  for (let x = 0; x < CANVAS_W; x += 86) {
    ctx.beginPath();
    ctx.moveTo(x, FLOOR_Y);
    ctx.lineTo(x, FLOOR_Y + 96);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y + 34);
  ctx.lineTo(CANVAS_W, FLOOR_Y + 34);
  ctx.moveTo(0, FLOOR_Y + 68);
  ctx.lineTo(CANVAS_W, FLOOR_Y + 68);
  ctx.stroke();
  // Rope rail at the back of the pier.
  ctx.strokeStyle = '#c8b28a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y - 26);
  ctx.quadraticCurveTo(CANVAS_W / 2, FLOOR_Y - 12, CANVAS_W, FLOOR_Y - 26);
  ctx.stroke();
  ctx.fillStyle = stage.woodDark;
  for (let x = 40; x < CANVAS_W; x += 180) {
    ctx.fillRect(x, FLOOR_Y - 52, 10, 52);
  }
}

export function drawStage(ctx, stageId, time) {
  const stage = STAGES.find((s) => s.id === stageId) || STAGES[0];
  const rng = mulberry32(stageId === 'pier' ? 11 : stageId === 'lighthouse' ? 23 : 37);
  ctx.fillStyle = skyGradient(ctx, stage);
  ctx.fillRect(0, 0, CANVAS_W, FLOOR_Y + 96);
  if (stageId === 'pier') {
    drawStars(ctx, rng, 40, 0.5);
    // Low sun, half-drowned in cloud.
    const sun = ctx.createRadialGradient(960, 300, 10, 960, 300, 180);
    sun.addColorStop(0, 'rgba(255,190,90,0.9)');
    sun.addColorStop(0.4, 'rgba(255,140,70,0.45)');
    sun.addColorStop(1, 'rgba(255,140,70,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(760, 100, 400, 400);
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(960, 300, 46, 0, Math.PI * 2);
    ctx.fill();
    // Rain streaks, faint and far behind the fighters.
    ctx.strokeStyle = 'rgba(200,210,235,0.25)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 26; i++) {
      const x = rng() * CANVAS_W;
      const y = (rng() * 420 + time * 3) % 460;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 8, y + 22);
      ctx.stroke();
    }
    drawGulls(ctx, rng, time, 4);
  } else if (stageId === 'lighthouse') {
    drawStars(ctx, rng, 120, 0.85);
    // The moon and the sweeping beam.
    ctx.fillStyle = '#f2ead0';
    ctx.beginPath();
    ctx.arc(180, 120, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(242,234,208,0.25)';
    ctx.beginPath();
    ctx.arc(180, 120, 62, 0, Math.PI * 2);
    ctx.fill();
    // Lighthouse tower on the right, beam sweeping left and right.
    ctx.fillStyle = '#d8d2c4';
    ctx.fillRect(1120, 180, 70, 460);
    ctx.fillStyle = '#a83226';
    ctx.fillRect(1120, 240, 70, 34);
    ctx.fillRect(1120, 360, 70, 34);
    ctx.fillStyle = '#2b2b33';
    ctx.fillRect(1112, 150, 86, 34);
    const angle = Math.sin(time * 0.02) * 0.5 - 0.15;
    ctx.save();
    ctx.translate(1155, 167);
    ctx.rotate(angle);
    const beam = ctx.createLinearGradient(0, 0, -900, 0);
    beam.addColorStop(0, 'rgba(255,233,168,0.5)');
    beam.addColorStop(1, 'rgba(255,233,168,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(-900, -90);
    ctx.lineTo(-900, 90);
    ctx.lineTo(0, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    drawGulls(ctx, rng, time, 2);
  } else {
    // Fish market dawn: stalls, awnings, hanging catch, waking town.
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(220, 130, 52, 0, Math.PI * 2);
    ctx.fill();
    // Distant rooftops.
    ctx.fillStyle = '#6b4a3a';
    for (let i = 0; i < 6; i++) {
      const x = 60 + i * 210;
      ctx.fillRect(x, 330, 150, 310);
      ctx.beginPath();
      ctx.moveTo(x - 10, 330);
      ctx.lineTo(x + 75, 280);
      ctx.lineTo(x + 160, 330);
      ctx.closePath();
      ctx.fill();
    }
    // Market stalls with striped awnings, behind the fighting band.
    for (let i = 0; i < 3; i++) {
      const x = 90 + i * 420;
      const awn = ['#c65a2e', '#3f7d5a', '#274b6d'][i];
      ctx.fillStyle = '#4a3626';
      ctx.fillRect(x, 470, 220, 170);
      for (let s = 0; s < 7; s++) {
        ctx.fillStyle = s % 2 === 0 ? awn : '#f2e6cf';
        ctx.fillRect(x + s * 32, 440, 32, 34);
      }
      // Hanging fish.
      ctx.strokeStyle = '#c8ccd4';
      ctx.lineWidth = 3;
      for (let f = 0; f < 4; f++) {
        const fx = x + 24 + f * 48;
        ctx.beginPath();
        ctx.moveTo(fx, 474);
        ctx.lineTo(fx, 500);
        ctx.stroke();
        ctx.fillStyle = '#b9c4cc';
        ctx.beginPath();
        ctx.ellipse(fx, 512, 10, 16, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Crates.
      ctx.fillStyle = '#7a5a34';
      ctx.fillRect(x + 16, 560, 52, 40);
      ctx.fillRect(x + 150, 560, 52, 40);
    }
    drawGulls(ctx, rng, time, 5);
  }
  drawSea(ctx, stage, time, rng);
  drawPierFloor(ctx, stage, time);
  return stage;
}

export function stageName(stageId) {
  const stage = STAGES.find((s) => s.id === stageId);
  return stage ? stage.name : STAGES[0].name;
}

export function stageSub(stageId) {
  const stage = STAGES.find((s) => s.id === stageId);
  return stage ? stage.sub : '';
}
