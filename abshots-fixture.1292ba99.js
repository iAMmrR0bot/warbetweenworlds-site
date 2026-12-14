/*! WSHOTS: SCREENSHOTS ONLY, never shipped. Active only with ?abshots=1. Fake signed-in general + fake Arcade data
   incl. Words online games; no network to the game server. ?abgo=words opens the Words cabinet, ?abpick=1 opens
   the Fellow Soldier picker, ?abseek=words shows the waiting state, #arcade=<id> opens a game as an alert does.
   WSHOTS2 (chat + zoom): ?abchat=1 opens the chat, ?abzoom=1 presses ZOOM, ?abpinch=<x> pinches the board by x.
   WSHOTS4: ?abx=1 taps the Arcade's X 1.5 s after the chat opens.
   WSHOTS5: ?abfb=<game id> opens that game in the plain fallback overlay (the Arcade can't open over Home).
   WSHOTS3: a chess game online (#arcade=a0000000-0000-4000-8000-000000000001) with chat; ?abchat=1 works in any game. */
(function () {
  if (!/[?&]abshots=1(&|$)/.test(location.search)) return;
  var q = function (k) { return (new RegExp('[?&]' + k + '=([^&]*)').exec(location.search) || [])[1] || ''; };
  try { localStorage.removeItem('wbw_words_v1'); } catch (e) { }
  var ME = '00000000-0000-4000-8000-00000000000a';
  var P = function (id, name, u) { return { id: id, name: name, username: u }; };
  var me = P(ME, 'Gin Tommy', 'gintommy');
  var camel = P('00000000-0000-4000-8000-00000000000b', 'Camel Hand', 'camelhand');
  var iron = P('00000000-0000-4000-8000-00000000000c', 'Iron Duchess', 'ironduchess');
  var red = P('00000000-0000-4000-8000-00000000000d', 'Red Baron', 'redbaron');
  var H = 3600e3, now = Date.now();
  var iso = function (ms) { return new Date(ms).toISOString(); };
  var VIEWS = {"c0000000-0000-4000-8000-000000000001":{"id":"c0000000-0000-4000-8000-000000000001","kind":"words","my_seat":0,"status":"active","to_move":0,"move_no":6,"names":["Gin Tommy","Camel Hand"],"result":null,"turn_deadline":null,"pub":{"board":"............................C............AR.Y.....D...NE.A.....A....C.W.....M....KEPI....N.......TUQUES..................................................................","scores":[76,129],"bag_count":45,"rack_counts":[7,7],"last":{"seat":1,"cells":[50,63,76,89,102],"score":47,"words":["DAMNS","TUQUES"]}},"hand":{"rack":["F","R","N","L","T","T","I"]}},"c0000000-0000-4000-8000-000000000003":{"id":"c0000000-0000-4000-8000-000000000003","kind":"words","my_seat":1,"status":"active","to_move":1,"move_no":5,"names":["Red Baron","Gin Tommy"],"result":null,"turn_deadline":null,"pub":{"board":"..................................JAG...........GOAL.........L............E.......PENLITE.....LENO..S....................................................................","scores":[121,104],"bag_count":47,"rack_counts":[7,7],"last":{"seat":0,"cells":[49,50,51],"score":36,"words":["GOAL","GO"]}},"hand":{"rack":["I","O","E","A","C","X","I"]}},"c0000000-0000-4000-8000-000000000004":{"id":"c0000000-0000-4000-8000-000000000004","kind":"words","my_seat":0,"status":"active","to_move":1,"move_no":3,"names":["Gin Tommy","Iron Duchess"],"result":null,"turn_deadline":null,"pub":{"board":"...................LAIGHS...........E............A............D............I........PlEBE............R...................................................................","scores":[46,36],"bag_count":52,"rack_counts":[7,7],"last":{"seat":0,"cells":[19,20,21,22,24],"score":32,"words":["LAIGHS"]}},"hand":{"rack":["O","T","N","H","X","T","E"]}}};
  for (var k in VIEWS) VIEWS[k].turn_deadline = iso(now + 20 * H);
  var LIST = { games: [
    { id: 'a0000000-0000-4000-8000-000000000001', kind: 'chess', state: 'yours', opponent_name: camel.name, turn_deadline: iso(now + 19 * H), my_side: 'w' },
    { id: 'a0000000-0000-4000-8000-000000000011', kind: 'checkers', state: 'yours', opponent_name: iron.name, turn_deadline: iso(now + 22 * H), my_side: 'b' },
    { id: 'c0000000-0000-4000-8000-000000000001', kind: 'words', state: 'yours', opponent_name: camel.name, turn_deadline: iso(now + 20 * H), my_side: 'b' },
    { id: 'c0000000-0000-4000-8000-000000000002', kind: 'words', state: 'invited', opponent_name: iron.name, my_side: 'w' },
    { id: 'c0000000-0000-4000-8000-000000000003', kind: 'words', state: 'yours', opponent_name: red.name, turn_deadline: iso(now + 9 * H), my_side: 'w' },
    { id: 'c0000000-0000-4000-8000-000000000004', kind: 'words', state: 'theirs', opponent_name: iron.name, turn_deadline: iso(now + 15 * H), my_side: 'b' },
    { id: 'c0000000-0000-4000-8000-000000000005', kind: 'words', state: 'sent', opponent_name: red.name, my_side: 'b' },
    { id: 'c0000000-0000-4000-8000-000000000006', kind: 'words', state: 'over', opponent_name: camel.name, my_side: 'b', winner: 'b', reason: 'out' }
  ], seeking: q('abseek').split(',').filter(Boolean) };
  var FS = { soldiers: [camel, iron, red], incoming: [], outgoing: [], recent: [], invites: [] };
  var CHAT = { 'c0000000-0000-4000-8000-000000000001': [
    { id: 11, mine: false, body: 'Good luck, general!', at: iso(now - 50 * 60e3) },
    { id: 12, mine: true, body: 'You too. TUQUES was rough.', at: iso(now - 40 * 60e3) },
    { id: 14, mine: false, body: 'Ha. Wait till you see my next one.', at: iso(now - 3 * 60e3) },
    { id: 15, mine: false, body: 'Your move.', at: iso(now - 2 * 60e3) } ] };
  CHAT['a0000000-0000-4000-8000-000000000001'] = [
    { id: 31, mine: false, body: 'Knight to f3. Classic.', at: iso(now - 30 * 60e3) },
    { id: 32, mine: true, body: 'Wait till move 10.', at: iso(now - 20 * 60e3) },
    { id: 33, mine: false, body: 'Your move, general.', at: iso(now - 4 * 60e3) } ];
  var GAMES = { 'a0000000-0000-4000-8000-000000000001': { id: 'a0000000-0000-4000-8000-000000000001', kind: 'chess',
    white: { id: ME, name: me.name }, black: { id: camel.id, name: camel.name }, my_side: 'w', status: 'active',
    moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'], turn_deadline: iso(now + 19 * H), result: null, reason: null, winner: null, draw_offer_by: null } };
  var chatNext = 40;
  function answer(name, args) {
    if (name === 'arcade_chat_list') { var L = CHAT[args.p_game] || []; return { messages: L.filter(function (m) { return m.id > (args.p_after || 0); }), open: true }; }
    if (name === 'arcade_chat_send') { var m = { id: chatNext++, mine: true, body: String(args.p_body), at: iso(Date.now()) }; (CHAT[args.p_game] = CHAT[args.p_game] || []).push(m); return m; }
    if (name === 'arcade_list') return LIST;
    if (name === 'arcade_game') return GAMES[args.p_game] || null;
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
    var args = {}; try { args = JSON.parse(init && init.body || '{}'); } catch (e) { }
    if (/\/functions\/v1\/arcade-words/.test(url)) { var v = VIEWS[args.p_game]; return Promise.resolve(v ? j(v) : j({ message: 'ab_not_found' }, 404)); }
    var m = /\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(url);
    if (m) { var a = answer(m[1], args); return Promise.resolve(a ? j(a) : j({ code: 'PGRST202', message: 'shots: not stubbed' }, 404)); }
    if (/\/auth\/v1\/user/.test(url)) return Promise.resolve(j(sess.user));
    if (/\/rest\/v1\//.test(url)) return Promise.resolve(j([]));
    return Promise.resolve(j({ message: 'shots: offline' }, 503));
  };
  function patch() {
    var sb = window.WBW_SB; if (!sb) return false;
    sb.session = function () { return sess; };
    sb.refresh = function () { return Promise.resolve({ ok: true }); };
    sb.rpc = function (name, args) { var a = answer(name, args || {}); return a ? Promise.resolve(a) : Promise.reject(new Error('shots: not stubbed')); };
    return true;
  }
  if (!patch()) document.addEventListener('DOMContentLoaded', patch);
  var st = document.createElement('style');
  st.textContent = '#auth-gate,#fd1-intro{display:none!important}';
  (document.head || document.documentElement).appendChild(st);
  function waitClick(sel, then, n) {
    n = n || 0; var e = document.querySelector(sel);
    if (e && e.offsetParent !== null) { e.click(); if (then) setTimeout(then, 700); return; }
    if (n < 80) setTimeout(function () { waitClick(sel, then, n + 1); }, 150);
  }
  if (q('abchat') === '1') window.addEventListener('load', function () {
    var n = 0, t = setInterval(function () {
      var c = document.querySelector('[data-wac=chat]'), w = document.querySelector('.wgw-root .wgw-boardwrap, .wbab-board');
      if (c && c.offsetParent !== null && w && w.offsetParent !== null) { clearInterval(t); setTimeout(function () { c.click();
        if (q('abx') === '1') setTimeout(function () { var xs = [].filter.call(document.querySelectorAll('.ah-ov button[aria-label="Close"]'), function (e) { return e.offsetParent !== null; }); var x = xs[xs.length - 1]; if (!x) x = document.getElementById('drawer-close'); if (x) x.click(); document.title = 'abx: tapped'; }, 1500); }, 900); }
      else if (++n > 160) clearInterval(t);
    }, 150);
  });
  window.addEventListener('load', function () {
          var inGame = function (fn, n) { n = n || 0; var w = document.querySelector('.wgw-root .wgw-boardwrap'); if (w && w.offsetParent !== null) return setTimeout(fn, 900); if (n < 100) setTimeout(function () { inGame(fn, n + 1); }, 150); };
          if (q('abzoom') === '1') inGame(function () {
            var z = [].filter.call(document.querySelectorAll('.wgw-root .wgw-link'), function (x) { return x.textContent === 'ZOOM'; })[0]; if (z) z.click();
          });
          if (q('abpinch')) inGame(function () {
            var w = document.querySelector('.wgw-boardwrap'); if (!w || typeof Touch === 'undefined') { document.title = 'pinch: no Touch'; return; }
            var r = w.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, f = parseFloat(q('abpinch')) || 2;
            var T = function (id, x, y) { return new Touch({ identifier: id, target: w, clientX: x, clientY: y }); };
            var fire = function (type, d) { var ts = type === 'touchend' ? [] : [T(1, cx - d, cy), T(2, cx + d, cy)];
              w.dispatchEvent(new TouchEvent(type, { touches: ts, targetTouches: ts, changedTouches: ts.length ? ts : [T(1, cx, cy)], bubbles: true, cancelable: true })); };
            fire('touchstart', 40); var k = 0;
            var iv = setInterval(function () { k++; fire('touchmove', 40 + (40 * f - 40) * k / 10); if (k >= 10) { clearInterval(iv); setTimeout(function () { fire('touchend', 0); document.title = 'pinch: done'; }, 100); } }, 40);
          });
  });
  if (q('abfb')) window.addEventListener('load', function () {
    var n = 0, t = setInterval(function () {
      var A = window.WBW_ARCADE_ALERTS, pg = document.getElementById('page-arcade');
      if (A && pg) { clearInterval(t); pg.id = 'page-arcade-off'; A.open(decodeURIComponent(q('abfb'))); setTimeout(function () { pg.id = 'page-arcade'; }, 9000); }
      else if (++n > 160) clearInterval(t);
    }, 150);
  });
  if (q('abgo') === 'words') window.addEventListener('load', function () {
    setTimeout(function () {
      waitClick('#btn-arcade-head', function () {
        waitClick('#arcade-mount .wbwa-cab[data-wg-cab]', function () {
          var sc = q('abscroll'); if (sc) setTimeout(function () {
            var h = [].filter.call(document.querySelectorAll('.wgw-root h3'), function (x) { return x.textContent.indexOf(decodeURIComponent(sc)) >= 0; })[0];
            if (h) h.scrollIntoView({ block: 'start' });
          }, 1500);
          if (q('abpick') === '1') setTimeout(function () {
            var b = [].filter.call(document.querySelectorAll('.wgw-root button, .wgw-root [role=button]'), function (x) { return /FELLOW SOLDIER/.test(x.textContent); })[0];
            if (b) b.click();
          }, 900);
        });
      });
    }, 1200);
  });
})();
