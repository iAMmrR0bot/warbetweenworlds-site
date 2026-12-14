/*! C4HSHOTS: SCREENSHOTS ONLY, never shipped. Active only with ?abshots=1. Fake signed-in general + fake Arcade data,
   no network to the game server. ?abgo=connect4|hangman opens that cabinet; ?abresume=1 resumes a saved bot game;
   ?abpick=1 opens the Fellow Soldier picker; ?abscroll=<text> scrolls the menu to that heading; ?abchat=1 opens chat;
   #arcade=<id> opens an online game as an alert does; ?abarc=1 only opens the Arcade (abend=1 scrolls to its last cabinet). */
(function () {
  if (!/[?&]abshots=1(&|$)/.test(location.search)) return;
  var q = function (k) { return decodeURIComponent((new RegExp('[?&]' + k + '=([^&]*)').exec(location.search) || [])[1] || ''); };
  var ME = '00000000-0000-4000-8000-00000000000a';
  var BOT = {"connect4":{"lvl":"KNIGHT","side":"b","seed":12345,"state":{"v":"connect4-1","cells":"........................w.....bbww..bwbbw.","turn":"b","moves":["4","3","4","4","5","6","3","5","2","6"]},"word":null,"result":null,"over":false,"at":0},"hangman":{"lvl":"KNIGHT","side":"w","seed":777,"state":{"v":"hangman-1","len":7,"mask":".O..ASS","guessed":"ESAROT","misses":4,"tries":["CANVASS"],"turn":"w","moves":["E:.......","S:.....SS","A:....A..","R:.......","O:.O.....","T:.......","=CANVASS:-"],"word":null,"last":{"mover":"b","hit":false,"kind":"solve","w":"CANVASS"}},"word":"COMPASS","result":null,"over":false,"at":0}};
  try { localStorage.removeItem('wbw_words_v1'); var all = {}; if (q('abresume') === '1') { all[ME] = BOT; all.local = BOT; } localStorage.setItem('wbw_arcade_duo_v1', JSON.stringify(all)); } catch (e) { }
  var P = function (id, name, u) { return { id: id, name: name, username: u }; };
  var me = P(ME, 'Gin Tommy', 'gintommy');
  var camel = P('00000000-0000-4000-8000-00000000000b', 'Camel Hand', 'camelhand');
  var iron = P('00000000-0000-4000-8000-00000000000c', 'Iron Duchess', 'ironduchess');
  var red = P('00000000-0000-4000-8000-00000000000d', 'Red Baron', 'redbaron');
  var H = 3600e3, now = Date.now();
  var iso = function (ms) { return new Date(ms).toISOString(); };
  var C4 = 'd0000000-0000-4000-8000-000000000001', HM = 'd0000000-0000-4000-8000-000000000011';
  var LIST = { games: [
    { id: 'a0000000-0000-4000-8000-000000000001', kind: 'chess', state: 'yours', opponent_name: camel.name, turn_deadline: iso(now + 19 * H), my_side: 'w' },
    { id: C4, kind: 'connect4', state: 'yours', opponent_name: camel.name, turn_deadline: iso(now + 21 * H), my_side: 'b' },
    { id: 'd0000000-0000-4000-8000-000000000002', kind: 'connect4', state: 'invited', opponent_name: iron.name, my_side: 'w' },
    { id: 'd0000000-0000-4000-8000-000000000003', kind: 'connect4', state: 'theirs', opponent_name: red.name, turn_deadline: iso(now + 12 * H), my_side: 'w' },
    { id: HM, kind: 'hangman', state: 'yours', opponent_name: red.name, turn_deadline: iso(now + 17 * H), my_side: 'b' },
    { id: 'd0000000-0000-4000-8000-000000000012', kind: 'hangman', state: 'over', opponent_name: iron.name, my_side: 'w', winner: 'w', reason: 'solved' }
  ], seeking: q('abseek').split(',').filter(Boolean) };
  var FS = { soldiers: [camel, iron, red], incoming: [], outgoing: [], recent: [], invites: [] };
  var CHAT = {};
  CHAT[C4] = [
    { id: 31, mine: false, body: 'Center column, as always.', at: iso(now - 30 * 60e3) },
    { id: 32, mine: true, body: 'Watch the diagonal.', at: iso(now - 20 * 60e3) },
    { id: 33, mine: false, body: 'Your move, general.', at: iso(now - 4 * 60e3) } ];
  CHAT[HM] = [
    { id: 41, mine: false, body: 'Seven letters. Good luck.', at: iso(now - 25 * 60e3) },
    { id: 42, mine: true, body: 'I have a guess already.', at: iso(now - 3 * 60e3) } ];
  var GAMES = {};
  GAMES[C4] = { id: C4, kind: 'connect4', white: { id: camel.id, name: camel.name }, black: { id: ME, name: me.name }, my_side: 'b', status: 'active',
    moves: ['4', '4', '3', '5', '5', '3', '2', '6'], turn_deadline: iso(now + 21 * H), result: null, reason: null, winner: null, draw_offer_by: null };
  GAMES[HM] = { id: HM, kind: 'hangman', white: { id: red.id, name: red.name }, black: { id: ME, name: me.name }, my_side: 'b', status: 'active',
    moves: ['E:....E..', 'S:.......', 'A:.A.....', 'T:...T...', 'O:.......', 'I:.......'], turn_deadline: iso(now + 17 * H), result: null, reason: null, winner: null, draw_offer_by: null };
  var chatNext = 50;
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
    if (/\/functions\/v1\/arcade-move/.test(url)) { if (args.p_view) return Promise.resolve(j({ len: 7 })); return Promise.resolve(j({ message: 'ab_stale' }, 400)); }
    var m = /\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(url);
    if (m) { var a = answer(m[1], args); return Promise.resolve(a ? j(a) : j({ code: 'PGRST202', message: 'shots: not stubbed' }, 404)); }
    if (/\/auth\/v1\/user/.test(url)) return Promise.resolve(j(sess.user));
    if (/\/rest\/v1\//.test(url)) return Promise.resolve(j([]));
    return Promise.resolve(j({ message: 'shots: offline' }, 503));
  };
  function patch() {
    var sb = window.WBW_SB; if (!sb) return false;
    sb.session = function () { return sess; };
    sb.getUser = function () { return sess.user; };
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
  function btnText(re) { return [].filter.call(document.querySelectorAll('.wbdu-root button'), function (x) { return re.test(x.textContent) && x.offsetParent !== null; })[0]; }
  if (q('abchat') === '1') window.addEventListener('load', function () {
    var n = 0, t = setInterval(function () {
      var c = document.querySelector('[data-wac=chat]'), w = document.querySelector('.wbdu-root .wbdu-stage');
      if (c && c.offsetParent !== null && w && w.offsetParent !== null) { clearInterval(t); setTimeout(function () { c.click(); }, 1200); }
      else if (++n > 160) clearInterval(t);
    }, 150);
  });
  var go = q('abgo');
  if (go || q('abarc') === '1') window.addEventListener('load', function () {
    setTimeout(function () {
      waitClick('#btn-arcade-head', function () {
        if (q('abend') === '1') setTimeout(function () { var c = document.querySelectorAll('#arcade-mount .wbwa-cab'); if (c.length) c[c.length - 1].scrollIntoView({ block: 'end' }); }, 900);
        if (!go) return;
        if (q('abresume') === '1') try {   // the page keys saves by its account id: save under whatever it is now
          var k = (typeof ACCOUNT_ID !== 'undefined' && ACCOUNT_ID) ? String(ACCOUNT_ID) : ME, all2 = {}; all2[k] = BOT; all2[ME] = BOT; all2.local = BOT;
          localStorage.setItem('wbw_arcade_duo_v1', JSON.stringify(all2));
        } catch (e) { }
        waitClick('#arcade-mount .wbwa-cab[data-ab="' + go + '"]', function () {
          var tries = 0, t = setInterval(function () {
            if (!document.querySelector('.wbdu-root .wbdu-scroll') && ++tries < 60) return; clearInterval(t);
            var sc = q('abscroll'); if (sc) setTimeout(function () {
              var h = [].filter.call(document.querySelectorAll('.wbdu-root .wbdu-k'), function (x) { return x.textContent.indexOf(sc) >= 0; })[0];
              if (h) h.scrollIntoView({ block: 'start' });
            }, 600);
            if (q('abresume') === '1') setTimeout(function () { var b = btnText(/^RESUME$/); if (b) b.click(); }, 600);
            if (q('abpick') === '1') setTimeout(function () { var b = btnText(/FELLOW SOLDIER|CHALLENGE/); if (b) b.click(); }, 900);
          }, 150);
        });
      });
    }, 1200);
  });
})();
