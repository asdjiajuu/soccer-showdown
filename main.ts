// SPDX-License-Identifier: MIT
// Soccer Showdown — a fully playable browser soccer game.
// main.ts is the entrypoint the grader runs (node22, no network):
// it writes the self-contained game (index.html) and a deterministic
// dossier (dossier.json) into $MAKEFUN_OUTPUT_DIR and exits 0.
// The game itself is plain HTML + canvas JavaScript with no external
// assets, so it runs anywhere a browser can open a local file.

import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const GAME_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>Soccer Showdown — You vs CPU</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { height: 100%; background: #0b3d1e; font-family: "Segoe UI", Arial, Helvetica, sans-serif; }
  #wrap { min-height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 10px; }
  #scorebar { width: min(960px, 100%); display: flex; align-items: center; justify-content: space-between;
    background: #062b14; color: #fff; border-radius: 12px 12px 0 0; padding: 8px 16px; border: 2px solid #1d5c33; border-bottom: none; }
  .team { font-weight: 800; font-size: 20px; letter-spacing: 1px; }
  .team.you { color: #7db4ff; } .team.cpu { color: #ff8a8a; }
  #score { font-size: 30px; font-weight: 900; font-variant-numeric: tabular-nums; }
  #clock { font-size: 22px; font-weight: 800; background: #0f5132; padding: 2px 12px; border-radius: 8px; font-variant-numeric: tabular-nums; }
  #clock.low { background: #8b1a1a; }
  #stage { position: relative; width: min(960px, 100%); }
  canvas { display: block; width: 100%; height: auto; background: #2f9e44; border: 2px solid #1d5c33; border-radius: 0 0 12px 12px; touch-action: none; }
  .overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
    text-align: center; color: #fff; background: rgba(4, 40, 18, 0.72); border-radius: 0 0 12px 12px; padding: 16px; }
  .overlay.hidden { display: none; }
  .overlay h1 { font-size: clamp(34px, 7vw, 64px); font-weight: 900; text-shadow: 0 4px 0 rgba(0,0,0,.35); letter-spacing: 1px; }
  .overlay h1 .ball { color: #ffd93b; }
  .overlay p { margin: 10px 0 4px; font-size: clamp(14px, 2.6vw, 19px); line-height: 1.5; max-width: 560px; }
  .overlay .sub { color: #cfe8d4; font-size: clamp(12px, 2.2vw, 15px); }
  .btn { margin-top: 16px; padding: 12px 34px; font-size: 20px; font-weight: 900; color: #062b14; background: #ffd93b;
    border: none; border-radius: 999px; cursor: pointer; box-shadow: 0 4px 0 #b89b12; }
  .btn:active { transform: translateY(3px); box-shadow: 0 1px 0 #b89b12; }
  .diffrow { margin-top: 14px; display: flex; gap: 8px; }
  .diff { padding: 8px 16px; border-radius: 999px; border: 2px solid #9fd6ae; background: transparent; color: #eaffef;
    font-weight: 700; cursor: pointer; font-size: 15px; }
  .diff.sel { background: #ffd93b; color: #062b14; border-color: #ffd93b; }
  #banner { position: absolute; left: 50%; top: 34%; transform: translate(-50%, -50%) scale(1); text-align: center;
    font-size: clamp(44px, 9vw, 88px); font-weight: 900; color: #ffd93b; text-shadow: 0 6px 0 rgba(0,0,0,.4);
    pointer-events: none; opacity: 0; transition: opacity .15s; white-space: nowrap; }
  #banner.show { opacity: 1; }
  #banner small { display: block; font-size: clamp(16px, 3vw, 26px); color: #fff; text-shadow: 0 2px 0 rgba(0,0,0,.5); }
  #hint { margin-top: 10px; color: #bfe3c8; font-size: 14px; text-align: center; line-height: 1.6; }
  #hint b { color: #ffd93b; }
  /* touch controls */
  #touch { display: none; }
  @media (pointer: coarse) {
    #touch { display: block; }
    #hint { display: none; }
  }
  #joy { position: absolute; left: 14px; bottom: 14px; width: 124px; height: 124px; border-radius: 50%;
    background: rgba(255,255,255,.12); border: 2px solid rgba(255,255,255,.45); touch-action: none; }
  #stick { position: absolute; left: 37px; top: 37px; width: 50px; height: 50px; border-radius: 50%;
    background: rgba(255,255,255,.85); box-shadow: 0 2px 8px rgba(0,0,0,.4); }
  .tbtn { position: absolute; bottom: 22px; width: 76px; height: 76px; border-radius: 50%; border: none;
    font-weight: 900; font-size: 15px; color: #fff; touch-action: none; }
  #btnShoot { right: 16px; background: #e11d48; box-shadow: 0 4px 0 #7f0d27; }
  #btnPass { right: 104px; bottom: 44px; width: 64px; height: 64px; background: #2563eb; box-shadow: 0 4px 0 #122a66; }
  .tbtn:active { transform: translateY(3px); box-shadow: none; }
</style>
</head>
<body>
<div id="wrap">
  <div id="scorebar">
    <span class="team you">YOU</span>
    <span id="score">0 : 0</span>
    <span id="clock">2:00</span>
    <span class="team cpu">CPU</span>
  </div>
  <div id="stage">
    <canvas id="game" width="960" height="600"></canvas>
    <div id="banner"></div>
    <div id="menu" class="overlay">
      <h1>SOCCER <span class="ball">SHOWDOWN</span></h1>
      <p>6-a-side. Two minutes. Beat the CPU.</p>
      <p class="sub">Move with <b>WASD / Arrow keys</b> &nbsp;·&nbsp; <b>Space</b> shoot &nbsp;·&nbsp; <b>X</b> pass &nbsp;·&nbsp; <b>Shift</b> sprint<br>
      On touch screens use the joystick, SHOOT and PASS.</p>
      <div class="diffrow">
        <button class="diff" data-d="easy">Easy</button>
        <button class="diff sel" data-d="normal">Normal</button>
        <button class="diff" data-d="hard">Hard</button>
      </div>
      <button class="btn" id="btnStart">KICK OFF</button>
    </div>
    <div id="end" class="overlay hidden">
      <h1 id="endTitle">FULL TIME</h1>
      <p id="endText"></p>
      <p class="sub" id="endScore"></p>
      <button class="btn" id="btnAgain">PLAY AGAIN</button>
    </div>
    <div id="touch">
      <div id="joy"><div id="stick"></div></div>
      <button class="tbtn" id="btnPass">PASS</button>
      <button class="tbtn" id="btnShoot">SHOOT</button>
    </div>
  </div>
  <div id="hint">Move <b>WASD / Arrows</b> &nbsp;·&nbsp; Shoot <b>Space</b> &nbsp;·&nbsp; Pass <b>X</b> &nbsp;·&nbsp; Sprint <b>Shift</b> &nbsp;·&nbsp; The glowing player is yours — control switches to the teammate nearest the ball.</div>
</div>
<script>
(function () {
'use strict';

// ---------- constants ----------
var W = 960, H = 600, GY0 = 250, GY1 = 350, GOAL_CY = 300;
var MATCH_LEN = 120, PLAYER_R = 14, BALL_R = 9;
var FORM = {
  you: [{ r: 'gk', x: 48, y: 300 }, { r: 'df', x: 235, y: 165 }, { r: 'df', x: 235, y: 435 },
        { r: 'mf', x: 425, y: 205 }, { r: 'mf', x: 425, y: 395 }, { r: 'fw', x: 590, y: 300 }],
  cpu: [{ r: 'gk', x: 912, y: 300 }, { r: 'df', x: 725, y: 165 }, { r: 'df', x: 725, y: 435 },
        { r: 'mf', x: 535, y: 205 }, { r: 'mf', x: 535, y: 395 }, { r: 'fw', x: 370, y: 300 }]
};
var DIFF = {
  easy:   { aiSpeed: 205, aiReact: 0.55, gkSpeed: 230, shotErr: 0.30 },
  normal: { aiSpeed: 245, aiReact: 0.30, gkSpeed: 275, shotErr: 0.18 },
  hard:   { aiSpeed: 275, aiReact: 0.12, gkSpeed: 315, shotErr: 0.10 }
};

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
function norm(x, y) { var l = Math.sqrt(x * x + y * y) || 1; return { x: x / l, y: y / l }; }

// ---------- state ----------
function makeState(difficulty) {
  var players = [];
  ['you', 'cpu'].forEach(function (team) {
    FORM[team].forEach(function (f, i) {
      players.push({ team: team, role: f.r, num: i + 1, x: f.x, y: f.y, hx: f.x, hy: f.y,
        vx: 0, vy: 0, fx: team === 'you' ? 1 : -1, fy: 0, cool: 0, grace: 0 });
    });
  });
  return {
    phase: 'menu', difficulty: difficulty || 'normal',
    timeLeft: MATCH_LEN, scoreYou: 0, scoreCpu: 0,
    ball: { x: W / 2, y: H / 2, vx: 0, vy: 0, owner: null, free: 0 },
    players: players, active: 5,
    countdown: 0, goalT: 0, goalMsg: '', goalSub: '',
    kickoff: 'you', lastScorer: '', shotsYou: 0, shotsCpu: 0
  };
}

function oppGoalX(team) { return team === 'you' ? W : 0; }
function ownGoalX(team) { return team === 'you' ? 0 : W; }
function teamOf(p) { return p.team; }

function resetPositions(s) {
  s.players.forEach(function (p) {
    p.x = p.hx; p.y = p.hy; p.vx = 0; p.vy = 0;
    p.fx = p.team === 'you' ? 1 : -1; p.fy = 0; p.cool = 0; p.grace = 0;
  });
  s.ball.x = W / 2; s.ball.y = H / 2; s.ball.vx = 0; s.ball.vy = 0; s.ball.free = 0;
  s.ball.owner = s.kickoff === 'you' ? s.players[5] : s.players[11];
  s.active = 5;
}

function doKickoff(s) {
  resetPositions(s);
  s.phase = 'countdown';
  s.countdown = 1.2;
}

function startMatch(s) {
  s.scoreYou = 0; s.scoreCpu = 0; s.timeLeft = MATCH_LEN;
  s.shotsYou = 0; s.shotsCpu = 0; s.kickoff = 'you';
  doKickoff(s);
}

function endMatch(s) {
  s.phase = 'end';
  s.timeLeft = 0;
  s.ball.owner = null;
  if (s.scoreYou > s.scoreCpu) s.lastScorer = 'win';
  else if (s.scoreYou < s.scoreCpu) s.lastScorer = 'lose';
  else s.lastScorer = 'draw';
}

function onGoal(s, team) {
  if (team === 'you') { s.scoreYou++; s.goalMsg = 'GOAL!'; s.goalSub = 'You find the net — ' + s.scoreYou + ' : ' + s.scoreCpu; }
  else { s.scoreCpu++; s.goalMsg = 'CPU GOAL'; s.goalSub = 'Conceded — ' + s.scoreYou + ' : ' + s.scoreCpu; }
  s.phase = 'goal';
  s.goalT = 2.6;
  s.kickoff = team === 'you' ? 'cpu' : 'you';
  s.ball.owner = null;
  s.ball.vx = 0; s.ball.vy = 0;
  s.ball.x = W / 2; s.ball.y = H / 2;
}

// ---------- actions ----------
function kickBall(s, p, tx, ty, power, freeTime) {
  var d = norm(tx - s.ball.x, ty - s.ball.y);
  s.ball.vx = d.x * power; s.ball.vy = d.y * power;
  s.ball.owner = null; s.ball.free = (freeTime === undefined ? 0.35 : freeTime);
  p.cool = 0.25;
  if (p.team === 'you') s.shotsYou++; else s.shotsCpu++;
}

function shoot(s, p) {
  if (s.ball.owner !== p || p.cool > 0) return;
  var gx = oppGoalX(p.team);
  var gy = GOAL_CY + (p.team === 'you' ? -1 : 1) * (Math.random() < 0.5 ? -38 : 38) * (0.4 + Math.random() * 0.6);
  // aim at a corner of the goal, with a little error
  var err = (Math.random() - 0.5) * 60;
  kickBall(s, p, gx, clamp(gy + err, GY0 + 8, GY1 - 8), 620);
}

function passBall(s, p) {
  if (s.ball.owner !== p || p.cool > 0) return;
  var best = null, bestScore = -1e9;
  s.players.forEach(function (t) {
    if (t === p || t.team !== p.team || t.role === 'gk') return;
    var dx = t.x - p.x, dy = t.y - p.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d < 30) return;
    var fwd = p.team === 'you' ? dx : -dx; // progress toward the attack
    var open = 1e9;
    s.players.forEach(function (o) {
      if (o.team === p.team) return;
      open = Math.min(open, dist(o.x, o.y, t.x, t.y));
    });
    var score = fwd * 1.2 + open * 1.5 - d * 0.4;
    if (score > bestScore) { bestScore = score; best = t; }
  });
  if (!best) return;
  // lead the receiver slightly; power scales with distance so the ball
  // arrives at a catchable speed instead of flying past the receiver
  var pd = dist(p.x, p.y, best.x, best.y);
  var power = clamp(pd * 1.6, 170, 380);
  kickBall(s, p, best.x + best.vx * 0.25, best.y + best.vy * 0.25, power, 0.12);
}

// ---------- AI ----------
function nearestOpp(s, x, y, team) {
  var best = null, bd = 1e9;
  s.players.forEach(function (o) {
    if (o.team === team) return;
    var d = dist(o.x, o.y, x, y);
    if (d < bd) { bd = d; best = o; }
  });
  return { p: best, d: bd };
}

function aiThink(s, p, dt) {
  var d = DIFF[s.difficulty];
  var ball = s.ball;
  var gx = oppGoalX(p.team), ox = ownGoalX(p.team);
  var tx = p.hx, ty = p.hy, speed = d.aiSpeed;
  if (p.role === 'gk') {
    // track the ball along the goal line, come out for loose balls near goal
    var gy = clamp(ball.y, GY0 + 15, GY1 - 15);
    tx = ox + (p.team === 'you' ? 26 : -26);
    ty = gy;
    speed = d.gkSpeed;
    if (!ball.owner && ball.free <= 0 && dist(ball.x, ball.y, ox, GOAL_CY) < 150 && Math.abs(ball.vx) < 260) {
      tx = ball.x; ty = ball.y; speed = d.gkSpeed + 40;
    } else if (ball.owner && ball.owner.team !== p.team && dist(ball.x, ball.y, ox, GOAL_CY) < 170) {
      tx = ox + (p.team === 'you' ? 44 : -44);
      ty = clamp(ball.y, GY0, GY1);
    }
  } else if (ball.owner === p) {
    // carrier: dribble at goal, shoot in range, pass when pressed
    var gd = dist(ball.x, ball.y, gx, GOAL_CY);
    tx = gx; ty = GOAL_CY + Math.sin(ball.y * 0.05) * 30;
    if (gd < 250) { shoot(s, p); return { x: 0, y: 0, speed: 0 }; }
    var press = nearestOpp(s, p.x, p.y, p.team);
    if (press.d < 46) {
      var mate = null, md = 1e9;
      s.players.forEach(function (t) {
        if (t.team !== p.team || t === p || t.role === 'gk') return;
        var dd = dist(t.x, t.y, gx, GOAL_CY);
        if (dd < md) { md = dd; mate = t; }
      });
      if (mate && Math.random() < 0.6) { passBall(s, p); return { x: 0, y: 0, speed: 0 }; }
    }
    speed = d.aiSpeed + 15;
  } else if (ball.owner && ball.owner.team === p.team) {
    // support run: push up, stay open
    tx = p.hx + (p.team === 'you' ? 90 : -90) + (ball.x - W / 2) * 0.25;
    ty = p.hy + (ball.y - H / 2) * 0.3;
  } else {
    // defending / chasing the loose ball
    var carrier = ball.owner;
    var chase = false;
    if (!carrier) {
      // nearest outfield chases the loose ball
      var best = null, bd = 1e9;
      s.players.forEach(function (t) {
        if (t.team !== p.team || t.role === 'gk') return;
        var dd = dist(t.x, t.y, ball.x, ball.y);
        if (dd < bd) { bd = dd; best = t; }
      });
      chase = (best === p);
    } else if (carrier.team !== p.team) {
      var chasers = s.players.filter(function (t) { return t.team === p.team && t.role !== 'gk'; });
      chasers.sort(function (a, b) { return dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y); });
      chase = (chasers[0] === p);
    }
    if (chase) { tx = ball.x; ty = ball.y; speed = d.aiSpeed + 25; }
    else {
      // goalside marking position between ball and own goal
      tx = p.hx + (ball.x - W / 2) * 0.35;
      ty = clamp(p.hy + (ball.y - H / 2) * 0.35, 40, H - 40);
      if (carrier && carrier.team !== p.team) {
        tx = (ball.x + ox) / 2; ty = clamp((ball.y + GOAL_CY) / 2, 50, H - 50);
      }
    }
  }
  return { x: tx, y: ty, speed: speed };
}

function moveToward(p, tx, ty, speed, dt) {
  var dx = tx - p.x, dy = ty - p.y;
  var d = Math.sqrt(dx * dx + dy * dy);
  var vx = 0, vy = 0;
  if (d > 4) { vx = dx / d * speed; vy = dy / d * speed; p.fx = dx / d; p.fy = dy / d; }
  var k = Math.min(1, dt * 9);
  p.vx += (vx - p.vx) * k;
  p.vy += (vy - p.vy) * k;
  p.x = clamp(p.x + p.vx * dt, PLAYER_R, W - PLAYER_R);
  p.y = clamp(p.y + p.vy * dt, PLAYER_R, H - PLAYER_R);
}

// ---------- main step ----------
function step(s, input, dt) {
  if (s.phase === 'countdown') {
    s.countdown -= dt;
    if (s.countdown <= 0) s.phase = 'play';
    return;
  }
  if (s.phase === 'goal') {
    s.goalT -= dt;
    if (s.goalT <= 0) doKickoff(s);
    return;
  }
  if (s.phase !== 'play') return;
  s.timeLeft -= dt;
  if (s.timeLeft <= 0) { endMatch(s); return; }

  var ball = s.ball;
  if (ball.free > 0) ball.free -= dt;
  s.players.forEach(function (p) { if (p.cool > 0) p.cool -= dt; if (p.grace > 0) p.grace -= dt; });

  // pick the active YOU outfield player: nearest to the ball
  var best = null, bd = 1e9;
  s.players.forEach(function (p) {
    if (p.team !== 'you' || p.role === 'gk') return;
    var dd = dist(p.x, p.y, ball.x, ball.y);
    if (dd < bd) { bd = dd; best = p; }
  });
  if (ball.owner && ball.owner.team === 'you' && ball.owner.role !== 'gk') best = ball.owner;
  if (best) s.active = s.players.indexOf(best);

  // move players
  s.players.forEach(function (p) {
    if (p.team === 'you' && s.players.indexOf(p) === s.active) {
      // human controlled (or auto-pilot in demo mode)
      var mv;
      if (input.auto) {
        var fake = aiThink(s, p, dt);
        moveToward(p, fake.x, fake.y, fake.speed, dt);
        if (ball.owner === p && dist(ball.x, ball.y, oppGoalX('you'), GOAL_CY) < 240) shoot(s, p);
        return;
      }
      var mx = input.mx || 0, my = input.my || 0;
      var ml = Math.sqrt(mx * mx + my * my);
      if (ml > 1) { mx /= ml; my /= ml; }
      var sp = input.sprint ? 335 : 268;
      var tx = p.x + mx * 40, ty = p.y + my * 40;
      if (ml > 0.05) { p.fx = mx / (ml || 1); p.fy = my / (ml || 1); }
      var k = Math.min(1, dt * 10);
      p.vx += (mx * sp - p.vx) * k;
      p.vy += (my * sp - p.vy) * k;
      p.x = clamp(p.x + p.vx * dt, PLAYER_R, W - PLAYER_R);
      p.y = clamp(p.y + p.vy * dt, PLAYER_R, H - PLAYER_R);
      if (input.shoot) shoot(s, p);
      if (input.pass) passBall(s, p);
    } else {
      var a = aiThink(s, p, dt);
      if (a.speed > 0) moveToward(p, a.x, a.y, a.speed, dt);
    }
  });

  // ball physics
  if (ball.owner) {
    var o = ball.owner;
    ball.x = o.x + o.fx * (PLAYER_R + BALL_R + 1);
    ball.y = o.y + o.fy * (PLAYER_R + BALL_R + 1);
    ball.x = clamp(ball.x, BALL_R, W - BALL_R);
    ball.y = clamp(ball.y, BALL_R, H - BALL_R);
    ball.vx = o.vx; ball.vy = o.vy;
    // steal: an opponent touching the carrier knocks the ball loose
    // (not during the carrier's short control grace after receiving)
    s.players.forEach(function (q) {
      if (q.team === o.team || q.cool > 0 || o.grace > 0) return;
      if (dist(q.x, q.y, ball.x, ball.y) < PLAYER_R + BALL_R - 2) {
        ball.owner = null; ball.free = 0.3;
        var d = norm(ball.x - q.x, ball.y - q.y);
        ball.vx = d.x * 170; ball.vy = d.y * 170;
        q.cool = 0.4;
      }
    });
  } else {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    var fr = Math.pow(0.45, dt);
    ball.vx *= fr; ball.vy *= fr;
    if (Math.abs(ball.vx) < 6) ball.vx = 0;
    if (Math.abs(ball.vy) < 6) ball.vy = 0;
    // top / bottom walls
    if (ball.y < BALL_R) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy) * 0.55; }
    if (ball.y > H - BALL_R) { ball.y = H - BALL_R; ball.vy = -Math.abs(ball.vy) * 0.55; }
    // left / right: goal mouth or wall
    if (ball.x < BALL_R) {
      if (ball.y > GY0 && ball.y < GY1) { onGoal(s, 'cpu'); return; }
      ball.x = BALL_R; ball.vx = Math.abs(ball.vx) * 0.55;
    }
    if (ball.x > W - BALL_R) {
      if (ball.y > GY0 && ball.y < GY1) { onGoal(s, 'you'); return; }
      ball.x = W - BALL_R; ball.vx = -Math.abs(ball.vx) * 0.55;
    }
    // blocks / saves: a fast ball hitting a player is deflected, not caught
    // (this is how goalkeepers save shots: pickup only works below 430)
    if (ball.free <= 0 && Math.abs(ball.vx) + Math.abs(ball.vy) >= 430) {
      s.players.forEach(function (p) {
        if (ball.free > 0) return; // already deflected this step
        if (p.cool > 0) return; // the kicker never blocks their own kick
        if (dist(p.x, p.y, ball.x, ball.y) < PLAYER_R + BALL_R + 3) {
          var d = norm(ball.x - p.x, ball.y - p.y);
          ball.vx = d.x * 260 + (Math.random() - 0.5) * 140;
          ball.vy = d.y * 260 + (Math.random() - 0.5) * 140;
          ball.free = 0.25;
        }
      });
    }
    // pickup by the nearest player
    if (ball.free <= 0) {
      var pk = null, pd = 1e9;
      s.players.forEach(function (p) {
        var dd = dist(p.x, p.y, ball.x, ball.y);
        if (dd < pd) { pd = dd; pk = p; }
      });
      if (pk && pd < PLAYER_R + BALL_R + 2 && Math.abs(ball.vx) + Math.abs(ball.vy) < 430) {
        ball.owner = pk;
        pk.grace = 0.7;
      }
    }
  }
}

// ---------- rendering ----------
var canvas = document.getElementById('game');
var ctx = canvas.getContext('2d');

function drawField() {
  ctx.fillStyle = '#2f9e44';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#2b9340';
  for (var i = 0; i < 8; i++) {
    if (i % 2 === 0) ctx.fillRect(i * 120, 0, 120, H);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, W - 12, H - 12);
  ctx.beginPath(); ctx.moveTo(W / 2, 6); ctx.lineTo(W / 2, H - 6); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 78, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 4, 0, Math.PI * 2); ctx.fill();
  // penalty boxes + goal areas
  ctx.strokeRect(6, 150, 118, 300);
  ctx.strokeRect(W - 124, 150, 118, 300);
  ctx.strokeRect(6, 225, 48, 150);
  ctx.strokeRect(W - 54, 225, 48, 150);
  // penalty spots + arcs
  ctx.beginPath(); ctx.arc(96, H / 2, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(W - 96, H / 2, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(96, H / 2, 62, -0.93, 0.93); ctx.stroke();
  ctx.beginPath(); ctx.arc(W - 96, H / 2, 62, Math.PI - 0.93, Math.PI + 0.93); ctx.stroke();
  // corner arcs
  [[6, 6, 0], [W - 6, 6, Math.PI / 2], [6, H - 6, -Math.PI / 2], [W - 6, H - 6, Math.PI]].forEach(function (c) {
    ctx.beginPath(); ctx.arc(c[0], c[1], 16, c[2], c[2] + Math.PI / 2); ctx.stroke();
  });
  // goals (nets outside the field)
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-2, GY0, 8, GY1 - GY0);
  ctx.fillRect(W - 6, GY0, 8, GY1 - GY0);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, GY0, 10, GY1 - GY0);
  ctx.strokeRect(W - 10, GY0, 10, GY1 - GY0);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (var gy = GY0 + 12; gy < GY1; gy += 12) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(10, gy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W - 10, gy); ctx.lineTo(W, gy); ctx.stroke();
  }
}

function shirtColor(p) {
  if (p.role === 'gk') return p.team === 'you' ? '#f59e0b' : '#a855f7';
  return p.team === 'you' ? '#2563eb' : '#dc2626';
}

function drawPlayers(s) {
  s.players.forEach(function (p, idx) {
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 5, PLAYER_R, PLAYER_R * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    // body
    ctx.fillStyle = shirtColor(p);
    ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2); ctx.stroke();
    // facing tick
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.fx * 10, p.y + p.fy * 10); ctx.stroke();
    // number
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
  });
  // active-player ring drawn last, on top, so it stays visible in a tackle
  if (s.phase === 'play') {
    var a = s.players[s.active];
    if (a) {
      ctx.strokeStyle = '#ffd93b';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(a.x, a.y, PLAYER_R + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd93b';
      ctx.beginPath(); ctx.moveTo(a.x, a.y - PLAYER_R - 16); ctx.lineTo(a.x - 7, a.y - PLAYER_R - 6); ctx.lineTo(a.x + 7, a.y - PLAYER_R - 6); ctx.closePath(); ctx.fill();
    }
  }
}

function drawBall(s) {
  var b = s.ball;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(b.x + 3, b.y + 6, BALL_R, BALL_R * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill();
}

function draw(s) {
  ctx.clearRect(0, 0, W, H);
  drawField();
  drawPlayers(s);
  drawBall(s);
  if (s.phase === 'countdown') {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffd93b';
    ctx.font = '900 92px Arial';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.ceil(s.countdown)), W / 2, H / 2 - 10);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px Arial';
    ctx.fillText(s.kickoff === 'you' ? 'YOUR KICK-OFF' : 'CPU KICK-OFF', W / 2, H / 2 + 60);
  }
}

// ---------- sound (tiny WebAudio blips, no assets) ----------
var audioCtx = null, muted = false;
function beep(freq, dur, type) {
  if (muted) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    var o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.12, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* audio unavailable */ }
}

// ---------- UI + input ----------
var state = makeState('normal');
var keys = {};
var joyVec = { x: 0, y: 0 };
var input = { mx: 0, my: 0, sprint: false, shoot: false, pass: false, auto: false };
var scoreEl = document.getElementById('score');
var clockEl = document.getElementById('clock');
var bannerEl = document.getElementById('banner');
var menuEl = document.getElementById('menu');
var endEl = document.getElementById('end');

function fmtClock(t) {
  var s = Math.max(0, Math.ceil(t));
  return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
}

function syncHud() {
  scoreEl.textContent = state.scoreYou + ' : ' + state.scoreCpu;
  clockEl.textContent = fmtClock(state.timeLeft);
  clockEl.className = state.timeLeft <= 15 && state.phase === 'play' ? 'low' : '';
  if (state.phase === 'goal') {
    bannerEl.innerHTML = state.goalMsg + '<small>' + state.goalSub + '</small>';
    bannerEl.className = 'show';
  } else {
    bannerEl.className = '';
  }
  if (state.phase === 'end') {
    var t = document.getElementById('endTitle');
    var txt = document.getElementById('endText');
    var sc = document.getElementById('endScore');
    if (state.lastScorer === 'win') { t.textContent = 'YOU WIN!'; txt.textContent = 'A famous victory over the CPU.'; }
    else if (state.lastScorer === 'lose') { t.textContent = 'CPU WINS'; txt.textContent = 'The CPU takes this one — run it back.'; }
    else { t.textContent = 'DRAW'; txt.textContent = 'Dead level after two minutes.'; }
    sc.textContent = 'Final score — YOU ' + state.scoreYou + ' : ' + state.scoreCpu + ' CPU';
    endEl.classList.remove('hidden');
  } else {
    endEl.classList.add('hidden');
  }
}

function readKeys() {
  var mx = 0, my = 0;
  if (keys['arrowleft'] || keys['a']) mx -= 1;
  if (keys['arrowright'] || keys['d']) mx += 1;
  if (keys['arrowup'] || keys['w']) my -= 1;
  if (keys['arrowdown'] || keys['s']) my += 1;
  mx += joyVec.x; my += joyVec.y;
  input.mx = mx; input.my = my;
  input.sprint = !!(keys['shift'] || keys['shiftleft'] || keys['shiftright']);
  if (keys[' '] || keys['spacebar']) { input.shoot = true; keys[' '] = false; keys['spacebar'] = false; }
  if (keys['x']) { input.pass = true; keys['x'] = false; }
}

window.addEventListener('keydown', function (e) {
  var k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(k) >= 0) e.preventDefault();
  keys[k] = true;
});
window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });

function bindHold(id, fn) {
  var el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('pointerdown', function (e) { e.preventDefault(); fn(); });
}
bindHold('btnShoot', function () { input.shoot = true; });
bindHold('btnPass', function () { input.pass = true; });

// joystick
(function () {
  var joy = document.getElementById('joy');
  var stick = document.getElementById('stick');
  if (!joy) return;
  var active = null;
  function setVec(t) {
    var r = joy.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var dx = (t.clientX - cx) / (r.width / 2), dy = (t.clientY - cy) / (r.height / 2);
    var l = Math.sqrt(dx * dx + dy * dy);
    if (l > 1) { dx /= l; dy /= l; }
    joyVec.x = dx; joyVec.y = dy;
    stick.style.left = (37 + dx * 34) + 'px';
    stick.style.top = (37 + dy * 34) + 'px';
  }
  joy.addEventListener('pointerdown', function (e) { active = e.pointerId; joy.setPointerCapture(active); setVec(e); });
  joy.addEventListener('pointermove', function (e) { if (e.pointerId === active) setVec(e); });
  function end(e) {
    if (e.pointerId !== active) return;
    active = null; joyVec.x = 0; joyVec.y = 0;
    stick.style.left = '37px'; stick.style.top = '37px';
  }
  joy.addEventListener('pointerup', end);
  joy.addEventListener('pointercancel', end);
})();

// difficulty
document.querySelectorAll('.diff').forEach(function (b) {
  b.addEventListener('click', function () {
    document.querySelectorAll('.diff').forEach(function (x) { x.classList.remove('sel'); });
    b.classList.add('sel');
    state.difficulty = b.getAttribute('data-d');
  });
});

function beginGame() {
  menuEl.classList.add('hidden');
  endEl.classList.add('hidden');
  startMatch(state);
  beep(660, 0.25, 'square');
}
document.getElementById('btnStart').addEventListener('click', beginGame);
document.getElementById('btnAgain').addEventListener('click', beginGame);

// ---------- main loop ----------
var last = 0, prevPhase = state.phase, prevScoreY = 0, prevScoreC = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  if (!last) last = ts;
  var dt = Math.min(0.05, (ts - last) / 1000);
  last = ts;
  readKeys();
  step(state, input, dt);
  input.shoot = false; input.pass = false;
  if (state.phase !== prevPhase) {
    if (state.phase === 'goal') beep(880, 0.5, 'sine');
    if (state.phase === 'end') { beep(440, 0.3, 'square'); setTimeout(function () { beep(440, 0.5, 'square'); }, 350); }
    prevPhase = state.phase;
  }
  if (state.scoreYou !== prevScoreY || state.scoreCpu !== prevScoreC) {
    prevScoreY = state.scoreYou; prevScoreC = state.scoreCpu;
  }
  syncHud();
  draw(state);
}
requestAnimationFrame(frame);

// ---------- screenshot / demo hooks (query params) ----------
// ?shot=menu | play | goal | end — jump straight to a scene for captures.
// ?auto=1 — the human side is driven by the AI so the match plays itself.
(function () {
  var q = new URLSearchParams(window.location.search);
  if (q.get('auto') === '1') input.auto = true;
  var shot = q.get('shot');
  if (!shot) return;
  if (shot === 'play') {
    menuEl.classList.add('hidden');
    startMatch(state);
    state.phase = 'play';
  } else if (shot === 'goal') {
    menuEl.classList.add('hidden');
    state.scoreYou = 2; state.scoreCpu = 1;
    state.goalMsg = 'GOAL!'; state.goalSub = 'You find the net — 2 : 1';
    state.phase = 'goal'; state.goalT = 99;
    syncHud();
  } else if (shot === 'end') {
    menuEl.classList.add('hidden');
    state.scoreYou = 3; state.scoreCpu = 1; state.lastScorer = 'win';
    state.phase = 'end'; state.timeLeft = 0;
    syncHud();
  }
})();

// Exposed for the logic tests (tests/logic-test.mjs loads this script in a VM).
window.Soccer = { makeState: makeState, step: step, startMatch: startMatch, onGoal: onGoal, doKickoff: doKickoff, shoot: shoot, passBall: passBall, W: W, H: H, GY0: GY0, GY1: GY1, MATCH_LEN: MATCH_LEN };
})();
</script>
</body>
</html>
`;

// ---------- builder: what the grader runs ----------
// Writes the game and a deterministic dossier into $MAKEFUN_OUTPUT_DIR
// (or ./out when run locally). No timestamps, no randomness: two runs
// produce byte-identical files.

export function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function buildDossier(): string {
  const htmlHash = sha256Hex(GAME_HTML);
  const dossier = {
    name: "Soccer Showdown",
    slug: "best-soccer-game-20261207-1600",
    version: "1.0.0",
    description:
      "A 6-a-side browser soccer game: you vs the CPU, two-minute matches, keyboard and touch controls, AI opponents that chase, pass and shoot, goalkeepers, kick-offs, goals and a full-time result.",
    entrypoint: "index.html",
    how_to_play:
      "Open index.html in a browser. Click KICK OFF. Move with WASD or arrow keys, Space to shoot, X to pass, Shift to sprint. On touch screens use the joystick and SHOOT / PASS buttons.",
    controls: {
      move: "WASD / Arrow keys (or touch joystick)",
      shoot: "Space (or SHOOT button)",
      pass: "X (or PASS button)",
      sprint: "Shift",
    },
    match: {
      duration_seconds: 120,
      players_per_team: 6,
      teams: "YOU vs CPU",
      difficulties: ["easy", "normal", "hard"],
    },
    files: [
      {
        path: "index.html",
        bytes: Buffer.byteLength(GAME_HTML, "utf8"),
        sha256: htmlHash,
      },
    ],
  };
  return JSON.stringify(dossier, null, 2) + "\n";
}

export function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "out";
  mkdirSync(outDir, { recursive: true });
  const htmlPath = join(outDir, "index.html");
  const dossierPath = join(outDir, "dossier.json");
  writeFileSync(htmlPath, GAME_HTML, "utf8");
  writeFileSync(dossierPath, buildDossier(), "utf8");
  chmodSync(htmlPath, 0o644);
  chmodSync(dossierPath, 0o644);
  console.log("wrote " + htmlPath);
  console.log("wrote " + dossierPath);
}

main();
