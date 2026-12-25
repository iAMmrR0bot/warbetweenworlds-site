/*! SPEEDMETER1 */
/*! METER2: measures only while something moves; no picture asked for on a still screen */
/* phone smoothness meter: per map, frame pacing and tap-to-next-paint on the game screen, sent to Sentry (and PostHog lite if loaded) only for sessions Sentry already samples, or when forced with ?wbw_meter=1 / localStorage wbw_meter=1 (0 forces off). Draws nothing. */
(function (root, make) {
  "use strict";
  if (typeof module !== "undefined" && module.exports) { module.exports = make; return; }
  try { if (root && root.document && !root.__wbwMeter1) root.__wbwMeter1 = make(root).boot(); } catch (e) {}
})(typeof window !== "undefined" ? window : this, function (W, OPT) {
  "use strict";
  OPT = OPT || {};
  var D = W.document, P = W.performance, NAV = W.navigator || {};
  var TAG = "SPEEDMETER1";
  var FLUSH_MS = 6e4;      /* send a window after ~60 s of measured play */
  var MIN_MS = 5e3;        /* a hide/leave flush needs at least 5 s of play, else it waits */
  var MIN_FRAMES = 60;
  var GAP_MS = 1e4;        /* a frame delta above 10 s is a pause (no visibility event), not a frame */
  var CHECK_MS = 1e3;
  var IDLE_MS = 1500;     /* METER2: asleep after 1.5 s with no finger, key, CSS animation start or run of pictures asked for by the page */      /* map/mode check and 60 s check, once a second from the frame loop */
  var MAX_SENDS = 60;      /* per page load */
  var DECIDE_TRIES = 30, DECIDE_EVERY = 2e3;

  /* fixed-size histograms, allocated once */
  function H(w, n) { return { w: w, n: n, a: new Uint32Array(n + 1), c: 0, mx: 0 }; }
  function hAdd(h, v) { var i = (v / h.w) | 0; if (i > h.n) i = h.n; h.a[i]++; h.c++; if (v > h.mx) h.mx = v; }
  function hQ(h, q) {
    if (!h.c) return null;
    var k = Math.max(1, Math.ceil(q * h.c)), s = 0;
    for (var i = 0; i <= h.n; i++) { s += h.a[i]; if (s >= k) return i === h.n ? h.mx : Math.min((i + 0.5) * h.w, h.mx); }
    return h.mx;
  }
  function hReset(h) { if (h.c) { h.a.fill(0); h.c = 0; h.mx = 0; } }
  var FH = H(0.5, 400);  /* frame deltas: 0.5 ms bins to 200 ms, then one overflow bin (max kept exactly) */
  var TH = H(2, 500);    /* tap delays: 2 ms bins to 1 s, then overflow */

  var S = {
    on: false, raf: 0, prev: 0, chk: 0,
    c33: 0, c50: 0, run: 0, stall: 0, play: 0, w0: 0, w1: 0,
    tapAt: 0, tapF: 0, woke: 0, from: 0, fr: 0, frN: 0,
    key: null, ctx: null, sends: 0, sampled: -1, natural: -1, forced: false, enabled: false, last: null, gs: null
  };
  var RAF0 = W.requestAnimationFrame;
  var raf = OPT.raf || function (f) { return RAF0.call(W, f); };
  var caf = OPT.caf || function (id) { W.cancelAnimationFrame(id); };
  var T0 = (P && P.timeOrigin) ? P.timeOrigin : Date.now() - P.now();

  var UA = String(NAV.userAgent || "");
  var DEV = /iPhone|iPod/.test(UA) ? "iphone"
    : (/iPad/.test(UA) || (/Macintosh/.test(UA) && NAV.maxTouchPoints > 1)) ? "ipad"
    : /Android/.test(UA) ? "android" : "desktop";

  function r1(v) { return v == null ? null : Math.round(v * 10) / 10; }
  function clean(s) { return String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 40) || "unknown"; }
  /* player-made maps (ids "u-...") are bucketed into one value: no player map ids in Sentry tags or PostHog, bounded tag cardinality */
  var PLAYER_MAP = "player-map";
  function mapTag(id) { var m = clean(id); return /^u-/.test(m) ? PLAYER_MAP : m; }

  /* game state, read about once a second (never per frame) */
  function gameCtx() {
    if (OPT.ctx) return OPT.ctx();
    var map = "", online = false, replay = false;
    try { map = typeof CUR_MAP_ID !== "undefined" ? CUR_MAP_ID : ""; } catch (e) {}
    try { online = !!(W.WBW_ONLINE && W.WBW_ONLINE.sessionActive && W.WBW_ONLINE.sessionActive()); } catch (e) {}
    try { if (!online && typeof MODE !== "undefined") online = MODE === "online"; } catch (e) {}
    try { replay = !!((typeof REPLAY_MODE !== "undefined" && REPLAY_MODE) || (typeof REWIND_MODE !== "undefined" && REWIND_MODE)); } catch (e) {}
    return { map: map, online: online, replay: replay };
  }
  function readCtx() {
    var c = gameCtx() || {};
    var x = { map: mapTag(c.map), mode: c.online ? "online" : "offline", replay: !!c.replay };
    x.key = x.map + "|" + x.mode + "|" + (x.replay ? 1 : 0);
    return x;
  }
  /* a new map/mode/replay state closes the old window first, so it is sent under its own map */
  function setCtx(x) { if (S.key !== null && x.key !== S.key) flush("switch"); S.key = x.key; S.ctx = x; }

  function gameVisible() {
    var gs = S.gs || (S.gs = D.getElementById("game-screen"));
    return !!gs && !gs.classList.contains("hidden");
  }
  function want() { return D.visibilityState !== "hidden" && gameVisible(); }

  /* the frame loop: no allocations, a few adds and compares */
  function frame(ts) {
    S.raf = 0;
    if (!S.on) return;
    if (S.prev) {
      var d = ts - S.prev;
      if (d > GAP_MS) { S.run = 0; }
      else if (d > 0) {
        hAdd(FH, d); S.play += d;
        if (d > 33) S.c33++;
        if (d > 50) { S.c50++; S.run += d; if (S.run > S.stall) S.stall = S.run; } else S.run = 0;
        S.w1 = ts;
      }
    } else {
      /* METER2B: the first picture after a rest: only a long one counts, measured from what woke us */
      var late = S.from ? ts - S.from : 0;
      if (late > 33 && late <= GAP_MS) { hAdd(FH, late); S.play += late; S.c33++; if (late > 50) { S.c50++; S.run = late; if (late > S.stall) S.stall = late; } if (!S.w0) S.w0 = S.from; S.w1 = ts; }
      if (!S.w0) S.w0 = ts;
      S.from = 0;
    }
    S.prev = ts;
    if (S.tapAt && ++S.tapF >= 2) { var t = P.now() - S.tapAt; if (t >= 0) hAdd(TH, t); S.tapAt = 0; }
    if (ts - S.chk >= CHECK_MS) { S.chk = ts; tick(); }
    if (P.now() - S.woke > IDLE_MS && !S.tapAt) { S.prev = 0; S.run = 0; return; } /* METER2: asleep; wake() starts it again */
    if (S.on && !S.raf) S.raf = raf(frame);
  }
  function tick() {
    setCtx(readCtx());
    if (S.play >= FLUSH_MS) flush("interval");
  }
  /* passive pointerdown: one performance.now() read; the second frame after it closes the measurement */
  function onTap(e) { wake(e && e.timeStamp); if (S.on && !S.tapAt) { S.tapAt = P.now(); S.tapF = 0; } }
  /* METER2: something moves; the first frame after a sleep only sets the start, so a sleep is never counted as a frame */
  function wake(from) {
    var n = P.now(); S.woke = n;
    if (S.on && !S.raf) { S.prev = 0; S.from = from > 0 && from <= n && n - from < GAP_MS ? from : n; S.raf = raf(frame); }
  }
  /* counts pictures, not requests; up to 150 ms apart is still one run, so a slow phone in a battle is measured too */
  function pageRaf() { var t = P.now(), was = S.fr, d = t - was; if (d < 5) return; S.frN = d < 150 ? S.frN + 1 : 1; S.fr = t; if (S.frN >= 3) wake(was); }
  function pageAnim(el, o) { if (!(o && o.iterations === Infinity) && !(el.classList && el.classList.contains("bc100-gl"))) wake(); }

  function start() {
    if (S.on) return;
    setCtx(readCtx());
    S.on = true; S.prev = 0; S.run = 0; S.tapAt = 0; S.chk = 0;
    wake(); S.from = 0;
  }
  function stop(why) {
    if (!S.on) return;
    S.on = false;
    if (S.raf) { caf(S.raf); S.raf = 0; }
    S.prev = 0; S.run = 0; S.tapAt = 0;
    flush(why);
  }
  function sync() { if (!S.enabled) return; if (want()) start(); else stop(D.visibilityState === "hidden" ? "hide" : "leave"); }

  function resetWindow() {
    hReset(FH); hReset(TH);
    S.c33 = S.c50 = S.run = S.stall = S.play = 0; S.w0 = S.w1 = 0;
    if (S.on) S.w0 = S.prev || 0;
  }
  function heap() {
    try { var m = P.memory; if (m && typeof m.usedJSHeapSize === "number" && m.usedJSHeapSize > 0) return m.usedJSHeapSize; } catch (e) {}
    return null;
  }
  function snapshot(why) {
    var c = S.ctx || { map: "unknown", mode: "offline", replay: false };
    var taps = TH.c;
    var standalone = false;
    try { standalone = !!(NAV.standalone || (W.matchMedia && W.matchMedia("(display-mode: standalone)").matches)); } catch (e) {}
    return {
      "wbw.map": c.map, "wbw.device": DEV, "wbw.mode": c.mode, "wbw.replay": c.replay,
      "wbw.forced": S.forced, "wbw.reason": why, "wbw.window_seq": S.sends + 1,
      frames: FH.c, frame_p50_ms: r1(hQ(FH, 0.5)), frame_p95_ms: r1(hQ(FH, 0.95)), frame_max_ms: r1(FH.mx || null),
      frames_over_33ms: S.c33, frames_over_50ms: S.c50, longest_stall_ms: r1(S.stall), play_ms: Math.round(S.play),
      taps: taps, tap_p50_ms: r1(hQ(TH, 0.5)), tap_p95_ms: r1(hQ(TH, 0.95)), tap_max_ms: taps ? r1(TH.mx) : null,
      heap_used_bytes: heap(), dpr: r1(W.devicePixelRatio || 1), standalone: standalone,
      w0: S.w0, w1: S.w1 || S.w0
    };
  }

  /* reasons: interval (60 s of play), switch (map/mode changed), hide (tab hidden / page hide), leave (off the game screen), manual */
  function flush(why) {
    if (!FH.c) { resetWindow(); return null; }
    var enough = FH.c >= MIN_FRAMES && (why === "interval" || why === "manual" || S.play >= MIN_MS);
    if (!enough) { if (why === "switch") resetWindow(); return null; }
    var p = snapshot(why);
    resetWindow();
    if (S.sends >= MAX_SENDS) return null;
    S.sends++;
    S.last = p;
    try { toSentry(p); } catch (e) {}
    try { toPostHog(p, why === "hide"); } catch (e) {}
    return p;
  }

  /* Sentry: the site bundles @sentry/browser 11.27.0 without a window global; its scope lives on the shared carrier */
  function sentryScope() {
    var c = W.__SENTRY__, v = c && c.version, h = v && c[v];
    if (!h) return null;
    var sc = h.stack && h.stack.getScope ? h.stack.getScope() : h.defaultCurrentScope;
    return sc && sc.getClient && sc.getClient() ? sc : null;
  }
  function hex(n) {
    var s = "", a = null;
    try { a = new Uint8Array(n / 2); W.crypto.getRandomValues(a); } catch (e) { a = null; }
    for (var i = 0; i < n / 2; i++) { var b = a ? a[i] : (Math.random() * 256) | 0; s += (b < 16 ? "0" : "") + b.toString(16); }
    return s;
  }
  function M(v, u) { return v == null ? undefined : { value: v, unit: u }; }
  function toSentry(p) {
    var sc = sentryScope();
    if (!sc) return false;
    var pc = null;
    try { pc = sc.getPropagationContext(); } catch (e) {}
    var data = {}, k;
    for (k in p) if (k !== "w0" && k !== "w1") data[k] = p[k];
    var meas = {
      frames_total: M(p.frames, "none"),
      stall_longest_time: M(p.longest_stall_ms, "millisecond"),
      frame_p50: M(p.frame_p50_ms, "millisecond"),
      frame_p95: M(p.frame_p95_ms, "millisecond"),
      frame_max: M(p.frame_max_ms, "millisecond"),
      frames_over_33ms: M(p.frames_over_33ms, "none"),
      frames_over_50ms: M(p.frames_over_50ms, "none"),
      tap_count: M(p.taps, "none"),
      tap_p50: M(p.tap_p50_ms, "millisecond"),
      tap_p95: M(p.tap_p95_ms, "millisecond"),
      tap_max: M(p.tap_max_ms, "millisecond"),
      heap_used: M(p.heap_used_bytes, "byte")
    };
    for (k in meas) if (meas[k] === undefined) delete meas[k];
    /* a forced session whose page load Sentry did not sample gets its own trace, marked sampled, so the server keeps it */
    var own = S.forced && S.natural !== 1, tid = (!own && pc && pc.traceId) || hex(32), meta;
    if (own) {
      try {
        var cl = sc.getClient(), o = cl.getOptions() || {}, dsn = cl.getDsn && cl.getDsn();
        meta = { dynamicSamplingContext: { trace_id: tid, public_key: dsn && dsn.publicKey, environment: o.environment, release: o.release,
          transaction: "wbw.smoothness", sample_rate: "1", sampled: "true" } };
      } catch (e) {}
    }
    var ev = {
      type: "transaction",
      transaction: "wbw.smoothness",
      transaction_info: { source: "custom" },
      start_timestamp: (T0 + p.w0) / 1e3,
      timestamp: (T0 + p.w1) / 1e3,
      spans: [],
      measurements: meas,
      tags: {
        "wbw.map": p["wbw.map"], "wbw.device": p["wbw.device"], "wbw.mode": p["wbw.mode"],
        "wbw.replay": p["wbw.replay"] ? "1" : "0", "wbw.forced": p["wbw.forced"] ? "1" : "0", "wbw.meter": TAG
      },
      contexts: {
        trace: {
          trace_id: tid, span_id: hex(16), op: "ui.smoothness",
          origin: "manual.wbw.speedmeter1", status: "ok", data: data
        },
        smoothness: data
      }
    };
    if (meta) ev.sdkProcessingMetadata = meta;
    sc.captureEvent(ev);
    return true;
  }
  function toPostHog(p, hide) {
    var ph = W.WBW_PH;
    if (!ph || typeof ph.capture !== "function") return false;
    var q = {}, k;
    for (k in p) if (k !== "w0" && k !== "w1") q[k.replace("wbw.", "")] = p[k];
    ph.capture("smoothness_window", q);
    if (hide && typeof ph.flush === "function") ph.flush(true);
    return true;
  }

  /* sampling: reuse Sentry's tracing decision for this page load (production 1 in 20), unless forced */
  function forceFlag() {
    var v = null;
    try { var m = /[?&#]wbw_meter=([01])\b/.exec(String(W.location.search || "") + String(W.location.hash || "")); if (m) v = m[1]; } catch (e) {}
    if (v === null) try { var l = W.localStorage.getItem("wbw_meter"); if (l === "1" || l === "0") v = l; } catch (e) {}
    return v === null ? -1 : +v;
  }
  function decide() {
    var f = forceFlag();
    if (f !== -1) { S.forced = f === 1; if (S.forced) S.natural = sentryDecision(); return f; }
    return (S.natural = sentryDecision());
  }
  function sentryDecision() {
    var sc = sentryScope();
    if (!sc) return -1;
    var cl = sc.getClient(), sp = cl && cl._sentry_idleSpan, pc = null;
    try { if (sp && sp.spanContext) return sp.spanContext().traceFlags === 1 ? 1 : 0; } catch (e) {}
    try { pc = sc.getPropagationContext(); } catch (e) {}
    if (pc && typeof pc.sampled === "boolean") return pc.sampled ? 1 : 0;
    var o = null;
    try { o = cl.getOptions(); } catch (e) {}
    var r = o && o.tracesSampleRate;
    if (pc && typeof pc.sampleRand === "number" && typeof r === "number") return pc.sampleRand < r ? 1 : 0;
    return 0;
  }
  function enable() {
    if (S.enabled) return;
    S.enabled = true;
    W.addEventListener("pointerdown", onTap, { capture: true, passive: true });
    var wk = { capture: true, passive: true };
    ["pointermove", "wheel", "keydown", "animationstart", "transitionrun"].forEach(function (n) { W.addEventListener(n, function (e) { if (S.on) wake(e.timeStamp); }, wk); });
    /* the page asking for pictures several frames running (a battle, a pan) wakes the meter; a single one (a clock tick) does not */
    if (!OPT.raf && RAF0) W.requestAnimationFrame = function (f) { if (S.on) pageRaf(); return RAF0.call(W, f); };
    var EP = W.Element && W.Element.prototype, AN0 = EP && EP.animate; /* METER2B */
    if (!OPT.raf && AN0) EP.animate = function (k, o) { if (S.on) pageAnim(this, o); return AN0.apply(this, arguments); };
    D.addEventListener("visibilitychange", sync);
    W.addEventListener("pagehide", function () { stop("hide"); });
    W.addEventListener("pageshow", sync);
    var gs = D.getElementById("game-screen");
    if (gs && W.MutationObserver) new W.MutationObserver(sync).observe(gs, { attributes: true, attributeFilter: ["class"] });
    sync();
  }
  function tryDecide(n) {
    var d = decide();
    S.sampled = d;
    if (d === 1) { enable(); return; }
    /* the retry runs from a timer, outside boot's try: a throw there is swallowed (meter stays off), never reaches the page */
    if (d === -1 && n < DECIDE_TRIES) (OPT.setTimeout || W.setTimeout)(function () { try { tryDecide(n + 1); } catch (e) {} }, DECIDE_EVERY);
  }

  var api = {
    boot: function () { tryDecide(0); return api; },
    state: function () { var p = snapshot("peek"); p.on = S.on; p.sampled = S.sampled; p.sends = S.sends; return p; },
    flush: function () { return flush("manual"); },
    last: function () { return S.last; },
    _: { S: S, FH: FH, TH: TH, hQ: hQ, frame: frame, onTap: onTap, sync: sync, decide: decide, DEV: DEV, mapTag: mapTag }
  };
  return api;
});
