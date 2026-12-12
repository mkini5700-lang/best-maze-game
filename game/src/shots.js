// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world, steered by an autopilot that walks the shortest path to the nearest
// ember and then to the exit, steering around wisps — so the frame is what a real game
// looks like, and the same seed always gives the same frame.

import { LEVELS, STEP } from './config.js';
import { cellKey, shortestPath } from './maze.js';
import { EVENT_EMBER, EVENT_GATE, EVENT_LEVEL, EVENT_WIN, EVENT_WISP } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/** Cells the autopilot refuses to walk through: wisps and their neighbours. */
function wispDanger(world) {
  const blocked = new Set();
  const state = world.state;
  for (const wisp of state.wisps) {
    blocked.add(cellKey(wisp.x, wisp.y));
    for (const step of [{ dx: 0, dy: -1 }, { dx: 1, dy: 0 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }]) {
      blocked.add(cellKey(wisp.x + step.dx, wisp.y + step.dy));
    }
  }
  return blocked;
}

/** One autopilot decision: the next step toward the nearest ember, else toward the exit. */
function autopilot(world) {
  const state = world.state;
  const blocked = wispDanger(world);
  let target = null;
  let bestLength = Infinity;
  for (const ember of state.embers) {
    if (ember.taken) continue;
    // Prefer a route that keeps clear of wisps, but never refuse the only route:
    // a wisp can sit in a one-cell corridor, and standing still loses more than a bump.
    let path = shortestPath(state.grid, state.player.cx, state.player.cy, ember.x, ember.y, blocked);
    if (path.length === 0) path = shortestPath(state.grid, state.player.cx, state.player.cy, ember.x, ember.y, null);
    if (path.length > 0 && path.length < bestLength) {
      bestLength = path.length;
      target = path;
    }
  }
  if (target === null && state.gateOpen) {
    target = shortestPath(state.grid, state.player.cx, state.player.cy, state.exit.x, state.exit.y, blocked);
    if (target.length === 0) {
      target = shortestPath(state.grid, state.player.cx, state.player.cy, state.exit.x, state.exit.y, null);
    }
  }
  if (target === null || target.length === 0) return { dx: 0, dy: 0 };
  const next = target[0];
  // Never walk into a wisp: wait a beat and let it drift on, as a careful player would.
  for (const wisp of state.wisps) {
    if (wisp.x === next.x && wisp.y === next.y) return { dx: 0, dy: 0 };
  }
  return { dx: Math.sign(next.x - state.player.cx), dy: Math.sign(next.y - state.player.cy) };
}

function playFor(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  let direction = { dx: 0, dy: 0 };
  for (let i = 0; i < steps; i += 1) {
    // The autopilot only needs a fresh decision when the keeper stands on a cell.
    if (world.state.player.progress >= 1) direction = autopilot(world);
    world.step(STEP, direction);
    if (world.state.finished) break;
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it, the best time to show and the toast line, if any.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // Title over the first maze, the keeper already a few steps in. The run's clock
    // is wound back so the title shows a fresh 0:00.
    playFor(world, 6);
    world.state.time = 0;
    world.state.moves = 0;
    world.state.totalMoves = 0;
    world.state.levelTime = 0;
    return { screen: SCREEN_TITLE, best: 0, toast: null };
  }
  if (name === 'play') {
    // Midway through level 2: the map half-filled, some embers gathered, wisps about.
    playFor(world, 45);
    return { screen: SCREEN_PLAY, best: 0, toast: null };
  }
  // End: a full escape, so the victory panel shows real totals.
  const limit = 60000;
  let direction = { dx: 0, dy: 0 };
  for (let i = 0; i < limit; i += 1) {
    if (world.state.player.progress >= 1) direction = autopilot(world);
    const events = world.step(STEP, direction);
    if (events & EVENT_WIN) break;
    // A wisp can drop an ember far away; the autopilot re-routes to it, so this loop
    // always finishes, but cap it so a staging run can never hang.
    void events;
    void EVENT_EMBER;
    void EVENT_GATE;
    void EVENT_LEVEL;
    void EVENT_WISP;
  }
  return { screen: world.state.finished ? SCREEN_WIN : SCREEN_PLAY, best: world.state.time, toast: null };
}
