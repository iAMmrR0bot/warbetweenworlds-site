/*! WSHOTS: SCREENSHOTS ONLY, never shipped. Active only with ?abshots=1. Fake signed-in general + fake Arcade data
   incl. Words online games; no network to the game server. ?abgo=words opens the Words cabinet, ?abpick=1 opens
   the Fellow Soldier picker, ?abseek=words shows the waiting state, #arcade=<id> opens a game as an alert does. */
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
  function answer(name, args) {
    if (name === 'arcade_list') return LIST;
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
