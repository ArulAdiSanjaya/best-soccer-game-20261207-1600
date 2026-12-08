// KAMPUNG KICKOFF — shots.js
// One job: the staged screenshots. Each ?shot= preset puts the game in a
// real state — title, mid-match, goal celebration, full-time — by driving
// the same state the game itself uses, so every screenshot is a render of
// the game's own code, never a mockup.

import { PITCH, TEAMS } from './config.js';
import { createMatch, resetKickoff, startMatch, PHASES } from './state.js';

/**
 * Build a match for a screenshot. `query` is the URL search string.
 * Returns { match, time } — the match to render and the animation time.
 */
export function applyShot(query) {
  const params = new URLSearchParams(query);
  const shot = params.get('shot') || 'cover';
  const seed = Number(params.get('seed') || 7);
  const match = createMatch(seed);
  const time = 12; // a fixed animation time, so the crowd is mid-jump

  if (shot === 'start') {
    match.phase = PHASES.TITLE;
    return { match, time };
  }

  startMatch(match);
  match.phase = PHASES.PLAYING;
  // The kick-off message belongs to live play, not to a frozen picture.
  match.message = null;
  match.messageTime = 0;

  if (shot === 'cover') {
    // Mid-match: Rovers lead 1-0, the clock reads 34:12, and Joko is
    // bearing down on the United goal with the ball at his feet.
    match.clock = 34.2;
    match.score.home = 1;
    match.score.away = 0;
    match.stats.home.shots = 6;
    match.stats.home.passes = 18;
    match.stats.away.shots = 3;
    match.stats.away.passes = 12;
    match.stats.home.possession = 61;
    match.stats.away.possession = 39;
    const joko = match.teams.home[4];
    joko.x = PITCH.x + PITCH.w - 300;
    joko.y = PITCH.y + PITCH.h / 2 - 40;
    match.controlled = joko;
    match.ball.owner = joko;
    match.ball.lastTouch = 'home';
    // The ball rides at its owner's feet, so put it there for the picture.
    match.ball.x = joko.x + joko.dir * (15 + 8 - 2);
    match.ball.y = joko.y;
    // The United keeper comes off his line; a defender closes in.
    const keeper = match.teams.away[0];
    keeper.x = PITCH.x + PITCH.w - 60;
    keeper.y = PITCH.y + PITCH.h / 2 - 30;
    const defender = match.teams.away[1];
    defender.x = joko.x + 90;
    defender.y = joko.y + 60;
    const mid = match.teams.home[3];
    mid.x = joko.x - 160;
    mid.y = joko.y + 110;
    match.crowdExcitement = 0.55;
    return { match, time };
  }

  if (shot === 'goal') {
    // The moment after a goal: Rovers lead 2-1, the crowd is on its feet,
    // confetti is falling, and the GOOOL! banner is up.
    match.clock = 67.5;
    match.score.home = 2;
    match.score.away = 1;
    match.stats.home.shots = 11;
    match.stats.home.passes = 31;
    match.stats.away.shots = 7;
    match.stats.away.passes = 26;
    match.stats.home.possession = 58;
    match.stats.away.possession = 42;
    match.phase = PHASES.GOAL;
    match.phaseTime = 0.8;
    match.goalScorer = match.teams.home[4];
    match.goalTeam = 'home';
    match.crowdExcitement = 1;
    const rng = match.rng;
    for (let i = 0; i < 90; i += 1) {
      match.confetti.push({
        x: 100 + rng() * 1080,
        y: 60 + rng() * 320,
        vx: (rng() - 0.5) * 30,
        vy: 40 + rng() * 70,
        color: ['#ffd23e', '#d92626', '#ffffff', '#0e7c86'][Math.floor(rng() * 4)],
        life: 2,
      });
    }
    const joko = match.teams.home[4];
    joko.x = PITCH.x + PITCH.w - 190;
    joko.y = PITCH.y + PITCH.h / 2 + 60;
    match.ball.x = PITCH.x + PITCH.w - 30;
    match.ball.y = PITCH.y + PITCH.h / 2 - 10;
    match.ball.owner = null;
    match.ball.lastTouch = 'home';
    return { match, time };
  }

  if (shot === 'end') {
    // Full-time: Rovers take the cup 3-2, with the stats to prove it.
    match.clock = 90;
    match.score.home = 3;
    match.score.away = 2;
    match.stats.home.shots = 14;
    match.stats.home.passes = 44;
    match.stats.away.shots = 9;
    match.stats.away.passes = 38;
    match.stats.home.possession = 57;
    match.stats.away.possession = 43;
    match.phase = PHASES.FULLTIME;
    match.phaseTime = 1.5;
    match.winner = 'home';
    return { match, time };
  }

  return { match, time };
}

/** Read the shot name from the URL, for the play-test harness. */
export function shotName() {
  return new URLSearchParams(window.location.search).get('shot');
}
