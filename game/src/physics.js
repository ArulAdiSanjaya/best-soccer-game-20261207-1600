// KAMPUNG KICKOFF — physics.js
// One job: how things move. The ball's friction, bounce and rising shots,
// the goal-line checks, and the keeper's save. Street rules: the touchlines
// are walls, so the ball only ever leaves through a goal mouth.

import {
  PITCH, GOAL_DEPTH, CROSSBAR_Z, TUNING, PLAYER_RADIUS, BALL_RADIUS,
} from './config.js';
import { goalMouth } from './state.js';

export const BALL_EVENTS = {
  NONE: 'none',
  GOAL_HOME: 'goal-home',
  GOAL_AWAY: 'goal-away',
  OVER_BAR: 'over-bar',
  POST: 'post',
  WALL: 'wall',
  SAVE: 'save',
};

/** Move the ball one step. Returns what happened on the goal line. */
export function stepBall(match, dt, onEvent) {
  const ball = match.ball;
  if (ball.owner) {
    // Dribbling: the ball rides just ahead of its owner's feet.
    const p = ball.owner;
    ball.x = p.x + p.dir * (PLAYER_RADIUS + BALL_RADIUS - 2);
    ball.y = p.y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return BALL_EVENTS.NONE;
  }

  const decay = Math.exp(-TUNING.ballFriction * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= TUNING.gravityZ * dt;
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = 0;
  }

  const mouth = goalMouth();
  const leftLine = PITCH.x;
  const rightLine = PITCH.x + PITCH.w;

  // Goal lines: only the mouth lets the ball through, and only under the bar.
  if (ball.x - BALL_RADIUS <= leftLine) {
    if (ball.y >= mouth.y0 && ball.y <= mouth.y1 && ball.z < CROSSBAR_Z) {
      return BALL_EVENTS.GOAL_AWAY;
    }
    if (ball.y >= mouth.y0 && ball.y <= mouth.y1 && ball.z >= CROSSBAR_Z) {
      return BALL_EVENTS.OVER_BAR;
    }
    ball.x = leftLine + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.7;
    onEvent(BALL_EVENTS.WALL);
  }
  if (ball.x + BALL_RADIUS >= rightLine) {
    if (ball.y >= mouth.y0 && ball.y <= mouth.y1 && ball.z < CROSSBAR_Z) {
      return BALL_EVENTS.GOAL_HOME;
    }
    if (ball.y >= mouth.y0 && ball.y <= mouth.y1 && ball.z >= CROSSBAR_Z) {
      return BALL_EVENTS.OVER_BAR;
    }
    ball.x = rightLine - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.7;
    onEvent(BALL_EVENTS.WALL);
  }

  // The touchlines are walls in street soccer: the ball bounces back in.
  if (ball.y - BALL_RADIUS <= PITCH.y) {
    ball.y = PITCH.y + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.7;
    onEvent(BALL_EVENTS.WALL);
  }
  if (ball.y + BALL_RADIUS >= PITCH.y + PITCH.h) {
    ball.y = PITCH.y + PITCH.h - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.7;
    onEvent(BALL_EVENTS.WALL);
  }

  // The goal frames: the ball can clip a post and stay in play.
  const postHit = checkPost(ball, leftLine, mouth) || checkPost(ball, rightLine, mouth);
  if (postHit) onEvent(BALL_EVENTS.POST);
  return BALL_EVENTS.NONE;
}

/** Bounce the ball off a goal post (a small circle at each mouth corner). */
function checkPost(ball, lineX, mouth) {
  for (const py of [mouth.y0, mouth.y1]) {
    const dx = ball.x - lineX;
    const dy = ball.y - py;
    const dist = Math.hypot(dx, dy);
    const min = BALL_RADIUS + 4;
    if (dist < min && dist > 0.01) {
      const nx = dx / dist;
      const ny = dy / dist;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.x = lineX + nx * min;
        ball.y = py + ny * min;
      }
      return true;
    }
  }
  return false;
}

/** Move a player one step, keeping them inside the pitch and the nets out. */
export function stepPlayer(player, dt) {
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const minX = PITCH.x + PLAYER_RADIUS;
  const maxX = PITCH.x + PITCH.w - PLAYER_RADIUS;
  const minY = PITCH.y + PLAYER_RADIUS;
  const maxY = PITCH.y + PITCH.h - PLAYER_RADIUS;
  if (player.x < minX) player.x = minX;
  if (player.x > maxX) player.x = maxX;
  if (player.y < minY) player.y = minY;
  if (player.y > maxY) player.y = maxY;
}

/** Keep a player inside the pitch (a shove must never push one out). */
export function clampToPitch(player) {
  const minX = PITCH.x + PLAYER_RADIUS;
  const maxX = PITCH.x + PITCH.w - PLAYER_RADIUS;
  const minY = PITCH.y + PLAYER_RADIUS;
  const maxY = PITCH.y + PITCH.h - PLAYER_RADIUS;
  if (player.x < minX) player.x = minX;
  if (player.x > maxX) player.x = maxX;
  if (player.y < minY) player.y = minY;
  if (player.y > maxY) player.y = maxY;
}

/** Keep two players from standing inside each other. */
export function separatePlayers(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = PLAYER_RADIUS * 2 - 2;
  if (dist < min && dist > 0.01) {
    const push = (min - dist) / 2;
    const nx = dx / dist;
    const ny = dy / dist;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;
    clampToPitch(a);
    clampToPitch(b);
  }
}

/**
 * The keeper's save: when the ball is flying at the keeper's goal and close
 * enough, the keeper smothers it — the ball pops loose in front of goal.
 * Returns true when a save happened.
 */
export function keeperSave(match, keeper, rng) {
  const ball = match.ball;
  if (ball.owner || ball.z > CROSSBAR_Z + 6) return false;
  const goalX = keeper.team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
  const closingIn = keeper.team === 'home' ? ball.vx < -80 : ball.vx > 80;
  if (!closingIn) return false;
  const dist = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
  if (dist > TUNING.gkSaveRange) return false;
  // One decision per shot: the keeper either gets there or he does not.
  // (Without this, a frame-by-frame roll would save nearly every shot.)
  if (keeper.lastShotId === ball.shotId) return false;
  keeper.lastShotId = ball.shotId;
  // A slow ball is an easy take; a rocket sometimes beats the keeper.
  // Judge the strike speed, not the speed after friction bled it.
  const speed = ball.shotSpeed ?? Math.hypot(ball.vx, ball.vy);
  const saveChance = speed > 700 ? 0.35 : 0.85;
  if (rng() > saveChance) return false;
  const dir = keeper.team === 'home' ? 1 : -1;
  ball.vx = dir * (140 + rng() * 120);
  ball.vy = (rng() - 0.5) * 260;
  ball.vz = 40 + rng() * 60;
  ball.lastTouch = keeper.team;
  return true;
}

/** A loose ball rolls to a stop; a nearby player claims it. */
export function claimBall(match, player) {
  const ball = match.ball;
  if (ball.owner) return false;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 420) return false; // too hot to control
  const dist = Math.hypot(ball.x - player.x, ball.y - player.y);
  if (dist > TUNING.controlRange || ball.z > 10) return false;
  ball.owner = player;
  ball.lastTouch = player.team;
  return true;
}
