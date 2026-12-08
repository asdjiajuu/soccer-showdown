// Logic tests for Soccer Showdown.
// Loads the <script> shipped inside out/index.html in a Node vm with
// stubbed DOM/canvas and exercises the real game logic: kickoff,
// movement, shooting, goal detection, pass, AI chase and the match timer.
// Run: node tests/logic-test.mjs  (exit 0 = all pass)
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../out/index.html", import.meta.url), "utf8");
const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) { console.error("FAIL: no script block in index.html"); process.exit(1); }
const src = m[1];

function makeCtxStub() {
  const noop = () => {};
  const ctx = new Proxy({}, { get: (_t, prop) => {
    if (prop === "createLinearGradient" || prop === "measureText") return () => ({ addColorStop: noop, width: 0 });
    return noop;
  }, set: () => true });
  const canvas = { getContext: () => ctx, width: 960, height: 600, addEventListener: noop };
  const el = (id) => ({
    id, classList: { add: noop, remove: noop }, style: {},
    addEventListener: noop, setPointerCapture: noop, getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    getContext: () => ctx, textContent: "", innerHTML: "", className: "",
  });
  const listeners = {};
  const documentStub = {
    getElementById: (id) => (id === "game" ? canvas : el(id)),
    querySelectorAll: () => [],
  };
  const windowStub = {
    addEventListener: (ev, fn) => { listeners[ev] = fn; },
    location: { search: "" },
    AudioContext: undefined,
  };
  windowStub.window = windowStub;
  const sandbox = {
    window: windowStub, document: documentStub, console,
    requestAnimationFrame: noop, setTimeout: noop, URLSearchParams,
    Math, JSON, Array, Object, String, Number, Boolean,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: "game.js" });
  return sandbox.window.Soccer;
}

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log("ok   " + name); }
  else { fail++; console.log("FAIL " + name + (extra !== undefined ? " — " + extra : "")); }
}

const S = makeCtxStub();
const idle = { mx: 0, my: 0, sprint: false, shoot: false, pass: false, auto: false };

// 1. kickoff state
const s1 = S.makeState("normal");
check("menu phase at start", s1.phase === "menu");
S.startMatch(s1);
check("kickoff countdown after start", s1.phase === "countdown");
check("ball owned by your forward at kickoff", s1.ball.owner === s1.players[5]);
check("timer is 120s", s1.timeLeft === 120);
S.step(s1, idle, 1.3);
check("countdown ends into play", s1.phase === "play");

// 2. active player moves with input
const s2 = S.makeState("normal");
S.startMatch(s2); S.step(s2, idle, 1.3);
const p0x = s2.players[5].x, p0y = s2.players[5].y;
S.step(s2, { ...idle, mx: 1, my: 0 }, 0.5);
check("active player moves right on input", s2.players[5].x > p0x + 20, "x " + p0x + " -> " + s2.players[5].x);
check("active player stays in field", s2.players[5].x < 960 && s2.players[5].y > 0 && s2.players[5].y < 600);

// 3. shoot scores a goal when aimed from close range, ball loose in mouth
const s3 = S.makeState("normal");
S.startMatch(s3); S.step(s3, idle, 1.3);
s3.ball.owner = null;
s3.ball.x = 940; s3.ball.y = 300; s3.ball.vx = 300; s3.ball.vy = 0; s3.ball.free = 0;
S.step(s3, idle, 0.1);
check("ball in the mouth scores for YOU", s3.phase === "goal" && s3.scoreYou === 1, "phase=" + s3.phase + " you=" + s3.scoreYou);
S.step(s3, idle, 3.0);
check("after goal banner, kickoff restarts", s3.phase === "countdown" && s3.kickoff === "cpu");

// 4. CPU goal on the left mouth
const s4 = S.makeState("normal");
S.startMatch(s4); S.step(s4, idle, 1.3);
s4.ball.owner = null;
s4.ball.x = 20; s4.ball.y = 300; s4.ball.vx = -300; s4.ball.vy = 0; s4.ball.free = 0;
S.step(s4, idle, 0.1);
check("ball in left mouth scores for CPU", s4.phase === "goal" && s4.scoreCpu === 1, "phase=" + s4.phase + " cpu=" + s4.scoreCpu);

// 5. ball bounces off the wall outside the mouth (no goal)
const s5 = S.makeState("normal");
S.startMatch(s5); S.step(s5, idle, 1.3);
s5.ball.owner = null;
s5.ball.x = 940; s5.ball.y = 100; s5.ball.vx = 300; s5.ball.vy = 0; s5.ball.free = 0;
S.step(s5, idle, 0.1);
check("ball outside mouth bounces, no goal", s5.phase === "play" && s5.scoreYou === 0 && s5.ball.vx < 0, "vx=" + s5.ball.vx);

// 6. pass moves the ball to a teammate and changes owner
const s6 = S.makeState("normal");
S.startMatch(s6); S.step(s6, idle, 1.3);
const ownerBefore = s6.ball.owner;
S.passBall(s6, ownerBefore);
check("pass releases the ball", s6.ball.owner === null && (Math.abs(s6.ball.vx) + Math.abs(s6.ball.vy)) > 100);
let caughtByMate = false;
for (let i = 0; i < 60; i++) {
  S.step(s6, idle, 1 / 60);
  if (s6.ball.owner && s6.ball.owner.team === "you" && s6.ball.owner !== ownerBefore) { caughtByMate = true; break; }
}
check("pass reaches a teammate (ball caught within 1s)", caughtByMate, "owner=" + (s6.ball.owner && s6.ball.owner.team + "#" + s6.ball.owner.num));

// 7b. goalkeeper save: a fast shot straight at the CPU keeper is blocked, no goal
const s7b = S.makeState("normal");
S.startMatch(s7b); S.step(s7b, idle, 1.3);
s7b.ball.owner = null;
s7b.ball.x = 880; s7b.ball.y = 300; s7b.ball.vx = 500; s7b.ball.vy = 0; s7b.ball.free = 0;
S.step(s7b, idle, 0.1);
check("keeper blocks a fast shot on goal", s7b.phase === "play" && s7b.scoreYou === 0 && s7b.ball.vx < 200, "phase=" + s7b.phase + " vx=" + Math.round(s7b.ball.vx));

// 7. AI chases the loose ball (a CPU outfield player closes distance)
const s7 = S.makeState("normal");
S.startMatch(s7); S.step(s7, idle, 1.3);
s7.ball.owner = null; s7.ball.x = 700; s7.ball.y = 300; s7.ball.vx = 0; s7.ball.vy = 0; s7.ball.free = 0;
let dBefore = 1e9;
s7.players.forEach((p) => { if (p.team === "cpu" && p.role !== "gk") dBefore = Math.min(dBefore, Math.hypot(p.x - 700, p.y - 300)); });
for (let i = 0; i < 60; i++) S.step(s7, idle, 1 / 60);
let dAfter = 1e9;
s7.players.forEach((p) => { if (p.team === "cpu" && p.role !== "gk") dAfter = Math.min(dAfter, Math.hypot(p.x - s7.ball.x, p.y - s7.ball.y)); });
check("CPU AI closes on the loose ball", dAfter < dBefore, "before=" + Math.round(dBefore) + " after=" + Math.round(dAfter));

// 8. full-time: timer expiry ends the match
const s8 = S.makeState("normal");
S.startMatch(s8); S.step(s8, idle, 1.3);
s8.timeLeft = 0.5;
S.step(s8, idle, 1.0);
check("timer expiry ends match", s8.phase === "end" && s8.timeLeft === 0, "phase=" + s8.phase);

// 9. auto-pilot plays a full 10s stretch without errors or stuck ball
const s9 = S.makeState("normal");
S.startMatch(s9); S.step(s9, idle, 1.3);
for (let i = 0; i < 600; i++) S.step(s9, { ...idle, auto: true }, 1 / 60);
check("auto-play 10s stays in a sane phase", ["play", "goal", "countdown"].includes(s9.phase), "phase=" + s9.phase);
check("ball stays inside the pitch in auto-play", s9.ball.x >= 0 && s9.ball.x <= 960 && s9.ball.y >= 0 && s9.ball.y <= 600, "x=" + s9.ball.x + " y=" + s9.ball.y);

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
