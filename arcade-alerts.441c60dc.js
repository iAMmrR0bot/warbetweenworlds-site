/*! ARCADEONLINE2 HOMEBUNDLE1 — online Arcade games that wait on you: a count on the in-war Arcade button,
   and opening a game from a push alert. Branch only.
   ARCADEONLINE4 (Tom 2026-12-13): nothing on Home. Arcade games show only inside the Arcade tab, and the Arcade
   button and tab carry a red count of games waiting on you.
   WORDSONLINE1 (Tom 2026-12-13 "Build Words online"): a Words game opens from an alert too, and the Words cabinet
   carries its own count.
   ARCADEONLINE5 (Tom 2026-12-13 "Add Arcade button"): Home's top bar gets the Arcade button with the same count;
   it opens the whole Arcade over Home.
   FIX100_ARCADE_DUO (Tom 2026-12-14 "Add connect four and hangman with online and chat"): Connect Four and Hangman
   games open from an alert in their own screen (WBW_DUO_OPEN).
   CHATX2 (Tom 2026-12-14 "there should only be an x mid arcade game"): the plain overlay a game falls back to when the
   Arcade can't open over Home gets the same X. With a chat open the X closes the chat (arcade-chat CHATX1);
   otherwise it closes the game and the overlay.
   FIX7_ARCADE401 (Tom 2026-12-14 "Fix all"): the Arcade list refreshes an expired sign-in once and retries. */
(function (global) {
  'use strict';
  var R = global.WBW_ARCADE_BOARDS;
  if (!R || !R.pvp || global.WBW_ARCADE_ALERTS) return;
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var off = false, busy = null, last = [], timer = null, pending = null, raf = 0;
  var CSS = '.ah-badge[hidden]{display:none!important}#arcade-mount .wbwa-cab[data-ab]{position:relative}' + '#arcade-mount .wbwa-cab[data-ab] > .ah-badge,header.top > #btn-arcade-head > .ah-badge{position:absolute!important;top:-7px!important;right:-7px!important;left:auto!important;bottom:auto!important;margin:0!important;z-index:2;min-width:20px;height:20px;padding:0 6px;box-sizing:border-box;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;background:#a33c2a!important;color:#fff3d6!important;font:bold 12px/1 var(--font-body)!important;letter-spacing:0!important;text-transform:none!important;box-shadow:0 1px 0 #000,0 0 0 1.5px rgba(10,13,29,.9);pointer-events:none}' +
    '.ah-ov{position:fixed;inset:0;z-index:85;display:flex;flex-direction:column;background:linear-gradient(180deg,#141a33,#0a0d1d);padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}' +
    '.ah-ov > .ah-host{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:hidden}' +
    '#btn-arcade-head{position:relative;overflow:visible}' +
    'body:not(.hx-gs):has(#screen-home:not(.hidden)) header.top > #btn-arcade-head{display:inline-flex;align-items:center;justify-content:center}' +
    // Home's top bar now holds four square buttons, so all four take the in-war bar's 40px size
    'body:not(.hx-gs):has(#screen-home:not(.hidden)) header.top{gap:5px}' +
    'body:not(.hx-gs):has(#screen-home:not(.hidden)) header.top > :is(#btn-profile-head,#btn-msg-head,#btn-arcade-head,#btn-mute,#hb-menu){box-sizing:border-box;width:40px!important;min-width:40px!important;max-width:40px;height:40px!important;min-height:40px!important;padding:0!important;display:inline-flex;align-items:center;justify-content:center;flex:0 0 40px}' +
    'body:not(.hx-gs):has(#screen-home:not(.hidden)) header.top > :is(#btn-profile-head,#btn-arcade-head,#btn-mute,#hb-menu) .ic-svg{width:20px;height:20px}' +
    'body:not(.hx-gs):has(#screen-home:not(.hidden)) header.top > #btn-profile-head > :not(svg){display:none!important}' +
    '.ah-arc > #page-arcade{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}' +
    '.ah-ov > .ah-arc-head{display:flex;align-items:center;justify-content:space-between;padding:9px 12px;border-bottom:2px solid var(--bronze-dk);flex:0 0 auto}' +
    '.ah-ov > .ah-arc-head > span{font-size:16px}';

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
    // HOMEBUNDLE1: at Home startup the first list comes from the one home_bundle read; otherwise the old fetch
    var hb = global.WBW_HB;
    busy = (hb ? hb.get('arcade_list') : Promise.resolve(null)).then(function (h) {
      if (h) return { s: 200, j: h.v };
      return fetchList(a, tok, false);
    })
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
  // FIX7_ARCADE401: an expired sign-in token got a 401 here with no retry (39 a day in the logs), so the count
  // stayed empty until the next page load. Now one refresh and one retry, as reports.js does; never across a
  // sign-out or account switch (auth generation check).
  function fetchList(a, tok, retried) {
    var gen = null; try { gen = a.authGeneration ? a.authGeneration(a.session()) : null; } catch (e) { }
    return fetch(a.url + '/rest/v1/rpc/arcade_list', { method: 'POST', body: '{}',
        headers: { apikey: a.anonKey, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' } })
      .then(function (r) { return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { } return { s: r.status, j: j }; }); })
      .then(function (res) {
        if (res.s !== 401 || retried || !a.refresh) return res;
        try { if (a.authGeneration && gen !== a.authGeneration()) return res; } catch (e) { return res; }
        return Promise.resolve(a.refresh()).then(function (rr) {
          var t2 = null; try { t2 = rr && rr.ok && a.session() ? a.session().access_token : null; } catch (e) { }
          return t2 ? fetchList(a, t2, true) : res;
        }, function () { return res; });
      });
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
  function xBtn(onTap) {
    var x = document.createElement('button'); x.className = 'ghost-btn'; x.type = 'button'; x.setAttribute('aria-label', 'Close');
    x.innerHTML = '<svg class="ic-svg" viewBox="0 0 24 24" fill="none" stroke="#c9a44a" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    x.addEventListener('click', onTap);
    return x;
  }
  function overlayHost() {
    var ov = document.createElement('div'); ov.className = 'ah-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Arcade');
    var host = document.createElement('div'); host.className = 'ah-host';
    // CHATX2: the same X as the Arcade over Home (an open chat takes it first, in arcade-chat)
    var head = document.createElement('div'); head.className = 'ah-arc-head';
    var t = document.createElement('span'); t.className = 'chiseled'; t.textContent = 'The Arcade';
    head.appendChild(t); head.appendChild(xBtn(function () {
      try { if (host.__wgw && host.__wgw.hide) host.__wgw.hide(); } catch (e) { }
      try { if (host.querySelector('.wbab-root') && global.WBW_AB_UI) global.WBW_AB_UI.close(); } catch (e) { }
      try { if (host.querySelector('.wbdu-root') && global.WBW_DUO_UI) global.WBW_DUO_UI.close(); } catch (e) { }
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      soon();
    }));
    ov.appendChild(head); ov.appendChild(host); document.body.appendChild(ov);
    if (typeof MutationObserver === 'function') new MutationObserver(function (m, o) {
      if (!host.querySelector('.wbab-root, .wgw-root, .wbdu-root')) { o.disconnect(); if (ov.parentNode) ov.parentNode.removeChild(ov); soon(); }
    }).observe(host, { childList: true });
    return host;
  }
  // Home: the Arcade button opens the whole Arcade over Home. The Arcade's page is borrowed from the
  // in-war drawer and put back on close, so there is one Arcade with one set of bests.
  var homeOv = null, slot = null, wasHidden = false;
  function mountIt() { try { if (typeof mountArcade === 'function') return mountArcade(); } catch (e) { } return null; }
  function homeArcade() {
    if (homeOv) return true;
    var page = document.getElementById('page-arcade');
    if (!page || !page.parentNode) return false;
    slot = document.createComment('ah-page'); page.parentNode.insertBefore(slot, page);
    wasHidden = page.classList.contains('hidden');
    homeOv = document.createElement('div'); homeOv.className = 'ah-ov ah-arc'; homeOv.setAttribute('role', 'dialog'); homeOv.setAttribute('aria-label', 'The Arcade');
    var head = document.createElement('div'); head.className = 'ah-arc-head';
    var t = document.createElement('span'); t.className = 'chiseled'; t.textContent = 'The Arcade';
    var x = xBtn(closeHome);
    head.appendChild(t); head.appendChild(x); homeOv.appendChild(head);
    homeOv.appendChild(page); page.classList.remove('hidden');
    document.body.appendChild(homeOv);
    if (!mountIt() && global.WBW_ARCADE_ENSURE) global.WBW_ARCADE_ENSURE().then(function () { if (homeOv) { mountIt(); paint(); } }, function () { });
    list();
    return true;
  }
  function closeHome() {
    if (!homeOv) return;
    try { if (typeof pauseArcade === 'function') pauseArcade(); } catch (e) { }
    var page = document.getElementById('page-arcade');
    if (page && slot && slot.parentNode) { slot.parentNode.insertBefore(page, slot); if (wasHidden) page.classList.add('hidden'); }
    if (slot && slot.parentNode) slot.parentNode.removeChild(slot);
    if (homeOv.parentNode) homeOv.parentNode.removeChild(homeOv);
    homeOv = null; slot = null; soon();
  }
  function openArcade(id) {
    if (!UUID.test(id || '')) return;
    id = id.toLowerCase();
    if (!api()) { pending = id; return; }
    pending = null;
    var find = function (games) { return (games || []).filter(function (g) { return g && String(g.id).toLowerCase() === id; })[0]; };
    var g0 = find(last);
    (g0 ? Promise.resolve(g0) : list().then(find)).then(function (g) {
      var words = !!(g && g.kind === 'words' && global.WBW_WORDS_OPEN);   // Words keeps its own screen (hidden tiles)
      var duo = !!(g && (g.kind === 'connect4' || g.kind === 'hangman') && global.WBW_DUO_OPEN);   // FIX100_ARCADE_DUO: own screen too
      if (!g || (!words && !duo && !R.files[g.kind])) return;
      var glob = g.kind === 'chess' ? 'WBW_CHESS' : 'WBW_CHECKERS';
      var hostP;
      if (inWar()) {
        if (!drawerOnArcade()) { var b = document.getElementById('btn-arcade-head'); if (b) b.click(); }
        hostP = waitFor(function () { var h = document.getElementById('arcade-mount'); return h && h.querySelector('.wbwa-root') && h; }, 8000);
      } else if (homeArcade()) {
        hostP = waitFor(function () { var h = document.getElementById('arcade-mount'); return h && h.querySelector('.wbwa-root') && h; }, 8000).catch(function () { return null; });
      } else hostP = Promise.resolve(null);
      if (!duo && global.WBW_DUO_UI) try { global.WBW_DUO_UI.close(); } catch (e) { }   // one Arcade screen at a time
      if (words) return hostP.then(function (h) { return global.WBW_WORDS_OPEN(h || overlayHost(), id, g.state === 'invited'); }).then(soon);
      if (duo) return hostP.then(function (h) { return global.WBW_DUO_OPEN(h || overlayHost(), g.kind, id, g.state === 'invited'); }).then(soon);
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

  global.WBW_ARCADE_ALERTS = { refresh: list, open: openArcade, home: homeArcade, closeHome: closeHome };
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
    // outside a war the drawer is hidden, so the Arcade button opens the Arcade over Home instead
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest && e.target.closest('#btn-arcade-head');
      if (!b || document.body.classList.contains('hx-gs')) return;
      e.preventDefault(); e.stopImmediatePropagation(); homeArcade();
    }, true);
    document.addEventListener('keydown', function (e) { if (homeOv && e.key === 'Escape' && !homeOv.querySelector('.wbab-root, .wbdu-root')) closeHome(); });
    // lead review Dec 13: a war opening (e.g. from a war alert) closes the Home Arcade, so its page goes back to the war's drawer
    try { new MutationObserver(function () { if (homeOv && document.body.classList.contains('hx-gs')) closeHome(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] }); } catch (e) { }
    try { if (WBW_SB.onAuthChange) WBW_SB.onAuthChange(function (s) { if (s) { list(); if (pending) openArcade(pending); } else { last = []; paint(); } }); } catch (e) { }
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) {
      var d = e.data || {};
      if (d.type === 'wbw-open-arcade' && UUID.test(String(d.arcade_id || ''))) openArcade(d.arcade_id);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
