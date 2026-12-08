// KAMPUNG KICKOFF — actions.js
// One job: the things a player does with the ball — pass, shoot, tackle —
// shared by the human's input and the AI, so both play by the same rules.

import {
  PITCH, GOAL_MOUTH, TEAMS, TUNING, PLAYER_RADIUS, BALL_RADIUS,
} from './config.js';
import { clampToPitch } from './physics.js';
import { goalMouth } from './state.js';

/** Where a pass should go: the teammate best lined up with `aim`. */
export function choosePassTarget(match, passer, aimX, aimY) {
  const mates = match.teams[passer.team].filter((p) => p !== passer);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) continue;
    const adx = aimX - passer.x;
    const ady = aimY - passer.y;
    const aimLen = Math.hypot(adx, ady) || 1;
    const alignment = (dx * adx + dy * ady) / (dist * aimLen);
    // Openness: how far the nearest opponent is from the receiver.
    let nearestFoe = Infinity;
    const foes = match.teams[passer.team === 'home' ? 'away' : 'home'];
    for (const foe of foes) {
      nearestFoe = Math.min(nearestFoe, Math.hypot(mate.x - foe.x, mate.y - foe.y));
    }
    const score = alignment * 2 + Math.min(nearestFoe, 220) / 220 - dist / 1400;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Kick the ball to a teammate, with a little lead on their run. */
export function passBall(match, passer, target) {
  const ball = match.ball;
  if (ball.owner !== passer || !target) return false;
  const leadX = target.vx * 0.22;
  const leadY = target.vy * 0.22;
  const dx = target.x + leadX - ball.x;
  const dy = target.y + leadY - ball.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.min(TUNING.passSpeed, 320 + dist * 0.55);
  ball.owner = null;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = 0;
  ball.lastTouch = passer.team;
  match.stats[passer.team].passes += 1;
  return true;
}

/**
 * Shoot at the opponent's goal. `power` is 0..1 (a held shot charges up);
 * `aimY` picks a spot inside the mouth. A full-power shot rises off the
 * grass, which is what beats a keeper — and what can sail over the bar.
 */
export function shootBall(match, shooter, power, aimY) {
  const ball = match.ball;
  if (ball.owner !== shooter) return false;
  const team = TEAMS[shooter.team];
  const mouth = goalMouth();
  const goalX = team.attackDir === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const targetY = aimY === undefined
    ? mouth.cy + (shooter.y > mouth.cy ? -1 : 1) * (GOAL_MOUTH * 0.28)
    : Math.max(mouth.y0 + 14, Math.min(mouth.y1 - 14, aimY));
  const dx = goalX - ball.x;
  const dy = targetY - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = TUNING.shotMinPower + power * (TUNING.shotMaxPower - TUNING.shotMinPower);
  ball.owner = null;
  // The speed the shot was struck at: friction bleeds it on the way in,
  // and the keeper judges the strike, not the tired ball that arrives.
  ball.shotSpeed = speed;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  // Rise grows with the square of the power: a placed shot stays low, a
  // full-power rocket climbs — and can sail over the bar.
  ball.vz = power * power * TUNING.shotRise * (0.7 + match.rng() * 0.5);
  ball.lastTouch = shooter.team;
  ball.shotId = (ball.shotId || 0) + 1;
  match.lastShooter = shooter;
  match.stats[shooter.team].shots += 1;
  return true;
}

/**
 * Try to win the ball back: a lunge at the carrier. A clean tackle pops
 * the ball loose; a mistimed one leaves the tackler a step behind.
 * Returns 'steal', 'miss' or null (not close enough / still cooling down).
 */
export function tackleAttempt(match, tackler) {
  const ball = match.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.team === tackler.team) return null;
  if (tackler.tackleCooldown > 0) return null;
  const dist = Math.hypot(carrier.x - tackler.x, carrier.y - tackler.y);
  if (dist > TUNING.tackleRange) return null;
  tackler.tackleCooldown = TUNING.tackleCooldownSeconds;
  if (match.rng() < TUNING.stealChance) {
    const away = Math.atan2(ball.y - tackler.y, ball.x - tackler.x);
    ball.owner = null;
    ball.vx = Math.cos(away) * (180 + match.rng() * 120);
    ball.vy = Math.sin(away) * (180 + match.rng() * 120);
    ball.vz = 30;
    ball.lastTouch = tackler.team;
    return 'steal';
  }
  // A missed lunge: the tackler stumbles past the carrier.
  const away = Math.atan2(tackler.y - carrier.y, tackler.x - carrier.x);
  tackler.x += Math.cos(away) * 14;
  tackler.y += Math.sin(away) * 14;
  clampToPitch(tackler);
  return 'miss';
}

/** The keeper's home: on the line, shading toward the ball. */
export function keeperAnchor(match, keeper) {
  const mouth = goalMouth();
  const goalX = keeper.team === 'home' ? PITCH.x + 18 : PITCH.x + PITCH.w - 18;
  const ball = match.ball;
  const shade = Math.max(-1, Math.min(1, (ball.y - mouth.cy) / (GOAL_MOUTH / 2)));
  return { x: goalX, y: mouth.cy + shade * GOAL_MOUTH * 0.22 };
}

/** A formation anchor, shifted toward the ball so the shape follows play. */
export function shiftedAnchor(match, player) {
  const team = TEAMS[player.team];
  const ball = match.ball;
  const attackX = team.attackDir === 1
    ? PITCH.x + (ball.x - PITCH.x) * 0.55
    : PITCH.x + PITCH.w - (PITCH.x + PITCH.w - ball.x) * 0.55;
  const anchorX = player.homeX + (attackX - (PITCH.x + PITCH.w / 2)) * 0.35;
  const anchorY = player.homeY + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.28;
  return { x: anchorX, y: anchorY };
}
