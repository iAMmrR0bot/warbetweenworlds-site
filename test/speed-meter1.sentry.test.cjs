/* SPEEDMETER1 integration test against the site's real Sentry bundle (sentry-wbw.*.js, @sentry/browser 11.27.0), in a Node vm with
   minimal browser stubs. fetch is stubbed: nothing leaves the machine. Run: node test/speed-meter1.sentry.test.cjs */
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.join(__dirname, "..");
const pick = re => fs.readdirSync(ROOT).filter(f => re.test(f)).sort()[0];
const SENTRY = pick(/^sentry-wbw\.[0-9a-f]{8}\.js$/);
const METER = process.env.METER_FILE || pick(/^speed-meter\.([0-9a-f]{8}|tmp)\.js$/);

function run(host, opts) {
  opts = opts || {};
  const posts = [];
  const L = {};
  let now = 500, rafQ = [];
  const gs = { classList: { contains: c => false } };
  const doc = {
    visibilityState: "visible", readyState: "complete", referrer: "",
    getElementById: id => (id === "game-screen" ? gs : null),
    querySelector: () => null, querySelectorAll: () => [], addEventListener: (t, f) => (L[t] = L[t] || []).push(f),
    removeEventListener() {}, createElement: () => ({ setAttribute() {}, style: {} }), head: { appendChild() {} }, documentElement: {}
  };
  const W = {
    document: doc,
    location: { hostname: host, pathname: "/", href: "https://" + host + "/", search: opts.search || "", hash: "", protocol: "https:", host, origin: "https://" + host },
    navigator: { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1", maxTouchPoints: 5, onLine: true },
    performance: { now: () => now, timeOrigin: Date.now() - 500, getEntriesByType: () => [], mark() {}, measure() {}, clearMarks() {} },
    addEventListener: (t, f) => (L[t] = L[t] || []).push(f), removeEventListener() {},
    requestAnimationFrame: f => { rafQ.push(f); return rafQ.length; }, cancelAnimationFrame: () => { rafQ = []; },
    setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {},
    localStorage: { getItem: () => null },
    crypto: require("crypto").webcrypto,
    fetch: (url, init) => { posts.push({ url, body: String(init && init.body), keepalive: init && init.keepalive }); return Promise.resolve({ status: 200, headers: { get: () => null } }); },
    Request: function () {}, Response: function () {}, Headers: function () {},
    console, TextEncoder, TextDecoder, URL, URLSearchParams, AbortController, Blob, queueMicrotask, Promise, Symbol, Date, Math, JSON, Uint8Array, Uint32Array, Object, Array, Error, String, Number, RegExp, Map, Set, WeakMap, WeakSet,
    __WBW_BUILD: "wbw-test",
    devicePixelRatio: 3
  };
  W.window = W; W.globalThis = W; W.self = W;
  W.CUR_MAP_ID = "crusade"; W.MODE = "online";
  const ctx = vm.createContext(W);
  vm.runInContext(fs.readFileSync(path.join(ROOT, SENTRY), "utf8"), ctx, { filename: SENTRY });
  vm.runInContext(fs.readFileSync(path.join(ROOT, METER), "utf8"), ctx, { filename: METER });
  const api = W.__wbwMeter1;
  const step = ms => { now += ms; const q = rafQ; rafQ = []; q.forEach(f => f(now)); };
  return { W, api, posts, step, L, setNow: v => (now = v) };
}

(async () => {
  /* preview host: tracesSampleRate 1, so Sentry samples the page load and the meter turns on by itself */
  const t = run("warbetweenworlds-site-abc123-war-between-worlds.vercel.app");
  assert.ok(t.W.__SENTRY__ && t.W.__SENTRY__.version === "11.27.0", "carrier present");
  assert.strictEqual(t.api.state().sampled, 1, "meter reads Sentry's sampled decision");
  for (let i = 0; i < 3700; i++) t.step(i % 100 === 0 ? 55 : 16.7);
  await new Promise(r => setTimeout(r, 50));
  const env = t.posts.map(p => p.body).filter(b => b.includes("wbw.smoothness"));
  assert.strictEqual(env.length, 1, "one smoothness envelope after ~60 s; posts=" + t.posts.length);
  const lines = env[0].split("\n");
  const head = JSON.parse(lines[0]), item = JSON.parse(lines[1]), ev = JSON.parse(lines[2]);
  assert.strictEqual(item.type, "transaction");
  assert.strictEqual(ev.type, "transaction");
  assert.strictEqual(ev.transaction, "wbw.smoothness");
  assert.strictEqual(ev.environment, "preview");
  assert.strictEqual(ev.release, "wbw-test");
  assert.strictEqual(ev.tags["wbw.map"], "crusade");
  assert.strictEqual(ev.tags["wbw.mode"], "online");
  assert.strictEqual(ev.tags["wbw.device"], "iphone");
  assert.strictEqual(ev.contexts.trace.op, "ui.smoothness");
  assert.ok(ev.measurements.frames_total.value > 3500);
  assert.ok(ev.measurements.frames_over_50ms.value >= 35);
  assert.ok(ev.measurements.frame_p95.value > 16 && ev.measurements.frame_p95.value < 18);
  assert.ok(Math.abs(ev.timestamp - ev.start_timestamp - 60.7) < 1, "window spans ~60 s");
  assert.strictEqual(ev.contexts.trace.data.heap_used_bytes, null);
  assert.ok(head.trace && head.trace.trace_id === ev.contexts.trace.trace_id, "envelope DSC carries the page trace");
  console.log("ok - real Sentry 11.27.0 bundle: transaction envelope built and posted (stubbed fetch)");
  console.log("   envelope header trace:", JSON.stringify(head.trace));
  console.log("   measurements:", JSON.stringify(ev.measurements));
  if (process.env.SAMPLE_OUT) fs.writeFileSync(process.env.SAMPLE_OUT, JSON.stringify({ header: head, item, event: ev }, null, 2));

  /* production host: 1 in 20; with sampleRand forced above 0.05 the meter stays off */
  let off = 0, on = 0;
  for (let i = 0; i < 400; i++) { const p = run("warbetweenworlds.com"); (p.api.state().sampled === 1 ? on++ : off++); }
  console.log("ok - production host: meter on in " + on + "/400 page loads (expect ~20)");
  assert.ok(on > 4 && on < 45);

  /* forced on a production page load Sentry did not sample: own trace, envelope marked sampled */
  let fz = null;
  for (let i = 0; i < 200 && !fz; i++) { const p = run("warbetweenworlds.com", { search: "?wbw_meter=1" }); if (p.api._.S.natural === 0) fz = p; }
  assert.ok(fz, "found an unsampled production load");
  assert.strictEqual(fz.api.state().sampled, 1);
  for (let i = 0; i < 400; i++) fz.step(16.7);
  fz.W.document.visibilityState = "hidden"; (fz.L.visibilitychange || []).forEach(f => f({}));
  await new Promise(r => setTimeout(r, 50));
  const fp = fz.posts.filter(p => p.body.includes("wbw.smoothness"));
  assert.strictEqual(fp.length, 1);
  const fh = JSON.parse(fp[0].body.split("\n")[0]), fe = JSON.parse(fp[0].body.split("\n")[2]);
  assert.strictEqual(fh.trace.sampled, "true");
  assert.strictEqual(fh.trace.environment, "production");
  assert.strictEqual(fh.trace.trace_id, fe.contexts.trace.trace_id);
  assert.strictEqual(fe.tags["wbw.forced"], "1");
  console.log("ok - forced on an unsampled production load: own trace, header", JSON.stringify(fh.trace));

  /* hide flush goes out with keepalive */
  const h = run("warbetweenworlds-site-x-war-between-worlds.vercel.app");
  for (let i = 0; i < 400; i++) h.step(16.7);
  h.W.document.visibilityState = "hidden"; (h.L.visibilitychange || []).forEach(f => f({}));
  await new Promise(r => setTimeout(r, 50));
  const hp = h.posts.filter(p => p.body.includes("wbw.smoothness"));
  assert.strictEqual(hp.length, 1);
  assert.strictEqual(hp[0].keepalive, true, "sent with fetch keepalive so it survives the page closing");
  console.log("ok - hide flush posted with keepalive");
  console.log("all Sentry integration checks passed (" + SENTRY + ", " + METER + ")");
})().catch(e => { console.error(e); process.exit(1); });
