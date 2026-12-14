/* SHOTS ONLY. Never merge. CLANS1 scenarios: ?shot=clan-none|clan-lead|clan-member&open=dm|clan|pf. Stand-in server for before/after shots: ?shot=<scenario>[&dbg=1]
   Every request to the game server is answered here in the page. Nothing reaches the real server. */
(function () {
  'use strict';
  var P = new URLSearchParams(location.search), SHOT = P.get('shot'); if (!SHOT) return;
  var DBG = P.get('dbg') === '1', LOG = [];
  var SBURL = 'https://qhcsnngvsdhaesrixaro.supabase.co';
  var ME = 'aaaaaaaa-0000-4000-8000-000000000001', OPP = 'bbbbbbbb-0000-4000-8000-000000000002', OPP2 = 'dddddddd-0000-4000-8000-000000000003';
  var GID = 'cccccccc-0000-4000-8000-0000000000a1';
  var now = Date.now(), iso = function (ms) { return new Date(ms).toISOString(); };
  var alerts = /^alerts-/.test(SHOT), room = /^room-/.test(SHOT);
  var ios = /ios/.test(SHOT);
  var viewer = SHOT === 'room-guest-waiting' ? OPP : ME;
  // ---- browser setup ----
  if (ios) {
    var UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
    try { Object.defineProperty(Navigator.prototype, 'userAgent', { get: function () { return UA; }, configurable: true }); } catch (e) {}
    try { Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: function () { return 5; }, configurable: true }); } catch (e) {}
    try { Object.defineProperty(Navigator.prototype, 'platform', { get: function () { return 'iPhone'; }, configurable: true }); } catch (e) {}
  }
  var perm = 'default';
  if (window.Notification) {
    try { Object.defineProperty(Notification, 'permission', { get: function () { return perm; }, configurable: true }); } catch (e) {}
    Notification.requestPermission = function () { perm = SHOT === 'alerts-blocked' ? 'denied' : 'default'; LOG.push('Notification.requestPermission -> ' + perm); return Promise.resolve(perm); };
  }
  try {
    localStorage.clear();
    localStorage.setItem('wbw_sb_session_v1', JSON.stringify({ access_token: 'shots-token', refresh_token: 'shots-refresh', expires_at: Math.floor(now / 1000) + 864000, user: { id: viewer, email: 'shots@example.invalid', user_metadata: {} } }));
    if (SHOT === 'alerts-ios-dismissed' || (alerts && !ios)) localStorage.setItem('wbw_install_later_v1', String(now + 10 * 864e5));
    (P.get('ls') || '').split(',').filter(Boolean).forEach(function (kv) { var i = kv.indexOf(':'); localStorage.setItem(kv.slice(0, i), kv.slice(i + 1)); });
  } catch (e) {}
  // ---- data ----
  var names = {}; names[ME] = 'Commander'; names[OPP] = 'Rook'; names[OPP2] = 'Bishop';
  var colors = ['#c0392b', '#2e86c1', '#27ae60'];
  var status = alerts ? 'active' : SHOT === 'room-host-lobby' ? 'lobby' : 'waiting';
  var hostId = ME;
  var settings = { fog: 'medium', pot: false };
  function seatsFor(gid) {
    var s = [
      { game_id: gid, seat_index: 0, profile_id: ME, engine_player_id: 'p0', general_id: null, display_name: 'Commander', color: colors[0], is_bot: false, bot_level: null, team: null, control: 'human', consecutive_expiries: 0 },
      { game_id: gid, seat_index: 1, profile_id: OPP, engine_player_id: 'p1', general_id: null, display_name: 'Rook', color: colors[1], is_bot: false, bot_level: null, team: null, control: 'human', consecutive_expiries: 0 }
    ];
    if (room) s.push({ game_id: gid, seat_index: 2, profile_id: null, engine_player_id: 'p2', general_id: null, display_name: null, color: colors[2], is_bot: false, bot_level: null, team: null, control: 'human', consecutive_expiries: 0 });
    return s;
  }
  var game = { id: GID, name: room ? 'Friday Night War' : 'Shots Test War', status: status, result_kind: null, map_id: 'crusade', map_version: 4, settings: settings, current_seat: status === 'active' ? 1 : null, turn_number: status === 'active' ? 3 : 0, version: 7, host_id: hostId, turn_hours: 24, created_at: iso(now - 36e5), winner_player_id: null, turn_deadline: status === 'active' ? iso(now + 20 * 36e5) : null, visibility: 'private', tournament_id: null, finished_at: null };
  var hasWar = SHOT !== 'alerts-nowar';
  function myRows() {
    var g = JSON.parse(JSON.stringify(game));
    if (!hasWar) { g.id = 'cccccccc-0000-4000-8000-0000000000f9'; g.name = 'Old Finished War'; g.status = 'finished'; g.result_kind = 'solo'; g.current_seat = null; g.turn_deadline = null; g.created_at = iso(now - 30 * 864e5); g.finished_at = iso(now - 29 * 864e5); } g.seats = seatsFor(GID).map(function (x) { return { seat_index: x.seat_index, profile_id: x.profile_id, is_bot: x.is_bot, general_id: x.general_id, color: x.color, game_id: x.game_id }; });
    var mine = seatsFor(GID).filter(function (x) { return x.profile_id === viewer; })[0];
    var r = JSON.parse(JSON.stringify(mine)); r.game_id = g.id; r.games = g; return [r];
  }
  function profiles() { return [ME, OPP, OPP2].map(function (id) { return { id: id, display_name: names[id], username: names[id], rating: 1200, avatar_url: null, gold: 500, xp: 0, games_played: 5, wins: 2, losses: 3 }; }); }

  var CL = 'eeeeeeee-0000-4000-8000-0000000000c1', CHAT = 'eeeeeeee-0000-4000-8000-0000000000d1', GRP = 'eeeeeeee-0000-4000-8000-0000000000d2', IC = 'eeeeeeee-0000-4000-8000-0000000000c2';
  var S4 = 'ffffffff-0000-4000-8000-000000000004', S5 = 'ffffffff-0000-4000-8000-000000000005', S6 = 'ffffffff-0000-4000-8000-000000000006';
  var inClan = SHOT === 'clan-lead' || SHOT === 'clan-member';
  function dmInbox() {
    var t = [{ id: OPP, name: 'Rook', last: { body: 'Rematch tonight?', mine: false, at: iso(now - 20 * 6e4) }, unread: 1 },
             { id: OPP2, name: 'Bishop', last: { body: 'Good game.', mine: true, at: iso(now - 5 * 36e5) }, unread: 0 }];
    var g = [{ id: GRP, name: 'Friday crew', size: 4, owner: true, last: { body: 'Same time next week', mine: false, sys: false, who: 'Rook', at: iso(now - 3 * 36e5) }, unread: 0 }];
    if (inClan) g.unshift({ id: CHAT, name: '[IW] Iron Wolves', size: 4, owner: false, last: { body: 'Bishop joined.', mine: false, sys: true, who: 'Bishop', at: iso(now - 40 * 6e4) }, unread: 0 });
    return { threads: t, groups: g };
  }
  function clanState() {
    if (!inClan) return { clan: null, invites: [{ clan: IC, name: 'Night Owls', tag: 'OWL', from: 'Rook', size: 6 }], max: 20 };
    var lead = SHOT === 'clan-lead';
    var r = { clan: { id: CL, name: 'Iron Wolves', tag: 'IW', chat: CHAT, leader: lead, wins: 41,
      members: [{ id: lead ? ME : OPP, name: lead ? 'Commander' : 'Rook', leader: true, me: lead, wins: 18, losses: 9 },
                { id: lead ? OPP : ME, name: lead ? 'Rook' : 'Commander', leader: false, me: !lead, wins: 12, losses: 11 },
                { id: OPP2, name: 'Bishop', leader: false, me: false, wins: 7, losses: 4 },
                { id: S4, name: 'Valkyrie', leader: false, me: false, wins: 4, losses: 6 }],
      invited: [{ id: S5, name: 'Harrier' }] }, invites: [], max: 20 };
    if (lead) r.soldiers = [{ id: S5, name: 'Harrier', tag: null, invited: true }, { id: S6, name: 'Marshal', tag: null, invited: false }, { id: 'ffffffff-0000-4000-8000-000000000007', name: 'Corsair', tag: 'OWL', invited: false }];
    return r;
  }
  // ---- stand-in server ----
  function J(body, st) { return new Response(body == null ? '' : JSON.stringify(body), { status: st || 200, headers: { 'Content-Type': 'application/json' } }); }
  function route(url, init) {
    var u = new URL(url), path = u.pathname + u.search, m = (init && init.method) || 'GET';
    var body = null; try { body = init && init.body ? JSON.parse(init.body) : null; } catch (e) {}
    LOG.push(m + ' ' + decodeURIComponent(path).slice(0, 110));
    if (u.pathname.indexOf('/auth/v1/') === 0) {
      if (/\/auth\/v1\/user/.test(u.pathname)) return J({ id: viewer, email: 'shots@example.invalid', user_metadata: {} });
      return J({ access_token: 'shots-token', refresh_token: 'shots-refresh', expires_in: 864000, user: { id: viewer, email: 'shots@example.invalid' } });
    }
    var rp = u.pathname.match(/^\/rest\/v1\/rpc\/(.+)$/);
    if (rp) {
      var fn = rp[1];
      if (fn === 'cancel_lobby') {
        if (body && body.p_game_id === '00000000-0000-0000-0000-000000000000') return J({ code: 'WBW10', message: 'game_not_found' }, 400);
        return J(null, 200);
      }
      if (fn === 'register_push_subscription') return J(null, 200);
      if (fn === 'dm_inbox') return J(dmInbox());
      if (fn === 'clan_state') return J(clanState());
      if (fn === 'clan_tags') { var o = {}; if (body && body.p_ids && body.p_ids[0] === OPP) o[OPP] = { tag: 'IW', name: 'Iron Wolves' }; return J(o); }
      if (fn === 'get_public_profile') return J({ id: body && body.p_id, display_name: 'Rook', username: 'rook', default_general: 'Glute Nunray', online: { games: 23, wins: 12, losses: 11 } });
      if (/^(my_finished_wars|my_local_replays|notice_pending|forum_unread|fs_list|war_end_unseen)$/.test(fn)) return J([]);
      return J({ code: 'PGRST202', message: 'shots stand-in: not served' }, 404);
    }
    var t = u.pathname.replace('/rest/v1/', ''), q = decodeURIComponent(u.search);
    if (m !== 'GET') return J(null, 201);
    if (t === 'seats' && q.indexOf('profile_id=eq.') >= 0) return J(myRows());
    if (t === 'seats' && q.indexOf('game_id=eq.' + GID) >= 0) return J(hasWar ? seatsFor(GID) : []);
    if (t === 'games' && q.indexOf(GID) >= 0) return J(hasWar ? [game] : []);
    if (t === 'profiles') return J(profiles());
    return J([]);
  }
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input && input.url;
    try {
      var u = new URL(url, location.href);
      if (u.origin === SBURL) return Promise.resolve(route(u.href, init || (typeof input === 'object' ? { method: input.method } : {})));
      if (u.origin !== location.origin) { LOG.push('blocked ' + u.host); return Promise.resolve(new Response('', { status: 204 })); }
    } catch (e) {}
    return realFetch(input, init);
  };
  var RealWS = window.WebSocket;
  window.WebSocket = function (url) { LOG.push('ws blocked'); var o = { readyState: 3, send: function () {}, close: function () {}, addEventListener: function () {}, removeEventListener: function () {} }; return o; };
  try { navigator.sendBeacon = function () { return true; }; } catch (e) {}
  // ---- label + debug ----
  function tag() {
    var d = document.createElement('div'); d.id = 'shots-tag';
    d.textContent = (P.get('label') || '') ;
    d.style.cssText = 'position:fixed;right:6px;bottom:6px;z-index:2147483001;font:700 12px system-ui;color:#f0c75e;background:rgba(0,0,0,.75);padding:3px 6px;border-radius:5px;pointer-events:none';
    if (d.textContent) document.body.appendChild(d);
    if (DBG) { var g = document.createElement('pre'); g.style.cssText = 'position:fixed;left:0;right:0;bottom:0;max-height:45vh;overflow:auto;z-index:2147483002;font:10px monospace;background:rgba(0,0,0,.85);color:#9f9;margin:0;padding:4px;white-space:pre-wrap'; document.body.appendChild(g); setInterval(function () { g.textContent = LOG.join('\n'); }, 800); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tag); else tag();

  var OPEN = P.get('open');
  if (OPEN) { var n2 = 0, iv2 = setInterval(function () { n2++; var ok = false;
    try {
      if (OPEN === 'dm' && window.WBW_DM100) { WBW_DM100.probe(); ok = WBW_DM100.open(); }
      if (OPEN === 'clan' && window.WBW_CLAN1 && window.WBW_SB) ok = WBW_CLAN1.open();
      if (OPEN === 'pf' && window.WBW_TC1 && window.WBW_SB) { WBW_TC1.profile(OPP, 'Rook'); ok = true; }
    } catch (e) { LOG.push('open err ' + e); }
    if (ok || n2 > 40) clearInterval(iv2); }, 700); }
  window.WBW_SHOTS = { log: LOG, gid: GID, openRoom: function () { var o = window.WBW_ONLINE; if (o && o.openRoom) o.openRoom(GID); } };
  if (room && P.get('open') !== '0') {
    var tries = 0, iv = setInterval(function () {
      tries++;
      var row = document.querySelector('[data-online-game="' + GID + '"]');
      if (row) { clearInterval(iv); row.click(); }
      else if (tries > 40) clearInterval(iv);
    }, 500);
  }
})();
