/* SPEEDMETER1 review fixes (second reviewer): retry never throws, player map ids bucketed, PostHog "seq" not clobbered.
   Node only; nothing leaves the machine (fetch / beacon stubbed). Run: node test/speed-meter1.review.test.cjs  (not referenced by the site) */
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.join(__dirname, "..");
const pick = re => fs.readdirSync(ROOT).filter(f => re.test(f)).sort()[0];
const FILE = process.env.METER_FILE || pick(/^speed-meter\.([0-9a-f]{8}|tmp)\.js$/);
const SENTRY = pick(/^sentry-wbw\.[0-9a-f]{8}\.js$/);
const make = require(path.join(ROOT, FILE));

/* small stub world, same shape as speed-meter1.test.cjs */
function env(o) {
  o = o || {};
  const L = {};
  const on = (t, f) => { if (o.listenerThrows) throw new Error("addEventListener boom"); (L[t] = L[t] || []).push(f); };
  const fire = (t, e) => (L[t] || []).forEach(f => f(e || {}));
  let now = 1000, rafQ = [], rafId = 0;
  const timers = [], sent = [], ph = [];
  const gs = { cls: new Set(), classList: null };
  gs.classList = { contains: c => gs.cls.has(c) };
  const scope = {
    _client: { getOptions: () => ({ tracesSampleRate: 1 }) },
    getClient() { return this._client; },
    getPropagationContext: () => ({ traceId: "a".repeat(32), sampled: true }),
    captureEvent: ev => { sent.push(ev); return "id"; }
  };
  const W = {
    document: { visibilityState: "visible", getElementById: id => (id === "game-screen" ? gs : null), addEventListener: on },
    performance: { now: () => now, timeOrigin: 1.7e12 },
    navigator: { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1", maxTouchPoints: 5 },
    location: { search: "", hash: "" },
    localStorage: { getItem: () => null },
    addEventListener: on,
    devicePixelRatio: 3,
    crypto: { getRandomValues: a => a },
    MutationObserver: function () { this.observe = () => {}; },
    __SENTRY__: o.noSentry ? undefined : { version: "11.27.0", "11.27.0": { stack: { getScope: () => scope } } },
    WBW_PH: o.ph || { capture: (e, p) => ph.push([e, p]), flush() {} }
  };
  let ctx = Object.assign({ map: "crusade", online: false, replay: false }, o.ctx || {});
  const api = make(W, {
    raf: f => { rafQ.push(f); return ++rafId; }, caf: () => { rafQ = []; },
    ctx: () => ctx, setTimeout: f => timers.push(f)
  });
  const T = {
    W, api, sent, ph, timers, scope,
    setCtx(c) { ctx = Object.assign({}, ctx, c); },
    step(ms) { now += ms; const q = rafQ; rafQ = []; q.forEach(f => f(now)); },
    frames(n, ms) { for (let i = 0; i < n; i++) T.step(ms); },
    hide() { W.document.visibilityState = "hidden"; fire("visibilitychange"); }
  };
  return T;
}

let n = 0, bad = 0;
async function test(name, fn) {
  try { await fn(); n++; console.log("ok -", name); }
  catch (e) { bad++; console.log("not ok -", name, "--", String(e && e.message || e).split("\n")[0]); }
}

(async () => {

/* ---- fix 1: retry callback wrapped in try/catch ---- */
await test("fix 1: a throw inside the Sentry retry (carrier getScope throws) is swallowed; meter stays off", () => {
  const t = env({ noSentry: true });
  t.api.boot();
  assert.strictEqual(t.timers.length, 1, "retry scheduled while Sentry loads");
  t.W.__SENTRY__ = { version: "11.27.0", "11.27.0": { stack: { getScope() { throw new Error("half-loaded carrier"); } } } };
  assert.doesNotThrow(() => t.timers.shift()(), "retry callback must not throw");
  assert.ok(!t.api._.S.on && !t.api._.S.enabled, "meter not running");
  assert.strictEqual(t.sent.length, 0);
});

await test("fix 1: a throw while enabling from the retry (addEventListener throws) is swallowed", () => {
  const t = env({ noSentry: true, listenerThrows: true });
  t.api.boot();
  t.W.__SENTRY__ = { version: "11.27.0", "11.27.0": { stack: { getScope: () => t.scope } } };
  assert.doesNotThrow(() => t.timers.shift()());
  assert.strictEqual(t.sent.length, 0);
});

await test("fix 1: retries still run to the end and enable once Sentry samples (no regression)", () => {
  const t = env({ noSentry: true });
  t.api.boot();
  for (let i = 0; i < 5; i++) { assert.strictEqual(t.timers.length, 1); t.timers.shift()(); }
  t.W.__SENTRY__ = { version: "11.27.0", "11.27.0": { stack: { getScope: () => t.scope } } };
  t.timers.shift()();
  assert.strictEqual(t.api._.S.sampled, 1);
  assert.ok(t.api._.S.on);
});

/* ---- fix 2: player-made maps bucketed ---- */
await test("fix 2: mapTag buckets u- ids (any case, after cleaning); built-in maps unchanged", () => {
  const m = env().api._.mapTag;
  assert.strictEqual(m("u-7f3a9c2e-1b4d"), "player-map");
  assert.strictEqual(m("U-ABC"), "player-map");
  assert.strictEqual(m(" u-xyz"), "player-map");
  assert.strictEqual(m("u-"), "player-map");
  for (const id of ["crusade", "thrones-5p", "roses-8p", "invention-duel", "map-1v1-a", "eurowar", "mobsofnewyork"]) assert.strictEqual(m(id), id);
  assert.strictEqual(m("uk-war"), "uk-war", "only the u- prefix is a player map");
  assert.strictEqual(m(""), "unknown");
  assert.strictEqual(m(null), "unknown");
});

await test("fix 2: a player map goes to Sentry (tags, trace data, smoothness context) and PostHog as player-map; no u- id anywhere", () => {
  const t = env({ ctx: { map: "u-Q9xLp42mZ" } });
  t.api.boot();
  t.frames(3700, 16.7);
  assert.strictEqual(t.sent.length, 1);
  const ev = t.sent[0];
  assert.strictEqual(ev.tags["wbw.map"], "player-map");
  assert.strictEqual(ev.contexts.trace.data["wbw.map"], "player-map");
  assert.strictEqual(ev.contexts.smoothness["wbw.map"], "player-map");
  assert.strictEqual(t.ph[0][1].map, "player-map");
  const all = JSON.stringify(ev) + JSON.stringify(t.ph);
  assert.ok(!/u-q9xlp42mz/i.test(all), "player map id must not appear");
});

await test("fix 2: moving between two player maps is one bucket (no switch send); player map to built-in still switches", () => {
  const t = env({ ctx: { map: "u-aaaa" } });
  t.api.boot();
  t.frames(600, 16.7);
  t.setCtx({ map: "u-bbbb" });
  t.frames(70, 16.7);
  assert.strictEqual(t.sent.length, 0, "same bucket, no switch");
  t.setCtx({ map: "crusade" });
  t.frames(70, 16.7);
  assert.strictEqual(t.sent.length, 1);
  assert.strictEqual(t.sent[0].tags["wbw.map"], "player-map");
  assert.strictEqual(t.sent[0].contexts.trace.data["wbw.reason"], "switch");
});

/* ---- fix 3: seq renamed ---- */
await test("fix 3: window counter is window_seq in PostHog and wbw.window_seq in Sentry; no seq / wbw.seq", () => {
  const t = env();
  t.api.boot();
  t.frames(3700, 16.7); t.frames(3700, 16.7);
  assert.strictEqual(t.sent.length, 2);
  assert.strictEqual(t.sent[0].contexts.trace.data["wbw.window_seq"], 1);
  assert.strictEqual(t.sent[1].contexts.trace.data["wbw.window_seq"], 2);
  assert.strictEqual(t.sent[1].contexts.smoothness["wbw.window_seq"], 2);
  assert.ok(!("wbw.seq" in t.sent[0].contexts.trace.data));
  assert.strictEqual(t.ph[0][1].window_seq, 1);
  assert.strictEqual(t.ph[1][1].window_seq, 2);
  assert.ok(!("seq" in t.ph[0][1]), "no seq property from the meter");
});

await test("fix 3: no meter property collides with PostHog lite's own base properties", () => {
  const t = env();
  t.api.boot();
  t.frames(3700, 16.7);
  const base = ["distinct_id", "$process_person_profile", "$lib", "build", "stage", "wbw_session", "seq", "net_ok", "net_fail", "net_err"];
  const clash = Object.keys(t.ph[0][1]).filter(k => base.includes(k) || k.charAt(0) === "$");
  assert.deepStrictEqual(clash, []);
});

await test("fix 3: with the real WBW_PH1 block from index.html, smoothness_window keeps PostHog lite's seq counter", async () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const i = html.indexOf("/*! WBW_PH1 PostHog lite");
  assert.ok(i > 0, "WBW_PH1 block found");
  const src = html.slice(i, html.indexOf("</script>", i));
  const bodies = [];
  const store = {};
  const doc = { visibilityState: "visible", addEventListener() {}, getElementById: () => null, querySelector: () => null };
  const S = {
    document: doc,
    location: { hostname: "warbetweenworlds-site-abc-war-between-worlds.vercel.app", pathname: "/" },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    crypto: { randomUUID: () => "00000000-0000-4000-8000-000000000000" },
    navigator: { sendBeacon: (u, b) => { bodies.push(b._s); return true; } },
    Blob: function (parts) { this._s = parts.join(""); },
    fetch: (u, init) => { bodies.push(init.body); return Promise.resolve({ ok: true, status: 200 }); },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0,
    addEventListener() {}, matchMedia: () => ({ matches: false }), innerWidth: 390, innerHeight: 844,
    JSON, Date, Math, String, Object, Array, Promise
  };
  S.window = S;
  vm.runInContext(src, vm.createContext(S), { filename: "WBW_PH1" });
  assert.ok(S.WBW_PH && typeof S.WBW_PH.capture === "function", "PostHog lite exposed WBW_PH");
  const t = env({ ph: S.WBW_PH });
  t.api.boot();
  t.frames(400, 16.7); t.hide(); // hide flush calls WBW_PH.flush(true) -> beacon
  await new Promise(r => setImmediate(r));
  const evs = [].concat.apply([], bodies.map(b => JSON.parse(b).batch));
  const sw = evs.filter(e => e.event === "smoothness_window");
  assert.strictEqual(sw.length, 1);
  const opened = evs.find(e => e.event === "app_opened");
  assert.ok(opened && opened.properties.seq === 1, "app_opened is lite event 1");
  assert.strictEqual(sw[0].properties.seq, 2, "lite's own counter kept (was overwritten by the meter's seq before the fix)");
  assert.strictEqual(sw[0].properties.window_seq, 1);
  assert.strictEqual(sw[0].properties.map, "crusade");
});

/* ---- all three through the site's real Sentry bundle ---- */
await test("real Sentry 11.27.0 bundle: player map posted as player-map, wbw.window_seq present, no u- id in the envelope", async () => {
  const posts = [], L = {};
  let now = 500, rafQ = [];
  const gs = { classList: { contains: () => false } };
  const W = {
    document: { visibilityState: "visible", readyState: "complete", referrer: "", getElementById: id => (id === "game-screen" ? gs : null),
      querySelector: () => null, querySelectorAll: () => [], addEventListener: (t, f) => (L[t] = L[t] || []).push(f), removeEventListener() {},
      createElement: () => ({ setAttribute() {}, style: {} }), head: { appendChild() {} }, documentElement: {} },
    location: { hostname: "warbetweenworlds-site-abc-war-between-worlds.vercel.app", pathname: "/", href: "https://warbetweenworlds-site-abc-war-between-worlds.vercel.app/", search: "", hash: "", protocol: "https:", host: "x", origin: "https://x" },
    navigator: { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1", maxTouchPoints: 5, onLine: true },
    performance: { now: () => now, timeOrigin: Date.now() - 500, getEntriesByType: () => [], mark() {}, measure() {}, clearMarks() {} },
    addEventListener: (t, f) => (L[t] = L[t] || []).push(f), removeEventListener() {},
    requestAnimationFrame: f => { rafQ.push(f); return rafQ.length; }, cancelAnimationFrame: () => { rafQ = []; },
    setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {},
    localStorage: { getItem: () => null }, crypto: require("crypto").webcrypto,
    fetch: (url, init) => { posts.push(String(init && init.body)); return Promise.resolve({ status: 200, headers: { get: () => null } }); },
    Request: function () {}, Response: function () {}, Headers: function () {},
    console: { log() {}, warn() {}, error() {}, info() {}, debug() {} }, TextEncoder, TextDecoder, URL, URLSearchParams, AbortController, Blob, queueMicrotask, Promise, Symbol, Date, Math, JSON, Uint8Array, Uint32Array, Object, Array, Error, String, Number, RegExp, Map, Set, WeakMap, WeakSet,
    __WBW_BUILD: "wbw-test", devicePixelRatio: 3
  };
  W.window = W; W.globalThis = W; W.self = W;
  W.CUR_MAP_ID = "u-Z8kTq3"; W.MODE = "offline";
  const c = vm.createContext(W);
  vm.runInContext(fs.readFileSync(path.join(ROOT, SENTRY), "utf8"), c, { filename: SENTRY });
  vm.runInContext(fs.readFileSync(path.join(ROOT, FILE), "utf8"), c, { filename: FILE });
  for (let i = 0; i < 3700; i++) { now += 16.7; const q = rafQ; rafQ = []; q.forEach(f => f(now)); }
  await new Promise(r => setTimeout(r, 50));
  const env1 = posts.filter(b => b.includes("wbw.smoothness"));
  assert.strictEqual(env1.length, 1);
  const ev = JSON.parse(env1[0].split("\n")[2]);
  assert.strictEqual(ev.tags["wbw.map"], "player-map");
  assert.strictEqual(ev.contexts.trace.data["wbw.window_seq"], 1);
  assert.ok(!("wbw.seq" in ev.contexts.trace.data));
  assert.ok(!/z8ktq3/i.test(env1[0]), "player map id not in the envelope");
});

console.log(n + " review-fix tests passed, " + bad + " failed (" + FILE + ")");
if (bad) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
