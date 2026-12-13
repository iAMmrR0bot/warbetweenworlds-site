/*! GLITCHHUNT TEST-ONLY harness. Lives only on branch claude/glitch-hunt-shots, never ships. */
(function () {
  'use strict';
  var same = function (u) { try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; } };
  var _f = window.fetch; window.fetch = function (u) { var url = typeof u === 'string' ? u : (u && u.url); return same(url) ? _f.apply(this, arguments) : Promise.reject(new TypeError('gh: offline')); };
  var _o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { if (!same(u)) throw new Error('gh: offline'); return _o.apply(this, arguments); };
  if (navigator.sendBeacon) navigator.sendBeacon = function () { return false; };
  window.WebSocket = function () { throw new Error('gh: offline'); };
  try { var fsw = { register: function () { return Promise.reject(new Error('gh: offline')); }, addEventListener: function () {}, removeEventListener: function () {}, getRegistrations: function () { return Promise.resolve([]); }, getRegistration: function () { return Promise.resolve(undefined); }, ready: new Promise(function () {}), controller: null }; Object.defineProperty(navigator, 'serviceWorker', { value: fsw, configurable: true }); } catch (e) {}
  var GH = window.GH = { errs: [], log: [], done: false, res: {} };
  var IGN = /gh: offline|Failed to fetch|NetworkError|Load failed|offline|serviceWorker|sentry|posthog/i;
  function note(k, m) { m = String(m || '').slice(0, 300); if (IGN.test(m)) return; if (GH.errs.length < 60 && !GH.errs.some(function (e) { return e.m === m; })) GH.errs.push({ k: k, m: m, t: Math.round(performance.now()) }); }
  window.addEventListener('error', function (e) { note('error', (e.message || '') + ' @' + (e.lineno || '') + ':' + (e.colno || '') + ' ' + (e.error && e.error.stack ? e.error.stack.split('\n').slice(1, 3).join(' ') : '')); });
  window.addEventListener('unhandledrejection', function (e) { var r = e.reason; note('reject', r && (r.stack || r.message) || r); });
  ['error', 'warn'].forEach(function (lv) { var o = console[lv]; console[lv] = function () { try { note('console.' + lv, [].map.call(arguments, function (a) { return a && a.stack ? a.stack.split('\n').slice(0, 2).join(' ') : (typeof a === 'object' ? JSON.stringify(a) : String(a)); }).join(' ')); } catch (e) {} return o.apply(console, arguments); }; });
  var Q = new URLSearchParams(location.search);
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function rect(el) { var r = el.getBoundingClientRect(); return r; }
  function vis(el) { if (!el || !el.getBoundingClientRect) return false; var r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; var cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; }
  // layout checks: things poking out of the viewport, and tap targets covering each other
  GH.layout = function (root) {
    root = root || document.body; var out = [];
    var W = innerWidth, H = innerHeight;
    if (document.documentElement.scrollWidth > W + 1) out.push('page scrolls sideways: ' + document.documentElement.scrollWidth + '>' + W);
    var els = root.querySelectorAll('button, a, input, select, [role=button], .chip, .btn, h1, h2, h3, label');
    var boxes = [];
    els.forEach(function (el) {
      if (!vis(el)) return; var r = rect(el);
      var anc = el.parentElement, clipped = false;
      while (anc && anc !== document.body) { var cs = getComputedStyle(anc); if (/(auto|scroll|hidden|clip)/.test(cs.overflowX + cs.overflowY)) { clipped = true; break; } if (cs.position === 'fixed') break; anc = anc.parentElement; }
      var lab = (el.id ? '#' + el.id : el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : '')) + ' "' + (el.textContent || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 24) + '"';
      if (!clipped && (r.right > W + 2 || r.left < -2)) out.push('off-screen x: ' + lab + ' [' + Math.round(r.left) + '..' + Math.round(r.right) + ']');
      if (el.scrollWidth > el.clientWidth + 3 && getComputedStyle(el).overflow === 'visible' && el.tagName !== 'INPUT' && el.tagName !== 'SELECT') out.push('text overflows box: ' + lab + ' ' + el.scrollWidth + '>' + el.clientWidth);
      if (/^(BUTTON|A|SELECT)$/.test(el.tagName) || el.getAttribute('role') === 'button') boxes.push({ r: r, lab: lab, el: el });
    });
    for (var i = 0; i < boxes.length; i++) for (var j = i + 1; j < boxes.length; j++) {
      var a = boxes[i], b = boxes[j]; if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      var ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (ox > 6 && oy > 6) { var ca = a.r.left + a.r.width / 2, cb = b.r.left + b.r.width / 2; var top = document.elementFromPoint(Math.max(0, Math.min(W - 1, (Math.max(a.r.left, b.r.left) + Math.min(a.r.right, b.r.right)) / 2)), Math.max(0, Math.min(H - 1, (Math.max(a.r.top, b.r.top) + Math.min(a.r.bottom, b.r.bottom)) / 2))); out.push('buttons overlap: ' + a.lab + ' x ' + b.lab + ' (' + Math.round(ox) + 'x' + Math.round(oy) + ')'); }
    }
    return out.slice(0, 25);
  };
  function report(extra) {
    GH.done = true; GH.res = Object.assign({ w: innerWidth, h: innerHeight, errs: GH.errs }, extra || {});
    var d = document.getElementById('gh-out') || document.createElement('pre'); d.id = 'gh-out';
    d.textContent = JSON.stringify(GH.res, null, 1);
    if (Q.get('show') === '1') { d.setAttribute('style', 'position:fixed;left:0;right:0;bottom:0;max-height:45%;z-index:10001;margin:0;font:9px/1.2 monospace;background:#000c;color:#0f0;overflow:auto;white-space:pre-wrap'); document.body.appendChild(d); }
    try { parent.postMessage({ gh: true, key: Q.get('key') || location.search, res: GH.res }, '*'); } catch (e) {}
    document.documentElement.setAttribute('data-gh', 'done');
  }
  GH.report = report;
  function units(t) { var bad = []; Object.keys(t).forEach(function (id) { var x = t[id]; if (!x) return; if (typeof x.units !== 'number' || !isFinite(x.units) || x.units < 0 || Math.floor(x.units) !== x.units) bad.push(id + '=' + x.units); }); return bad; }
  async function soak() {
    var map = Q.get('map') || 'civilwar', n = +(Q.get('n') || 4), secs = +(Q.get('t') || 90);
    try { APPSET.speed = Q.get('speed') || 'instant'; } catch (e) {}
    document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
    MODE = 'quick'; HUMANS = 1; TOTAL = n;
    var ci = (PROFILE && PROFILE.generalIdx) || 0;
    CLAIMS = [{ ci: ci, name: 'GHTest' }];
    finalizeRoster(true); GAME_NAME = ''; GAME_ID++;
    var card = MAP_CARDS.find(function (c) { return c.id === map; });
    if (!card) return report({ fail: 'no card ' + map });
    await ensureMapForCard(card);
    var st = rbSettingsForCard(card); if (Q.get('fog')) st.fog = Q.get('fog');
    startGame(st, map);
    // the human seat is played by the bot brain too
    var hid = null; try { hid = curId(S); S.players.forEach(function (p) { if (!isBotId(p.id)) hid = p.id; }); } catch (e) {}
    if (Q.get('watch') !== '1') { try { S.players.forEach(function (p) { if (PLAYER_META[p.id]) PLAYER_META[p.id].isBot = true; }); } catch (e) { note('soak', 'meta ' + e.message); } }
    await wait(300);
    try { maybeBot(); } catch (e) { note('soak', 'maybeBot ' + e.message); }
    var LT = { n: 0, max: 0, total: 0, over1s: 0 }; try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { LT.n++; LT.total += e.duration; if (e.duration > LT.max) LT.max = Math.round(e.duration); if (e.duration > 1000) LT.over1s++; }); }).observe({ type: 'longtask', buffered: false }); } catch (e) {}
    var t0 = Date.now(), last = '', lastAt = Date.now(), stalls = [], badU = [], lay = [], turns = 0, maxStall = 0;
    while (Date.now() - t0 < secs * 1000) {
      await wait(500);
      var sig = '';
      try { if (!S) break; if (S.winner) break; var tm = terrMap(S); sig = curId(S) + '|' + (S.phase || '') + '|' + (function(){var h=0;Object.keys(tm).forEach(function(k,i){h=(h*31+(+tm[k].units||0)*7+String(tm[k].owner).length+i)%1000000007;});return h;})() + '|' + (S.round || S.turn || ''); var b = units(tm); if (b.length && badU.length < 5) badU.push(b.slice(0, 4).join(',')); } catch (e) { note('soak', 'sample ' + e.message); }
      if (sig !== last) { if (last && sig.split('|')[0] !== last.split('|')[0]) turns++; last = sig; lastAt = Date.now(); }
      var stall = Date.now() - lastAt; if (stall > maxStall) maxStall = stall;
      if (stall > 15000) { stalls.push({ at: Math.round((Date.now() - t0) / 1000), cur: curId(S), phase: S.phase, botRunning: typeof BOT_RUNNING !== 'undefined' ? BOT_RUNNING : '?', overlays: [].map.call(document.querySelectorAll('.overlay:not(.hidden)'), function (o) { return o.id; }).join(',') }); lastAt = Date.now(); try { maybeBot(); } catch (e) {} if (stalls.length > 3) break; }
      if (lay.length < 1 && Date.now() - t0 > 4000) { var gs = document.getElementById('game-screen'); lay = GH.layout(gs || document.body); if (!lay.length) lay = ['ok']; }
    }
    var win = null; try { win = S && S.winner; } catch (e) {}
    await wait(1500);
    var endLay = []; try { if (win) endLay = GH.layout(document.body); } catch (e) {}
    var ov = [].map.call(document.querySelectorAll('.overlay:not(.hidden)'), function (o) { return o.id; });
    report({ map: map, n: n, secs: Math.round((Date.now() - t0) / 1000), turns: turns, winner: win || null, round: S && (S.round || S.turn), maxStallMs: maxStall, longTasks: { n: LT.n, maxMs: LT.max, totalMs: Math.round(LT.total), over1s: LT.over1s }, stalls: stalls, badUnits: badU, layout: lay, endLayout: endLay, overlays: ov });
  }
  async function screen() {
    // open a named screen without starting a war: home, create, profile, arcade ...
    var s = Q.get('s2') || 'home';
    var extra = {};
    function vis(id) { var e = document.getElementById(id); return !!(e && !e.classList.contains('hidden') && e.getClientRects().length); }
    try {
      if (window.GH_SCREEN) await window.GH_SCREEN(s);
      else {
        var gate = document.getElementById('auth-gate'); if (gate) { gate.classList.add('hidden'); gate.innerHTML = ''; }
        if (s === 'home') { if (typeof PROFILE !== 'undefined' && !PROFILE) {} showScreen('screen-home'); }
        else if (s === 'title') { showScreen('screen-title'); }
        else if (s === 'daily') { startDailyWar(); }
        else if (s === 'select') { MODE = 'quick'; HUMANS = 1; TOTAL = 4; CLAIMS = []; renderSelect(); showScreen('screen-select'); }
        else if (s === 'horde') { window.WBW_HORDE.open(); await wait(2500); var st = [].slice.call(document.querySelectorAll('button')).filter(function (b) { return /practice/i.test(b.textContent) && b.getClientRects().length; })[0]; extra.practiceBtn = !!st; if (st && Q.get('play') === '1') { st.click(); await wait(+(Q.get('t') || 30) * 1000); extra.run = (function () { try { var r = WBW_HORDE.run(); return r ? { over: !!r.over, wave: r.wave, score: r.score } : null; } catch (e) { return 'err ' + e.message; } })(); } }
        else if (s === 'arcade') { showScreen('screen-home'); openDrawer('arcade'); await wait(3000); extra.mounted = !!document.querySelector('#arcade-mount *'); }
      }
    } catch (e) { note('screen', e.stack || e.message); }
    await wait(1500);
    extra.visibleScreens = [].map.call(document.querySelectorAll('[id^=screen-]:not(.hidden)'), function (e) { return e.id; });
    report({ screen: s, extra: extra, layout: GH.layout(document.body) });
  }
  window.addEventListener('load', function () {
    setTimeout(function () {
      var s = Q.get('s') || 'soak';
      (s === 'soak' ? soak() : s === 'none' ? Promise.resolve(report({ boot: true, layout: GH.layout(document.body) })) : screen()).catch(function (e) { note('harness', e.stack || e.message); report({ fail: e.message }); });
    }, +(Q.get('delay') || 2500));
  });
})();
