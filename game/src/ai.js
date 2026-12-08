// KAMPUNG KICKOFF — ai.js
// One job: the brains of every player the human is not driving. Chasers
// press the ball, the rest hold a shape that shifts with play, keepers guard
// the line, and a ball-carrier dribbles, passes under pressure and shoots
// when the goal is in range. Same rules as the human: same speeds, same
// stamina, same tackles.

import {
  PITCH, TEAMS, TUNING, PLAYER_RADIUS,
} from './config.js';
import {
  choosePassTarget, passBall, shootBall, tackleAttempt,
  keeperAnchor, shiftedAnchor,
} from './actions.js';
import { stepPlayer, separatePlayers, claimBall } from './physics.js';
import { goalMouth } from './state.js';

/** Steer a player toward a point, sprinting when it matters. Returns speed used. */
function moveToward(match, player, tx, ty, dt, sprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    player.vx = 0;
    player.vy = 0;
    return 0;
  }
  let speed = TUNING.runSpeed;
  const tired = player.stamina < 25;
  if (player === match.ball.owner) speed *= TUNING.dribbleMultiplier;
  if (tired) speed *= TUNING.tiredMultiplier;
  player.sprinting = false;
  if (sprint && player.stamina > 1 && !tired) {
    speed *= TUNING.sprintMultiplier;
    player.sprinting = true;
    player.stamina = Math.max(0, player.stamina - TUNING.staminaDrainPerSecond * dt);
  } else {
    player.stamina = Math.min(TUNING.staminaMax, player.stamina + TUNING.staminaRegenPerSecond * dt);
  }
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
  player.dir = dx >= 0 ? 1 : -1;
  stepPlayer(player, dt);
  return speed;
}

/** The closest outfield player of a team to the ball. */
function nearestOutfield(match, teamId) {
  const ball = match.ball;
  let best = null;
  let bestDist = Infinity;
  for (const player of match.teams[teamId]) {
    if (player.role === 'GK') continue;
    const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  return { player: best, dist: bestDist };
}

/** What the AI ball-carrier does: dribble, pass under pressure, shoot in range. */
function carrierThink(match, player, dt) {
  const ball = match.ball;
  const team = TEAMS[player.team];
  const goalX = team.attackDir === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const goalDist = Math.hypot(goalX - player.x, (PITCH.y + PITCH.h / 2) - player.y);
  const foes = match.teams[player.team === 'home' ? 'away' : 'home'];
  let nearestFoe = Infinity;
  for (const foe of foes) {
    nearestFoe = Math.min(nearestFoe, Math.hypot(foe.x - player.x, foe.y - player.y));
  }

  // Shoot when the goal is close and the lane is there.
  if (goalDist < 400 && match.rng() < dt * 2.2) {
    const mouth = goalMouth();
    const aimY = mouth.cy + (match.rng() - 0.5) * GOAL_MOUTH * 0.7;
    shootBall(match, player, 0.55 + match.rng() * 0.4, aimY);
    return;
  }
  // Pass when pressed, or sometimes just to build the move.
  if ((nearestFoe < 55 && match.rng() < dt * 3.5) || match.rng() < dt * 0.25) {
    const target = choosePassTarget(match, player, goalX, PITCH.y + PITCH.h / 2);
    if (target && passBall(match, player, target)) return;
  }
  // Otherwise dribble at the goal, steering around the nearest defender.
  let tx = goalX;
  let ty = PITCH.y + PITCH.h / 2 + (player.y - (PITCH.y + PITCH.h / 2)) * 0.4;
  if (nearestFoe < 90) {
    const foe = foes.reduce((a, b) => (
      Math.hypot(a.x - player.x, a.y - player.y) < Math.hypot(b.x - player.x, b.y - player.y) ? a : b
    ));
    ty += player.y < foe.y ? -70 : 70;
  }
  moveToward(match, player, tx, ty, dt, false);
}

/** One AI player, one frame. */
function updatePlayer(match, player, dt) {
  player.aiWait -= dt;
  const ball = match.ball;
  const myTeamHasBall = ball.owner && ball.owner.team === player.team;
  const iAmCarrier = ball.owner === player;

  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;

  // The keeper never leaves the line far behind.
  if (player.role === 'GK') {
    const anchor = keeperAnchor(match, player);
    moveToward(match, player, anchor.x, anchor.y, dt, false);
    claimBall(match, player);
    return;
  }

  if (iAmCarrier) {
    carrierThink(match, player, dt);
    return;
  }

  if (myTeamHasBall) {
    // Off the ball: push up and offer a passing lane.
    const anchor = shiftedAnchor(match, player);
    const attackShift = TEAMS[player.team].attackDir * 60;
    moveToward(match, player, anchor.x + attackShift, anchor.y, dt, false);
    return;
  }

  // Defending: the nearest outfield player presses; the rest hold shape.
  const { player: chaser } = nearestOutfield(match, player.team);
  if (chaser === player) {
    const target = ball.owner || ball;
    moveToward(match, player, target.x, target.y, dt, true);
    tackleAttempt(match, player);
  } else {
    const anchor = shiftedAnchor(match, player);
    moveToward(match, player, anchor.x, anchor.y, dt, false);
  }
}

/** Drive every player the human is not controlling. */
export function updateAI(match, dt) {
  const all = [...match.teams.home, ...match.teams.away];
  for (const player of all) {
    if (player === match.controlled) continue;
    if (match.phase !== 'playing') continue;
    updatePlayer(match, player, dt);
  }
  // Nobody stands inside anybody else.
  for (let i = 0; i < all.length; i += 1) {
    for (let j = i + 1; j < all.length; j += 1) {
      separatePlayers(all[i], all[j]);
    }
  }
  // A loose ball can be claimed by anyone close and slow enough.
  if (!match.ball.owner) {
    for (const player of all) {
      if (claimBall(match, player)) break;
    }
  }
}
