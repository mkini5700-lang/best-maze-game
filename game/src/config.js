// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How fast the lantern keeper walks, in maze cells per second. */
export const WALK_CELLS_PER_SECOND = 7;

/** Seconds a wisp waits between drifts. */
export const WISP_STEP_SECONDS = 0.7;

/** Time penalty, in seconds, for blundering into a wisp. */
export const WISP_TIME_PENALTY = 8;

/** Seconds the lantern stays dimmed after a wisp hit. */
export const DIM_SECONDS = 2;

/** The three levels: maze size, embers hidden, embers the exit gate demands, wisps. */
export const LEVELS = [
  { cols: 15, rows: 11, embers: 5, embersRequired: 3, wisps: 2, parSeconds: 75 },
  { cols: 21, rows: 15, embers: 7, embersRequired: 5, wisps: 4, parSeconds: 150 },
  { cols: 27, rows: 19, embers: 9, embersRequired: 7, wisps: 6, parSeconds: 240 },
];

/** Radius of the lantern's light, in pixels, at full brightness. */
export const LIGHT = { player: 185, ember: 64, exit: 110, exitClosed: 46, wisp: 54 };

export const PALETTE = {
  backdrop: '#07060d',
  night: '#0a0817',
  floor: '#2e2620',
  floorAlt: '#332b24',
  floorEdge: '#241d18',
  wall: '#191425',
  wallTop: '#2c2140',
  wallFace: '#120e1c',
  hud: '#14101f',
  hudLine: '#2e2547',
  text: '#f5ead2',
  muted: '#a89a80',
  gold: '#f2b13c',
  ember: '#ff9a2e',
  emberCore: '#ffd98a',
  exit: '#7fe08a',
  exitBeam: '#b6f2c0',
  wisp: '#b678f2',
  player: '#ffe9b0',
  cloak: '#7a4a21',
  minimapWall: '#3a2f52',
  minimapFloor: '#8a7a5e',
  danger: '#ff5d5d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best total time is kept between visits (this browser only). */
export const BEST_KEY = 'emberlight-maze.best-seconds';
