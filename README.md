# Tumbleworks — a build-and-break physics yard

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/arnoldswingtaiger/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/arnoldswingtaiger/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox that plays offline in a desktop browser — entered in
the make.fun bounty
[best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

Build with planks, beams, steel bars, stone blocks, crates, balls, wheels,
ropes and an anvil, bolt parts together with pins, then press RUN and watch
gravity do its work: bridges sag, towers wobble and collapse, carts roll
off the ramp and sail over the gap. Three challenges give the yard a goal:

- **Bridge the Gap** — span the pit and hold the anvil for 5 seconds.
- **Tower Up** — stack parts as tall as you can and keep them standing.
- **Rover Run** — build a wheeled cart and roll it past the far flag.

## How to play

- **Click a part in the toolbar**, then click the yard to place it.
- **Drag** a placed part to move it; **R** rotates it while placing.
- **P** drops a pin where two parts touch, bolting them together.
- **Space** runs or pauses the simulation; **C** clears the yard.
- **1 / 2 / 3** switch challenge; **G** drops a test ball while running;
  **M** mutes; **Delete** removes the part under the mouse.
- Pick the **rope** in the toolbar, click one part, release on another
  to tie them together — ropes pull, never push, and snap if overloaded.

The physics is a small engine written for this game (circles and boxes,
gravity, friction, restitution, pins and ropes) with a fixed timestep and a
seeded random source, so the staged scenes replay exactly.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network requests.
Sounds are synthesized live with WebAudio — there are no audio files.

## Screenshots

The four screenshots in `screenshots/` are frames the game stages itself:
`?shot=cover`, `?shot=vehicle`, `?shot=bridge` and `?shot=toolbar`
(see `shots.json`). Each one builds a real setup with the game's own
placement calls and runs the real simulation forward before the capture.
