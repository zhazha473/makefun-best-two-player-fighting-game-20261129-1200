// TIDEBOUND — main.js
// One job: run the game. The screens (title, how-to, fight, pause,
// match end), the fixed-step loop, combat resolution (who hits whom,
// when), projectiles and super waves, the round timer, round and
// match flow, hitstop and screen shake, the training dummy, and the
// mouse clicks that drive the menus. Fighters, moves, stages and
// rendering live in their own files; this file only conducts them.

import { CANVAS_W, CANVAS_H, FLOOR_Y, ROUND_TIME, ROUNDS_TO_WIN, HP_MAX, METER_MAX, SUPER_COST, HITSTOP_LIGHT, ROUND_INTRO_FRAMES, ROUND_END_FRAMES, DUMMY_BLOCK_EVERY_FRAMES, STAGES } from './config.js';
import { Fighter } from './fighters.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { drawStage } from './stages.js';
import { Particles, drawHud, drawBanner, drawMoveToast, drawTitle, drawHowTo, drawPause, drawMatchEnd } from './render.js';
import { moveData, movePhase, attackBox, resolveAttack, applyHit, isBlockingAgainst } from './moves.js';
import { stageShot } from './shots.js';

const MOVE_LABELS = {
  jab: 'JAB', sweep: 'SWEEP', uppercut: 'UPPERCUT', projectile: 'THROW', super: 'TIDECALL!',
};

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input();
    this.sounds = new SoundBank();
    this.particles = new Particles();
    this.p1 = new Fighter('mara', 480, 1, 'p1');
    this.p2 = new Fighter('bram', 800, -1, 'p2');
    this.screen = 'title';
    this.stageId = 'pier';
    this.stageIndex = 0;
    this.round = 1;
    this.timer = ROUND_TIME;
    this.timerAcc = 0;
    this.time = 0;
    this.frame = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.banner = null;
    this.bannerFrame = 0;
    this.roundIntro = 0;
    this.paused = false;
    this.training = false;
    this.dummyTimer = 0;
    this.projectiles = [];
    this.waves = [];
    this.toasts = [];
    this.lagHp1 = HP_MAX;
    this.lagHp2 = HP_MAX;
    this.matchWinner = null;
    this.roundEndTimer = 0;
    this.clicks = [];
    this.shotMode = false;
    this.superFlashed = { p1: false, p2: false };
    canvas.addEventListener('click', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.clicks.push({
        x: (event.clientX - rect.left) * (CANVAS_W / rect.width),
        y: (event.clientY - rect.top) * (CANVAS_H / rect.height),
      });
      this.sounds.ensure();
    });
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (shot) {
      this.shotMode = true;
      stageShot(this, shot);
    }
    this.last = performance.now();
    this.accumulator = 0;
    requestAnimationFrame((t) => this.loop(t));
  }

  startMatch() {
    this.p1.roundsWon = 0;
    this.p2.roundsWon = 0;
    this.matchWinner = null;
    this.round = 1;
    this.startRound();
  }

  startRound() {
    this.p1.resetForRound(480, 1);
    this.p2.resetForRound(800, -1);
    this.timer = ROUND_TIME;
    this.timerAcc = 0;
    this.projectiles = [];
    this.waves = [];
    this.particles.clear();
    this.toasts = [];
    this.lagHp1 = HP_MAX;
    this.lagHp2 = HP_MAX;
    this.hitstop = 0;
    this.shake = 0;
    this.roundEndTimer = 0;
    this.screen = 'fight';
    this.banner = { text: 'ROUND ' + this.round, sub: 'first to ' + ROUNDS_TO_WIN + ' rounds takes the pier', color: '#f2e6cf' };
    this.bannerFrame = 0;
    this.roundIntro = ROUND_INTRO_FRAMES;
    this.sounds.roundStart();
  }

  // The fixed-step heart: one frame of fight logic. Shot scenes call
  // this directly a fixed number of times; the live loop calls it at
  // 60 frames a second.
  stepFrame() {
    this.frame++;
    this.time++;
    if (this.screen !== 'fight' || this.paused) return;
    if (this.roundIntro > 0) {
      this.roundIntro--;
      if (this.roundIntro === 30) {
        this.banner = { text: 'FIGHT!', sub: '', color: '#ffd94a' };
        this.bannerFrame = 0;
      }
      if (this.roundIntro === 0) this.banner = null;
    }
    if (this.banner) {
      this.bannerFrame++;
      if (this.bannerFrame > 90) this.banner = null;
    }
    if (this.hitstop > 0) {
      this.hitstop--;
      this.particles.update();
      return;
    }
    if (this.roundEndTimer > 0) {
      this.roundEndTimer--;
      this.p1.update(this.p2);
      this.p2.update(this.p1);
      this.particles.update();
      if (this.roundEndTimer === 0) this.afterRound();
      return;
    }
    // Timer.
    if (this.roundIntro === 0) {
      this.timerAcc++;
      if (this.timerAcc >= 60) {
        this.timerAcc = 0;
        this.timer--;
        if (this.timer <= 0) this.endRoundByTime();
      }
    }
    // Training dummy: Bram stands still and takes it, so a player can
    // learn reach. He still blocks sometimes, to teach chip damage.
    if (this.training) {
      this.dummyTimer++;
      if (this.dummyTimer % DUMMY_BLOCK_EVERY_FRAMES === 0) {
        this.p2.state = this.p2.state === 'block' ? 'idle' : 'block';
        this.p2.stateFrame = 0;
      }
    }
    // Inputs, only while the round is live.
    if (this.roundIntro === 0) this.readFighterInput(this.p1, 'p1');
    if (this.roundIntro === 0 && !this.training) this.readFighterInput(this.p2, 'p2');
    this.p1.update(this.p2);
    this.p2.update(this.p1);
    this.resolveCombat();
    this.updateProjectiles();
    this.updateWaves();
    this.particles.update();
    this.updateToasts();
    // Health lag bars drain toward the real value.
    if (this.lagHp1 > this.p1.hp) this.lagHp1 = Math.max(this.p1.hp, this.lagHp1 - 0.6);
    if (this.lagHp2 > this.p2.hp) this.lagHp2 = Math.max(this.p2.hp, this.lagHp2 - 0.6);
    // Super-ready fanfare, once per fill.
    for (const [key, fighter] of [['p1', this.p1], ['p2', this.p2]]) {
      if (fighter.meter >= SUPER_COST && !this.superFlashed[key]) {
        this.superFlashed[key] = true;
        this.sounds.superReady();
        this.toasts.push({ text: (fighter.id === 'mara' ? 'MARA' : 'BRAM') + ' — SUPER READY', x: fighter.x, y: 300, life: 70, color: '#ffd94a' });
      } else if (fighter.meter < SUPER_COST) {
        this.superFlashed[key] = false;
      }
    }
    if (this.shake > 0) this.shake--;
  }

  readFighterInput(fighter, player) {
    const input = this.input;
    input.recordPresses(player, this.frame);
    if (fighter.busy) return;
    const move = input.moveIntent(player);
    if (move.jump) {
      fighter.jump();
      this.sounds.jump();
      return;
    }
    fighter.holdBlock(move.block && fighter.onGround);
    if (fighter.state === 'block') return;
    if (move.x !== 0 && fighter.onGround) {
      fighter.walk(move.x);
    } else if (fighter.state === 'walk') {
      fighter.idleOut();
    }
    const buffered = input.consumeBuffered(player);
    if (buffered) {
      const name = buffered.action === 'heavy' ? 'uppercut' : buffered.action;
      if (fighter.startMove(name)) {
        if (name === 'projectile') this.sounds.throwProjectile();
        else if (name === 'super') this.sounds.superFire();
        else this.sounds.whiff();
        const data = moveData(fighter.id, name);
        if (name === 'projectile' && fighter.stateFrame >= data.startup) this.spawnProjectile(fighter);
        if (name === 'super') this.spawnWave(fighter);
      }
    }
  }

  resolveCombat() {
    for (const [attacker, defender] of [[this.p1, this.p2], [this.p2, this.p1]]) {
      if (attacker.state !== 'attack' || !attacker.currentMove) continue;
      if (attacker.currentMove === 'projectile' || attacker.currentMove === 'super') continue;
      if (attacker.hasHitThisSwing) continue;
      const hit = resolveAttack(attacker, defender, attacker.currentMove);
      if (!hit) continue;
      attacker.hasHitThisSwing = true;
      this.applyHit(attacker, defender, hit);
    }
  }

  applyHit(attacker, defender, hit) {
    applyHit(attacker, defender, hit);
    const chestY = defender.y - defender.height * 0.62;
    const hitX = defender.x - defender.facing * 20;
    if (hit.blocked) {
      this.particles.blockArc(hitX, chestY, defender.facing);
      this.sounds.block();
      defender.takeHit(hit);
    } else {
      this.particles.burst(hitX, chestY, hit.move === 'super' ? '#7fc7ff' : '#ffd94a', hit.move === 'uppercut' ? 18 : 12, hit.move === 'uppercut' ? 8 : 6);
      this.particles.dust(defender.x, FLOOR_Y, 4);
      this.sounds.hit(hit.move === 'uppercut' || hit.move === 'super');
      this.hitstop = hit.hitstop;
      this.shake = hit.move === 'uppercut' || hit.move === 'super' ? 8 : 3;
      defender.takeHit(hit);
      if (defender.hp <= 0) this.endRound(attacker, defender);
    }
  }

  spawnProjectile(fighter) {
    if (fighter.projectileThrown) return;
    fighter.projectileThrown = true;
    const data = moveData(fighter.id, 'projectile');
    this.projectiles.push({
      kind: data.kind, owner: fighter.side,
      x: fighter.x + fighter.facing * 40, y: fighter.y - fighter.height * 0.6,
      vx: fighter.facing * data.speed, vy: data.kind === 'net' ? -1 : 0,
      damage: data.damage, active: true, spin: 0, root: data.root || 0,
    });
  }

  updateProjectiles() {
    for (const p of this.projectiles) {
      p.x += p.vx;
      p.y += p.vy;
      p.spin += 0.2;
      if (p.kind === 'net') p.vy += 0.06;
      const target = p.owner === 'p1' ? this.p2 : this.p1;
      const box = { x: p.x - 14, y: p.y - 14, w: 28, h: 28 };
      const hurt = { x: target.x - target.width / 2, y: target.y - target.height, w: target.width, h: target.height };
      const overlaps = box.x < hurt.x + hurt.w && box.x + box.w > hurt.x && box.y < hurt.y + hurt.h && box.y + box.h > hurt.y;
      if (overlaps && target.state !== 'ko' && target.state !== 'down') {
        const attacker = p.owner === 'p1' ? this.p1 : this.p2;
        const blocked = isBlockingAgainst(target, attacker);
        const hit = {
          move: 'projectile', blocked,
          damage: blocked ? 1 : p.damage, knockback: 2,
          stun: 12, hitstop: HITSTOP_LIGHT, knockdown: false, launch: false,
          root: p.root || 0,
        };
        p.active = false;
        this.applyHit(attacker, target, hit);
        if (p.kind === 'net' && !hit.blocked) {
          this.particles.burst(p.x, p.y, '#7fc79a', 10, 5);
          this.sounds.trap();
          this.toasts.push({ text: 'NETTED!', x: target.x, y: target.y - target.height - 30, life: 50, color: '#7fc79a' });
        }
      }
      if (p.x < -40 || p.x > CANVAS_W + 40 || p.y > FLOOR_Y + 10) p.active = false;
    }
    this.projectiles = this.projectiles.filter((p) => p.active);
  }

  spawnWave(fighter) {
    if (fighter.superWaveSpawned) return;
    fighter.superWaveSpawned = true;
    this.waves.push({ x: fighter.x + fighter.facing * 60, y: FLOOR_Y - 40, dir: fighter.facing, life: 26, max: 26 });
    this.particles.wave(fighter.x + fighter.facing * 60, FLOOR_Y - 40, fighter.facing, '#4a9fd8');
    this.shake = 10;
  }

  updateWaves() {
    for (const w of this.waves) {
      w.x += w.dir * 9;
      w.life--;
      const target = w.dir > 0 ? this.p2 : this.p1;
      const attacker = w.dir > 0 ? this.p1 : this.p2;
      if (target.state !== 'ko' && target.state !== 'down' && !target.waveHit) {
        const inWave = Math.abs(target.x - w.x) < 90 && target.y > FLOOR_Y - 130;
        if (inWave) {
          target.waveHit = true;
          const blocked = isBlockingAgainst(target, attacker);
          const hit = {
            move: 'super', blocked,
            damage: blocked ? 2 : 22, knockback: 10,
            stun: 20, hitstop: 12, knockdown: false, launch: true, root: 0,
          };
          this.applyHit(attacker, target, hit);
        }
      }
      if (w.life <= 0) {
        const t = w.dir > 0 ? this.p2 : this.p1;
        t.waveHit = false;
      }
    }
    this.waves = this.waves.filter((w) => w.life > 0);
  }

  updateToasts() {
    for (const t of this.toasts) t.life--;
    this.toasts = this.toasts.filter((t) => t.life > 0);
  }

  endRoundByTime() {
    const winner = this.p1.hp === this.p2.hp ? null : this.p1.hp > this.p2.hp ? this.p1 : this.p2;
    if (winner) {
      const loser = winner === this.p1 ? this.p2 : this.p1;
      this.endRound(winner, loser, 'TIME UP');
    } else {
      this.banner = { text: 'DRAW', sub: 'no one takes the round', color: '#f2e6cf' };
      this.bannerFrame = 0;
      this.roundEndTimer = 110;
    }
  }

  endRound(winner, loser, label) {
    winner.roundsWon++;
    loser.knockOut();
    winner.celebrate();
    this.sounds.ko();
    this.banner = { text: label || 'K.O.', sub: (winner.id === 'mara' ? 'MARA' : 'BRAM') + ' WINS THE ROUND', color: '#ffd94a' };
    this.bannerFrame = 0;
    this.roundEndTimer = ROUND_END_FRAMES;
    this.projectiles = [];
    this.waves = [];
  }

  afterRound() {
    if (this.p1.roundsWon >= ROUNDS_TO_WIN || this.p2.roundsWon >= ROUNDS_TO_WIN) {
      this.matchWinner = this.p1.roundsWon >= ROUNDS_TO_WIN ? 'mara' : 'bram';
      this.screen = 'matchEnd';
      this.banner = null;
    } else {
      this.round++;
      this.startRound();
    }
  }

  // ---- the frame loop ---------------------------------------------
  loop(now) {
    const dt = now - this.last;
    this.last = now;
    this.accumulator += dt;
    let steps = 0;
    while (this.accumulator >= 1000 / 60 && steps < 4) {
      this.accumulator -= 1000 / 60;
      steps++;
      this.tick();
    }
    if (steps === 4) this.accumulator = 0;
    this.render();
    this.input.endFrame();
    requestAnimationFrame((t) => this.loop(t));
  }

  tick() {
    // Global keys, whatever the screen.
    if (this.input.anyPressed(['KeyM'])) this.sounds.toggleMute();
    if (this.screen === 'title') {
      if (this.input.anyPressed(['Enter', 'Space']) || this.clicked()) {
        this.sounds.click();
        this.startMatch();
      } else if (this.input.anyPressed(['Digit1', 'Digit2', 'Digit3'])) {
        const idx = this.input.wasPressed('Digit1') ? 0 : this.input.wasPressed('Digit2') ? 1 : 2;
        this.stageIndex = idx;
        this.stageId = STAGES[idx].id;
        this.sounds.click();
      } else if (this.input.anyPressed(['KeyT'])) {
        this.training = true;
        this.sounds.click();
        this.startMatch();
      } else if (this.input.anyPressed(['KeyH'])) {
        this.screen = 'howto';
        this.sounds.click();
      }
    } else if (this.screen === 'howto') {
      if (this.input.anyPressed(['KeyH', 'Escape', 'Enter']) || this.clicked()) {
        this.screen = 'title';
        this.sounds.click();
      }
    } else if (this.screen === 'fight') {
      if (this.input.anyPressed(['KeyP', 'Escape'])) {
        this.paused = !this.paused;
        this.sounds.click();
      }
      if (this.input.anyPressed(['KeyR'])) {
        this.sounds.click();
        this.startMatch();
      }
      // In shot mode the scene is already staged: the live loop must
      // not step the fight, or the harpoon flies away, the sparks
      // fade and the K.O. banner expires before the screenshot.
      if (!this.paused && !this.shotMode) this.stepFrame();
    } else if (this.screen === 'matchEnd') {
      if (this.input.anyPressed(['KeyR', 'Enter', 'Space']) || this.clicked()) {
        this.sounds.click();
        this.startMatch();
      }
    }
    if (this.screen !== 'fight') this.time++;
  }

  clicked() {
    if (this.clicks.length === 0) return false;
    this.clicks = [];
    return true;
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    drawStage(ctx, this.stageId, this.time);
    // Projectiles under the fighters.
    for (const p of this.projectiles) this.drawProjectile(ctx, p);
    // Fighters, loser first so the winner draws on top at the end.
    const order = this.p2.state === 'ko' ? [this.p2, this.p1] : [this.p1, this.p2];
    for (const f of order) f.draw(ctx, this.time);
    this.particles.draw(ctx);
    if (this.screen === 'fight' || this.screen === 'matchEnd') drawHud(ctx, this);
    for (const t of this.toasts) {
      ctx.globalAlpha = Math.min(1, t.life / 30);
      drawMoveToast(ctx, t.text, t.x, t.y - (70 - t.life), t.color);
      ctx.globalAlpha = 1;
    }
    if (this.banner && (this.screen === 'fight')) {
      drawBanner(ctx, this.banner.text, this.banner.sub, this.banner.color);
    }
    ctx.restore();
    if (this.screen === 'title') drawTitle(ctx, this, this.time);
    else if (this.screen === 'howto') drawHowTo(ctx, this);
    else if (this.screen === 'matchEnd') drawMatchEnd(ctx, this);
    else if (this.paused) drawPause(ctx);
  }

  drawProjectile(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.kind === 'harpoon') {
      ctx.rotate(p.vx > 0 ? 0 : Math.PI);
      ctx.strokeStyle = '#b9c4cc';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.lineTo(26, 0);
      ctx.stroke();
      ctx.fillStyle = '#eef1f5';
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.lineTo(36, -5);
      ctx.lineTo(36, 5);
      ctx.closePath();
      ctx.fill();
    } else {
      // Net: a spinning green mesh circle.
      ctx.rotate(p.spin);
      ctx.strokeStyle = '#7fc79a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-15, 0);
      ctx.lineTo(15, 0);
      ctx.moveTo(0, -15);
      ctx.lineTo(0, 15);
      ctx.moveTo(-11, -11);
      ctx.lineTo(11, 11);
      ctx.moveTo(11, -11);
      ctx.lineTo(-11, 11);
      ctx.stroke();
    }
    ctx.restore();
  }
}

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const game = new Game(canvas);
if (statusEl) statusEl.textContent = 'TIDEBOUND: Mara versus Bram on the storm pier. Two players, one keyboard.';
window.__tidebound = game;
