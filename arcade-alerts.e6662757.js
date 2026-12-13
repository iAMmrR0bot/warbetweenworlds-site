/*! ARCADEONLINE2 — Arcade "your move" badge on Home + opening a game from a push alert. Branch only. */
(function (global) {
  'use strict';
  var R = global.WBW_ARCADE_BOARDS;
  if (!R || !R.pvp || global.WBW_ARCADE_ALERTS) return;
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var off = false, busy = null, last = [], timer = null, pending = null;

  function api() { try { return global.WBW_SB && WBW_SB.session && WBW_SB.session() ? WBW_SB : null; } catch (e) { return null; } }
  function btn() { return document.getElementById('btn-arcade-head'); }
  function badge(n) {
    var b = btn(); if (!b) return;
    var bd = b.querySelector('.hc-badge');
    if (!bd) { if (!n) return; bd = document.createElement('span'); bd.className = 'hc-badge'; bd.setAttribute('aria-hidden', 'true'); b.appendChild(bd); }
    var t = n > 9 ? '9+' : String(n || '');
    if (bd.textContent !== t) bd.textContent = t;
    if (bd.hidden === !!n) bd.hidden = !n;
    var lab = n ? 'Arcade, ' + n + (n === 1 ? ' game waits' : ' games wait') + ' for you' : 'Arcade';
    if (b.getAttribute('aria-label') !== lab) b.setAttribute('aria-label', lab);
  }
  // a missing RPC is a quiet "off", the same as the Arcade's own probe
  function list() {
    var a = api(); if (off || !a) { badge(0); return Promise.resolve(null); }
    if (busy) return busy;
    var tok = null; try { tok = a.session().access_token; } catch (e) { }
    if (!tok) { badge(0); return Promise.resolve(null); }
    busy = fetch(a.url + '/rest/v1/rpc/arcade_list', { method: 'POST', body: '{}',
        headers: { apikey: a.anonKey, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' } })
      .then(function (r) { return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { } return { s: r.status, j: j }; }); })
      .then(function (r) {
        busy = null;
        if (r.s === 404 || (r.j && /^(PGRST202|42883)$/.test(r.j.code || ''))) { off = true; badge(0); return null; }
        if (r.s < 200 || r.s >= 300 || !r.j) return null;
        last = Array.isArray(r.j.games) ? r.j.games : [];
        badge(last.filter(function (g) { return g && (g.state === 'yours' || g.state === 'invited'); }).length);
        return last;
      }, function () { busy = null; return null; });
    return busy;
  }
  function soon() { if (timer) clearTimeout(timer); timer = setTimeout(function () { timer = null; list(); }, 2500); }

  function need(src, glob) {
    if (global[glob]) return Promise.resolve();
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src; s.async = true;
      s.onload = function () { res(); }; s.onerror = function () { rej(new Error('load ' + src)); };
      document.head.appendChild(s);
    });
  }
  function drawerOnArcade() {
    var d = document.getElementById('drawer'), p = document.getElementById('page-arcade');
    return !!(d && d.classList.contains('open') && p && !p.classList.contains('hidden'));
  }
  function waitFor(test, ms) {
    return new Promise(function (res, rej) {
      var t0 = Date.now();
      (function look() { var v = test(); if (v) return res(v); if (Date.now() - t0 > ms) return rej(new Error('timeout')); setTimeout(look, 100); })();
    });
  }
  // open one online game: drawer on the Arcade, the game's board, then the game itself
  function openArcade(id) {
    if (!UUID.test(id || '')) return;
    id = id.toLowerCase();
    if (!api()) { pending = id; return; }
    pending = null;
    var find = function (games) { return (games || []).filter(function (g) { return g && String(g.id).toLowerCase() === id; })[0]; };
    var g0 = find(last);
    (g0 ? Promise.resolve(g0) : list().then(find)).then(function (g) {
      if (!g || !R.files[g.kind]) return;
      if (!drawerOnArcade()) { var b = btn(); if (b) b.click(); }
      var glob = g.kind === 'chess' ? 'WBW_CHESS' : 'WBW_CHECKERS';
      return Promise.all([
        waitFor(function () { var h = document.getElementById('arcade-mount'); return h && h.querySelector('.wbwa-root') && h; }, 8000),
        need(R.files[g.kind], glob), need(R.files.ui, 'WBW_AB_UI')
      ]).then(function (r) {
        var host = r[0], UI = global.WBW_AB_UI;
        return Promise.resolve(UI.open(host, g.kind)).then(function () {
          var V = UI.current(); if (V && UI.pvp && UI.pvp.enabled()) UI.pvp.openGame(V, id);
          soon();
        });
      });
    }).catch(function () { });
  }

  function fromHash() {
    var m = /^#arcade=([0-9a-f-]{36})$/i.exec(location.hash || '');
    if (!m) return;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; }
    openArcade(m[1]);
  }

  global.WBW_ARCADE_ALERTS = { refresh: list, open: openArcade };
  function start() {
    list(); fromHash();
    setInterval(function () { if (document.visibilityState === 'visible') list(); }, 60000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') list(); });
    global.addEventListener('hashchange', fromHash);
    // after a move, an answer or a new challenge inside the Arcade, look again a moment later
    var mount = document.getElementById('arcade-mount');
    if (mount) mount.addEventListener('click', soon, true);
    try { if (WBW_SB.onAuthChange) WBW_SB.onAuthChange(function (s) { if (s) { list(); if (pending) openArcade(pending); } else { last = []; badge(0); } }); } catch (e) { }
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) {
      var d = e.data || {};
      if (d.type === 'wbw-open-arcade' && UUID.test(String(d.arcade_id || ''))) openArcade(d.arcade_id);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
