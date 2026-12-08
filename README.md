# soccer-showdown

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/asdjiajuu/soccer-showdown/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/asdjiajuu/soccer-showdown/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 6-a-side browser soccer game: you vs the CPU, two-minute matches, keyboard and touch controls, AI opponents that chase, pass and shoot, goalkeepers that actually save shots, kick-offs, goals and a full-time result.

## Run it

```sh
node main.ts
```

Then open `out/index.html` in a browser and click **KICK OFF**. No build step, no dependencies, no network — the game is one self-contained HTML file that `main.ts` writes out (plus a deterministic `dossier.json`).

## How to play

- **Move:** WASD / Arrow keys (or the touch joystick)
- **Shoot:** Space (or SHOOT button)
- **Pass:** X (or PASS button)
- **Sprint:** Shift
- Control switches automatically to the teammate nearest the ball (the glowing ring).
- Three difficulties: Easy, Normal, Hard.
- First to the most goals in 2:00 wins.

## Screenshots

Real captures of the game running in headless Chrome:

![Menu](screenshots/shot-1-menu.png)
![Live play](screenshots/shot-2-play.png)
![Goal](screenshots/shot-3-goal.png)
![Full time](screenshots/shot-4-fulltime.png)

## Tests

```sh
node tests/logic-test.mjs
```

18 checks on the shipped game logic (kick-off, movement, shooting, goal detection, passing, goalkeeper saves, AI chasing, match timer, auto-play stability), run against the built `out/index.html`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=613rv53a&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
