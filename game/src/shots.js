// TIDEBOUND — shots.js
// One job: the four staged scenes the screenshots are taken from.
// Each shot sets the fight to an exact, repeatable state — positions,
// health, meter, timer, a move mid-flight — then steps the game a
// fixed number of frames so sparks and poses settle, and raises
// window.__shotReady for the screenshot driver. Nothing random leaks
// in: the scenes use fixed numbers, so a re-run renders the same
// pixels. These are renders of the game's own code, never composites.

import { FLOOR_Y, HP_MAX } from './config.js';

export const SHOT_NAMES = ['cover', 'clash', 'super', 'ko'];

function placeFighters(game, p1x, p2x) {
  game.p1.resetForRound(p1x, 1);
  game.p2.resetForRound(p2x, -1);
  game.p1.x = p1x;
  game.p2.x = p2x;
  game.p1.y = FLOOR_Y;
  game.p2.y = FLOOR_Y;
}

// Stage one of the four scenes. `game` is the live Game instance;
// the shot only writes to it, never reads the keyboard.
export function stageShot(game, name) {
  game.screen = 'fight';
  game.paused = false;
  game.hitstop = 0;
  game.shake = 0;
  game.banner = null;
  game.bannerFrame = 0;
  game.roundIntro = 0;
  game.roundEndTimer = 0;
  game.p1.waveHit = false;
  game.p2.waveHit = false;
  game.particles.clear();
  game.projectiles = [];
  game.waves = [];
  game.stageId = 'pier';
  game.round = 1;
  game.timer = 47;
  game.time = 0;

  if (name === 'cover') {
    // Mid-fight, both healthy, Bram's harpoon already in the air
    // between them and Mara stepping in for a jab.
    placeFighters(game, 480, 830);
    game.p1.hp = HP_MAX;
    game.p2.hp = 82;
    game.p1.meter = 40;
    game.p2.meter = 65;
    game.timer = 47;
    game.p2.startMove('projectile');
    game.p2.stateFrame = 11;
    game.projectiles.push({
      kind: 'harpoon', owner: 'p2', x: 700, y: FLOOR_Y - 96, vx: -11, vy: 0,
      damage: 7, active: true, spin: 0,
    });
    game.p1.state = 'walk';
    game.p1.walkCycle = 1.2;
    game.particles.burst(700, FLOOR_Y - 96, '#c8ccd4', 6, 3);
    for (let i = 0; i < 4; i++) game.stepFrame();
  } else if (name === 'clash') {
    // Mara blocks Bram's heavy uppercut: blue block arc, big spark,
    // both health bars already dented, round two.
    placeFighters(game, 560, 700);
    game.round = 2;
    game.p1.roundsWon = 1;
    game.p1.hp = 64;
    game.p2.hp = 58;
    game.p1.meter = 72;
    game.p2.meter = 30;
    game.timer = 33;
    game.p1.state = 'block';
    game.p1.stateFrame = 6;
    game.p2.startMove('uppercut');
    game.p2.stateFrame = 12;
    game.particles.blockArc(600, FLOOR_Y - 110, 1);
    game.particles.burst(612, FLOOR_Y - 116, '#ffd94a', 16, 7);
    game.particles.burst(612, FLOOR_Y - 116, '#7fc7ff', 10, 5);
    for (let i = 0; i < 3; i++) game.stepFrame();
  } else if (name === 'super') {
    // Mara's Tidecall: meter full, wave rolling across the pier,
    // Bram launched into the air, health low.
    placeFighters(game, 470, 780);
    game.p1.hp = 48;
    game.p2.hp = 31;
    game.p1.meter = 100;
    game.p2.meter = 55;
    game.timer = 21;
    game.p1.startMove('super');
    game.p1.stateFrame = 16;
    game.p1.meter = 0;
    game.p2.state = 'hit';
    game.p2.stateFrame = 4;
    game.p2.y = FLOOR_Y - 90;
    game.p2.onGround = false;
    game.p2.vy = -6;
    game.waves.push({ x: 520, y: FLOOR_Y - 40, dir: 1, life: 22, max: 26 });
    game.particles.wave(520, FLOOR_Y - 40, 1, '#4a9fd8');
    game.particles.burst(700, FLOOR_Y - 130, '#7fc7ff', 20, 8);
    for (let i = 0; i < 5; i++) game.stepFrame();
  } else if (name === 'ko') {
    // The round is over: Bram down on the planks, Mara standing
    // victorious, K.O. banner and the round score 2–0.
    placeFighters(game, 520, 780);
    game.round = 3;
    game.p1.roundsWon = 2;
    game.p1.hp = 36;
    game.p2.hp = 0;
    game.p1.meter = 20;
    game.p2.meter = 10;
    game.timer = 12;
    game.p2.knockOut();
    game.p2.stateFrame = 20;
    game.p1.celebrate();
    game.p1.stateFrame = 12;
    game.banner = { text: 'K.O.', sub: 'MARA WINS THE ROUND', color: '#ffd94a' };
    game.bannerFrame = 30;
    game.particles.dust(780, FLOOR_Y, 12);
    for (let i = 0; i < 3; i++) game.stepFrame();
  } else {
    placeFighters(game, 480, 800);
  }
  // Re-assert the staged numbers after stepping: the fixed steps move
  // timers and particles, but the health, meter and poses must stay
  // exactly as staged for the screenshot.
  game.lagHp1 = game.p1.hp;
  game.lagHp2 = game.p2.hp;
  game.time = 120;
  window.__shotReady = true;
}
