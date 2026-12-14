/*! OWSHOTS TEST-ONLY stand-in server for OPENWAR1 before/after shots. Lives only on branch claude/openwar1-shots, never ships.
   ?s=home|panel|online|settings|empty. Every request to the game server is answered here; nothing reaches the real server. */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search), S = Q.get('s') || 'home';
  var SBURL = 'https://qhcsnngvsdhaesrixaro.supabase.co';
  var ME = 'aaaaaaaa-0000-4000-8000-000000000001';
  var now = Date.now(), iso = function (ms) { return new Date(ms).toISOString(); };
  try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); } catch (e) {}
  try {
    localStorage.clear();
    localStorage.setItem('wbw_online_profile_v1:' + ME, JSON.stringify({ username: 'Commander', display_name: 'Commander' }));
    localStorage.setItem('wbw_sb_session_v1', JSON.stringify({ access_token: 'shots-token', refresh_token: 'shots-refresh', expires_at: Math.floor(now / 1000) + 864000, user: { id: ME, email: 'shots@example.invalid', user_metadata: {} } }));
  } catch (e) {}
  function seat(i, state, user, gen, color) { return { seat_index: i, state: state, general_id: gen, color: color, team: null, username: user, bot_level: null, is_host: i === 0 }; }
  function card(id, name, map, host, total, taken, hours, fog, seated) {
    var seats = []; for (var i = 0; i < total; i++) seats.push(seat(i, i < taken ? 'taken' : 'open', i < taken ? (i === 0 ? host : 'Rook') : null, i < taken ? 'Gin Tommy' : null, ['#c0392b', '#2e86c1', '#27ae60', '#8e44ad', '#d35400', '#16a085'][i % 6]));
    return { game_id: id, name: name, map_id: map, map_version: 1, status: 'lobby', host_username: host, turn_hours: hours, settings: { fog: fog, teamplay: false, teams: null, team_caps: null }, created_at: iso(now - 6e5), seats: seats, seats_total: total, seats_claimed: taken, seats_bots: 0, seats_open: total - taken, seated: seated };
  }
  var GAMES = S === 'empty' ? [] : [
    card('cccccccc-0000-4000-8000-0000000000b1', 'Friday Night War', 'crusade', 'Gelly', 4, 1, 24, 'medium', false),
    card('cccccccc-0000-4000-8000-0000000000b2', 'Quick Torus', 'torus', 'Rook', 3, 2, 12, 'none', false),
    card('cccccccc-0000-4000-8000-0000000000b3', 'Lantern Brawl', 'lantern', 'Bishop', 6, 3, 48, 'heavy', false),
    card('cccccccc-0000-4000-8000-0000000000b4', 'My Own War', 'warfare', 'Commander', 4, 1, 24, 'medium', true)
  ];
  var ALERTS = Q.get('alerts') === '1', LOG = [], DBG = Q.get('dbg') === '1';
  function J(body, st) { return new Response(body == null ? 'null' : JSON.stringify(body), { status: st || 200, headers: { 'Content-Type': 'application/json' } }); }
  function route(u, init) {
    var body = null; try { body = init && init.body ? JSON.parse(init.body) : null; } catch (e) {}
    LOG.push(((init && init.method) || 'GET') + ' ' + decodeURIComponent(u.pathname + u.search).slice(0, 110));
    if (u.pathname.indexOf('/auth/v1/') === 0) {
      if (/\/auth\/v1\/user/.test(u.pathname)) return J({ id: ME, email: 'shots@example.invalid', user_metadata: {} });
      return J({ access_token: 'shots-token', refresh_token: 'shots-refresh', expires_in: 864000, user: { id: ME, email: 'shots@example.invalid' } });
    }
    var rp = u.pathname.match(/^\/rest\/v1\/rpc\/(.+)$/);
    if (rp) {
      var fn = rp[1];
      if (fn === 'list_public_games') return J({ total: GAMES.length, games: GAMES });
      if (fn === 'get_open_war_alerts') return J(ALERTS);
      if (fn === 'set_open_war_alerts') { ALERTS = !!(body && body.p_on); return J(ALERTS); }
      if (fn === 'get_fellow_invite_push_preference') return J(true);
      if (/^(my_finished_wars|my_local_replays|notice_pending|dm_inbox|forum_unread|fs_list|war_end_unseen)$/.test(fn)) return J([]);
      return J({ code: 'PGRST202', message: 'shots stand-in: not served' }, 404);
    }
    var t = u.pathname.replace('/rest/v1/', '');
    if ((init && init.method || 'GET') !== 'GET') return J(null, 201);
    if (t === 'profiles') return J([{ id: ME, display_name: 'Commander', username: 'Commander', default_general: 'Glute Nunray', default_color: '#2e86c1', rating: 1200, gold: 500, xp: 0, games_played: 5, wins: 2, losses: 3 }]);
    return J([]);
  }
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input && input.url;
    try {
      var u = new URL(url, location.href);
      if (u.origin === SBURL) return Promise.resolve(route(u, init || (typeof input === 'object' ? { method: input.method } : {})));
      if (u.origin !== location.origin) return Promise.resolve(new Response('', { status: 204 }));
    } catch (e) {}
    return realFetch(input, init);
  };
  window.WebSocket = function () { return { readyState: 3, send: function () {}, close: function () {}, addEventListener: function () {}, removeEventListener: function () {} }; };
  try { navigator.sendBeacon = function () { return true; }; } catch (e) {}
  // drive to the screen
  var tries = 0;
  function go() {
    tries++;
    var ss = window.showScreen, home = document.getElementById('screen-home');
    if (typeof ss !== 'function' || !home) { if (tries < 60) return setTimeout(go, 250); return; }
    var ttl = document.getElementById('screen-title');
    if (ttl && ttl.offsetParent !== null && getComputedStyle(ttl).display !== 'none' && tries < 60) { ttl.click(); var b = ttl.querySelector('button,.title-inner'); if (b) b.click(); return setTimeout(go, 600); }
    try { var tf = document.getElementById('screen-title'); } catch (e) {}
    if (S === 'settings') {
      ss('screen-appsettings');
      setTimeout(function () { var f = document.getElementById('ow1-fld') || document.getElementById('pushnotify-fld'); var sc = document.querySelector('#screen-appsettings .fit-scroll') || document.querySelector('#screen-appsettings .ledger'); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'center' }); }, 1200);
      return;
    }
    if (S === 'online') { if (window.WBW_ONLINE && window.WBW_ONLINE.showOnline) window.WBW_ONLINE.showOnline(); return; }
    ss('screen-home');
    if (S === 'panel' || S === 'empty') setTimeout(function () { if (window.WBW_OPENWAR1) window.WBW_OPENWAR1.open(); }, 900);
  }
  setTimeout(go, 1500);
  if (DBG) { var dd = function () { var g = document.createElement('pre'); g.style.cssText = 'position:fixed;left:0;right:0;bottom:0;max-height:55vh;overflow:auto;z-index:2147483002;font:10px monospace;background:rgba(0,0,0,.85);color:#9f9;margin:0;padding:4px;white-space:pre-wrap'; document.body.appendChild(g); setInterval(function () { var a = document.querySelector('.screen.active,[id^=screen-].active'); g.textContent = 'active=' + (a && a.id) + ' ls=' + !!localStorage.getItem('wbw_sb_session_v1') + '\n' + LOG.join('\n'); }, 800); }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', dd); else dd(); }
})();
