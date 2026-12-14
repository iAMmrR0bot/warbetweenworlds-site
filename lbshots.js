/* SHOTS ONLY. Never merge. LBFACE1 stand-in server: ?s=all|humans|bots|streak|horde_today|horde_best[&me=pin|top]
   Every request to the game server is answered here in the page; nothing reaches the real server. Names are made up. */
(function () {
  'use strict';
  var P = new URLSearchParams(location.search), S = P.get('s'); if (!S) return;
  var SBURL = 'https://qhcsnngvsdhaesrixaro.supabase.co', ME = 'aaaaaaaa-0000-4000-8000-000000000001', now = Date.now();
  try {
    localStorage.clear();
    localStorage.setItem('wbw_sb_session_v1', JSON.stringify({ access_token: 'shots-token', refresh_token: 'shots-refresh', expires_at: Math.floor(now / 1000) + 864000, user: { id: ME, email: 'shots@example.invalid', user_metadata: {} } }));
    localStorage.setItem('wbw_install_later_v1', String(now + 10 * 864e5));
  } catch (e) {}
  var G = ['Don Meatball', 'Gloop', 'Gin Tommy', 'Camel Hand', 'Mr. Ick', 'Bob the Fish', 'Lord Lipstick', null, 'Spice Cadet', 'Con X', 'General Biosis', 'Glute Nunray', 'Camel Hand', null];
  var N = ['IronMarshal', 'Velvet_Fang', 'captain cobalt', 'Duchess of Dice', 'Turnip Tyrant', 'Rook', 'Bishop', 'Lantern Kid', 'NovaSix', 'Brass Knuckle Bill', 'Mossback', 'quietstorm', 'Elk', 'Zed'];
  var SK = { 0: 'skin-don-meatball-meatball-sub', 2: 'skin-gin-tommy-singer-songwriter' };
  var LV = [14, 11, 9, 9, 8, 7, 6, 6, 5, 4, 3, 3, 2, 1];
  function pid(i) { return 'bbbbbbbb-0000-4000-8000-' + String(100000000000 + i).slice(1); }
  function rows(b) {
    var out = [];
    for (var i = 0; i < N.length; i++) {
      var r = { id: pid(i), name: N[i], me: false, level: LV[i], gen: G[i], skin: SK[i] || null, tie: false };
      if (b === 'streak') { r.streak = Math.max(0, 21 - i * 2); r.best = r.streak + (i % 3) * 2; r.today = i % 2 === 0; }
      else if (b.indexOf('horde') === 0) { r.wave = 30 - i * 2; r.score = 48200 - i * 3110; r.cleared = r.wave - 1; r.day = '2026-12-14'; }
      else { var w = 64 - i * 4 - (i > 3 ? 1 : 0), l = 9 + i * 2; if (i === 4) { w = 47; l = 17; } if (i === 3) { w = 47; l = 17; } r.wins = w; r.losses = l; r.games = w + l; r.pct = Math.round(100 * w / (w + l)); }
      out.push(r);
    }
    var rk = 0; out.forEach(function (r, i) { var p = out[i - 1]; var same = p && (b === 'streak' ? p.streak === r.streak && p.best === r.best : b.indexOf('horde') === 0 ? false : p.wins === r.wins && p.losses === r.losses); rk = same ? rk : i + 1; r.rank = rk; });
    out.forEach(function (r) { r.tie = out.filter(function (q) { return q.rank === r.rank; }).length > 1; });
    if (b === 'streak') out.forEach(function (r) { if (!r.streak) { r.rank = null; r.tie = false; } });
    if (P.get('me') === 'top') { out[2].me = true; out[2].id = ME; return { rows: out, me: null }; }
    var me = { id: ME, name: 'Commander', me: true, rank: 23, tie: false, level: 4, gen: 'Glute Nunray', skin: null, wins: 6, losses: 9, games: 15, pct: 40, streak: 2, best: 5, today: true, wave: 9, score: 11200, cleared: 8, day: '2026-12-14' };
    return { rows: out, me: me };
  }
  function J(body, st) { return new Response(body == null ? '' : JSON.stringify(body), { status: st || 200, headers: { 'Content-Type': 'application/json' } }); }
  function route(href, init) {
    var u = new URL(href), body = null; try { body = init && init.body ? JSON.parse(init.body) : null; } catch (e) {}
    if (u.pathname.indexOf('/auth/v1/') === 0) return J({ id: ME, email: 'shots@example.invalid', user_metadata: {} });
    var rp = u.pathname.match(/^\/rest\/v1\/rpc\/(.+)$/);
    if (rp) {
      if (rp[1] === 'lb_board') { var b = String(body && body.p_board || 'all'); var d = rows(b); return J({ board: b, day: '2026-12-14', rows: d.rows, me: d.me }); }
      if (/^(my_finished_wars|my_local_replays|notice_pending|dm_inbox|forum_unread|fs_list|war_end_unseen)$/.test(rp[1])) return J([]);
      return J({ code: 'PGRST202', message: 'shots stand-in: not served' }, 404);
    }
    if ((init && init.method || 'GET') !== 'GET') return J(null, 201);
    return J([]);
  }
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input && input.url;
    try {
      var u = new URL(url, location.href);
      if (u.origin === SBURL) return Promise.resolve(route(u.href, init || {}));
      if (u.origin !== location.origin) return Promise.resolve(new Response('', { status: 204 }));
    } catch (e) {}
    return realFetch(input, init);
  };
  window.WebSocket = function () { return { readyState: 3, send: function () {}, close: function () {}, addEventListener: function () {}, removeEventListener: function () {} }; };
  try { navigator.sendBeacon = function () { return true; }; } catch (e) {}
  var tab = S === 'streak' ? 'streak' : S.indexOf('horde') === 0 ? 'horde' : 'wars';
  var n = 0, iv = setInterval(function () {
    n++;
    var L = window.WBW_LB1;
    if (L && document.body) {
      try { document.querySelectorAll('.overlay').forEach(function (o) { if (!o.closest('#lb1')) o.classList.add('hidden'); }); } catch (e) {}
      if (n > 6) { clearInterval(iv); L.pick(tab, tab === 'streak' ? null : S); L.open(); }
    } else if (n > 60) clearInterval(iv);
  }, 400);
})();
