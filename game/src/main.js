// KAMPUNG KICKOFF — main.js
// One job: the game itself. It wires input, state, physics, AI, sound and
// rendering together, runs the loop, and decides what a goal, a save, the
// clock and the final whistle do. A complete 5-a-side street soccer match:
// a pitch, two goals, two teams, a ball, a scoreboard and a clock, and a
// match that ends at 90 minutes.

import { VIEW_W, VIEW_H, PITCH, TUNING, MATCH_SECONDS, GOAL_CELEBRATION_SECONDS, KICKOFF_PAUSE_SECONDS } from './config.js';
import { SoundEngine } from './audio.js';
import { createMatch, resetKickoff, startMatch, showMessage, PHASES, ballTeam } from './state.js';
import { stepBall, stepPlayer, keeperSave, claimBall, BALL_EVENTS } from './physics.js';
import { updateAI } from './ai.js';
import { choosePassTarget, passBall, shootBall, tackleAttempt } from './actions.js';
import { Input } from './input.js';
import { render } from './render.js';
import { applyShot, shotName } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  match: null,
  sound: new SoundEngine(),
  input: new Input(canvas),
  time: 0,
  shotMode: false,
};

const shot = shotName();
if (shot) {
  const staged = applyShot(window.location.search);
  game.match = staged.match;
  game.time = staged.time;
  game.shotMode = true;
} else {
  game.match = createMatch(7);
}
window.__game = game; // the play-test harness reads the match through this
window.__shotReady = true;

/** A summary of the match, for the play-test harness. */
game.debug = () => {
  const m = game.match;
  return {
    phase: m.phase,
    paused: m.paused,
    score: { home: m.score.home, away: m.score.away },
    clock: +m.clock.toFixed(2),
    ball: {
      x: Math.round(m.ball.x),
      y: Math.round(m.ball.y),
      z: Math.round(m.ball.z),
      owner: m.ball.owner ? `${m.ball.owner.team}:${m.ball.owner.number}` : null,
      speed: Math.round(Math.hypot(m.ball.vx, m.ball.vy)),
    },
    controlled: m.controlled ? `${m.controlled.team}:${m.controlled.number}:${Math.round(m.controlled.x)},${Math.round(m.controlled.y)}` : null,
    stats: { home: { ...m.stats.home }, away: { ...m.stats.away } },
    goalTeam: m.goalTeam,
    goalScorer: m.goalScorer ? m.goalScorer.name : null,
    message: m.message,
    winner: m.winner,
    keepers: {
      home: Math.round(m.teams.home[0].x),
      away: Math.round(m.teams.away[0].x),
    },
  };
};

/** Play-test helpers: set up a shot, or jump the clock toward full-time. */
game.test = {
  placeForShot() {
    const m = game.match;
    const p = m.controlled;
    p.x = PITCH.x + PITCH.w - 320;
    p.y = PITCH.y + PITCH.h / 2 - 30;
    p.vx = 0;
    p.vy = 0;
    m.ball.owner = p;
    m.ball.lastTouch = 'home';
  },
  setClock(v) {
    game.match.clock = v;
  },
};

function goalScored(team) {
  const match = game.match;
  match.score[team] += 1;
  match.goalTeam = team;
  match.goalScorer = (match.lastShooter && match.lastShooter.team === team)
    ? match.lastShooter
    : match.teams[team][4];
  match.phase = PHASES.GOAL;
  match.phaseTime = 0;
  match.crowdExcitement = 1;
  match.ball.owner = null;
  match.ball.vx = 0;
  match.ball.vy = 0;
  // Confetti over the pitch.
  const colors = ['#ffd23e', '#d92626', '#ffffff', '#0e7c86'];
  for (let i = 0; i < 120; i += 1) {
    match.confetti.push({
      x: 100 + match.rng() * (VIEW_W - 200),
      y: 40 + match.rng() * 200,
      vx: (match.rng() - 0.5) * 40,
      vy: 50 + match.rng() * 90,
      color: colors[Math.floor(match.rng() * colors.length)],
      life: 2.6,
    });
  }
  game.sound.horn();
  game.sound.cheer(2.2);
}

function fullTime() {
  const match = game.match;
  match.phase = PHASES.FULLTIME;
  match.phaseTime = 0;
  match.winner = match.score.home > match.score.away
    ? 'home'
    : match.score.away > match.score.home
      ? 'away'
      : null;
  match.ball.owner = null;
  game.sound.whistle(3, true);
}

/** The controlled player runs with the keys; sprint drains stamina. */
function updateControlled(match, dt) {
  const player = match.controlled;
  if (!player) return;
  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
  const move = game.input.moveVector();
  const sprinting = game.input.sprintKey && player.stamina > 1;
  let speed = TUNING.runSpeed;
  if (match.ball.owner === player) speed *= TUNING.dribbleMultiplier;
  if (player.stamina < 25) speed *= TUNING.tiredMultiplier;
  player.sprinting = false;
  if (move.x !== 0 || move.y !== 0) {
    if (sprinting) {
      speed *= TUNING.sprintMultiplier;
      player.sprinting = true;
      player.stamina = Math.max(0, player.stamina - TUNING.staminaDrainPerSecond * dt);
    } else {
      player.stamina = Math.min(TUNING.staminaMax, player.stamina + TUNING.staminaRegenPerSecond * dt);
    }
    player.vx = move.x * speed;
    player.vy = move.y * speed;
    if (move.x !== 0) player.dir = move.x > 0 ? 1 : -1;
    stepPlayer(player, dt);
  } else {
    player.vx = 0;
    player.vy = 0;
    player.stamina = Math.min(TUNING.staminaMax, player.stamina + TUNING.staminaRegenPerSecond * dt);
  }
  // Tackle with the controlled player when the other team has the ball.
  if (match.ball.owner && match.ball.owner.team !== 'home') {
    tackleAttempt(match, player);
  }
}

/** Handle one queued input action. */
function handleAction(match, action) {
  switch (action.type) {
    case 'start': {
      if (match.phase === 'title') {
        game.sound.ensure();
        startMatch(match);
        game.sound.whistle(1);
      } else if (match.phase === 'fulltime') {
        startMatch(match);
      }
      break;
    }
    case 'click': {
      if (match.phase === 'title') {
        game.sound.ensure();
        startMatch(match);
        game.sound.whistle(1);
        break;
      }
      if (match.phase !== 'playing' || match.paused) break;
      // A click passes toward the clicked spot.
      const passer = match.controlled;
      if (passer && match.ball.owner === passer) {
        const target = choosePassTarget(match, passer, action.x, action.y);
        if (target && passBall(match, passer, target)) game.sound.kick(0.4);
      }
      break;
    }
    case 'pass': {
      if (match.phase !== 'playing' || match.paused) break;
      const passer = match.controlled;
      if (passer && match.ball.owner === passer) {
        const move = game.input.moveVector();
        const aimX = passer.x + (move.x !== 0 || move.y !== 0 ? move.x : 1) * 200;
        const aimY = passer.y + move.y * 200;
        const target = choosePassTarget(match, passer, aimX, aimY);
        if (target && passBall(match, passer, target)) game.sound.kick(0.4);
      }
      break;
    }
    case 'shoot': {
      if (match.phase !== 'playing' || match.paused) break;
      const shooter = match.controlled;
      if (shooter && match.ball.owner === shooter) {
        if (shootBall(match, shooter, action.power, action.aimY)) game.sound.kick(action.power);
      }
      break;
    }
    case 'pause': {
      if (match.phase === 'playing') match.paused = !match.paused;
      break;
    }
    case 'mute': {
      game.sound.ensure();
      game.sound.setMuted(!game.sound.muted);
      break;
    }
    case 'restart': {
      if (match.phase !== 'title') {
        game.sound.ensure();
        startMatch(match);
      }
      break;
    }
    default:
      break;
  }
}

function update(dt) {
  const match = game.match;
  game.input.tick(dt);
  for (const action of game.input.drain()) handleAction(match, action);
  if (match.messageTime > 0) match.messageTime -= dt;
  match.crowdExcitement = Math.max(0.2, match.crowdExcitement - dt * 0.12);
  for (const piece of match.confetti) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.life -= dt;
  }
  match.confetti = match.confetti.filter((p) => p.life > 0 && p.y < VIEW_H);

  if (match.phase === 'title' || match.phase === 'fulltime') return;
  if (match.paused) return;

  if (match.phase === 'kickoff') {
    match.phaseTime += dt;
    if (match.phaseTime >= KICKOFF_PAUSE_SECONDS) {
      match.phase = PHASES.PLAYING;
      match.phaseTime = 0;
    }
    return;
  }

  if (match.phase === 'goal') {
    match.phaseTime += dt;
    // The ball rests in the net while the crowd celebrates.
    if (match.phaseTime >= GOAL_CELEBRATION_SECONDS) {
      const conceding = match.goalTeam === 'home' ? 'away' : 'home';
      resetKickoff(match, conceding);
      match.phase = PHASES.KICKOFF;
      match.phaseTime = 0;
      showMessage(match, 'KICK-OFF!', 1.0);
    }
    return;
  }

  // Playing: the clock runs, one real second per match-minute.
  match.clock += dt;
  match.stats[ballTeam(match)].possession += dt;

  updateControlled(match, dt);
  updateAI(match, dt);

  const event = stepBall(match, dt, (name) => {
    if (name === BALL_EVENTS.WALL || name === BALL_EVENTS.POST) game.sound.bounce();
  });
  if (event === BALL_EVENTS.GOAL_HOME) goalScored('home');
  else if (event === BALL_EVENTS.GOAL_AWAY) goalScored('away');
  else if (event === BALL_EVENTS.OVER_BAR) {
    showMessage(match, 'OVER THE BAR!', 1.4);
    game.sound.whistle(1);
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.vz = 0;
    resetKickoff(match, match.ball.lastTouch === 'home' ? 'away' : 'home');
    match.phase = PHASES.KICKOFF;
    match.phaseTime = 0;
  }

  // The keeper smothers shots that reach him.
  if (!match.ball.owner) {
    for (const teamId of ['home', 'away']) {
      const keeper = match.teams[teamId][0];
      if (keeperSave(match, keeper, match.rng)) {
        game.sound.save();
        showMessage(match, 'WHAT A SAVE!', 1.1);
        break;
      }
    }
  }

  // Control switches to whoever on Rovers has the ball.
  if (match.ball.owner && match.ball.owner.team === 'home') {
    match.controlled = match.ball.owner;
  }

  // The final whistle at 90 minutes.
  if (match.clock >= MATCH_SECONDS) {
    match.clock = MATCH_SECONDS;
    fullTime();
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // A staged screenshot never advances: the state stays exactly as the
  // preset built it, so the same URL always renders the same picture.
  if (!game.shotMode) {
    game.time += dt;
    update(dt);
  }
  render(ctx, game.match, game.input, game.time);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
