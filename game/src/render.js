// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. The maze is drawn in warm stone,
// then a night overlay is cut away around the lantern, the embers, the exit and the wisps,
// so the player only ever sees what their light touches. The HUD, the minimap that fills
// as you explore, the on-screen arrow pad and the panels are drawn on top of the night.

import { FIELD, FONT, LEVELS, LIGHT, PALETTE } from './config.js';
import { cellKey } from './maze.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';

const HUD_HEIGHT = 56;
const MAZE_TOP = 64;
const MAZE_BOTTOM = 712;
const MAZE_LEFT = 8;
const MAZE_RIGHT = 1272;

/** Maze geometry for a level: cell size in pixels and the maze's top-left corner. */
export function mazeGeometry(cols, rows) {
  const cell = Math.floor(Math.min((MAZE_RIGHT - MAZE_LEFT) / cols, (MAZE_BOTTOM - MAZE_TOP) / rows));
  const width = cell * cols;
  const height = cell * rows;
  return { cell, x: Math.floor((FIELD.width - width) / 2), y: MAZE_TOP + Math.floor((MAZE_BOTTOM - MAZE_TOP - height) / 2) };
}

function formatTime(seconds) {
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

function hashCell(x, y) {
  return (x * 31 + y * 17) % 2 === 0;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  // The night is painted on a second canvas once per frame and stamped over the maze.
  const night = document.createElement('canvas');
  const nightCtx = night.getContext('2d');
  let lastPad = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    night.width = FIELD.width;
    night.height = FIELD.height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline ?? 'alphabetic';
    context.fillText(value, x, y);
  }

  function cellCentre(geometry, x, y) {
    return { x: geometry.x + (x + 0.5) * geometry.cell, y: geometry.y + (y + 0.5) * geometry.cell };
  }

  function playerPixel(state, geometry) {
    const p = state.player;
    const fx = p.fromX + (p.tx - p.fromX) * p.progress;
    const fy = p.fromY + (p.ty - p.fromY) * p.progress;
    return { x: geometry.x + (fx + 0.5) * geometry.cell, y: geometry.y + (fy + 0.5) * geometry.cell };
  }

  function drawMaze(state, geometry, now) {
    const { grid, cols, rows } = state;
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const px = geometry.x + x * geometry.cell;
        const py = geometry.y + y * geometry.cell;
        if (grid[y][x] === 1) {
          context.fillStyle = hashCell(x, y) ? PALETTE.floor : PALETTE.floorAlt;
          context.fillRect(px, py, geometry.cell, geometry.cell);
          context.fillStyle = PALETTE.floorEdge;
          context.fillRect(px, py + geometry.cell - 2, geometry.cell, 2);
        } else {
          context.fillStyle = PALETTE.wallFace;
          context.fillRect(px, py, geometry.cell, geometry.cell);
          if (y === 0 || grid[y - 1][x] === 1) {
            context.fillStyle = PALETTE.wallTop;
            context.fillRect(px, py, geometry.cell, 4);
          }
          context.fillStyle = 'rgba(255,255,255,0.03)';
          context.fillRect(px + 3, py + 5, geometry.cell - 6, 2);
        }
      }
    }
    // Embers: pulsing coals that the lantern light will reveal.
    for (const ember of state.embers) {
      if (ember.taken) continue;
      const c = cellCentre(geometry, ember.x, ember.y);
      const pulse = 1 + 0.18 * Math.sin(now * 3 + ember.bob);
      const r = geometry.cell * 0.22 * pulse;
      const glow = context.createRadialGradient(c.x, c.y, 0, c.x, c.y, r * 3);
      glow.addColorStop(0, 'rgba(255,154,46,0.55)');
      glow.addColorStop(1, 'rgba(255,154,46,0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(c.x, c.y, r * 3, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.emberCore;
      context.beginPath();
      context.arc(c.x, c.y, r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.ember;
      context.beginPath();
      context.arc(c.x, c.y, r * 0.55, 0, Math.PI * 2);
      context.fill();
    }
    // The exit: a glowing doorway, barred until the gate opens.
    const exit = cellCentre(geometry, state.exit.x, state.exit.y);
    const beam = 0.5 + 0.3 * Math.sin(now * 2.2);
    if (state.gateOpen) {
      const glow = context.createRadialGradient(exit.x, exit.y, 0, exit.x, exit.y, geometry.cell * 1.6);
      glow.addColorStop(0, `rgba(127,224,138,${0.5 + beam * 0.3})`);
      glow.addColorStop(1, 'rgba(127,224,138,0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(exit.x, exit.y, geometry.cell * 1.6, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.exitBeam;
      context.fillRect(exit.x - geometry.cell * 0.08, geometry.y, geometry.cell * 0.16, exit.y - geometry.y);
    }
    const doorW = geometry.cell * 0.62;
    const doorH = geometry.cell * 0.78;
    context.fillStyle = state.gateOpen ? PALETTE.exit : '#3d5a40';
    context.fillRect(exit.x - doorW / 2, exit.y - doorH / 2, doorW, doorH);
    context.fillStyle = state.gateOpen ? '#eaffea' : '#22301f';
    context.fillRect(exit.x - doorW / 2 + 3, exit.y - doorH / 2 + 3, doorW - 6, doorH - 6);
    if (!state.gateOpen) {
      context.fillStyle = '#0c0a08';
      for (let i = -1; i <= 1; i += 1) {
        context.fillRect(exit.x + i * doorW / 4 - 2, exit.y - doorH / 2, 4, doorH);
      }
      text('🔒', exit.x, exit.y + 2, Math.round(geometry.cell * 0.4), '#f2b13c', 'center', 'middle');
    }
    // Wisps: drifting gloom that steals your embers and your time.
    for (const wisp of state.wisps) {
      const c = cellCentre(geometry, wisp.x, wisp.y);
      const wobble = Math.sin(now * 4 + wisp.x * 2 + wisp.y) * geometry.cell * 0.06;
      const glow = context.createRadialGradient(c.x, c.y + wobble, 0, c.x, c.y + wobble, geometry.cell * 0.9);
      glow.addColorStop(0, 'rgba(182,120,242,0.5)');
      glow.addColorStop(1, 'rgba(182,120,242,0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(c.x, c.y + wobble, geometry.cell * 0.9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.wisp;
      context.beginPath();
      context.arc(c.x, c.y + wobble, geometry.cell * 0.3, Math.PI, 0);
      context.lineTo(c.x + geometry.cell * 0.3, c.y + wobble + geometry.cell * 0.34);
      context.lineTo(c.x, c.y + wobble + geometry.cell * 0.18);
      context.lineTo(c.x - geometry.cell * 0.3, c.y + wobble + geometry.cell * 0.34);
      context.closePath();
      context.fill();
      context.fillStyle = '#efe6ff';
      context.beginPath();
      context.arc(c.x - geometry.cell * 0.11, c.y + wobble - geometry.cell * 0.04, geometry.cell * 0.05, 0, Math.PI * 2);
      context.arc(c.x + geometry.cell * 0.11, c.y + wobble - geometry.cell * 0.04, geometry.cell * 0.05, 0, Math.PI * 2);
      context.fill();
    }
    // The lantern keeper.
    const pp = playerPixel(state, geometry);
    const glow = context.createRadialGradient(pp.x, pp.y, 0, pp.x, pp.y, geometry.cell * 1.1);
    glow.addColorStop(0, 'rgba(255,220,140,0.5)');
    glow.addColorStop(1, 'rgba(255,220,140,0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(pp.x, pp.y, geometry.cell * 1.1, 0, Math.PI * 2);
    context.fill();
    const r = geometry.cell * 0.3;
    context.fillStyle = PALETTE.cloak;
    context.beginPath();
    context.moveTo(pp.x, pp.y - r * 1.15);
    context.lineTo(pp.x + r * 0.95, pp.y + r * 0.9);
    context.lineTo(pp.x - r * 0.95, pp.y + r * 0.9);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.arc(pp.x, pp.y - r * 0.55, r * 0.52, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(pp.x + r * 0.95, pp.y + r * 0.35, r * 0.3, 0, Math.PI * 2);
    context.fill();
  }

  function cutLight(x, y, radius) {
    const gradient = nightCtx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, 'rgba(0,0,0,1)');
    gradient.addColorStop(0.55, 'rgba(0,0,0,0.85)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    nightCtx.fillStyle = gradient;
    nightCtx.beginPath();
    nightCtx.arc(x, y, radius, 0, Math.PI * 2);
    nightCtx.fill();
  }

  function drawNight(state, geometry) {
    nightCtx.setTransform(1, 0, 0, 1, 0, 0);
    nightCtx.globalCompositeOperation = 'source-over';
    nightCtx.clearRect(0, 0, FIELD.width, FIELD.height);
    nightCtx.fillStyle = 'rgba(6,5,14,0.94)';
    nightCtx.fillRect(0, 0, FIELD.width, FIELD.height);
    nightCtx.globalCompositeOperation = 'destination-out';
    const pp = playerPixel(state, geometry);
    const dim = state.dimmed > 0 ? 0.55 : 1;
    cutLight(pp.x, pp.y, LIGHT.player * dim);
    for (const ember of state.embers) {
      if (ember.taken) continue;
      if (!state.explored.has(cellKey(ember.x, ember.y))) continue;
      const c = cellCentre(geometry, ember.x, ember.y);
      cutLight(c.x, c.y, LIGHT.ember);
    }
    const exit = cellCentre(geometry, state.exit.x, state.exit.y);
    cutLight(exit.x, exit.y, state.gateOpen ? LIGHT.exit : LIGHT.exitClosed);
    for (const wisp of state.wisps) {
      const c = cellCentre(geometry, wisp.x, wisp.y);
      cutLight(c.x, c.y, LIGHT.wisp);
    }
    context.drawImage(night, 0, 0);
  }

  function drawHud(state, muted) {
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, HUD_HEIGHT);
    context.fillStyle = PALETTE.hudLine;
    context.fillRect(0, HUD_HEIGHT - 2, FIELD.width, 2);
    text(`LEVEL ${state.levelIndex + 1} / ${LEVELS.length}`, 24, 35, 24, PALETTE.text, 'left', 'middle');
    text(`⏱ ${formatTime(state.time)}`, 250, 35, 24, PALETTE.text, 'left', 'middle');
    text(`STEPS ${state.moves}`, 430, 35, 24, PALETTE.text, 'left', 'middle');
    const emberText = `● EMBERS ${state.embersCollected} / ${state.level.embersRequired}`;
    text(emberText, 620, 35, 24, state.gateOpen ? PALETTE.exit : PALETTE.gold, 'left', 'middle');
    if (!state.gateOpen) {
      text(`The gate needs ${state.level.embersRequired - state.embersCollected} more ember${state.level.embersRequired - state.embersCollected === 1 ? '' : 's'}`, 880, 35, 20, PALETTE.muted, 'left', 'middle');
    } else {
      text('The gate is open — find the green door!', 880, 35, 20, PALETTE.exit, 'left', 'middle');
    }
  }

  function drawMinimap(state) {
    const cell = 7;
    const width = state.cols * cell;
    const height = state.rows * cell;
    const x = FIELD.width - width - 16;
    const y = HUD_HEIGHT + 12;
    context.fillStyle = 'rgba(10,8,20,0.82)';
    context.fillRect(x - 8, y - 8, width + 16, height + 30);
    context.strokeStyle = PALETTE.hudLine;
    context.lineWidth = 1;
    context.strokeRect(x - 8, y - 8, width + 16, height + 30);
    text('MAP', x, y - 12 + 8, 13, PALETTE.muted, 'left', 'middle');
    for (let my = 0; my < state.rows; my += 1) {
      for (let mx = 0; mx < state.cols; mx += 1) {
        if (!state.explored.has(cellKey(mx, my))) continue;
        context.fillStyle = state.grid[my][mx] === 1 ? PALETTE.minimapFloor : PALETTE.minimapWall;
        context.fillRect(x + mx * cell, y + my * cell, cell - 1, cell - 1);
      }
    }
    for (const ember of state.embers) {
      if (ember.taken || !state.explored.has(cellKey(ember.x, ember.y))) continue;
      context.fillStyle = PALETTE.ember;
      context.fillRect(x + ember.x * cell + 1, y + ember.y * cell + 1, cell - 2, cell - 2);
    }
    if (state.explored.has(cellKey(state.exit.x, state.exit.y))) {
      context.fillStyle = PALETTE.exit;
      context.fillRect(x + state.exit.x * cell - 1, y + state.exit.y * cell - 1, cell + 1, cell + 1);
    }
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(x + (state.player.cx + 0.5) * cell, y + (state.player.cy + 0.5) * cell, 4, 0, Math.PI * 2);
    context.fill();
  }

  function padButtons() {
    const size = 52;
    const gap = 8;
    const padRight = FIELD.width - 20;
    const padBottom = FIELD.height - 20;
    const total = size * 3 + gap * 2;
    const x0 = padRight - total;
    const y0 = padBottom - total;
    const step = size + gap;
    return {
      up: { x: x0 + step, y: y0, w: size, h: size, dx: 0, dy: -1, label: '▲' },
      left: { x: x0, y: y0 + step, w: size, h: size, dx: -1, dy: 0, label: '◀' },
      down: { x: x0 + step, y: y0 + step, w: size, h: size, dx: 0, dy: 1, label: '▼' },
      right: { x: x0 + step * 2, y: y0 + step, w: size, h: size, dx: 1, dy: 0, label: '▶' },
    };
  }

  function drawPad() {
    const buttons = padButtons();
    lastPad = buttons;
    for (const key of Object.keys(buttons)) {
      const b = buttons[key];
      context.fillStyle = 'rgba(20,16,31,0.85)';
      context.fillRect(b.x, b.y, b.w, b.h);
      context.strokeStyle = PALETTE.hudLine;
      context.lineWidth = 1;
      context.strokeRect(b.x, b.y, b.w, b.h);
      text(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 22, PALETTE.text, 'center', 'middle');
    }
  }

  /** Which arrow-pad button (if any) sits under a click in field coordinates. */
  function hitPad(x, y) {
    if (lastPad === null) return null;
    for (const key of Object.keys(lastPad)) {
      const b = lastPad[key];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return { dx: b.dx, dy: b.dy };
    }
    return null;
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const lineHeight = 32;
    const height = 150 + lines.length * lineHeight + 66;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(8,6,16,0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.hud;
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent ?? PALETTE.gold;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 72, 44, PALETTE.text, 'center', 'middle');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 122 + i * lineHeight, 21, PALETTE.muted, 'center', 'middle');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 22, PALETTE.gold, 'center', 'middle');
  }

  function starsFor(totalSeconds) {
    const par = LEVELS.reduce((sum, level) => sum + level.parSeconds, 0);
    if (totalSeconds <= par) return 3;
    if (totalSeconds <= par * 1.5) return 2;
    return 1;
  }

  /** Paint one frame: the maze, the night, the HUD, the minimap, the pad and any panel. */
  function draw(state, screen, best, toast, now, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * 10 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * 10 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    const geometry = mazeGeometry(state.cols, state.rows);
    drawMaze(state, geometry, now);
    if (screen === SCREEN_TITLE) {
      // The cover scene: lift the night so the whole maze shows behind the title panel.
      context.fillStyle = 'rgba(6,5,14,0.35)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    } else {
      drawNight(state, geometry);
    }
    drawHud(state, muted === true);
    drawMinimap(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawPad();
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBERLIGHT MAZE', [
        'A lantern-lit maze. Your light is small — the dark is not.',
        'Gather the embers to open the exit gate. Mind the wisps:',
        'one touch costs 8 seconds and dims your lantern.',
        'Arrows / WASD to walk · click a corridor to stroll there',
        'P to pause · M to mute the chimes',
        '3 levels, each bigger and darker than the last.',
        best > 0 ? `Best escape so far: ${formatTime(best)}` : 'No escape yet. The maze is waiting.',
      ], 'Press Space or click to begin', PALETTE.gold);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The dark will wait for you.'], 'Press P to keep walking', PALETTE.muted);
    } else if (screen === SCREEN_WIN) {
      const stars = starsFor(state.time);
      drawPanel('YOU ESCAPED!', [
        `All three levels, in ${formatTime(state.time)} and ${state.totalMoves} steps.`,
        `Embers gathered: ${state.totalEmbers}  ·  ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
        best > 0 ? `Best escape: ${formatTime(best)}` : '',
      ], 'Press Space to wander the maze again', PALETTE.exit);
    }
    if (toast !== null && screen === SCREEN_PLAY) {
      context.fillStyle = 'rgba(10,8,20,0.85)';
      const tw = 460;
      context.fillRect((FIELD.width - tw) / 2, 78, tw, 44);
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 1;
      context.strokeRect((FIELD.width - tw) / 2, 78, tw, 44);
      text(toast, FIELD.width / 2, 100, 21, PALETTE.text, 'center', 'middle');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    hitPad,
    /** Convert a click in CSS pixels to a maze cell, or null. */
    clickToCell(cssX, cssY, state) {
      const ratio = window.devicePixelRatio || 1;
      const fx = (cssX * ratio - view.x) / view.scale;
      const fy = (cssY * ratio - view.y) / view.scale;
      const geometry = mazeGeometry(state.cols, state.rows);
      const cx = Math.floor((fx - geometry.x) / geometry.cell);
      const cy = Math.floor((fy - geometry.y) / geometry.cell);
      if (cx < 0 || cy < 0 || cx >= state.cols || cy >= state.rows) return null;
      return { x: cx, y: cy };
    },
    /** Convert a click in CSS pixels to field coordinates (for pad hit-testing). */
    clickToField(cssX, cssY) {
      const ratio = window.devicePixelRatio || 1;
      return { x: (cssX * ratio - view.x) / view.scale, y: (cssY * ratio - view.y) / view.scale };
    },
  };
}
