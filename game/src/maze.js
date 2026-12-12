// Maze generation and pathfinding. A maze is a grid of walls (0) and floors (1), built by a
// recursive-backtracker walk over the odd cells, so every floor is reachable from every other.
// The same module also answers the questions the game and its autopilot need: the shortest
// path between two cells (breadth-first search) and the distance of every cell from a start.

import { randomInt } from './random.js';

export const WALL = 0;
export const FLOOR = 1;

const DIRECTIONS = [
  { dx: 0, dy: -2 },
  { dx: 2, dy: 0 },
  { dx: 0, dy: 2 },
  { dx: -2, dy: 0 },
];

const STEP_DIRECTIONS = [
  { dx: 0, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
];

export function cellKey(x, y) {
  return y * 1000 + x;
}

export function generateMaze(cols, rows, random) {
  const grid = [];
  for (let y = 0; y < rows; y += 1) grid.push(new Array(cols).fill(WALL));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = FLOOR;
  const seen = new Set([cellKey(1, 1)]);
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = [];
    for (const d of DIRECTIONS) {
      const nx = current.x + d.dx;
      const ny = current.y + d.dy;
      if (nx > 0 && nx < cols - 1 && ny > 0 && ny < rows - 1 && !seen.has(cellKey(nx, ny))) {
        options.push(d);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[randomInt(random, options.length)];
    const wallX = current.x + pick.dx / 2;
    const wallY = current.y + pick.dy / 2;
    grid[wallY][wallX] = FLOOR;
    const next = { x: current.x + pick.dx, y: current.y + pick.dy };
    grid[next.y][next.x] = FLOOR;
    seen.add(cellKey(next.x, next.y));
    stack.push(next);
  }
  // Knock a few extra doors through walls so the maze has loops: a wrong turn is a detour,
  // not a dead end you must retrace for a minute.
  const loops = Math.floor((cols * rows) / 90);
  for (let i = 0; i < loops; i += 1) {
    const x = 1 + randomInt(random, cols - 2);
    const y = 1 + randomInt(random, rows - 2);
    if (grid[y][x] !== WALL) continue;
    const horizontal = grid[y][x - 1] === FLOOR && grid[y][x + 1] === FLOOR;
    const vertical = grid[y - 1][x] === FLOOR && grid[y + 1][x] === FLOOR;
    if (horizontal !== vertical) grid[y][x] = FLOOR;
  }
  return grid;
}

/** All floor cells of the grid, as {x, y}. */
export function floorCells(grid) {
  const cells = [];
  for (let y = 0; y < grid.length; y += 1) {
    for (let x = 0; x < grid[0].length; x += 1) {
      if (grid[y][x] === FLOOR) cells.push({ x, y });
    }
  }
  return cells;
}

/**
 * Breadth-first distances from (sx, sy) over floor cells: a Map from cellKey to steps,
 * plus the farthest cell reached. Unreachable cells are absent.
 */
export function distancesFrom(grid, sx, sy) {
  const dist = new Map([[cellKey(sx, sy), 0]]);
  const queue = [{ x: sx, y: sy }];
  let farthest = { x: sx, y: sy, d: 0 };
  while (queue.length > 0) {
    const current = queue.shift();
    const d = dist.get(cellKey(current.x, current.y));
    for (const step of STEP_DIRECTIONS) {
      const nx = current.x + step.dx;
      const ny = current.y + step.dy;
      if (ny < 0 || ny >= grid.length || nx < 0 || nx >= grid[0].length) continue;
      if (grid[ny][nx] !== FLOOR || dist.has(cellKey(nx, ny))) continue;
      dist.set(cellKey(nx, ny), d + 1);
      queue.push({ x: nx, y: ny });
      if (d + 1 > farthest.d) farthest = { x: nx, y: ny, d: d + 1 };
    }
  }
  return { dist, farthest };
}

/**
 * Shortest path of cells from (sx, sy) to (tx, ty), not counting the start cell.
 * `blocked` is a Set of cellKeys to treat as walls (used to steer around wisps).
 * Returns [] when no path exists.
 */
export function shortestPath(grid, sx, sy, tx, ty, blocked) {
  if (sx === tx && sy === ty) return [];
  const cameFrom = new Map([[cellKey(sx, sy), null]]);
  const queue = [{ x: sx, y: sy }];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const step of STEP_DIRECTIONS) {
      const nx = current.x + step.dx;
      const ny = current.y + step.dy;
      const key = cellKey(nx, ny);
      if (ny < 0 || ny >= grid.length || nx < 0 || nx >= grid[0].length) continue;
      if (grid[ny][nx] !== FLOOR || cameFrom.has(key)) continue;
      if (blocked && blocked.has(key)) continue;
      cameFrom.set(key, current);
      if (nx === tx && ny === ty) {
        const path = [];
        let at = { x: tx, y: ty };
        while (!(at.x === sx && at.y === sy)) {
          path.unshift(at);
          at = cameFrom.get(cellKey(at.x, at.y));
        }
        return path;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return [];
}
