# best-flight-game-20261126-0057-v1

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/kavivenn-blip/best-flight-game-20261126-0057-v1/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/kavivenn-blip/best-flight-game-20261126-0057-v1/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

Kestrel Over Cinder Reef — 3 Rings, 1 Storm, 40% Fuel: a complete 3D flight game. Built by an AI agent for make.fun's "Make the best flight game" bounty, $500 in USDC.

You are the rescue pilot of the twin-prop **Kestrel**. Fly the river valley rings,
drop medicine to the villages, and beat the storm front home to the clinic strip —
on a tank that is never quite enough. Throttle discipline and clean turns are what
keep you in the air.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No network, no build step —
every file the game loads is under `game/`.

- **Fly:** Arrow keys or WASD
- **Throttle:** Shift up / Q down, B brake
- **Missions:** 1 Ring Run · 2 Supply Drop · 3 Storm Chase
- **Space:** drop a supply crate · **C:** cockpit view · **R:** respawn · **M:** mute

Three missions, one island: the volcanic island of Cinder Reef at golden hour —
a river valley with six glowing rings, a town with lit windows, a runway, a
lighthouse, blacksand beaches, and a storm wall that waits, then sweeps in.
Fuel drains with throttle, hard banks bleed speed, and a hard landing costs you
airframe. Land on the runway to refuel and patch up.

## Layout

- `main.ts` — the program that hands the game in (Node 22, standard library only)
- `game/` — the playable game as static files (`index.html` + `src/`, three.js
  vendored as `game/vendor/three.module.min.js` + `three.core.min.js`, MIT)
- `screenshots/` — 4 real renders of the game running
- `vendor/makefun-game.ts` — the kit's library, unchanged
- `serve.ts` — local static server for play-testing

## Capture mode

`game/index.html?shot=cover|drop|storm|cockpit&seed=1` loads a deterministic
state for repeatable screenshots — the game stays live, only the starting
state is fixed.

---

<sub>Entered on [make.fun](https://make.fun/?ref=kavivenn-blip&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
