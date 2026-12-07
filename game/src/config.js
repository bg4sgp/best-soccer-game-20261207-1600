// Every tuning number and colour for Sunset Meadow Cup, in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const PITCH = {
  width: 1280,
  height: 720,
  // The white boundary lines sit this far inside the canvas edge.
  marginX: 64,
  marginY: 56,
  goalDepth: 34,
  goalMouth: 190,
  boxDepth: 150,
  boxWidth: 330,
};

export const STEP = 1 / 60;

/** A full match lasts three minutes of play, clock counting up. */
export const MATCH_SECONDS = 180;
/** How long the GOAL banner freezes play after a goal, in seconds. */
export const GOAL_PAUSE = 2.4;
/** How long the kickoff countdown shows after a goal or at the start. */
export const KICKOFF_PAUSE = 1.2;

export const TEAM_HOME = {
  name: 'Ember Foxes',
  short: 'FOX',
  shirt: '#e8542f',
  trim: '#ffd166',
  shorts: '#7a2d12',
  keeper: '#f2c94c',
};
export const TEAM_AWAY = {
  name: 'Azure Herons',
  short: 'HER',
  shirt: '#2f7fe8',
  trim: '#bfe3ff',
  shorts: '#123a6e',
  keeper: '#37c978',
};

export const PLAYER = {
  radius: 17,
  // Outfield top speed, pixels per second.
  speed: 265,
  // How quickly a player reaches top speed.
  accel: 2400,
  // Goalkeepers are a touch quicker over short bursts.
  keeperSpeed: 330,
  // Seconds between one player's kicks, so the ball is not machine-gunned.
  kickCooldown: 0.22,
  // A kick's base strength; a shot adds more.
  kickPower: 520,
  shotPower: 880,
  passPower: 620,
};

export const BALL = {
  radius: 11,
  // Fraction of speed kept each second while rolling.
  friction: 0.42,
  maxSpeed: 1150,
};

export const PALETTE = {
  grassA: '#3f9e4d',
  grassB: '#379245',
  line: '#f4f8f4',
  net: '#e8eef2',
  post: '#ffffff',
  ball: '#f8f8f2',
  ballMark: '#22242a',
  hud: '#101820',
  hudText: '#f2f5f0',
  banner: '#101820',
  title: '#fff7e6',
  muted: '#c8d2c8',
  highlight: '#ffd166',
  shadow: 'rgba(0, 0, 0, 0.28)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const BEST_KEY = 'sunset-meadow-cup.best';
