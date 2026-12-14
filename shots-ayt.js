/* SHOTS ONLY. Never merge. Stand-in server for ARCADEYT1 before/after shots: ?ayt=1[&open=arcade|words][&yt=1][&bottom=1][&label=..]
   Every request to the game server is answered here in the page. Nothing reaches the real server. */
(function () {
  'use strict';
  var P = new URLSearchParams(location.search); if (!P.get('ayt')) return;
  var SBURL = 'https://qhcsnngvsdhaesrixaro.supabase.co', LOG = [];
  var ME = 'aaaaaaaa-0000-4000-8000-000000000001', now = Date.now(), H = 3600e3;
  var iso = function (ms) { return new Date(ms).toISOString(); };
  try {
    localStorage.clear();
    localStorage.setItem('wbw_sb_session_v1', JSON.stringify({ access_token: 'shots-token', refresh_token: 'shots-refresh', expires_at: Math.floor(now / 1000) + 864000, user: { id: ME, email: 'shots@example.invalid', user_metadata: {} } }));
  } catch (e) {}
  function g(n, kind, state, opp, dl, extra) {
    var o = { id: 'cccccccc-0000-4000-8000-0000000000' + n, kind: kind, my_side: 'w', opponent_id: 'bbbbbbbb-0000-4000-8000-0000000000' + n, opponent_name: opp, state: state,
      turn_deadline: dl ? iso(now + dl) : null, winner: null, reason: null, ply: 6, draw_offer_by: null, via: null, sort_at: iso(now - (+n) * 600e3) };
    for (var k in (extra || {})) o[k] = extra[k];
    return o;
  }
  var GAMES = [
    g('01', 'words', 'theirs', 'Lancer', 20 * H), g('02', 'chess', 'theirs', 'Rook', 18 * H), g('03', 'words', 'over', 'Pike', null, { winner: 'w' }),
    g('04', 'words', 'sent', 'Marshal', null), g('05', 'chess', 'yours', 'Rook', 9.5 * H + 600e3), g('06', 'connect4', 'invited', 'Bishop', null),
    g('07', 'words', 'yours', 'Bobthefish', 5.5 * H)
  ];
  function board() { var b = new Array(226).join('.').split(''); 'GENERAL'.split('').forEach(function (c, i) { b[7 * 15 + 4 + i] = c; }); 'SIEGE'.split('').forEach(function (c, i) { b[(5 + i) * 15 + 6] = c; }); return b.join(''); }
  function view(id) {
    return { id: id, my_seat: 0, status: 'active', to_move: 0, move_no: 6, names: ['Commander', 'Bobthefish'], result: null,
      hand: { rack: ['R', 'O', 'A', 'D', 'T', 'E', 'S'] }, pub: { board: board(), scores: [41, 37], bag_count: 74, rack_counts: [7, 7], last: null } };
  }
  function J(body, st) { return new Response(body == null ? '' : JSON.stringify(body), { status: st || 200, headers: { 'Content-Type': 'application/json' } }); }
  function route(u, init) {
    var m = (init && init.method) || 'GET', body = null; try { body = init && init.body ? JSON.parse(init.body) : null; } catch (e) {}
    LOG.push(m + ' ' + u.pathname + (body && body.p_game ? ' ' + body.op + ' ' + body.p_game : ''));
    if (u.pathname.indexOf('/auth/v1/') === 0) return J({ id: ME, email: 'shots@example.invalid', user_metadata: {}, access_token: 'shots-token', refresh_token: 'shots-refresh', expires_in: 864000, user: { id: ME, email: 'shots@example.invalid' } });
    if (u.pathname === '/functions/v1/arcade-words' && body && body.op === 'view') return J(view(body.p_game));
    var rp = u.pathname.match(/^\/rest\/v1\/rpc\/(.+)$/);
    if (rp) {
      var fn = rp[1];
      if (fn === 'arcade_list') return J({ games: GAMES, seeking: [] });
      if (fn === 'arcade_chat_list') return J({ messages: [], unread: 0 });
      if (/^(my_finished_wars|my_local_replays|notice_pending|dm_inbox|forum_unread|fs_list|war_end_unseen)$/.test(fn)) return J([]);
      return J({ code: 'PGRST202', message: 'shots stand-in: not served' }, 404);
    }
    if (m !== 'GET') return J(null, 201);
    return J([]);
  }
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input && input.url;
    try {
      var u = new URL(url, location.href);
      if (u.origin === SBURL) return Promise.resolve(route(u, init || (typeof input === 'object' ? { method: input.method } : {})));
      if (u.origin !== location.origin) { LOG.push('blocked ' + u.host); return Promise.resolve(new Response('', { status: 204 })); }
    } catch (e) {}
    return realFetch(input, init);
  };
  window.WebSocket = function () { return { readyState: 3, send: function () {}, close: function () {}, addEventListener: function () {}, removeEventListener: function () {} }; };
  try { navigator.sendBeacon = function () { return true; }; } catch (e) {}
  window.WBW_SHOTS_AYT = { log: LOG };
  function tag(t) {
    var d = document.getElementById('shots-tag');
    if (!d) { d = document.createElement('div'); d.id = 'shots-tag'; d.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:2147483001;font:700 12px system-ui;color:#f0c75e;background:rgba(0,0,0,.78);padding:3px 7px;border-radius:5px;pointer-events:none'; document.body.appendChild(d); }
    d.textContent = t;
  }
  function when(test, cb, n) { n = n || 0; var v = test(); if (v) return cb(v); if (n > 80) return; setTimeout(function () { when(test, cb, n + 1); }, 250); }
  function go() {
    try { document.querySelectorAll('dialog[open]').forEach(function (d) { d.close(); }); } catch (e) {}
    var st = document.createElement('style'); st.textContent = '#auth-gate,#fd1-intro{display:none!important}'; document.head.appendChild(st);
    var label = P.get('label'); if (label) tag(label);
    var open = P.get('open'); if (!open) return;
    var b = document.getElementById('btn-arcade-head'); if (b) b.click();
    when(function () { return document.querySelector('#arcade-mount .wbwa-root'); }, function () {
      if (open === 'arcade') {
        if (P.get('yt')) when(function () { return document.querySelector('#arcade-mount .ah-yt-bar'); }, function (bar) {
          bar.click();
          if (P.get('row')) setTimeout(function () { var r = document.querySelectorAll('#arcade-mount .ah-yt-g')[+P.get('row') - 1]; if (r) r.click(); }, 800);
        });
        return;
      }
      if (open === 'words') setTimeout(function () {
        var c = [].slice.call(document.querySelectorAll('#arcade-mount .wbwa-cab')).filter(function (c) { return /WORDS WITH GENERALS/.test(c.textContent); })[0];
        if (c) c.click();
        if (P.get('bottom')) setTimeout(function () {
          var r = document.querySelector('.wgw-root'); if (!r) return;
          [r].concat([].slice.call(r.querySelectorAll('*'))).forEach(function (e) { if (e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = e.scrollHeight; });
        }, 2500);
      }, 1500);
    });
  }
  if (document.readyState === 'complete') setTimeout(go, 2500); else window.addEventListener('load', function () { setTimeout(go, 2500); });
})();
