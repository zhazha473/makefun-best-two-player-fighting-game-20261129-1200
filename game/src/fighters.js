// TIDEBOUND — fighters.js
// One job: one fighter. The state machine (idle, walk, jump, crouch,
// block, attack, hit, blockstun, down, knocked out, winner), the
// physics that moves it, and the vector-drawn sprite with a pose for
// every state. Mara is short and broad, Bram is tall and thin — the
// silhouettes read apart even when the two sprites overlap.

import { FIGHTERS, FLOOR_Y, GRAVITY, JUMP_V, WALK_BACK_SPEED, HP_MAX, METER_MAX, SUPER_COST, KNOCKDOWN_FRAMES } from './config.js';
import { moveData, moveTotalFrames } from './moves.js';

export class Fighter {
  constructor(fighterId, x, facing, side) {
    this.id = fighterId;
    this.def = FIGHTERS[fighterId];
    this.side = side; // 'p1' or 'p2'
    this.x = x;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 faces right, -1 faces left
    this.width = this.def.width;
    this.height = this.def.height;
    this.hp = HP_MAX;
    this.meter = 0;
    this.roundsWon = 0;
    this.state = 'idle';
    this.stateFrame = 0;
    this.currentMove = null;
    this.rooted = 0;
    this.stunFrames = 0;
    this.waveHit = false;
    this.onGround = true;
    this.walkCycle = 0;
    this.projectileThrown = false;
    this.superWaveSpawned = false;
    this.hasHitThisSwing = false;
  }

  resetForRound(x, facing) {
    this.x = x;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = HP_MAX;
    this.state = 'idle';
    this.stateFrame = 0;
    this.currentMove = null;
    this.rooted = 0;
    this.stunFrames = 0;
    this.waveHit = false;
    this.onGround = true;
    this.projectileThrown = false;
    this.superWaveSpawned = false;
    this.hasHitThisSwing = false;
  }

  get busy() {
    return ['attack', 'hit', 'blockstun', 'down', 'ko', 'win'].includes(this.state);
  }

  get grounded() {
    return this.onGround;
  }

  startMove(moveName) {
    if (this.busy || !this.onGround) return false;
    if (moveName === 'super' && this.meter < SUPER_COST) return false;
    if (moveName === 'super') this.meter -= SUPER_COST;
    this.currentMove = moveName;
    this.state = 'attack';
    this.stateFrame = 0;
    this.projectileThrown = false;
    this.superWaveSpawned = false;
    this.hasHitThisSwing = false;
    return true;
  }

  takeHit(hit) {
    if (this.state === 'ko' || this.state === 'down') return;
    // Remember how long this hit stuns: a heavy uppercut holds the
    // fighter down longer than a jab, and the update loop honours it.
    this.stunFrames = hit.stun;
    if (hit.blocked) {
      this.state = 'blockstun';
      this.stateFrame = 0;
      this.vx = this.facing * -hit.knockback;
    } else if (hit.knockdown) {
      this.state = 'down';
      this.stateFrame = 0;
      this.vx = this.facing * -hit.knockback * 1.6;
    } else if (hit.launch) {
      this.state = 'hit';
      this.stateFrame = 0;
      this.vy = -11;
      this.onGround = false;
      this.vx = this.facing * -hit.knockback;
    } else {
      this.state = 'hit';
      this.stateFrame = 0;
      this.vx = this.facing * -hit.knockback;
    }
    this.currentMove = null;
  }

  knockOut() {
    this.state = 'ko';
    this.stateFrame = 0;
    this.currentMove = null;
    this.vx = 0;
    this.vy = 0;
  }

  celebrate() {
    this.state = 'win';
    this.stateFrame = 0;
    this.currentMove = null;
  }

  // One frame of the fighter's own logic: timers, gravity, walking.
  // Attacks, blocks and jumps are driven by the game loop calling the
  // small verbs below; this only advances what is already happening.
  update(opponent) {
    this.stateFrame++;
    if (this.rooted > 0) this.rooted--;
    if (this.state === 'attack' && this.currentMove) {
      const total = moveTotalFrames(this.id, this.currentMove);
      if (this.stateFrame >= total) {
        this.state = 'idle';
        this.stateFrame = 0;
        this.currentMove = null;
      }
    } else if (this.state === 'hit' && this.stateFrame >= (this.stunFrames || 12) && this.onGround) {
      this.state = 'idle';
      this.stateFrame = 0;
      this.stunFrames = 0;
    } else if (this.state === 'blockstun' && this.stateFrame >= 9) {
      this.state = 'idle';
      this.stateFrame = 0;
    } else if (this.state === 'down' && this.stateFrame >= KNOCKDOWN_FRAMES) {
      this.state = 'idle';
      this.stateFrame = 0;
    }
    // Face the opponent while standing.
    if (!this.busy && this.onGround) {
      this.facing = opponent.x >= this.x ? 1 : -1;
    }
    // Gravity and floor.
    if (!this.onGround) {
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= FLOOR_Y) {
        this.y = FLOOR_Y;
        this.vy = 0;
        this.onGround = true;
        if (this.state === 'jump') {
          this.state = 'idle';
          this.stateFrame = 0;
        }
      }
    }
    this.x += this.vx;
    this.vx *= 0.82;
    if (Math.abs(this.vx) < 0.05) this.vx = 0;
    this.x = Math.max(70, Math.min(1210, this.x));
    if (this.state === 'walk') this.walkCycle += 0.35;
  }

  walk(direction) {
    if (this.busy || !this.onGround || this.rooted > 0) return;
    const speed = this.def.walk * (direction === this.facing ? 1 : WALK_BACK_SPEED / this.def.walk);
    this.x += direction * speed;
    this.state = 'walk';
  }

  jump() {
    if (this.busy || !this.onGround || this.rooted > 0) return;
    this.vy = JUMP_V;
    this.onGround = false;
    this.state = 'jump';
    this.stateFrame = 0;
  }

  holdBlock(on) {
    if (this.busy || !this.onGround) return;
    if (on && this.state !== 'block') {
      this.state = 'block';
      this.stateFrame = 0;
    } else if (!on && this.state === 'block') {
      this.state = 'idle';
      this.stateFrame = 0;
    }
  }

  idleOut() {
    if (this.state === 'walk' || this.state === 'crouch') {
      this.state = 'idle';
      this.stateFrame = 0;
    }
  }

  // ---- drawing ----------------------------------------------------
  // Every pose is drawn facing right, then mirrored by `facing`.
  // Limbs are thick round-capped lines; the torso is a rounded
  // shape; the head carries the fighter's hat. Weapons are part of
  // the silhouette: Mara's gaff hook, Bram's harpoon.

  draw(ctx, time) {
    const d = this.def;
    const bob = this.state === 'idle' ? Math.sin(time * 0.09 + (this.side === 'p2' ? 2 : 0)) * 2 : 0;
    ctx.save();
    ctx.translate(this.x, this.y - bob);
    ctx.scale(this.facing, 1);
    if (this.state === 'ko' || this.state === 'down') {
      this.drawDown(ctx, d);
      ctx.restore();
      return;
    }
    const h = this.height;
    const crouch = this.state === 'block' || this.state === 'crouch';
    const hipY = crouch ? -h * 0.46 : -h * 0.52;
    const shoulderY = crouch ? -h * 0.78 : -h * 0.86;
    const headY = crouch ? -h * 0.9 : -h * 0.97;
    // Shadow under the fighter, drawn in world space before mirroring.
    // Legs.
    const step = this.state === 'walk' ? Math.sin(this.walkCycle) * 14 : 0;
    const airTuck = this.state === 'jump' ? 14 : 0;
    ctx.strokeStyle = '#241a12';
    ctx.lineCap = 'round';
    ctx.lineWidth = this.id === 'mara' ? 13 : 10;
    ctx.beginPath();
    ctx.moveTo(-4, hipY);
    ctx.lineTo(-10 + step, -airTuck);
    ctx.moveTo(4, hipY);
    ctx.lineTo(12 - step, -airTuck);
    ctx.stroke();
    // Torso: Mara broad and short, Bram long and narrow.
    ctx.fillStyle = d.cloth;
    ctx.strokeStyle = d.clothDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (this.id === 'mara') {
      ctx.moveTo(-24, hipY + 4);
      ctx.quadraticCurveTo(-26, shoulderY + 6, -18, shoulderY);
      ctx.lineTo(18, shoulderY);
      ctx.quadraticCurveTo(26, shoulderY + 6, 24, hipY + 4);
      ctx.closePath();
    } else {
      ctx.moveTo(-17, hipY + 4);
      ctx.lineTo(-13, shoulderY);
      ctx.lineTo(13, shoulderY);
      ctx.lineTo(19, hipY + 4);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    // Belt / sash.
    ctx.fillStyle = d.accent;
    ctx.fillRect(-24, hipY - 2, 48, 7);
    // Mara's net on her back; Bram's harpoon quiver strap.
    if (this.id === 'mara') {
      ctx.strokeStyle = d.accentLight;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-20, shoulderY + 14, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-30, shoulderY + 6);
      ctx.lineTo(-10, shoulderY + 22);
      ctx.moveTo(-10, shoulderY + 6);
      ctx.lineTo(-30, shoulderY + 22);
      ctx.stroke();
    } else {
      ctx.strokeStyle = d.accentLight;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, shoulderY + 2);
      ctx.lineTo(14, hipY - 2);
      ctx.stroke();
    }
    // Arms and weapon, posed per state.
    this.drawArms(ctx, d, shoulderY, headY);
    // Head.
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(2, headY, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#241a12';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Eye, always looking toward the opponent.
    ctx.fillStyle = '#1a1210';
    ctx.beginPath();
    ctx.arc(8, headY - 1, 2.4, 0, Math.PI * 2);
    ctx.fill();
    // Hat: Mara's red bandana, Bram's wide oilskin brim.
    if (this.id === 'mara') {
      ctx.fillStyle = '#a83226';
      ctx.beginPath();
      ctx.arc(0, headY - 4, 13.5, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-12, headY - 6);
      ctx.lineTo(-24, headY - 14);
      ctx.lineTo(-14, headY - 2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#1d2b3a';
      ctx.beginPath();
      ctx.ellipse(2, headY - 8, 22, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-9, headY - 8);
      ctx.lineTo(-7, headY - 24);
      ctx.lineTo(11, headY - 24);
      ctx.lineTo(13, headY - 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawArms(ctx, d, shoulderY, headY) {
    const f = this.stateFrame;
    const m = this.currentMove;
    ctx.strokeStyle = d.skin;
    ctx.lineCap = 'round';
    ctx.lineWidth = 9;
    const backArm = () => {
      ctx.beginPath();
      ctx.moveTo(-8, shoulderY + 6);
      ctx.lineTo(-20, shoulderY + 26);
      ctx.stroke();
    };
    const guardArm = () => {
      ctx.beginPath();
      ctx.moveTo(6, shoulderY + 6);
      ctx.lineTo(20, shoulderY - 2);
      ctx.lineTo(26, shoulderY + 12);
      ctx.stroke();
    };
    const reachArm = (len, dy) => {
      ctx.beginPath();
      ctx.moveTo(6, shoulderY + 6);
      ctx.lineTo(6 + len, shoulderY + 6 + dy);
      ctx.stroke();
    };
    const upArm = () => {
      ctx.beginPath();
      ctx.moveTo(6, shoulderY + 6);
      ctx.lineTo(16, shoulderY - 34);
      ctx.stroke();
    };
    if (this.state === 'block' || this.state === 'blockstun') {
      backArm();
      guardArm();
      this.drawWeapon(ctx, d, shoulderY, 'guard');
    } else if (this.state === 'attack' && m) {
      const data = moveData(this.id, m);
      const phase = f < data.startup ? 'windup' : f < data.startup + data.active ? 'active' : 'recovery';
      backArm();
      if (m === 'jab') {
        const ext = phase === 'active' ? data.reach : phase === 'windup' ? 10 : 26;
        reachArm(ext, 0);
        this.drawWeapon(ctx, d, shoulderY, 'jab', ext);
      } else if (m === 'sweep') {
        ctx.beginPath();
        ctx.moveTo(6, shoulderY + 6);
        ctx.lineTo(26, shoulderY + 34);
        ctx.stroke();
        this.drawWeapon(ctx, d, shoulderY, 'sweep');
      } else if (m === 'uppercut') {
        upArm();
        this.drawWeapon(ctx, d, shoulderY, 'uppercut');
      } else if (m === 'projectile') {
        const ext = phase === 'active' || phase === 'recovery' ? 34 : 12;
        reachArm(ext, -6);
        this.drawWeapon(ctx, d, shoulderY, 'throw', ext);
      } else if (m === 'super') {
        ctx.beginPath();
        ctx.moveTo(-8, shoulderY + 6);
        ctx.lineTo(-22, shoulderY - 26);
        ctx.stroke();
        upArm();
        this.drawWeapon(ctx, d, shoulderY, 'super');
      }
    } else if (this.state === 'hit') {
      ctx.beginPath();
      ctx.moveTo(-8, shoulderY + 6);
      ctx.lineTo(-26, shoulderY - 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(6, shoulderY + 6);
      ctx.lineTo(24, shoulderY - 12);
      ctx.stroke();
    } else if (this.state === 'win') {
      ctx.beginPath();
      ctx.moveTo(-8, shoulderY + 6);
      ctx.lineTo(-20, shoulderY + 24);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(6, shoulderY + 6);
      ctx.lineTo(18, shoulderY - 40);
      ctx.stroke();
      this.drawWeapon(ctx, d, shoulderY, 'win');
    } else {
      backArm();
      guardArm();
      this.drawWeapon(ctx, d, shoulderY, 'rest');
    }
  }

  drawWeapon(ctx, d, shoulderY, pose, ext = 0) {
    ctx.strokeStyle = d.weapon;
    ctx.fillStyle = d.weapon;
    if (this.id === 'mara') {
      // Gaff hook: a short handle with a curved hook, carried low.
      if (pose === 'jab' || pose === 'throw') {
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(6 + ext - 6, shoulderY + 6);
        ctx.lineTo(6 + ext + 22, shoulderY + 6);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(6 + ext + 22, shoulderY + 10, 7, -0.6, Math.PI * 0.7);
        ctx.stroke();
      } else if (pose === 'uppercut' || pose === 'super' || pose === 'win') {
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(14, shoulderY - 30);
        ctx.lineTo(20, shoulderY - 58);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(20, shoulderY - 54, 7, -0.4, Math.PI * 0.8);
        ctx.stroke();
      } else {
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-14, shoulderY + 20);
        ctx.lineTo(-4, shoulderY + 42);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-4, shoulderY + 46, 6, -0.4, Math.PI * 0.8);
        ctx.stroke();
      }
    } else {
      // Harpoon: a long shaft with a barbed tip, carried over the shoulder.
      if (pose === 'jab') {
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(6 + ext - 30, shoulderY + 6);
        ctx.lineTo(6 + ext + 30, shoulderY + 6);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(6 + ext + 30, shoulderY + 6);
        ctx.lineTo(6 + ext + 40, shoulderY + 1);
        ctx.lineTo(6 + ext + 40, shoulderY + 11);
        ctx.closePath();
        ctx.fill();
      } else if (pose === 'uppercut' || pose === 'super' || pose === 'win') {
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(16, shoulderY - 34);
        ctx.lineTo(26, shoulderY - 78);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(26, shoulderY - 78);
        ctx.lineTo(34, shoulderY - 66);
        ctx.lineTo(20, shoulderY - 68);
        ctx.closePath();
        ctx.fill();
      } else if (pose === 'throw') {
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(6 + ext - 10, shoulderY);
        ctx.lineTo(6 + ext + 34, shoulderY - 6);
        ctx.stroke();
      } else {
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-18, shoulderY - 22);
        ctx.lineTo(26, shoulderY - 34);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(26, shoulderY - 34);
        ctx.lineTo(34, shoulderY - 24);
        ctx.lineTo(20, shoulderY - 26);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  drawDown(ctx, d) {
    // Lying flat on the pier, weapon dropped beside the body.
    ctx.strokeStyle = '#241a12';
    ctx.lineCap = 'round';
    ctx.fillStyle = d.cloth;
    ctx.beginPath();
    ctx.ellipse(0, -12, this.width * 0.85, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(this.width * 0.95, -14, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = d.skin;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-this.width * 0.5, -16);
    ctx.lineTo(-this.width * 0.9, -30);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(this.width * 0.4, -18);
    ctx.lineTo(this.width * 0.7, -34);
    ctx.stroke();
    // Dropped weapon.
    ctx.strokeStyle = d.weapon;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-this.width * 1.1, -4);
    ctx.lineTo(-this.width * 0.6, -4);
    ctx.stroke();
  }
}
