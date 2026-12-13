/*! ABSHOTS: SCREENSHOTS ONLY, never shipped. Active only with ?abshots=1. Fake signed-in general + fake Arcade challenge data, no network to the game server. */
(function () {
  if (!/[?&]abshots=1(&|$)/.test(location.search)) return;
  var ME = '00000000-0000-4000-8000-00000000000a';
  var P = function (id, name, u) { return { id: id, name: name, username: u }; };
  var me = P(ME, 'Gin Tommy', 'gintommy');
  var camel = P('00000000-0000-4000-8000-00000000000b', 'Camel Hand', 'camelhand');
  var iron = P('00000000-0000-4000-8000-00000000000c', 'Iron Duchess', 'ironduchess');
  var red = P('00000000-0000-4000-8000-00000000000d', 'Red Baron', 'redbaron');
  var H = 3600e3, now = Date.now();
  var iso = function (ms) { return new Date(ms).toISOString(); };
  var LIST = { games: [
    { id: 'a0000000-0000-4000-8000-000000000001', kind: 'chess', state: 'yours', opponent_name: camel.name, turn_deadline: iso(now + 19 * H + 42 * 60e3), my_side: 'w' },
    { id: 'a0000000-0000-4000-8000-000000000002', kind: 'chess', state: 'invited', opponent_name: iron.name, my_side: 'b' },
    { id: 'a0000000-0000-4000-8000-000000000003', kind: 'chess', state: 'yours', opponent_name: red.name, turn_deadline: iso(now + 7 * H + 5 * 60e3), my_side: 'b' },
    { id: 'a0000000-0000-4000-8000-000000000011', kind: 'checkers', state: 'yours', opponent_name: iron.name, turn_deadline: iso(now + 22 * H + 10 * 60e3), my_side: 'b' },
    { id: 'a0000000-0000-4000-8000-000000000012', kind: 'checkers', state: 'sent', opponent_name: camel.name, my_side: 'b' },
    { id: 'a0000000-0000-4000-8000-000000000013', kind: 'checkers', state: 'over', opponent_name: red.name, my_side: 'w', winner: 'b', reason: 'nomoves' }
  ], seeking: ((/[?&]abseek=([a-z,]+)/.exec(location.search) || [])[1] || '').split(',').filter(Boolean) };
  var GAMES = {
    'a0000000-0000-4000-8000-000000000001': { id: 'a0000000-0000-4000-8000-000000000001', kind: 'chess', white: me, black: camel, my_side: 'w', status: 'active', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6'], turn_deadline: iso(now + 19 * H + 42 * 60e3), draw_offer_by: null },
    'a0000000-0000-4000-8000-000000000003': { id: 'a0000000-0000-4000-8000-000000000003', kind: 'chess', white: red, black: me, my_side: 'b', status: 'active', moves: ['d2d4', 'd7d5', 'c2c4'], turn_deadline: iso(now + 7 * H + 5 * 60e3), draw_offer_by: 'w' },
    'a0000000-0000-4000-8000-000000000011': { id: 'a0000000-0000-4000-8000-000000000011', kind: 'checkers', white: iron, black: me, my_side: 'b', status: 'active', moves: [], turn_deadline: iso(now + 22 * H + 10 * 60e3), draw_offer_by: null }
  };
  // ?abwars=1: two wars on your move and two waiting on others, so ONLINE GAMES shows on Home
  var WARS = [];
  if (/[?&]abwars=1(&|$)/.test(location.search)) [
    ['b0000000-0000-4000-8000-000000000001', 'Battle of the Rhine', 'classic', true, 5 * H],
    ['b0000000-0000-4000-8000-000000000002', 'Tom vs the Horde', 'europe', true, 15 * H],
    ['b0000000-0000-4000-8000-000000000003', 'Friday Night War', 'classic', false, 11 * H],
    ['b0000000-0000-4000-8000-000000000004', 'Camel Cup', 'asia', false, 20 * H]
  ].forEach(function (w, i) {
    var seats = [{ seat_index: 0, profile_id: ME, is_bot: false, general_id: null, color: '#c0392b', game_id: w[0] },
                 { seat_index: 1, profile_id: camel.id, is_bot: false, general_id: null, color: '#2e86c1', game_id: w[0] }];
    WARS.push({ seat_index: 0, engine_player_id: 'p0', general_id: null, color: '#c0392b', display_name: me.name, is_bot: false, game_id: w[0],
      games: { id: w[0], name: w[1], status: 'active', map_id: w[2], map_version: 1, current_seat: w[3] ? 0 : 1, turn_number: 10 + i, version: 20 + i,
        host_id: ME, created_at: iso(now - (i + 1) * 86400e3), finished_at: null, turn_deadline: iso(now + w[4]), seats: seats } });
  });
  var FS = { soldiers: [camel, iron, red], incoming: [], outgoing: [], recent: [], invites: [] };
  function answer(name, args) {
    if (name === 'arcade_list') return LIST;
    if (name === 'arcade_game') return GAMES[args && args.p_game] || GAMES['a0000000-0000-4000-8000-000000000001'];
    if (name === 'fs_list') return FS;
    if (name === 'arcade_challenge' || name === 'arcade_respond') return { ok: true };
    if (name === 'arcade_seek') { if (LIST.seeking.indexOf(args.p_kind) < 0) LIST.seeking.push(args.p_kind); return { matched: false, seeking: true, kind: args.p_kind }; }
    if (name === 'arcade_seek_cancel') { LIST.seeking = LIST.seeking.filter(function (k) { return k !== args.p_kind; }); return { ok: true }; }
    return null;
  }
  var sess = { access_token: 'abshots', refresh_token: 'abshots', expires_at: 4e9, user: { id: ME, email: 'abshots@example.invalid' } };
  var j = function (o, s) { return new Response(JSON.stringify(o), { status: s || 200, headers: { 'Content-Type': 'application/json' } }); };
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = String(input && input.url || input);
    if (!/supabase\.co\//.test(url)) return realFetch(input, init);
    var m = /\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(url);
    if (m) { var args = {}; try { args = JSON.parse(init && init.body || '{}'); } catch (e) { } var a = answer(m[1], args); return Promise.resolve(a ? j(a) : j({ code: 'PGRST202', message: 'shots: not stubbed' }, 404)); }
    if (/\/auth\/v1\/user/.test(url)) return Promise.resolve(j(sess.user));
    if (/\/rest\/v1\/seats\?/.test(url) && /profile_id=eq\./.test(url)) return Promise.resolve(j(WARS));
    if (/\/rest\/v1\//.test(url)) return Promise.resolve(j([]));
    return Promise.resolve(j({ message: 'shots: offline' }, 503));
  };
  function patch() {
    var sb = window.WBW_SB; if (!sb) return false;
    sb.session = function () { return sess; };
    sb.refresh = function () { return Promise.resolve({ ok: true }); };
    var sel = sb.select;
    sb.select = function (path) {
      path = String(path || '');
      if (/^seats\?/.test(path) && /profile_id=eq\./.test(path)) return Promise.resolve(WARS);
      if (/^(seats|profiles|games|chat|messages)/.test(path)) return Promise.resolve([]);
      return sel ? sel.apply(sb, arguments) : Promise.resolve([]);
    };
    sb.rpc = function (name, args) { var a = answer(name, args || {}); return a ? Promise.resolve(a) : Promise.reject(new Error('shots: not stubbed')); };
    return true;
  }
  if (!patch()) document.addEventListener('DOMContentLoaded', patch);
  // the game's own ONLINE GAMES fetch can't be faked from here, so draw the same rows it draws (same classes and text)
  function fakeWars() {
    var l = document.getElementById('home-online'), sec = document.getElementById('home-online-sec');
    if (!WARS.length || !l || !sec) return;
    if (l.querySelector('[data-online-game^="b0000000"]')) return;
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    var html = WARS.map(function (r) {
      var g = r.games, mine = g.current_seat === 0, dl = Date.parse(g.turn_deadline), ms = dl - Date.now(), t = Math.floor(ms / 1e3);
      return '<button class="home-row hr1' + (mine ? ' mine' : '') + '" data-online-game="' + g.id + '" data-status="active">' +
        '<span class="hr-name">' + g.name + '</span><span class="hr-who' + (mine ? ' mine" style="color:#e74c3c' : '') + '">' + (mine ? 'YOUR TURN' : camel.name) + '</span>' +
        '<span class="hr-map">' + g.map_id.charAt(0).toUpperCase() + g.map_id.slice(1) + '</span>' +
        '<span class="hr-clock" data-deadline="' + dl + '">' + two(Math.floor(t / 3600)) + ':' + two(Math.floor(t / 60) % 60) + ':' + two(t % 60) + '</span></button>';
    }).join('');
    var keep = l.querySelector('#home-arcade-sec');
    l.innerHTML = html; if (keep) l.appendChild(keep);
    sec.classList.remove('hidden'); sec.classList.add('hs-rows');
  }
  if (WARS.length) setInterval(fakeWars, 500);
  var st = document.createElement('style');
  st.textContent = '#auth-gate,#fd1-intro{display:none!important}';
  (document.head || document.documentElement).appendChild(st);
})();
