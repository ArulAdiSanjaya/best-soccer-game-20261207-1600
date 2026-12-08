[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/ArulAdiSanjaya/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/ArulAdiSanjaya/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Kampung Kickoff — 5-a-side street soccer

An original soccer game for the [make.fun best soccer game
bounty](https://make.fun/bounty/best-soccer-game-20261207-1600)
($100, top 50 share).

Kampung Rovers vs Pasar United, one 90-minute match played in 90 seconds on
a street pitch where the walls keep the ball in. Pass your way up the pitch,
charge a shot until it rises over the keeper, and mind your stamina — a tired
leg cannot chase a loose ball. The crowd in the stands jumps when the net
ripples.

## How to play

Serve `game/` with any static server (or `node serve.ts`) and open
`game/index.html` in desktop Chrome. No network requests, no libraries, no
build step — just files. WebAudio synth sounds only.

| Key / mouse | Action |
| --- | --- |
| WASD / Arrows | Move the gold-ringed player |
| X or left-click | Pass toward that direction / spot |
| Hold Space, release | Shoot — hold longer for a rising shot |
| Right-click | Shoot toward the click |
| Shift | Sprint (drains stamina) |
| P | Pause |
| M | Mute |
| R | Restart the match |
| Enter / Click | Kick off from the title screen |

## The match

- **Street rules:** the touchlines are walls, so the ball only ever leaves
  through a goal mouth — no throw-ins, no stoppages, just football.
- **A shot that rises:** a charged shot leaves the grass (watch its shadow
  shrink) and beats the keeper — but charge too much and it sails over the
  bar.
- **Stamina:** sprinting drains the bar above your player; under 25% you run
  slower until it recovers.
- **A team that thinks:** teammates hold a shape that shifts with the ball,
  the nearest defender presses, keepers guard the line and smother slow
  shots, and the AI carrier dribbles, passes under pressure and shoots in
  range.
- **The crowd:** two stands of fans who jump when a goal goes in, a GOOOL!
  banner, confetti, a horn and a cheer.
- **The clock:** 90 match-minutes in 90 real seconds. At the whistle the
  full-time screen shows the score and the match stats — shots, passes and
  possession.

## Files

- `game/index.html` + `game/src/{config,rng,audio,state,physics,actions,ai,input,render,shots,main}.js`
- `main.ts` — the hand-in program (copies `game/` + `screenshots/`,
  writes `dossier.json` with the vendored make.fun library)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — four real renders of the game (title, mid-match,
  goal, full-time), staged with `?shot=` presets and seed 7
- `shots.json` — the preset list behind the screenshots
