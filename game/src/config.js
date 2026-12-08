// KAMPUNG KICKOFF — config.js
// One job: every number that tunes the game — the pitch, the teams, the
// players, the ball and the match — in one place, so the rest of the code
// never hard-codes a dimension or a speed.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The pitch lives between the crowd stands. HUD sits above it, the control
// hint below it.
export const PITCH = { x: 64, y: 100, w: 1152, h: 572 };
export const HUD_H = 64;
export const CROWD_TOP = { y0: 68, y1: 94 };
export const CROWD_BOTTOM = { y0: 676, y1: 700 };
export const HINT_Y = 704;

export const GOAL_MOUTH = 150; // height of the goal mouth, in px
export const GOAL_DEPTH = 26; // how far the net sticks out past the line
export const CROSSBAR_Z = 26; // a shot higher than this at the line sails over

// A full match is 90 match-minutes and lasts 90 real seconds: one second
// of play is one minute on the clock.
export const MATCH_SECONDS = 90;
export const GOAL_CELEBRATION_SECONDS = 2.6;
export const KICKOFF_PAUSE_SECONDS = 1.2;

export const PLAYER_RADIUS = 15;
export const BALL_RADIUS = 8;

export const TEAMS = {
  home: {
    id: 'home',
    name: 'KAMPUNG ROVERS',
    short: 'ROV',
    kit: '#d92626',
    kitDark: '#8f1414',
    trim: '#ffd23e',
    attackDir: 1, // attacks the right-hand goal
  },
  away: {
    id: 'away',
    name: 'PASAR UNITED',
    short: 'PSR',
    kit: '#0e7c86',
    kitDark: '#07545c',
    trim: '#ffffff',
    attackDir: -1, // attacks the left-hand goal
  },
};

// Formation anchors, as fractions of the pitch (x along the attack
// direction, y across it). Five-a-side: keeper, two defenders, one
// midfielder, one forward. Numbers are the shirt numbers.
export const FORMATION = [
  { role: 'GK', number: 1, x: 0.04, y: 0.50 },
  { role: 'DEF', number: 2, x: 0.24, y: 0.28 },
  { role: 'DEF', number: 3, x: 0.24, y: 0.72 },
  { role: 'MID', number: 4, x: 0.48, y: 0.50 },
  { role: 'FWD', number: 5, x: 0.70, y: 0.50 },
];

export const PLAYER_NAMES = {
  home: ['Budi', 'Agus', 'Slamet', 'Joko', 'Rudi'],
  away: ['Dedi', 'Fajar', 'Eko', 'Hendra', 'Tono'],
};

export const TUNING = {
  runSpeed: 235,
  sprintMultiplier: 1.45,
  dribbleMultiplier: 0.86,
  tiredMultiplier: 0.78,
  staminaMax: 100,
  staminaDrainPerSecond: 34,
  staminaRegenPerSecond: 20,
  ballFriction: 0.92, // per second, exponential decay of ball speed
  ballMaxSpeed: 900,
  passSpeed: 560,
  shotMinPower: 420,
  shotMaxPower: 880,
  shotChargeSeconds: 0.8,
  shotRise: 210, // vertical speed given to a full-power shot
  gravityZ: 520,
  tackleRange: 30,
  tackleCooldownSeconds: 0.9,
  stealChance: 0.55,
  controlRange: 26,
  aiReactionSeconds: 0.12,
  gkSaveRange: 38,
};

export const CROWD_ROWS = 2;
export const CROWD_COUNT_TOP = 150;
export const CROWD_COUNT_BOTTOM = 150;
