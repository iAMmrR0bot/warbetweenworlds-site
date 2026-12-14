/*! FLMETER TEST-ONLY fluidity meter. Lives only on branch claude/fluidity-meter, never ships. */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var MAPID = Q.get('m') || 'civilwar', SECS = +(Q.get('t') || 45), NP = +(Q.get('n') || 4), SPEED = Q.get('sp') || '';
  var same = function (u) { try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; } };
  var _f = window.fetch; window.fetch = function (u) { var url = typeof u === 'string' ? u : (u && u.url); return same(url) ? _f.apply(this, arguments) : Promise.reject(new TypeError('flm: offline')); };
  var _o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { if (!same(u)) throw new Error('flm: offline'); return _o.apply(this, arguments); };
  if (navigator.sendBeacon) navigator.sendBeacon = function () { return false; };
  window.WebSocket = function () { throw new Error('flm: offline'); };
  try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); } catch (e) {}
  var SEED = +(Q.get('seed') || 0);
  if (SEED) { var _s = SEED >>> 0; Math.random = function () { _s = (_s + 0x6D2B79F5) >>> 0; var t = _s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var R = window.__FLM = { map: MAPID, build: window.__WBW_BUILD, frames: [], unitJump: 0, unitJumpBig: 0, unitTicked: 0, colorFlip: 0, colorBlend: 0, camCut: 0, camGlide: 0, camFrames: 0, pops: {}, slides: {}, battles: [], humanActs: 0, botActs: 0, errs: [] };
  window.addEventListener('error', function (e) { R.errs.push(String(e.message).slice(0, 120)); });
  function hexOf(c) { if (!c) return ''; c = String(c).trim().toLowerCase(); var m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c); if (m) return '#' + [m[1], m[2], m[3]].map(function (x) { return (+x).toString(16).padStart(2, '0'); }).join(''); return c; }
  var last = null, lastVB = null, lastT = 0, run = false, prevShown = {}, prevCol = {}, colTrans = {};
  function shownOf(id, n) {
    try { var t = HITFX.ticks.get(id); if (t) { R._tick = (R._tick || 0) + 1; return { v: String(t.cur), tick: true }; } } catch (e) {}
    var s = n.unitsTx; if (!s || s.style.display === 'none') return { v: '', tick: false };
    return { v: s.textContent, tick: false };
  }

  (function () {
    var sa = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (n, v) {
      if (n === 'viewBox' && this.id === 'board') {
        var q = String(v).split(/[\s,]+/).map(Number), prev = this.getAttribute('viewBox'), pq = prev ? prev.split(/[\s,]+/).map(Number) : null;
        var bad = q.some(function (x) { return !isFinite(x) || Math.abs(x) > 1e5; }) || q[2] <= 0;
        var far = pq && (Math.hypot(q[0] + q[2] / 2 - pq[0] - pq[2] / 2, q[1] + q[3] / 2 - pq[1] - pq[3] / 2) > 0.12 * (pq[2] || 1) || Math.abs(Math.log(q[2] / pq[2])) > 0.18) && run;
        if ((bad || far) && (R.badVB = R.badVB || []).length < 8) R.badVB.push({ v: String(v).slice(0, 60), prev: String(prev).slice(0, 60), st: (new Error().stack || '').split('\n').slice(2, 8).map(function (l) { return l.trim().replace(/https?:\/\/[^ )]*\//, '').slice(0, 70); }) });
      }
      return sa.call(this, n, v);
    };
  })();
  function frame(now) {
    if (!run) return;
    if (lastT) R.frames.push(now - lastT);
    lastT = now;
    try {
      var bsv = document.getElementById('board'), va = bsv && bsv.getAttribute('viewBox'), vb = null;
      if (va) { var q = va.split(/[\s,]+/).map(Number); vb = { x: q[0], y: q[1], w: q[2], h: q[3] }; }
      if (vb && lastVB) {
        var dc = Math.hypot((vb.x + vb.w / 2) - (lastVB.x + lastVB.w / 2), (vb.y + vb.h / 2) - (lastVB.y + lastVB.h / 2)) / lastVB.w, dz = Math.abs(Math.log(vb.w / lastVB.w));
        if (dc > 0.002 || dz > 0.002) { R.camFrames++; if (dc > 0.12 || dz > 0.18) { R.camCut++; if ((R.cutLog = R.cutLog || []).length < 10) R.cutLog.push([Math.round(now), +dc.toFixed(2), +dz.toFixed(2), Math.round(lastVB.w), Math.round(vb.w), (S && S.turn != null ? S.turn : '') + ':' + (S && S.phase || '')]); } else R.camGlide++; }
      }
      lastVB = vb ? { x: vb.x, y: vb.y, w: vb.w, h: vb.h } : null;
      var N = TERR_NODES || {}, ids = Object.keys(N);
      for (var i = 0; i < ids.length; i++) {
        var id = ids[i], n = N[id]; if (!n) continue;
        var sh = shownOf(id, n), pv = prevShown[id];
        if (pv != null && sh.v !== pv && sh.v !== '' && pv !== '' && !isNaN(+sh.v) && !isNaN(+pv)) {
          var d = Math.abs(+sh.v - +pv);
          if (sh.tick) R.unitTicked++; else { R.unitJump++; if (d >= 2) R.unitJumpBig++; }
        }
        prevShown[id] = sh.v;
        if ((i + R.frames.length) % 2 === 0) {
          var el = n.badge && n.badge.style.display !== 'none' ? n.badge : n.badgeCirc;
          var fe = (typeof INV99 !== 'undefined' && INV99 && INV99.on && n.inv99) ? n.inv99 : n.wash, cv = fe && fe.nextSibling, cs2 = '';
          if (cv && cv.getAttribute && cv.getAttribute('aria-hidden') === 'true' && /^url\(#hfc/.test(cv.getAttribute('fill') || '')) { var g = document.getElementById((cv.getAttribute('fill') || '').slice(5, -1)); cs2 = g && g.firstChild ? 'sw' + g.firstChild.getAttribute('offset') : 'sw'; R.sweepSeen = (R.sweepSeen || 0) + 1; }
          var c = (fe && fe.style.display !== 'none' ? hexOf(getComputedStyle(fe).fill) : '') + '|' + (el ? hexOf(getComputedStyle(el).fill) : '') + cs2;
          var pc = prevCol[id], tr = colTrans[id];
          if (pc && c !== pc) {
            if (tr && now - tr.at < 140) { tr.steps++; tr.at = now; }
            else { if (tr) colDone(tr); colTrans[id] = { steps: 1, at: now }; }
          }
          prevCol[id] = c;
        }
      }
    } catch (e) { R.errs.push('frame ' + e.message); }
    requestAnimationFrame(frame);
  }
  function watchPanels() {
    var mo = new MutationObserver(function (list) {
      list.forEach(function (m) {
        var el = m.target; if (!el.id || el.closest && el.closest('svg')) return;
        var was = m.oldValue || '', now = el.getAttribute(m.attributeName) || '';
        var hidNow = /\bhidden\b/.test(now) || /display:\s*none/.test(now), hidWas = /\bhidden\b/.test(was) || /display:\s*none/.test(was);
        if (hidWas === hidNow) return;
        if (!hidNow && Q.get('pfz') === el.id && !window.__flmStop) { R.pfzN = (R.pfzN || 0) + 1; if (R.pfzN >= (+Q.get('pfzn') || 1)) { window.__flmStop = 1; var pt = +(Q.get('pft') || 70), an0 = el.getAnimations ? el.getAnimations() : []; an0.forEach(function (a) { try { a.pause(); a.currentTime = pt; } catch (e) {} }); R.pfz = { id: el.id, anims: an0.length, t: pt, op: getComputedStyle(el).opacity }; try { var po = document.getElementById('flm-out'); if (po) po.style.opacity = '0'; } catch (e) {} } }
        setTimeout(function () {
          var r = el.getBoundingClientRect(); if (r.width * r.height < 1500 && !hidNow) return;
          var anims = (el.getAnimations ? el.getAnimations({ subtree: false }) : []).length;
          var cs = getComputedStyle(el), tr = parseFloat(cs.transitionDuration) > 0 && /opacity|transform|all/.test(cs.transitionProperty), an = cs.animationName && cs.animationName !== 'none' && parseFloat(cs.animationDuration) > 0;
          var k = el.id + (hidNow ? ':out' : ':in'), moved = anims > 0 || tr || an;
          var b = R.pops[k] || (R.pops[k] = { n: 0, animated: 0 }); b.n++; if (moved) b.animated++;
        }, 30);
      });
    });
    mo.observe(document.body, { attributes: true, attributeFilter: ['class', 'style', 'hidden'], attributeOldValue: true, subtree: true });
  }
  function colDone(tr) { R.colorFlip++; if (tr.steps >= 3) R.colorBlend++; }
  function tallyColors() { Object.keys(colTrans).forEach(function (id) { colDone(colTrans[id]); delete colTrans[id]; }); }
  function resetAll() { R.frames = []; R.unitJump = R.unitJumpBig = R.unitTicked = R.colorFlip = R.colorBlend = R.camCut = R.camGlide = R.camFrames = 0; R.cutLog = []; R.pops = {}; colTrans = {}; R.errs = []; R.humanActs = 0; }
  async function untilMyTurn(max) {
    for (var i = 0; i < (max || 400); i++) { try { if (S && S.players && !isBotId(curId(S)) && !BOT_RUNNING) return true; if (S && S.winner) return false; } catch (e) {} await wait(150); }
    return false;
  }
  async function humanTurn() {
    for (var k = 0; k < 40; k++) {
      if (!S || S.winner || isBotId(curId(S))) return;
      while (window.__flmStop) await wait(1000);
      var a = null;
      try { a = WBW_BOT_BRAIN.choose(S, curId(S), ENGINE, { preset: 'human', diff: BOT_DIFF, map: hzBotMap(S, domBotMap(MAP), ENGINE) }); } catch (e) { R.errs.push('brain ' + e.message); }
      if (!a) a = { type: 'endTurn' };
      try { doAction(a); R.humanActs++; } catch (e) { R.errs.push('act ' + e.message); try { doAction({ type: 'endTurn' }); } catch (e2) {} }
      await wait(a.type === 'attack' ? 1400 : 700);
      try { if (typeof closeMovePanel === 'function' && MOVE_PANEL && MOVE_PANEL.kind !== 'transfer') {} } catch (e) {}
    }
    try { doAction({ type: 'endTurn' }); } catch (e) {}
  }
  function pct(a, p) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }); return Math.round(s[Math.min(s.length - 1, Math.floor(p * s.length))]); }
  function out(tag) {
    tallyColors();
    var fr = R.frames, long34 = fr.filter(function (x) { return x > 34; }).length, long50 = fr.filter(function (x) { return x > 50; }).length;
    var o = { badVB: R.badVB, map: MAPID, build: R.build, secs: SECS, frames: fr.length, fp50: pct(fr, .5), fp95: pct(fr, .95), fmax: Math.round(Math.max.apply(null, fr.concat([0]))), long34: long34, long50: long50,
      unitTicked: R.unitTicked, unitJump: R.unitJump, unitJumpBig: R.unitJumpBig, colorChanged: R.colorFlip, colorBlended: R.colorBlend, camFrames: R.camFrames, camCut: R.camCut, camGlide: R.camGlide, cutLog: R.cutLog, badVB: R.badVB, camLog: R.camLog, raf: R.raf, pfz: R.pfz,
      sweepSeen: R.sweepSeen || 0, sw: R.sw, forced: R.sw && R.sw.forced, bld: window.__WBW_BUILD, pops: R.pops, humanActs: R.humanActs, errs: R.errs.slice(0, 5), state: tag };
    var pre = document.getElementById('flm-out') || document.createElement('pre'); pre.id = 'flm-out';
    pre.setAttribute('style', 'position:fixed;left:0;right:0;bottom:0;max-height:45vh;overflow:auto;z-index:10002;margin:0;font:10px/1.3 monospace;background:#000d;color:#0f0;white-space:pre-wrap');
    pre.textContent = JSON.stringify(o); document.body.appendChild(pre); if (window.__flmFrozen || Q.get('hideout')) pre.style.opacity = '0';
    document.documentElement.setAttribute('data-flm', tag);
    return o;
  }
  window.addEventListener('load', function () {
    setTimeout(async function () {
      try {
        document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
        if (SPEED) APPSET.speed = SPEED;
        MODE = 'quick'; HUMANS = 1; TOTAL = NP;
        var ci = (PROFILE && PROFILE.generalIdx) || 0;
        CLAIMS = [{ ci: ci, name: 'GinTommy' }];
        finalizeRoster(true); GAME_NAME = ''; GAME_ID++;
        var card = MAP_CARDS.find(function (c) { return c.id === MAPID; });
        if (!card) throw new Error('no map ' + MAPID);
        await ensureMapForCard(card);
        startGame(rbSettingsForCard(card), MAPID);
        var ag = document.getElementById('auth-gate'); if (ag) ag.classList.add('hidden');
        var gs = document.getElementById('game-screen'); if (gs) gs.classList.remove('hidden');
        watchPanels();
        if (Q.get('camdbg')) { try {
          R.camLog = []; R.raf = { n: 0, neg: 0, min: 0, big: [] };
          var oRaf = window.requestAnimationFrame;
          window.requestAnimationFrame = function (cb) { return oRaf.call(window, function (ts) { var sk = ts - performance.now(); R.raf.n++; if (sk < -1) R.raf.neg++; if (sk < R.raf.min) R.raf.min = sk; if (sk < -50 && R.raf.big.length < 6) R.raf.big.push(Math.round(sk)); return cb(ts); }); };
          var oCE = window.camEase;
          window.camEase = function (to, ms, done) { if (R.camLog.length < 24) R.camLog.push({ t: Math.round(performance.now()), ms: ms, from: viewBox ? [viewBox.x, viewBox.y, viewBox.w, viewBox.h].map(function (x) { return Math.round(x); }) : null, to: to ? [to.x, to.y, to.w, to.h].map(function (x) { return Math.round(x); }) : null, st: (new Error().stack || '').split('\n').slice(2, 4).map(function (l) { return l.trim().slice(3, 40); }) }); return oCE.apply(this, arguments); };
        } catch (e) { R.errs.push('camdbg ' + e.message); } }
        run = true; requestAnimationFrame(frame);
        R.sw = { has: typeof hfCoverMake, make: 0, made: 0, run: 0, ran: 0, rk: 0, noHfo: 0, fills: [] };
        try {
          var FZC = Q.get('freezechip'), fzcDone = false;
          if (FZC != null && typeof window.hfCaptureChip === 'function') { var _cc = window.hfCaptureChip;
            window.hfCaptureChip = function (id, node, oldO, newO, red, slow, delay) { var ret = _cc.apply(this, arguments);
              try { var vb = document.getElementById('board').viewBox.baseVal, pp = POS[id];
                if (!fzcDone && pp && pp.x > vb.x + vb.width * .2 && pp.x < vb.x + vb.width * .8 && pp.y > vb.y + vb.height * .25 && pp.y < vb.y + vb.height * .7) { fzcDone = true;
                  setTimeout(function () { var c = (typeof HFC !== 'undefined') && HFC.get(id); if (c) { cancelAnimationFrame(c.raf); clearTimeout(c.tm); }
                    document.getAnimations().forEach(function (a) { try { a.pause(); } catch (e) {} });
                    window.renderBoardNow = function () {}; window.renderBoard = function () {}; window.applyViewBox = function () {}; window.__flmFrozen = id;
                    document.querySelectorAll('#move-panel,#dice-overlay,#toast,#flm-out,#bot-feed').forEach(function (x) { x.style.visibility = 'hidden'; });
                    var mk = document.createElement('div'); var info = ''; try { var c2 = (typeof HFC !== 'undefined') && HFC.get(id); info = c2 ? (' cover ' + (c2.el && c2.el.getAttribute('fill')) + ' armed ' + c2.armed + ' g ' + !!c2.g + (c2.g ? ' off ' + c2.g.firstChild.getAttribute('offset') + '/' + c2.g.lastChild.getAttribute('offset') : '') + ' disp ' + (c2.el && c2.el.style.opacity)) : ' nocover'; info += ' red ' + (typeof hfReduced === 'function' ? hfReduced() : '?') + ' mq ' + matchMedia('(prefers-reduced-motion: reduce)').matches + ' sw ' + JSON.stringify(R.sw && [R.sw.make, R.sw.made, R.sw.run, R.sw.ran, R.sw.noHfo]); } catch (e) { info = ' err ' + e.message; }
                    mk.textContent = 'FROZEN ' + id + info; mk.setAttribute('style', 'position:fixed;left:2px;bottom:60px;z-index:10003;font:9px monospace;color:#fff;background:#0008'); document.body.appendChild(mk);
                  }, (delay || 0) + (+FZC)); } } catch (e) { R.errs.push('fzc ' + e.message); }
              return ret; }; }
        } catch (e) { R.errs.push('fzc0 ' + e.message); }
        try { var _m = hfCoverMake, _r = hfCoverRun;
          window.hfCoverMake = function (id, node, rk) { R.sw.make++; var el = hfFillEl(node); var o = el && el.__hfo; if (!o || o.k !== rk) { R.sw.noHfo++; if (R.sw.fills.length < 4) R.sw.fills.push([id, el && el.tagName, o ? o.k : null, rk, el && el.getAttribute('fill')]); } var r = _m.apply(this, arguments); if (HFC.has(id)) R.sw.made++; return r; };
          var FRZ = Q.get('freeze'), frozen = false;
          window.hfCoverRun = function (id) { R.sw.run++; var had = HFC.has(id); if (had) R.sw.ran++; var ret = _r.apply(this, arguments);
            if (FRZ != null && had && !frozen) { var p = +FRZ, E = .24, c0 = HFC.get(id), n = { p: POS[id] }, vb = document.getElementById('board').viewBox.baseVal;
              if (n && n.p && n.p.x > vb.x + 30 && n.p.x < vb.x + vb.width - 30 && n.p.y > vb.y + vb.height * .15 && n.p.y < vb.y + vb.height * .8) {
                frozen = true; var chk = function () { var c = HFC.get(id), off = c && c.g ? +c.g.firstChild.getAttribute('offset') : -1, u = p * (1 + E) - E;
                  var on = c && c.g && /^url/.test(c.el.getAttribute('fill') || '');
                  if ((p >= 1 && !c) || (c && on && (p <= 0 || off >= Math.max(0, u)))) {
                    if (c) { cancelAnimationFrame(c.raf); clearTimeout(c.tm); c.raf = 0; c.tm = 0; if (p > 0) { c.g.firstChild.setAttribute('offset', Math.max(0, Math.min(1, u))); c.g.lastChild.setAttribute('offset', Math.max(0, Math.min(1, u + E))); } }
                    document.getAnimations().forEach(function (a) { try { a.pause(); } catch (e) {} });
                    window.renderBoardNow = function () {}; window.applyViewBox = function () {}; window.__flmFrozen = id; R.errs.push('frozen ' + id + ' p ' + p); ['hfCoverOff','hfCoverDrop','hfKill','hfKillAll','hfUnfreeze','hfRendered','renderBoard'].forEach(function (k) { try { window[k] = function () {}; } catch (e) {} }); var mk2 = document.createElement('div'); mk2.id = 'flm-mk'; mk2.textContent = 'FROZEN ' + id + ' p ' + p; mk2.setAttribute('style', 'position:fixed;left:2px;bottom:60px;z-index:10003;font:9px monospace;color:#fff;background:#0008'); document.body.appendChild(mk2); var setP = function (q) { var cc = HFC.get(id); if (!cc || !cc.g) return; var uu = q * (1 + E) - E; cc.g.firstChild.setAttribute('offset', Math.max(0, Math.min(1, uu))); cc.g.lastChild.setAttribute('offset', Math.max(0, Math.min(1, uu + E))); };
                    try { var bd = document.getElementById('board'), pz = POS[id], zw = +(Q.get('zw') || 300), vb0 = bd.viewBox.baseVal, zh = zw * vb0.height / vb0.width; bd.setAttribute('viewBox', (pz.x - zw / 2) + ' ' + (pz.y - zh / 2) + ' ' + zw + ' ' + zh); } catch (e) { mk2.textContent += ' zoomerr'; }
                    if (Q.get('cycle')) { var ph = [[0, 'START'], [1, 'END'], [p, 'MID']], pi = 0, per = +(Q.get('cycle')) * 1000; mk2.textContent += ' MID'; setInterval(function () { var q = ph[pi % 3]; pi++; setP(q[0]); mk2.textContent = 'FROZEN ' + id + ' ' + q[1]; }, per); }
                    document.querySelectorAll('#move-panel,#dice-overlay,#toast,#flm-out,#bot-feed').forEach(function (x) { x.style.visibility = 'hidden'; });
                    return; }
                  if (!c && p < 1) { frozen = false; return; } requestAnimationFrame(chk); }; requestAnimationFrame(chk); } }
            return ret; };
        } catch (e) { R.errs.push('sw ' + e.message); }
        var FORCE = +(Q.get('force') || 0), SLOW = +(Q.get('slow') || 1);
        if (SLOW > 1) { try { var _fm = hfFlipMs; window.hfFlipMs = function (x) { return _fm(x) * SLOW; }; } catch (e) {} }
        if (FORCE) setInterval(function () { try {
          if (!S || !S.terr) return; var vb = document.getElementById('board').viewBox.baseVal, cx = vb.x + vb.width / 2, cy = vb.y + vb.height / 2, best = null, bd = 1 / 0;
          MAP.territories.forEach(function (t) { var n = TERR_NODES[t.id], c = S.terr[t.id]; if (!n || !c || !n.p) return; var fe = hfFillEl(n); if (!fe || !/^#/.test(fe.getAttribute('fill') || '')) return;
            (t.borders || []).forEach(function (b) { var cb = S.terr[b]; if (!cb || cb.owner === c.owner || !POS[b] || cb.owner === 'neutral') return; var d = Math.hypot(n.p.x - cx, n.p.y - cy); if (d < bd) { bd = d; best = [t.id, b]; } }); });
          if (!best) { (R.sw.forced = R.sw.forced || []).push('none'); return; }
          var id = best[0], nb = best[1], f0 = hfFillEl(TERR_NODES[id]).getAttribute('fill');
          HITFX.hints.from[id] = nb; S.terr[id].owner = S.terr[nb].owner; renderBoard();
          (R.sw.forced = R.sw.forced || []).push([id, nb, f0, hfFillEl(TERR_NODES[id]).getAttribute('fill'), HFC.has(id)]);
        } catch (e) { R.errs.push('force ' + e.message); } }, FORCE * 1000);
        var STILL = Q.get('still');
        if (STILL != null) {
          await wait(4000); document.querySelectorAll('#turn-card,.turn-card,#move-panel').forEach(function (x) { x.classList.add('hidden'); });
          window.__flmStill = 'ready'; await wait(+(Q.get('at') || 8) * 1000);
          var vb = document.getElementById('board').viewBox.baseVal, cx = vb.x + vb.width / 2, cy = vb.y + vb.height * 0.42, best = null, bd = 1 / 0;
          MAP.territories.forEach(function (t) { var n = TERR_NODES[t.id], c = S.terr[t.id]; if (!n || !c || !n.p) return; var fe = typeof hfFillEl === 'function' ? hfFillEl(n) : n.wash; if (!fe || !/^#/.test(fe.getAttribute('fill') || '')) return;
            (t.borders || []).forEach(function (b) { var cb = S.terr[b]; if (!cb || cb.owner === c.owner || !POS[b] || cb.owner === 'neutral' || cb.owner === 'unknown') return; var d = Math.hypot(n.p.x - cx, n.p.y - cy); if (d < bd) { bd = d; best = [t.id, b]; } }); });
          if (!best) { R.errs.push('still: no candidate'); out('still-none'); return; }
          var id = best[0], nb = best[1];
          if (Q.get('id')) { id = Q.get('id'); nb = Q.get('from'); }
          HITFX.hints.from[id] = nb; S.terr[id].owner = S.terr[nb].owner; renderBoard();
          var p = +STILL; if (p >= 0 && typeof HFC !== 'undefined') {
            for (var k = 0; k < 60 && !(HFC.get(id) && HFC.get(id).g); k++) await wait(10);
            var c = HFC.get(id); if (c && c.g) { cancelAnimationFrame(c.raf); clearTimeout(c.tm); c.raf = 0; c.tm = 0; c.el.setAttribute('fill', 'url(#' + c.g.id + ')'); var E = .24, u = p * (1 + E) - E; c.g.firstChild.setAttribute('offset', Math.max(0, Math.min(1, u))); c.g.lastChild.setAttribute('offset', Math.max(0, Math.min(1, u + E))); }
          }
          window.__flmStill = 'shot'; if (Q.get('dbg')) { R.errs.push('still ' + id + ' from ' + nb + ' cover ' + !!(typeof HFC !== 'undefined' && HFC.get(id))); out('still'); } return;
        }
        await wait(3500); resetAll();
        var t0 = Date.now();
        while (Date.now() - t0 < SECS * 1000) {
          if (S && S.winner) break; if (window.__flmFrozen) { await wait(1e9); }
          if (S && !isBotId(curId(S)) && !BOT_RUNNING) { document.querySelectorAll('#turn-card,.turn-card').forEach(function (x) { x.classList.add('hidden'); }); await humanTurn(); }
          await wait(300);
          if ((Date.now() - t0) % 5000 < 300) out('running');
        }
        run = false; out('done');
      } catch (e) { R.errs.push('main ' + e.message); out('error'); }
    }, 2500);
  });
})();
