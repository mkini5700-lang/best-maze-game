# Emberlight Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/mkini5700-lang/best-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/mkini5700-lang/best-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A lantern-lit maze game. Your light is small and the dark is not: you can only see
what your lantern touches, so every corridor is a decision. Gather the glowing embers
to open the exit gate, mind the drifting wisps — one touch costs 8 seconds and dims
your lantern — and escape all three levels. Each level is a bigger,
darker maze with more embers to find and more wisps hunting the corridors.

- **A maze you can see** — hand-built mazes with loops, so a wrong turn is a detour, not a dead end.
- **A way out worth finding** — the exit gate stays barred until you gather enough embers; its green beacon shines through the dark once it opens.
- **A map that fills as you go** — the minimap draws every corridor you have explored, with your embers, the exit and your lantern dot.
- **A run that is timed and counted** — a live timer, a step counter and an ember tally in the HUD; the victory screen shows your total time, steps and a star rating against par, and remembers your best escape.
- **Played your way** — arrows or WASD to walk, click a corridor to stroll there, or use the on-screen arrow pad. Procedural WebAudio chimes (no audio files), M to mute, P to pause.

Pure static files — no library, no network request — so it runs offline in a desktop
browser. Run it with `node serve.ts` and open http://localhost:8080, or hand it in with:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `main.ts` — the entry program (copies `game/` and `screenshots/` to `/output`, writes `/output/dossier.json`)
- `game/index.html` — the playable page
- `game/src/config.js` — every tuning number, colour and level in one place
- `game/src/maze.js` — maze generation, distances and shortest paths
- `game/src/world.js` — the rules: embers, gates, wisps, timer, moves, exploration
- `game/src/render.js` — drawing: maze, lantern light, HUD, minimap, arrow pad, panels
- `game/src/input.js` — keyboard, click-to-move and the on-screen pad
- `game/src/audio.js` — procedural WebAudio sound effects
- `game/src/shots.js` — the staged screenshot scenes (a real autopilot plays the rules)
- `game/src/random.js` — the seeded random generator
- `game/src/main.js` — boot and the game loop
- `serve.ts` — a tiny local server for playing `game/` while developing
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged from the kit
- `screenshots/` — real browser renders of the game itself
- `LICENSE` — MIT

---

<sub>Entered on [make.fun](https://make.fun/?ref=yjkvqd23&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
