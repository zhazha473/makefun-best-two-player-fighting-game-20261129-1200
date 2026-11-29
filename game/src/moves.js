// TIDEBOUND — moves.js
// One job: turn the frame-data table in config.js into live hitboxes
// and decide what happens when a hitbox meets a hurtbox. Nothing here
// draws anything and nothing here reads the keyboard; it only answers
// "is this move hitting now, and how hard".

import { MOVES, HP_MAX, METER_MAX, CHIP_FRACTION, METER_ON_HIT_DEALT, METER_ON_HIT_TAKEN, METER_ON_BLOCK } from './config.js';

export const MOVE_NAMES = ['jab', 'sweep', 'uppercut', 'projectile', 'super'];

export function moveData(fighterId, moveName) {
  return MOVES[moveName][fighterId];
}

export function moveTotalFrames(fighterId, moveName) {
  const m = moveData(fighterId, moveName);
  return m.startup + m.active + m.recovery;
}

// Which phase a move is in on a given frame of the animation:
// windup (no hitbox yet), active (hitbox live), recovery (done hitting).
export function movePhase(fighterId, moveName, frame) {
  const m = moveData(fighterId, moveName);
  if (frame < m.startup) return 'windup';
  if (frame < m.startup + m.active) return 'active';
  return 'recovery';
}

// The attack hitbox while a move is active, in world pixels. `arc`
// lifts the box for uppercuts and drops it low for sweeps. A super's
// wave is a wide box that starts at the fighter and rolls forward.
export function attackBox(fighter, moveName, frame) {
  const m = moveData(fighter.id, moveName);
  if (movePhase(fighter.id, moveName, frame) !== 'active') return null;
  const dir = fighter.facing;
  const chestY = fighter.y - fighter.height * 0.62;
  const x0 = fighter.x + (dir > 0 ? fighter.width / 2 : -fighter.width / 2 - m.reach);
  const y0 = m.arc > 0 ? chestY - m.height : m.arc < 0 ? fighter.y - m.height : chestY - m.height / 2;
  return { x: x0, y: y0, w: m.reach, h: m.height };
}

// The body that can be hit. Crouching and blocking shrink it; jumping
// lifts it; a launched fighter is a tall, easy target.
export function hurtBox(fighter) {
  const h = fighter.state === 'crouch' || fighter.state === 'block' ? fighter.height * 0.72 : fighter.height;
  const y = fighter.state === 'crouch' || fighter.state === 'block' ? fighter.y - h : fighter.y - fighter.height;
  return { x: fighter.x - fighter.width / 2, y, w: fighter.width, h };
}

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Is the defender actually facing the attacker while blocking?
// A block only counts when the defender looks toward the hit —
// turning your back to a harpoon is not a block.
export function isBlockingAgainst(defender, attacker) {
  if (defender.state !== 'block') return false;
  if (defender.x >= attacker.x) return defender.facing === -1;
  return defender.facing === 1;
}

// Resolve one attack against one defender. Returns null when nothing
// connects, otherwise a hit record the game loop turns into damage,
// stun, meter, sparks and sound. Blocking halves nothing here — a
// blocked hit deals chip damage and blockstun, never full damage.
export function resolveAttack(attacker, defender, moveName) {
  const m = moveData(attacker.id, moveName);
  const box = attackBox(attacker, moveName, attacker.stateFrame);
  if (!box) return null;
  const hurt = hurtBox(defender);
  if (!boxesOverlap(box, hurt)) return null;
  const blocked = isBlockingAgainst(defender, attacker);
  const damage = blocked ? Math.max(1, Math.round(m.damage * CHIP_FRACTION)) : m.damage;
  return {
    move: moveName,
    data: m,
    blocked,
    damage,
    knockback: blocked ? 1 : m.knockback,
    stun: blocked ? 9 : m.stun,
    hitstop: m.hitstop,
    knockdown: !blocked && !!m.knockdown,
    launch: !blocked && !!m.launch,
    root: !blocked ? m.root || 0 : 0,
  };
}

// Apply a resolved hit to both fighters' numbers. The caller still
// owns the animation states; this only moves the meters that matter.
export function applyHit(attacker, defender, hit) {
  defender.hp = Math.max(0, defender.hp - hit.damage);
  attacker.meter = Math.min(METER_MAX, attacker.meter + (hit.blocked ? METER_ON_BLOCK : METER_ON_HIT_DEALT));
  defender.meter = Math.min(METER_MAX, defender.meter + (hit.blocked ? METER_ON_BLOCK : METER_ON_HIT_TAKEN));
  if (hit.root > 0) defender.rooted = hit.root;
}

export function hpFraction(fighter) {
  return Math.max(0, fighter.hp / HP_MAX);
}

// The lag bar drains toward the real health, so it takes the same
// 0..1 fraction — never the raw hit-point number, which would paint
// a bar thousands of pixels wide across the whole HUD row.
export function lagHpFraction(lagHp) {
  return Math.max(0, Math.min(1, lagHp / HP_MAX));
}

export function meterFraction(fighter) {
  return Math.max(0, Math.min(1, fighter.meter / METER_MAX));
}
