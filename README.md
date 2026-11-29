# TIDEBOUND: a pier-side fighting duel — harpoon throws, net traps, anchor uppercuts, 6 moves a fighter, 3 rounds, 3 storm stages

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/zhazha473/makefun-best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/zhazha473/makefun-best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

A complete, original two-player fighting game for the make.fun
[best-two-player-fighting-game-20261129-1200](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
bounty. It runs offline in a desktop browser from static files, played
with keyboard and mouse. Two fisherfolk settle it on a storm pier:
Mara the Net-Mender against Bram the Harpooner.

## How to play

Best of 3 rounds, 60 seconds a round. First to 2 rounds takes the pier.

- **P1 (Mara)** — A/D move · W jump · S block · F jab · G sweep ·
  H net throw · J anchor uppercut · K super (Tidecall, meter full)
- **P2 (Bram)** — ←/→ move · ↑ jump · ↓ block · , jab · . sweep ·
  / harpoon throw · ' uppercut · ; super (Tidecall, meter full)
- **1 / 2 / 3** — pick a stage · **T** — training dummy ·
  **H** — how to fight · **P** — pause · **M** — mute · **R** — rematch

Bram out-ranges Mara everywhere, but his hands are slower. Mara's
jab is 2 frames faster and her net holds you still for 45 frames.
Blocking takes chip damage. Taking hits builds your super meter
fastest — the loser earns their Tidecall first.

## The match-up

6 moves a fighter, each with its own reach and recovery: jab (fast,
short), sweep (low, knocks down), throw (long reach, slow recovery),
uppercut (slow, launches, big damage), and the Tidecall super — a
wave that rolls the whole pier. Hitstop, blockstun, knockdown,
launch, input buffering (8 frames), and a training dummy to learn
reach on. Three stages: Storm Pier at dusk, Lighthouse Roof at
midnight, Fish Market Dawn.

## Play it

```sh
node serve.ts        # opens http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library.

## Layout

- `game/index.html` — page and canvas
- `game/src/main.js` — screens, frame loop, combat resolution, rounds
- `game/src/config.js` — tuning: frame data, reach, recovery, damage
- `game/src/fighters.js` — the two fighters: state machine and sprites
- `game/src/moves.js` — hitboxes, hurtboxes, hit resolution
- `game/src/input.js` — keyboard for two players + input buffering
- `game/src/stages.js` — Storm Pier, Lighthouse Roof, Fish Market Dawn
- `game/src/render.js` — HUD, particles, banners, menu screens
- `game/src/audio.js` — synthesized WebAudio sounds, no audio files
- `game/src/shots.js` — deterministic screenshot staging
- `game/src/random.js` — seeded random numbers
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
