// KAMPUNG KICKOFF — render.js
// One job: everything the eye sees — the striped pitch and its markings,
// the two goals and their nets, the crowd in the stands, the players and
// the ball (with a shadow that shrinks as a shot rises), the scoreboard and
// clock, and the title, goal and full-time screens.

import {
  VIEW_W, VIEW_H, PITCH, HUD_H, CROWD_TOP, CROWD_BOTTOM, HINT_Y,
  GOAL_MOUTH, GOAL_DEPTH, TEAMS, PLAYER_RADIUS, BALL_RADIUS,
  CROWD_COUNT_TOP, CROWD_COUNT_BOTTOM,
} from './config.js';
import { mulberry32, range } from './rng.js';
import { clockText, goalMouth } from './state.js';

const GK_KIT = { home: '#f2c200', away: '#ff8c1a' };
const CROWD_COLORS = ['#ffd23e', '#ff6b6b', '#4ecdc4', '#ffffff', '#ff9f43', '#a78bfa', '#f472b6'];

let crowdCache = null;
let crowdSeed = null;

/** The crowd: fixed seats, fixed shirts, so a screenshot replays the same. */
function crowd(seed) {
  if (crowdCache && crowdSeed === seed) return crowdCache;
  const rng = mulberry32(seed * 31 + 5);
  const fans = [];
  for (let i = 0; i < CROWD_COUNT_TOP; i += 1) {
    fans.push({
      x: 30 + rng() * (VIEW_W - 60),
      y: CROWD_TOP.y0 + rng() * (CROWD_TOP.y1 - CROWD_TOP.y0),
      color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)],
      phase: rng() * Math.PI * 2,
      size: 3 + rng() * 2.5,
    });
  }
  for (let i = 0; i < CROWD_COUNT_BOTTOM; i += 1) {
    fans.push({
      x: 30 + rng() * (VIEW_W - 60),
      y: CROWD_BOTTOM.y0 + rng() * (CROWD_BOTTOM.y1 - CROWD_BOTTOM.y0),
      color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)],
      phase: rng() * Math.PI * 2,
      size: 3 + rng() * 2.5,
    });
  }
  crowdCache = fans;
  crowdSeed = seed;
  return fans;
}

function drawCrowd(ctx, match, time) {
  const excitement = match.crowdExcitement;
  for (const fan of crowd(match.seed)) {
    const jump = Math.max(0, Math.sin(time * 6 + fan.phase)) * excitement * 7;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, fan.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9b4f' : '#358a45';
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 150), y + h / 2 - 130, 150, 260);
    ctx.strokeRect(Math.min(gx, gx + dir * 62), y + h / 2 - 78, 62, 156);
    ctx.beginPath();
    ctx.arc(gx + dir * 96, y + h / 2, 52, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx + dir * 96, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const mouth = goalMouth();
  for (const side of ['left', 'right']) {
    const lineX = side === 'left' ? PITCH.x : PITCH.x + PITCH.w;
    const outX = side === 'left' ? lineX - GOAL_DEPTH : lineX + GOAL_DEPTH;
    // Net: a pale box behind the line, with a mesh.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(lineX, outX), mouth.y0, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let gx = Math.min(lineX, outX); gx <= Math.max(lineX, outX); gx += 6) {
      ctx.beginPath();
      ctx.moveTo(gx, mouth.y0);
      ctx.lineTo(gx, mouth.y1);
      ctx.stroke();
    }
    for (let gy = mouth.y0; gy <= mouth.y1; gy += 8) {
      ctx.beginPath();
      ctx.moveTo(Math.min(lineX, outX), gy);
      ctx.lineTo(Math.max(lineX, outX), gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lineX, mouth.y0);
    ctx.lineTo(outX, mouth.y0);
    ctx.lineTo(outX, mouth.y1);
    ctx.lineTo(lineX, mouth.y1);
    ctx.stroke();
  }
}

function drawPlayer(ctx, match, player, time) {
  const team = TEAMS[player.team];
  const isControlled = player === match.controlled && match.phase !== 'title';
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PLAYER_RADIUS * 0.85, PLAYER_RADIUS * 0.9, PLAYER_RADIUS * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled player: a gold ring so the eye finds them at once.
  if (isControlled) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Shirt.
  ctx.fillStyle = player.role === 'GK' ? GK_KIT[player.team] : team.kit;
  ctx.strokeStyle = team.kitDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + player.dir * (PLAYER_RADIUS - 2), player.y);
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  if (isControlled) {
    // Name and stamina above the controlled player.
    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(player.name, player.x, player.y - PLAYER_RADIUS - 22);
    const barW = 44;
    const barX = player.x - barW / 2;
    const barY = player.y - PLAYER_RADIUS - 16;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, 7);
    ctx.fillStyle = player.stamina < 25 ? '#ff5b5b' : '#7ee787';
    ctx.fillRect(barX, barY, barW * (player.stamina / 100), 5);
  }
}

function drawBall(ctx, match) {
  const ball = match.ball;
  // Shadow on the grass; it shrinks as the ball rises.
  const shadowScale = Math.max(0.35, 1 - ball.z / 160);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_RADIUS * 0.8, BALL_RADIUS * shadowScale, BALL_RADIUS * 0.4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Speed trail.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (!ball.owner && speed > 260) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 26, ball.y - ball.z - (ball.vy / speed) * 26);
    ctx.lineTo(ball.x, ball.y - ball.z);
    ctx.stroke();
  }
  const by = ball.y - ball.z;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Pentagon and seams, so the ball reads at speed.
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, by, 3, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 5.5, by + Math.sin(a) * 5.5, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawConfetti(ctx, match) {
  for (const piece of match.confetti) {
    ctx.fillStyle = piece.color;
    ctx.fillRect(piece.x, piece.y, 6, 4);
  }
}

function drawHUD(ctx, match) {
  ctx.fillStyle = '#101820';
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = '#1d2b38';
  ctx.fillRect(0, HUD_H - 4, VIEW_W, 4);
  // Home chip.
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillRect(28, 14, 250, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ROVERS', 42, 33);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Kampung', 118, 33);
  // Away chip.
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillRect(VIEW_W - 278, 14, 250, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('UNITED', VIEW_W - 42, 33);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Pasar', VIEW_W - 128, 33);
  // Score, big in the middle.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${match.score.home}  –  ${match.score.away}`, VIEW_W / 2, 30);
  // Clock under the score.
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(clockText(match), VIEW_W / 2, 54);
  // Competition label.
  ctx.font = '12px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.textAlign = 'left';
  ctx.fillText('KAMPUNG CUP · 5-A-SIDE', 300, 33);
  const phaseLabel = match.phase === 'fulltime' ? 'FULL-TIME'
    : match.phase === 'playing' ? 'LIVE'
    : 'KICK-OFF';
  ctx.textAlign = 'right';
  ctx.fillText(phaseLabel, VIEW_W - 300, 33);
}

function drawHint(ctx, input) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD / Arrows move · X or Click pass · Hold SPACE shoot · SHIFT sprint · P pause · M mute · R restart', VIEW_W / 2, HINT_Y + 8);
  const charge = input ? input.shotCharge() : 0;
  if (charge > 0) {
    const barW = 220;
    const barX = VIEW_W / 2 - barW / 2;
    const barY = HINT_Y - 16;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(barX - 2, barY - 2, barW + 4, 12);
    ctx.fillStyle = charge > 0.8 ? '#ff5b5b' : '#ffd23e';
    ctx.fillRect(barX, barY, barW * charge, 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('SHOT POWER', VIEW_W / 2, barY - 10);
  }
}

function drawMessage(ctx, match) {
  if (!match.message || match.messageTime <= 0) return;
  const alpha = Math.min(1, match.messageTime / 0.4);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(match.message, VIEW_W / 2 + 3, 303);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(match.message, VIEW_W / 2, 300);
  ctx.restore();
}

function drawGoalBanner(ctx, match) {
  const scorer = match.goalScorer;
  const team = match.goalTeam ? TEAMS[match.goalTeam] : null;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 250, VIEW_W, 150);
  ctx.font = 'bold 84px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 8;
  ctx.strokeText('GOOOL!', VIEW_W / 2, 305);
  ctx.fillText('GOOOL!', VIEW_W / 2, 305);
  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = '#ffffff';
  const line = scorer && team
    ? `${scorer.name} scores for ${team.name} — ${match.score.home} : ${match.score.away}`
    : `${match.score.home} : ${match.score.away}`;
  ctx.fillText(line, VIEW_W / 2, 368);
  ctx.restore();
}

function drawTitle(ctx, match, time) {
  ctx.fillStyle = 'rgba(8,20,12,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 76px sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 10;
  ctx.strokeText('KAMPUNG KICKOFF', VIEW_W / 2, 190);
  ctx.fillText('KAMPUNG KICKOFF', VIEW_W / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('5-a-side street soccer — Kampung Rovers vs Pasar United', VIEW_W / 2, 250);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('Street rules: the walls keep the ball in. First to the final whistle wins.', VIEW_W / 2, 292);
  ctx.fillText('Pass with X or a click. Hold SPACE to charge a shot — a full-power shot rises', VIEW_W / 2, 322);
  ctx.fillText('over the keeper. Sprint with SHIFT, but watch your stamina bar.', VIEW_W / 2, 346);
  const pulse = 0.65 + 0.35 * Math.sin(time * 4);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Click or press ENTER to kick off', VIEW_W / 2, 430);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '14px sans-serif';
  ctx.fillText('An original game for the make.fun best soccer game bounty · 90 minutes in 90 seconds', VIEW_W / 2, 500);
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(8,20,12,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('FULL-TIME', VIEW_W / 2, 130);
  const home = match.score.home;
  const away = match.score.away;
  const result = home > away
    ? 'KAMPUNG ROVERS WIN THE CUP!'
    : away > home
      ? 'PASAR UNITED WIN THE CUP!'
      : 'IT ENDS ALL SQUARE — A DRAW!';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(result, VIEW_W / 2, 200);
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText(`${home}  –  ${away}`, VIEW_W / 2, 268);
  // Stats table.
  const s = match.stats;
  const homePoss = s.home.possession + s.away.possession > 0
    ? Math.round((s.home.possession / (s.home.possession + s.away.possession)) * 100)
    : 50;
  ctx.font = '18px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  const rows = [
    ['Shots', s.home.shots, s.away.shots],
    ['Passes', s.home.passes, s.away.passes],
    ['Possession %', `${homePoss}%`, `${100 - homePoss}%`],
  ];
  let y = 340;
  for (const [label, a, b] of rows) {
    ctx.textAlign = 'right';
    ctx.fillText(String(a), VIEW_W / 2 - 90, y);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(label, VIEW_W / 2, y);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.textAlign = 'left';
    ctx.fillText(String(b), VIEW_W / 2 + 90, y);
    y += 34;
  }
  const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 300);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R to play again', VIEW_W / 2, 500);
  ctx.restore();
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
  ctx.font = '18px sans-serif';
  ctx.fillText('Press P to resume', VIEW_W / 2, VIEW_H / 2 + 44);
}

/** Draw the whole frame. `time` is the wall-clock seconds for animation. */
export function render(ctx, match, input, time) {
  // Backdrop: dark green stands behind everything.
  ctx.fillStyle = '#1c4a26';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawCrowd(ctx, match, time);
  drawPitch(ctx);
  drawGoals(ctx);
  const all = [...match.teams.home, ...match.teams.away];
  // Players furthest up the pitch draw first, so nearer ones overlap.
  const sorted = [...all].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, match, player, time);
  drawBall(ctx, match);
  drawConfetti(ctx, match);
  drawHUD(ctx, match);
  drawHint(ctx, input);
  drawMessage(ctx, match);
  if (match.phase === 'goal') drawGoalBanner(ctx, match);
  if (match.phase === 'title') drawTitle(ctx, match, time);
  if (match.phase === 'fulltime') drawFullTime(ctx, match);
  if (match.paused && match.phase === 'playing') drawPause(ctx);
}
