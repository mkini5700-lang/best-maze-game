// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and win.
//
// ?seed=N fixes the maze layout. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUMP, EVENT_EMBER, EVENT_GATE, EVENT_LEVEL, EVENT_WIN, EVENT_WISP } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;
/** Seconds a level-change toast stays up. */
const TOAST_SECONDS = 2.5;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

// A handle for play-testing: the live world and screen, read-only from outside.
window.__ember = { world, get screen() { return currentScreen; }, seed };

let currentScreen = SCREEN_TITLE;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  currentScreen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, scene.toast, performance.now() / 1000, audio.isMuted());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let toast = null;
  let toastLeft = 0;
  let lastBumpAt = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    toast = null;
    screen = SCREEN_PLAY;
    currentScreen = screen;
    announce('Playing. Find the embers, open the gate, escape the maze.');
  }

  function endGame() {
    screen = SCREEN_WIN;
    currentScreen = screen;
    if (world.state.time < best || best === 0) {
      best = Math.floor(world.state.time);
      saveBest(best);
    }
    announce(`You escaped in ${Math.floor(world.state.time)} seconds. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_WIN) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        currentScreen = screen;
        announce('Playing.');
      }
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      currentScreen = screen;
      announce('Paused.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      currentScreen = screen;
      announce('Playing.');
    }
  }

  function handleClick() {
    const click = input.takeClick();
    if (click === null) return;
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_WIN) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const field = renderer.clickToField(click.x, click.y);
    const pad = renderer.hitPad(field.x, field.y);
    if (pad !== null) {
      // One step from the arrow pad, then let go.
      input.setPadDirection(pad);
      window.setTimeout(() => input.clearPadDirection(), 160);
      audio.click();
      return;
    }
    const cell = renderer.clickToCell(click.x, click.y, world.state);
    if (cell !== null && world.walkTo(cell.x, cell.y)) audio.click();
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const events = world.step(STEP, input.direction());
    const now = performance.now() / 1000;
    if (events & EVENT_EMBER) audio.ember();
    if (events & EVENT_GATE) {
      audio.gate();
      announce('The gate is open. Find the green door.');
    }
    if (events & EVENT_WISP) {
      audio.wisp();
      announce('A wisp caught you. Eight seconds lost.');
    }
    if (events & EVENT_BUMP && now - lastBumpAt > 0.25) {
      audio.bump();
      lastBumpAt = now;
    }
    if (events & EVENT_LEVEL) {
      audio.level();
      toast = `Level ${world.state.levelIndex + 1} — the dark grows deeper`;
      toastLeft = TOAST_SECONDS;
      announce(toast);
    }
    if (events & EVENT_WIN) {
      audio.win();
      endGame();
    }
  }

  function frame(nowMs) {
    requestAnimationFrame(frame);
    const dt = Math.min((nowMs - last) / 1000, MAX_FRAME);
    last = nowMs;
    accumulator += dt;
    handleActions();
    handleClick();
    if (toastLeft > 0) {
      toastLeft -= dt;
      if (toastLeft <= 0) toast = null;
    }
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, toast, nowMs / 1000, audio.isMuted());
  }

  // Leaving the tab pauses a running game rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      currentScreen = screen;
      announce('Paused.');
    }
  });

  announce('Emberlight Maze. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
