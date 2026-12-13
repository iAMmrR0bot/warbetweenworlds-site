/*! ARCADEONLINE2 — online Arcade games that wait on you: a count on the in-war Arcade button,
   and opening a game from a push alert. Branch only.
   ARCADEONLINE4 (Tom 2026-12-13): nothing on Home. Arcade games show only inside the Arcade tab, and the Arcade
   button and tab carry a red count of games waiting on you. */
(function (global) {
  'use strict';
  var R = global.WBW_ARCADE_BOARDS;
  if (!R || !R.pvp || global.WBW_ARCADE_ALERTS) return;
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var off = false, busy = null, last = [], timer = null, pending = null, raf = 0;
  var CSS = '.ah-badge[hidden]{display:none!important}#arcade-mount .wbwa-cab[data-ab]{position:relative}' + '#arcade-mount .wbwa-cab[data-ab] > .ah-badge{position:absolute!important;top:-7px!important;right:-7px!important;left:auto!important;bottom:auto!important;margin:0!important;z-index:2;min-width:20px;height:20px;padding:0 6px;box-sizing:border-box;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;background:#a33c2a!important;color:#fff3d6!important;font:bold 12px/1 var(--font-body)!important;letter-spacing:0!important;text-transform:none!important;box-shadow:0 1px 0 #000,0 0 0 1.5px rgba(10,13,29,.9);pointer-events:none}' +
    '.ah-ov{position:fixed;inset:0;z-index:85;display:flex;flex-direction:column;background:linear-gradient(180deg,#141a33,#0a0d1d);padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}' +
    '.ah-ov > .ah-host{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:hidden}';

  function api() { try { return global.WBW_SB && WBW_SB.session && WBW_SB.session() ? WBW_SB : null; } catch (e) { return null; } }
  function waiting(g) { return g && (g.state === 'yours' || g.state === 'invited'); }

  // the in-war Arcade button and the drawer's ARCADE tab carry a count, like Messages
  function countOn(el, n) {
    if (!el) return;
    var bd = el.querySelector(':scope > .ah-badge');
    if (!bd) {
      if (!n) return;
      // the in-war tab row has its own red badge (same as Chat); everywhere else uses the Home badge
      var tab = el.classList.contains('hd-tab');
      bd = document.createElement('span'); bd.className = (tab ? 'tab-badge' : 'hc-badge') + ' ah-badge'; bd.setAttribute('aria-hidden', 'true');
      var lab = tab && el.querySelector(':scope > label');
      if (lab) el.insertBefore(bd, lab); else el.appendChild(bd);
    }
    var t = n > 9 ? '9+' : String(n || '');
    if (bd.textContent !== t) bd.textContent = t;
    if (bd.hidden === !!n) bd.hidden = !n;
  }
  function css() { if (!document.getElementById('ah-css')) { var st = document.createElement('style'); st.id = 'ah-css'; st.textContent = CSS; document.head.appendChild(st); } }
  function paint() {
    var mine = last.filter(waiting), n = mine.length;
    countOn(document.getElementById('btn-arcade-head'), n);
    countOn(document.querySelector('#game-head .hd-tab[data-drawer="arcade"]'), n);
    // inside the Arcade, each game's cabinet carries its own count
    var cabs = document.querySelectorAll('#arcade-mount .wbwa-cab[data-ab]');
    for (var i = 0; i < cabs.length; i++) {
      var k = cabs[i].getAttribute('data-ab');
      countOn(cabs[i], mine.filter(function (g) { return g.kind === k; }).length);
    }
  }

  // a missing arcade_list is a quiet "off", the same as the Arcade's own probe
  function list() {
    var a = api(); if (off || !a) { last = []; paint(); return Promise.resolve(null); }
    if (busy) return busy;
    var tok = null; try { tok = a.session().access_token; } catch (e) { }
    if (!tok) { last = []; paint(); return Promise.resolve(null); }
    busy = fetch(a.url + '/rest/v1/rpc/arcade_list', { method: 'POST', body: '{}',
        headers: { apikey: a.anonKey, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' } })
      .then(function (r) { return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { } return { s: r.status, j: j }; }); })
      .then(function (r) {
        busy = null;
        if (r.s === 404 || (r.j && /^(PGRST202|42883)$/.test(r.j.code || ''))) { off = true; last = []; paint(); return null; }
        if (r.s < 200 || r.s >= 300 || !r.j) return null;
        last = Array.isArray(r.j.games) ? r.j.games : [];
        paint();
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
  function inWar() { return document.body.classList.contains('hx-gs') && !!document.getElementById('arcade-mount'); }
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
  // Home: the board opens over Home; BACK goes to that game's menu, BACK again closes it
  function overlayHost() {
    var ov = document.createElement('div'); ov.className = 'ah-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Arcade');
    var host = document.createElement('div'); host.className = 'ah-host'; ov.appendChild(host); document.body.appendChild(ov);
    if (typeof MutationObserver === 'function') new MutationObserver(function (m, o) {
      if (!host.querySelector('.wbab-root')) { o.disconnect(); if (ov.parentNode) ov.parentNode.removeChild(ov); soon(); }
    }).observe(host, { childList: true });
    return host;
  }
  function openArcade(id) {
    if (!UUID.test(id || '')) return;
    id = id.toLowerCase();
    if (!api()) { pending = id; return; }
    pending = null;
    var find = function (games) { return (games || []).filter(function (g) { return g && String(g.id).toLowerCase() === id; })[0]; };
    var g0 = find(last);
    (g0 ? Promise.resolve(g0) : list().then(find)).then(function (g) {
      if (!g || !R.files[g.kind]) return;
      var glob = g.kind === 'chess' ? 'WBW_CHESS' : 'WBW_CHECKERS';
      var hostP;
      if (inWar()) {
        if (!drawerOnArcade()) { var b = document.getElementById('btn-arcade-head'); if (b) b.click(); }
        hostP = waitFor(function () { var h = document.getElementById('arcade-mount'); return h && h.querySelector('.wbwa-root') && h; }, 8000);
      } else hostP = Promise.resolve(null);
      return Promise.all([hostP, need(R.files[g.kind], glob), need(R.files.ui, 'WBW_AB_UI')]).then(function (r) {
        var UI = global.WBW_AB_UI, host = r[0] || overlayHost();
        return Promise.resolve(UI.open(host, g.kind)).then(function () {
          var V = UI.current();   // a challenge opens the menu, where ACCEPT and DECLINE are
          if (g.state !== 'invited' && V && UI.pvp && UI.pvp.enabled()) UI.pvp.openGame(V, id);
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
    css();
    var mount = document.getElementById('arcade-mount');   // after a move or an answer inside the Arcade, look again
    if (mount) mount.addEventListener('click', soon, true);
    if (mount && typeof MutationObserver === 'function') new MutationObserver(function () { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; paint(); }); }).observe(mount, { childList: true, subtree: true });
    document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('.ah-ov')) soon(); }, true);
    try { if (WBW_SB.onAuthChange) WBW_SB.onAuthChange(function (s) { if (s) { list(); if (pending) openArcade(pending); } else { last = []; paint(); } }); } catch (e) { }
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) {
      var d = e.data || {};
      if (d.type === 'wbw-open-arcade' && UUID.test(String(d.arcade_id || ''))) openArcade(d.arcade_id);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
