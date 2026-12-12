// The game's rules and state, with no drawing and no browser in it: the maze, the lantern
// keeper, the embers and the exit gate, the drifting wisps, the timer, the move counter and
// the map that fills in as you explore. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing about screens
// or sound. Nothing here allocates after createWorld returns (except the small sets the
// level builder fills once per level).

import { DIM_SECONDS, LEVELS, STEP, WALK_CELLS_PER_SECOND, WISP_STEP_SECONDS, WISP_TIME_PENALTY } from './config.js';
import { cellKey, distancesFrom, floorCells, FLOOR, generateMaze, shortestPath } from './maze.js';
import { randomInt } from './random.js';

export const EVENT_EMBER = 1;
export const EVENT_GATE = 2;
export const EVENT_WISP = 4;
export const EVENT_LEVEL = 8;
export const EVENT_WIN = 16;
export const EVENT_BUMP = 32;

const START = { x: 1, y: 1 };

function neighboursOf(grid, x, y) {
  const out = [];
  const steps = [
    { dx: 0, dy: -1 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
  ];
  for (const s of steps) {
    const nx = x + s.dx;
    const ny = y + s.dy;
    if (ny >= 0 && ny < grid.length && nx >= 0 && nx < grid[0].length && grid[ny][nx] === FLOOR) {
      out.push({ x: nx, y: ny });
    }
  }
  return out;
}

export function createWorld(random) {
  const state = {
    levelIndex: 0,
    level: LEVELS[0],
    grid: [],
    cols: 0,
    rows: 0,
    exit: { x: 1, y: 1 },
    embers: [],
    embersCollected: 0,
    wisps: [],
    player: { cx: START.x, cy: START.y, tx: START.x, ty: START.y, progress: 1, fromX: START.x, fromY: START.y },
    path: [],
    explored: new Set(),
    time: 0,
    moves: 0,
    totalMoves: 0,
    totalEmbers: 0,
    dimmed: 0,
    shake: 0,
    gateOpen: false,
    finished: false,
    levelTime: 0,
  };

  function markExplored(x, y) {
    state.explored.add(cellKey(x, y));
    for (const n of neighboursOf(state.grid, x, y)) state.explored.add(cellKey(n.x, n.y));
  }

  function scatterEmbers() {
    const { dist } = distancesFrom(state.grid, START.x, START.y);
    const far = floorCells(state.grid).filter((c) => {
      const d = dist.get(cellKey(c.x, c.y));
      return d !== undefined && d >= 6 && !(c.x === state.exit.x && c.y === state.exit.y);
    });
    const placed = [];
    const pool = [...far];
    while (placed.length < state.level.embers && pool.length > 0) {
      const pick = pool.splice(randomInt(random, pool.length), 1)[0];
      placed.push({ x: pick.x, y: pick.y, taken: false, bob: random() * Math.PI * 2 });
    }
    return placed;
  }

  function scatterWisps() {
    const { dist } = distancesFrom(state.grid, START.x, START.y);
    const far = floorCells(state.grid).filter((c) => {
      const d = dist.get(cellKey(c.x, c.y));
      return d !== undefined && d >= 8 && !(c.x === state.exit.x && c.y === state.exit.y);
    });
    const placed = [];
    const pool = [...far];
    while (placed.length < state.level.wisps && pool.length > 0) {
      const pick = pool.splice(randomInt(random, pool.length), 1)[0];
      placed.push({ x: pick.x, y: pick.y, timer: random() * WISP_STEP_SECONDS });
    }
    return placed;
  }

  function buildLevel(index) {
    state.levelIndex = index;
    state.level = LEVELS[index];
    state.grid = generateMaze(state.level.cols, state.level.rows, random);
    state.cols = state.level.cols;
    state.rows = state.level.rows;
    const { farthest } = distancesFrom(state.grid, START.x, START.y);
    state.exit = { x: farthest.x, y: farthest.y };
    state.embers = scatterEmbers();
    state.embersCollected = 0;
    state.wisps = scatterWisps();
    state.player = { cx: START.x, cy: START.y, tx: START.x, ty: START.y, progress: 1, fromX: START.x, fromY: START.y };
    state.path = [];
    state.explored = new Set();
    state.levelTime = 0;
    state.dimmed = 0;
    state.gateOpen = false;
    markExplored(START.x, START.y);
  }

  function reset() {
    state.time = 0;
    state.moves = 0;
    state.totalMoves = 0;
    state.totalEmbers = 0;
    state.finished = false;
    state.shake = 0;
    buildLevel(0);
  }

  /** Queue a click-to-move route: the shortest path to (x, y), steering around wisps. */
  function walkTo(x, y) {
    if (x < 0 || y < 0 || x >= state.cols || y >= state.rows) return false;
    if (state.grid[y][x] !== FLOOR) return false;
    const blocked = new Set();
    for (const w of state.wisps) blocked.add(cellKey(w.x, w.y));
    const path = shortestPath(state.grid, state.player.cx, state.player.cy, x, y, blocked);
    if (path.length === 0 && !(x === state.player.cx && y === state.player.cy)) return false;
    state.path = path;
    return true;
  }

  function wispHit() {
    // A wisp touch costs time and light, never an ember: losing an ember to a random
    // drift would send the keeper on a long re-collection trek, and a wrong turn
    // should sting, not spiral.
    state.time += WISP_TIME_PENALTY;
    state.dimmed = DIM_SECONDS;
    state.shake = 0.45;
  }

  function arriveAtCell() {
    const p = state.player;
    p.cx = p.tx;
    p.cy = p.ty;
    p.progress = 1;
    state.moves += 1;
    state.totalMoves += 1;
    markExplored(p.cx, p.cy);
    let events = 0;
    for (const ember of state.embers) {
      if (!ember.taken && ember.x === p.cx && ember.y === p.cy) {
        ember.taken = true;
        state.embersCollected += 1;
        state.totalEmbers += 1;
        events |= EVENT_EMBER;
        if (state.embersCollected >= state.level.embersRequired && !state.gateOpen) {
          state.gateOpen = true;
          events |= EVENT_GATE;
        }
        break;
      }
    }
    for (const wisp of state.wisps) {
      if (wisp.x === p.cx && wisp.y === p.cy) {
        wispHit();
        events |= EVENT_WISP;
        break;
      }
    }
    if (p.cx === state.exit.x && p.cy === state.exit.y) {
      if (!state.gateOpen) {
        events |= EVENT_BUMP;
      } else if (state.levelIndex + 1 < LEVELS.length) {
        buildLevel(state.levelIndex + 1);
        events |= EVENT_LEVEL;
      } else {
        state.finished = true;
        events |= EVENT_WIN;
      }
    }
    return events;
  }

  function tryStep(dx, dy) {
    const p = state.player;
    if (p.progress < 1) return false;
    const nx = p.cx + dx;
    const ny = p.cy + dy;
    if (nx < 0 || ny < 0 || nx >= state.cols || ny >= state.rows) return false;
    if (state.grid[ny][nx] !== FLOOR) return false;
    if (nx === state.exit.x && ny === state.exit.y && !state.gateOpen) return false;
    p.fromX = p.cx;
    p.fromY = p.cy;
    p.tx = nx;
    p.ty = ny;
    p.progress = 0;
    return true;
  }

  /**
   * One fixed step. `direction` is {dx, dy} from held keys (or {0,0}); the keeper walks
   * one cell at a time, following a queued click route when no key is held.
   */
  function step(dt, direction) {
    let events = 0;
    state.time += dt;
    state.levelTime += dt;
    if (state.dimmed > 0) state.dimmed = Math.max(0, state.dimmed - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

    const p = state.player;
    if (p.progress < 1) {
      p.progress = Math.min(1, p.progress + dt * WALK_CELLS_PER_SECOND);
      if (p.progress >= 1) events |= arriveAtCell();
    } else if (direction && (direction.dx !== 0 || direction.dy !== 0)) {
      state.path = [];
      if (!tryStep(direction.dx, direction.dy)) events |= EVENT_BUMP;
    } else if (state.path.length > 0) {
      const next = state.path[0];
      const dx = Math.sign(next.x - p.cx);
      const dy = Math.sign(next.y - p.cy);
      if (tryStep(dx, dy)) state.path.shift();
      else state.path = [];
    }

    for (const wisp of state.wisps) {
      wisp.timer -= dt;
      if (wisp.timer > 0) continue;
      wisp.timer += WISP_STEP_SECONDS;
      const options = neighboursOf(state.grid, wisp.x, wisp.y)
        .filter((c) => !(c.x === state.exit.x && c.y === state.exit.y));
      if (options.length === 0) continue;
      const pick = options[randomInt(random, options.length)];
      wisp.x = pick.x;
      wisp.y = pick.y;
      if (wisp.x === p.cx && wisp.y === p.cy && p.progress >= 1) {
        wispHit();
        events |= EVENT_WISP;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, walkTo, buildLevel };
}
