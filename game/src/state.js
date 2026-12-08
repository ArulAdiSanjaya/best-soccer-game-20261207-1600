// KAMPUNG KICKOFF — state.js
// One job: the shape of a match — the teams, the players, the ball, the
// clock and the stats — and the functions that build it and reset it for a
// kickoff. No rendering, no input, no AI here.

import {
  PITCH, GOAL_MOUTH, FORMATION, PLAYER_NAMES, TEAMS, TUNING,
  MATCH_SECONDS, PLAYER_RADIUS, BALL_RADIUS,
} from './config.js';
import { mulberry32, range } from './rng.js';

export const PHASES = {
  TITLE: 'title',
  PLAYING: 'playing',
  GOAL: 'goal',
  KICKOFF: 'kickoff',
  FULLTIME: 'fulltime',
};

/** Build one player on a team, standing on its formation anchor. */
function makePlayer(teamId, slot, rng) {
  const team = TEAMS[teamId];
  const anchor = FORMATION[slot];
  // Anchors are fractions from a team's own goal: home defends the left
  // goal and attacks right, away mirrors it.
  const fx = teamId === 'home' ? anchor.x : 1 - anchor.x;
  const homeX = PITCH.x + fx * PITCH.w;
  return {
    team: teamId,
    slot,
    role: anchor.role,
    number: anchor.number,
    name: PLAYER_NAMES[teamId][slot],
    x: homeX,
    y: PITCH.y + anchor.y * PITCH.h,
    vx: 0,
    vy: 0,
    dir: team.attackDir,
    stamina: TUNING.staminaMax,
    sprinting: false,
    tackleCooldown: 0,
    aiWait: range(rng, 0, TUNING.aiReactionSeconds),
    homeX,
    homeY: PITCH.y + anchor.y * PITCH.h,
  };
}

/** Build one team: five players on their formation anchors. */
function makeTeam(teamId, rng) {
  return FORMATION.map((_, slot) => makePlayer(teamId, slot, rng));
}

/** A fresh match. `seed` drives the crowd, the kickoff bounce and AI. */
export function createMatch(seed = 7) {
  const rng = mulberry32(seed);
  const match = {
    seed,
    rng,
    phase: PHASES.TITLE,
    phaseTime: 0,
    clock: 0, // match-minutes played (1 real second = 1 minute)
    score: { home: 0, away: 0 },
    stats: {
      home: { shots: 0, passes: 0, possession: 0 },
      away: { shots: 0, passes: 0, possession: 0 },
    },
    teams: {
      home: makeTeam('home', rng),
      away: makeTeam('away', rng),
    },
    ball: {
      x: PITCH.x + PITCH.w / 2,
      y: PITCH.y + PITCH.h / 2,
      vx: 0,
      vy: 0,
      z: 0, // height above the grass: shots rise, then gravity pulls down
      vz: 0,
      owner: null, // the player dribbling it, or null while it travels
      lastTouch: 'home',
      shotId: 0, // increments on every shot, so a keeper decides once per shot
    },
    controlled: null, // the Rovers player the human drives
    lastShooter: null, // who took the shot that is still travelling
    goalScorer: null,
    goalTeam: null,
    overBar: false,
    crowdExcitement: 0.25,
    confetti: [],
    message: null,
    messageTime: 0,
    paused: false,
    startedAt: 0,
    winner: null,
  };
  match.controlled = match.teams.home[4];
  return match;
}

/** Put every player back on its anchor and the ball on the centre spot. */
export function resetKickoff(match, possessingTeam) {
  const { teams, ball } = match;
  for (const teamId of ['home', 'away']) {
    for (const player of teams[teamId]) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.dir = TEAMS[teamId].attackDir;
      player.stamina = TUNING.staminaMax;
      player.tackleCooldown = 0;
    }
  }
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH.y + PITCH.h / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = possessingTeam;
  // The possessing team's forward takes the kickoff.
  const forward = teams[possessingTeam][4];
  forward.x = ball.x - TEAMS[possessingTeam].attackDir * (PLAYER_RADIUS + BALL_RADIUS + 2);
  forward.y = ball.y;
  ball.owner = forward;
  if (possessingTeam === 'home') match.controlled = forward;
  match.goalScorer = null;
  match.goalTeam = null;
  match.overBar = false;
}

/** Start the match from the title screen. */
export function startMatch(match) {
  match.phase = PHASES.KICKOFF;
  match.phaseTime = 0;
  match.clock = 0;
  match.score.home = 0;
  match.score.away = 0;
  match.stats.home.shots = 0;
  match.stats.home.passes = 0;
  match.stats.home.possession = 0;
  match.stats.away.shots = 0;
  match.stats.away.passes = 0;
  match.stats.away.possession = 0;
  match.winner = null;
  match.confetti = [];
  match.crowdExcitement = 0.25;
  resetKickoff(match, 'home');
  showMessage(match, 'KICK-OFF!', 1.2);
}

/** A big centre-screen message that fades on its own. */
export function showMessage(match, text, seconds = 1.2) {
  match.message = text;
  match.messageTime = seconds;
}

/** The clock as the scoreboard shows it: MM:SS of match-minutes. */
export function clockText(match) {
  const total = Math.min(Math.floor(match.clock), MATCH_SECONDS);
  const minutes = Math.floor(total);
  const seconds = Math.floor((match.clock - minutes) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Which team the ball's owner plays for, or the last team to touch it. */
export function ballTeam(match) {
  if (match.ball.owner) return match.ball.owner.team;
  return match.ball.lastTouch;
}

/** The goal mouth, as a y-range on the pitch. */
export function goalMouth() {
  const cy = PITCH.y + PITCH.h / 2;
  return { y0: cy - GOAL_MOUTH / 2, y1: cy + GOAL_MOUTH / 2, cy };
}
