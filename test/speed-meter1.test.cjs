/* SPEEDMETER1 unit tests. Node only, no DOM library: rAF, performance, document, Sentry carrier and PostHog lite are stubbed.
   Run: node test/speed-meter1.test.cjs   (not referenced by the site) */
"use strict";
/* the heap-flat check needs a real GC between samples; without --expose-gc it was flaky (~1 in 20). Re-run self with the flag. */
if (typeof global.gc !== "function" && !process.env.SM_NO_REEXEC) {
  const r = require("child_process").spawnSync(process.execPath, ["--expose-gc", __filename], { stdio: "inherit", env: Object.assign({}, process.env, { SM_NO_REEXEC: "1" }) });
  process.exit(r.status == null ? 1 : r.status);
}
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const FILE = process.env.METER_FILE || fs.readdirSync(ROOT).filter(f => /^speed-meter\.[0-9a-f]{8}\.js$|^speed-meter\.tmp\.js$/.test(f)).sort()[0];
const make = require(path.join(ROOT, FILE));

function env(o) {
  o = o || {};
  const L = {}; // listeners
  const on = (t, f) => { (L[t] = L[t] || []).push(f); };
  const fire = (t, e) => (L[t] || []).forEach(f => f(e || {}));
  let now = 1000, rafQ = [], rafId = 0, timers = [];
  const gs = { cls: new Set(o.gameHidden ? ["hidden"] : []), classList: null };
  gs.classList = { contains: c => gs.cls.has(c) };
  let mo = null;
  const sent = [], ph = [], phFlush = [];
  const scope = {
    _client: { _sentry_idleSpan: o.idleSpan, getOptions: () => ({ tracesSampleRate: o.rate == null ? 0.05 : o.rate }) },
    getClient() { return this._client; },
    getPropagationContext: () => Object.assign({ traceId: "a".repeat(32) }, o.pc || {}),
    captureEvent: ev => { sent.push(ev); return "id"; }
  };
  const ls = Object.assign({}, o.ls || {});
  const W = {
    document: {
      visibilityState: "visible",
      getElementById: id => (id === "game-screen" ? gs : null),
      addEventListener: on
    },
    performance: { now: () => now, timeOrigin: 1.7e12, memory: o.memory },
    navigator: { userAgent: o.ua || "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1", maxTouchPoints: 5 },
    location: { search: o.search || "", hash: "" },
    localStorage: { getItem: k => (k in ls ? ls[k] : null) },
    addEventListener: on,
    devicePixelRatio: 3,
    crypto: { getRandomValues: a => { for (let i = 0; i < a.length; i++) a[i] = (i * 37) & 255; return a; } },
    MutationObserver: function (cb) { mo = cb; this.observe = () => {}; },
    __SENTRY__: o.noSentry ? undefined : { version: "11.27.0", "11.27.0": { stack: { getScope: () => scope } } },
    WBW_PH: o.noPH ? undefined : { capture: (e, p) => ph.push([e, p]), flush: u => phFlush.push(u) },
    setTimeout: (f, ms) => timers.push(f)
  };
  let ctx = Object.assign({ map: "crusade", online: false, replay: false }, o.ctx || {});
  const api = make(W, {
    raf: f => { rafQ.push(f); return ++rafId; },
    caf: () => { rafQ = []; },
    ctx: () => ctx,
    setTimeout: (f, ms) => timers.push(f)
  });
  const T = {
    W, api, sent, ph, phFlush, gs, timers,
    get rafPending() { return rafQ.length; },
    drain() { rafQ.length = 0; },
    setCtx(c) { ctx = Object.assign({}, ctx, c); },
    advance(ms) { now += ms; },
    step(ms) { now += ms; const q = rafQ; rafQ = []; q.forEach(f => f(now)); },
    frames(n, ms) { for (let i = 0; i < n; i++) T.step(ms); },
    tap() { fire("pointerdown", {}); },
    hide() { W.document.visibilityState = "hidden"; fire("visibilitychange"); },
    show() { W.document.visibilityState = "visible"; fire("visibilitychange"); },
    leaveGame() { gs.cls.add("hidden"); mo && mo([]); },
    enterGame() { gs.cls.delete("hidden"); mo && mo([]); },
    pagehide() { fire("pagehide"); },
    listeners: L
  };
  return T;
}

let n = 0;
function test(name, fn) { fn(); n++; console.log("ok -", name); }

test("not sampled by Sentry: nothing attached, no frame loop, nothing sent", () => {
  const t = env({ pc: { sampleRand: 0.5 }, rate: 0.05 });
  t.api.boot();
  assert.strictEqual(t.api._.S.sampled, 0);
  assert.strictEqual(t.rafPending, 0);
  assert.ok(!t.listeners.pointerdown, "no pointerdown listener");
  t.frames(100, 16.7);
  t.hide();
  assert.strictEqual(t.sent.length, 0);
});

test("sampling reuses Sentry: idle pageload span flag, then propagationContext.sampled, then sampleRand < tracesSampleRate", () => {
  assert.strictEqual(env({ idleSpan: { spanContext: () => ({ traceFlags: 1 }) } }).api._.decide(), 1);
  assert.strictEqual(env({ idleSpan: { spanContext: () => ({ traceFlags: 0 }) } }).api._.decide(), 0);
  assert.strictEqual(env({ pc: { sampled: true, sampleRand: 0.9 } }).api._.decide(), 1);
  assert.strictEqual(env({ pc: { sampled: false, sampleRand: 0.01 } }).api._.decide(), 0);
  assert.strictEqual(env({ pc: { sampleRand: 0.04 }, rate: 0.05 }).api._.decide(), 1);
  assert.strictEqual(env({ pc: { sampleRand: 0.06 }, rate: 0.05 }).api._.decide(), 0);
});

test("Sentry not loaded yet: retries, then enables once sampled", () => {
  const t = env({ noSentry: true, pc: { sampled: true } });
  t.api.boot();
  assert.strictEqual(t.api._.S.sampled, -1);
  assert.strictEqual(t.timers.length, 1);
  t.W.__SENTRY__ = { version: "11.27.0", "11.27.0": { defaultCurrentScope: { getClient: () => ({ getOptions: () => ({}) }), getPropagationContext: () => ({ sampled: true, traceId: "b".repeat(32) }), captureEvent: e => t.sent.push(e) } } };
  t.timers.shift()();
  assert.strictEqual(t.api._.S.sampled, 1);
  assert.ok(t.api._.S.on, "frame loop started on the game screen");
});

test("force switch: ?wbw_meter=1 and localStorage wbw_meter=1 force on, =0 forces off", () => {
  const a = env({ search: "?wbw_meter=1", pc: { sampled: false } }); a.api.boot();
  assert.strictEqual(a.api._.S.sampled, 1); assert.ok(a.api._.S.forced);
  const b = env({ ls: { wbw_meter: "1" }, pc: { sampled: false } }); b.api.boot();
  assert.strictEqual(b.api._.S.sampled, 1);
  const c = env({ ls: { wbw_meter: "0" }, pc: { sampled: true } }); c.api.boot();
  assert.strictEqual(c.api._.S.sampled, 0); assert.ok(!c.api._.S.on);
});

test("frame stats: counts, p50/p95/max, >33 and >50, longest stall run", () => {
  const t = env({ pc: { sampled: true } });
  t.api.boot();
  t.step(16.7); // first frame: sets prev only
  t.frames(900, 16.7);
  t.frames(60, 40);           // 60 frames > 33
  t.frames(3, 60); t.step(16.7); t.frames(2, 100); // stall runs: 180, then 200
  t.frames(55, 16.7);
  const s = t.api.state();
  assert.strictEqual(s.frames, 1021);
  assert.strictEqual(s.frames_over_33ms, 65);
  assert.strictEqual(s.frames_over_50ms, 5);
  assert.ok(Math.abs(s.frame_p50_ms - 16.75) < 0.6, "p50 " + s.frame_p50_ms);
  assert.ok(s.frame_p95_ms >= 40 && s.frame_p95_ms <= 41, "p95 " + s.frame_p95_ms);
  assert.strictEqual(s.frame_max_ms, 100);
  assert.strictEqual(s.longest_stall_ms, 200);
  assert.strictEqual(s["wbw.device"], "iphone");
});

test("sends at ~60 s of play, then starts a fresh window", () => {
  const t = env({ pc: { sampled: true } });
  t.api.boot();
  t.frames(3500, 16.7); // ~58.4 s
  assert.strictEqual(t.sent.length, 0);
  t.frames(200, 16.7);  // crosses 60 s; checked once a second
  assert.strictEqual(t.sent.length, 1);
  const ev = t.sent[0];
  assert.strictEqual(ev.type, "transaction");
  assert.strictEqual(ev.transaction, "wbw.smoothness");
  assert.strictEqual(ev.contexts.trace.op, "ui.smoothness");
  assert.strictEqual(ev.contexts.trace.trace_id, "a".repeat(32));
  assert.ok(/^[0-9a-f]{16}$/.test(ev.contexts.trace.span_id));
  assert.deepStrictEqual(ev.tags, { "wbw.map": "crusade", "wbw.device": "iphone", "wbw.mode": "offline", "wbw.replay": "0", "wbw.forced": "0", "wbw.meter": "SPEEDMETER1" });
  assert.ok(ev.measurements.frames_total.value >= 3590);
  assert.strictEqual(ev.measurements.frame_p50.unit, "millisecond");
  assert.ok(!("heap_used" in ev.measurements), "no heap on Safari");
  assert.strictEqual(ev.contexts.trace.data.heap_used_bytes, null);
  assert.ok(ev.timestamp > ev.start_timestamp && ev.timestamp - ev.start_timestamp > 59 && ev.timestamp - ev.start_timestamp < 62);
  const custom = Object.keys(ev.measurements).filter(k => !["frames_total", "stall_longest_time"].includes(k));
  assert.ok(custom.length <= 10, "Relay keeps at most 10 custom measurements: " + custom.length);
  assert.strictEqual(t.api.state().frames < 100, true, "window reset");
  assert.strictEqual(t.ph.length, 1);
  assert.strictEqual(t.ph[0][0], "smoothness_window");
  assert.strictEqual(t.ph[0][1].map, "crusade");
});

test("tap delay: pointerdown to the second frame after it", () => {
  const t = env({ pc: { sampled: true } });
  t.api.boot();
  t.frames(10, 16.7);
  t.advance(5); t.tap(); // tap 5 ms into a frame
  t.tap();               // a second tap while one is pending is ignored
  t.step(11.7);          // frame 1 after tap
  t.step(16.7);          // frame 2 after tap -> 5 ms pre-advance excluded: 11.7 + 16.7 = 28.4
  t.advance(2); t.tap(); t.step(14.7); t.step(120); // slow paint: 134.7
  const s = t.api.state();
  assert.strictEqual(s.taps, 2);
  assert.strictEqual(s.tap_max_ms, 134.7);
  assert.ok(s.tap_p50_ms >= 28 && s.tap_p50_ms <= 30, "tap p50 " + s.tap_p50_ms);
});

test("taps off the game screen are not measured; no frames while hidden or off the game screen", () => {
  const t = env({ pc: { sampled: true } });
  t.api.boot();
  t.frames(400, 16.7);
  t.leaveGame();
  assert.strictEqual(t.rafPending, 0, "loop stopped");
  assert.strictEqual(t.sent.length, 1, "leave flush (6.7 s of play)");
  assert.strictEqual(t.sent[0].contexts.trace.data["wbw.reason"], "leave");
  t.tap(); t.frames(5, 16.7);
  assert.strictEqual(t.api.state().taps, 0);
  t.enterGame();
  t.frames(100, 16.7);
  t.hide();
  assert.strictEqual(t.rafPending, 0);
  t.advance(30000);
  t.show();
  t.frames(3, 16.7);
  const s = t.api.state();
  assert.ok(s.frame_max_ms < 20, "hidden gap not counted as a frame: " + s.frame_max_ms);
});

test("page hide sends the open window (>= 5 s of play) and flushes PostHog by beacon", () => {
  const t = env({ pc: { sampled: true } });
  t.api.boot();
  t.frames(360, 16.7); // 6 s
  t.hide();
  assert.strictEqual(t.sent.length, 1);
  assert.strictEqual(t.sent[0].contexts.trace.data["wbw.reason"], "hide");
  assert.deepStrictEqual(t.phFlush, [true]);
  t.show(); t.frames(30, 16.7); t.pagehide();
  assert.strictEqual(t.sent.length, 1, "under 5 s: kept, not sent");
});

test("map or mode change closes the window under the old map", () => {
  const t = env({ pc: { sampled: true } });
  t.api.boot();
  t.frames(600, 16.7);
  t.setCtx({ map: "thrones-5p", online: true });
  t.frames(70, 16.7);
  assert.strictEqual(t.sent.length, 1);
  assert.strictEqual(t.sent[0].tags["wbw.map"], "crusade");
  assert.strictEqual(t.sent[0].tags["wbw.mode"], "offline");
  t.frames(400, 16.7); t.hide();
  assert.strictEqual(t.sent[1].tags["wbw.map"], "thrones-5p");
  assert.strictEqual(t.sent[1].tags["wbw.mode"], "online");
});

test("Chromium heap is sent; device class from UA", () => {
  const t = env({ pc: { sampled: true }, memory: { usedJSHeapSize: 123456789 }, ua: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36" });
  t.api.boot(); t.frames(400, 16.7); t.hide();
  assert.deepStrictEqual(t.sent[0].measurements.heap_used, { value: 123456789, unit: "byte" });
  assert.strictEqual(t.sent[0].tags["wbw.device"], "android");
  const d = env({ ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131 Safari/537.36" });
  assert.strictEqual(d.api._.DEV, "desktop");
});

test("no per-frame allocation: frame loop keeps heap flat over 200k frames", () => {
  const t = env({ pc: { sampled: true }, noPH: true });
  t.api.boot();
  const S = t.api._.S;
  S.sends = 1e9; // suppress sends; measure only the loop
  const f = t.api._.frame;
  let ts = 0;
  for (let i = 0; i < 2e4; i++) { S.raf = 0; ts += 16.7; f(ts); t.drain(); }
  if (global.gc) global.gc();
  const h0 = process.memoryUsage().heapUsed;
  for (let i = 0; i < 2e5; i++) { S.raf = 0; ts += (i % 50 === 0 ? 70 : 16.7); f(ts); t.drain(); }
  if (global.gc) global.gc();
  const grew = process.memoryUsage().heapUsed - h0;
  assert.ok(grew < 512 * 1024, "heap grew " + grew);
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < 1e6; i++) { S.raf = 0; ts += 16.7; f(ts); t.drain(); }
  const nsPer = Number(process.hrtime.bigint() - t0) / 1e6;
  console.log("   frame callback cost ~" + nsPer.toFixed(0) + " ns/frame (Node, incl. stub rAF)");
});

test("cap: at most 60 sends per page load", () => {
  const t = env({ pc: { sampled: true }, noPH: true });
  t.api.boot();
  for (let i = 0; i < 70; i++) { t.frames(3700, 16.7); }
  assert.strictEqual(t.sent.length, 60);
});

console.log(n + " tests passed (" + FILE + ")");
