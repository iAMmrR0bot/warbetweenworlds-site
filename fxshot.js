/* SHOTS ONLY. Never merge. Before/after frame capture for the ARCADEFX1 board-game motion. */
(function () {
  'use strict';
  var P = new URLSearchParams(location.search), fx = P.get('fx'); if (!fx) return;
  var SC = {"chess-move":{"g":"chess","side":"w","state":{"v":"chess-1","fen":"rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2","hist":["rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -"],"moves":["e2e4","e7e5"],"sans":["e4","e5"]},"clicks":["g1","f3"]},"chess-cap":{"g":"chess","side":"w","state":{"v":"chess-1","fen":"rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2","hist":["rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -"],"moves":["e2e4","d7d5"],"sans":["e4","d5"]},"clicks":["e4","d5"]},"chess-check":{"g":"chess","side":"w","state":{"v":"chess-1","fen":"rnbqkbnr/ppp2ppp/3p4/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3","hist":["rnbqkbnr/ppp2ppp/3p4/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq -"],"moves":["e2e4","e7e5","g1f3","d7d6"],"sans":["e4","e5","Nf3","d6"]},"clicks":["f1","b5"]},"chess-mate":{"g":"chess","side":"w","state":{"v":"chess-1","fen":"r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4","hist":["rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -","rnbqkbnr/pppp1ppp/8/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR b KQkq -","r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq -","r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq -","r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq -"],"moves":["e2e4","e7e5","f1c4","b8c6","d1h5","g8f6"],"sans":["e4","e5","Bc4","Nc6","Qh5","Nf6"]},"clicks":["h5","f7"]},"checkers-jump":{"g":"checkers","side":"b","state":{"v":"checkers-us-1","board":"bb.bbbbbwbbb.b.bw.....wwwwwwwwww","turn":"b","quiet":0,"hist":["bb.bbbbbwbbb.b.bw.....wwwwwwwwwwb"],"moves":["12-16","21-17","8-12","17-13","3-8","22-17","9-14","13-9"]},"clicks":["square 6","square 13","square 22"]},"checkers-crown":{"g":"checkers","side":"b","state":{"v":"checkers-us-1","board":".bbb.bb...bbb.bb...w.w.wwwbww.w.","turn":"b","quiet":0,"hist":[".bbb.bb...bbb.bb...w.w.wwwbww.w.b"],"moves":["12-16","24-20","9-13","27-24","5-9","21-17","10-15","17-14","9x18x27","32x23","1-5","23-18","5-9","26-23","8-12","18-14","9x18x27","30-26"]},"clicks":["square 27","square 32"]},"c4-drop":{"g":"connect4","side":"b","state":{"v":"connect4-1","cells":"...............................w.....bbw..","turn":"b","moves":["4","4","3","5"]},"clicks":["Column 4"]},"c4-win":{"g":"connect4","side":"b","state":{"v":"connect4-1","cells":"............................w....w.bbb.wbw","turn":"b","moves":["3","5","6","6","2","7","1","1"]},"clicks":["Column 4"]},"hm-hit":{"g":"hangman","side":"b","state":{"v":"hangman-1","len":7,"mask":".....ER","guessed":"ETAR","misses":2,"tries":[],"turn":"b","moves":["E:.....E.","T:.......","A:.......","R:......R"],"word":null,"last":{"mover":"w","hit":true,"kind":"letter","c":"R"}},"word":"SOLDIER","clicks":["S"]},"hm-miss":{"g":"hangman","side":"b","state":{"v":"hangman-1","len":7,"mask":".....ER","guessed":"ETAR","misses":2,"tries":[],"turn":"b","moves":["E:.....E.","T:.......","A:.......","R:......R"],"word":null,"last":{"mover":"w","hit":true,"kind":"letter","c":"R"}},"word":"SOLDIER","clicks":["Q"]},"words-theirs":{"g":"words","views":[{"id":"fx-words-1","my_seat":0,"status":"active","names":["You","Patton"],"hand":{"rack":["A","E","N","S","T","R","L"]},"to_move":1,"move_no":2,"pub":{"board":"...................................................................................FORT..................................................................................","scores":[14,10],"bag_count":80,"rack_counts":[7,7],"last":{"seat":0,"cells":[83,84,85,86],"score":14,"words":["FORT"]}}},{"id":"fx-words-1","my_seat":0,"status":"active","names":["You","Patton"],"hand":{"rack":["A","E","N","S","T","R","L"]},"to_move":0,"move_no":3,"pub":{"board":"...................................................................................FORT............R............E............N............C............H.................","scores":[14,22],"bag_count":75,"rack_counts":[7,7],"last":{"seat":1,"cells":[99,112,125,138,151],"score":12,"words":["TRENCH"]}}}]},"words-bingo":{"g":"words","views":[{"id":"fx-words-1","my_seat":0,"status":"active","names":["You","Patton"],"hand":{"rack":["A","E","N","S","T","R","L"]},"to_move":0,"move_no":1,"pub":{"board":"...................................................................................FORT..................................................................................","scores":[14,10],"bag_count":80,"rack_counts":[7,7],"last":{"seat":1,"cells":[],"score":0,"pass":true}}},{"id":"fx-words-1","my_seat":0,"status":"active","names":["You","Patton"],"hand":{"rack":["A","E","N","S","T","R","L"]},"to_move":1,"move_no":2,"pub":{"board":".......................................................................S...........FORT..........L............D............I............E............R............S......","scores":[88,10],"bag_count":73,"rack_counts":[7,7],"last":{"seat":0,"cells":[71,97,110,123,136,149,162],"score":74,"words":["SOLDIERS"]}}}]}};
  var sc = SC[fx]; if (!sc) return;
  var v = P.get('v') || 'after', t = +P.get('t') || 0, rm = P.get('rm') === '1';
  var OLD = { boards: 'arcade-boards.48111928.js', words: 'words-ui.c51697d8.js', duo: 'arcade-duo.29744817.js' };
  var rT = window.setTimeout.bind(window), rRAF = window.requestAnimationFrame.bind(window), rSI = window.setInterval.bind(window);
  var frozen = false;
  window.setTimeout = function (f, ms) { var a = [].slice.call(arguments, 2); return rT(function () { if (!frozen && typeof f === 'function') f.apply(null, a); }, ms); };
  window.setInterval = function (f, ms) { return rSI(function () { if (!frozen && typeof f === 'function') f(); }, ms); };
  window.requestAnimationFrame = function (f) { return rRAF(function (ts) { if (!frozen) f(ts); }); };
  if (rm) { var mm = window.matchMedia.bind(window); window.matchMedia = function (q) { if (/prefers-reduced-motion/.test(q)) return { matches: /reduce/.test(q), media: q, addListener: function () {}, removeListener: function () {}, addEventListener: function () {}, removeEventListener: function () {} }; return mm(q); }; }
  if (sc.g !== 'words') window.Worker = function () { return { postMessage: function () {}, terminate: function () {}, addEventListener: function () {} }; };
  function wait(ms) { return new Promise(function (r) { rT(r, ms); }); }
  function until(fn, ms) { var t0 = Date.now(); return new Promise(function (res, rej) { (function k() { var x = fn(); if (x) return res(x); if (Date.now() - t0 > (ms || 15000)) return rej(new Error('timeout')); rT(k, 50); })(); }); }
  function load(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  var T0 = null;
  function mark() { T0 = document.timeline.currentTime; }
  function freeze() {
    var want = T0 != null ? T0 + t : null;
    document.getAnimations().forEach(function (a) {
      try { var st = a.startTime; a.pause(); if (want != null && st != null) a.currentTime = Math.max(0, want - st); } catch (e) {}
    });
    frozen = true; document.documentElement.setAttribute('data-fx-frozen', '1');
    try { if (parent !== window) parent.postMessage({ fxdone: location.search }, '*'); } catch (e) {}
  }
  function label(L) {
    var all = document.querySelectorAll('#arcade-mount [aria-label]');
    for (var i = 0; i < all.length; i++) { var a = all[i].getAttribute('aria-label'); if (a === L || a.indexOf(L + ',') === 0) return all[i]; }
    return null;
  }
  function uids() { var u = ['local']; try { if (typeof ACCOUNT_ID !== 'undefined' && ACCOUNT_ID) u.push(String(ACCOUNT_ID)); } catch (e) {} try { var x = window.WBW_SB && WBW_SB.getUser && WBW_SB.getUser(); if (x && x.id) u.push(String(x.id)); } catch (e) {} return u; }
  var TAG = null; function dbg(m) { if (TAG) TAG.setAttribute('data-dbg', m); if (P.get('dbg')) TAG.textContent += ' | ' + m; }
  function seed(key, kind, rec) { var o = {}; uids().forEach(function (u) { o[u] = {}; o[u][kind] = rec; }); localStorage.setItem(key, JSON.stringify(o)); }
  function stage() {
    try { document.querySelectorAll('dialog[open]').forEach(function (d) { d.close(); }); } catch (e) {}
    try { document.querySelectorAll('[inert]').forEach(function (d) { d.removeAttribute('inert'); }); } catch (e) {}
    var ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#0a0d1d;display:flex;flex-direction:column;padding:6px;box-sizing:border-box';
    var old = document.getElementById('arcade-mount'); if (old) old.id = 'arcade-mount-orig'; var m = document.createElement('div'); m.id = 'arcade-mount';
    m.style.cssText = 'flex:1 1 auto;min-height:0;display:flex;flex-direction:column';
    ov.appendChild(m); document.body.appendChild(ov);
    var tag = document.createElement('div'); tag.textContent = (v === 'before' ? 'BEFORE' : 'AFTER') + '  ' + t + ' ms';
    tag.style.cssText = 'position:fixed;left:8px;bottom:6px;z-index:2147483001;font:700 13px/1 system-ui;color:' + (v === 'before' ? '#9aa' : '#f0c75e') + ';background:rgba(0,0,0,.6);padding:4px 7px;border-radius:5px';
    document.body.appendChild(tag); TAG = tag;
    return m;
  }
  function go() {
    try { localStorage.setItem('wbw_arcade_fx', P.get('flair') === '0' ? '0' : '1'); } catch (e) {}
    var host = stage();
    if (sc.g === 'words') {
      var C = window.WBW_WORDS_CFG; if (v === 'before') C.ui = OLD.words;
      var views = sc.views, cur = views[0];
      window.WBW_WORDS_NET = { available: function () { return true; }, list: function () { return Promise.resolve({ games: [], seeking: false }); },
        view: function () { return Promise.resolve(cur); }, soldiers: function () { return Promise.resolve([]); }, chatList: function () { return Promise.resolve([]); },
        chatSend: function () { return Promise.resolve(null); }, move: function () { return new Promise(function () {}); }, seek: function () { return new Promise(function () {}); },
        seekCancel: function () { return Promise.resolve(); }, respond: function () { return Promise.resolve(cur); }, challenge: function () { return new Promise(function () {}); }, resign: function () { return Promise.resolve(cur); } };
      return load(C.core).then(function () { return load(C.ui); }).then(function () {
        var api = window.WBW_WORDS_UI.open(host, null, {});
        api.openOnline(views[0]);
        return wait(1500).then(function () { cur = views[1]; api.openOnline(views[1]); mark(); return wait(t).then(freeze); });
      });
    }
    var duo = sc.g === 'connect4' || sc.g === 'hangman';
    var rec = { lvl: 'KNIGHT', side: sc.side, seed: 1, state: sc.state, over: false };
    if (sc.word) rec.word = sc.word;
    var R = window.WBW_ARCADE_BOARDS, D = window.WBW_DUO_CFG, glob = { chess: 'WBW_CHESS', checkers: 'WBW_CHECKERS', connect4: 'WBW_CONNECT4', hangman: 'WBW_HANGMAN' }[sc.g];
    var ui = duo ? (v === 'before' ? OLD.duo : D.ui) : (v === 'before' ? OLD.boards : R.files.ui);
    if (duo) D.ui = ui; else R.files.ui = ui; R.pvp = false; if (D) D.pvp = false;
    seed(duo ? 'wbw_arcade_duo_v1' : 'wbw_arcade_boards_v1', sc.g, rec);
    var eng = duo ? D[sc.g] : R.files[sc.g];
    return (window[glob] ? Promise.resolve() : load(eng)).then(function () { return window[duo ? 'WBW_DUO_UI' : 'WBW_AB_UI'] ? 0 : load(ui); }).then(function () {
      dbg('ui ' + uids().join(',')); return Promise.resolve((duo ? window.WBW_DUO_UI : window.WBW_AB_UI).open(host, sc.g)).then(function () { dbg('opened ' + host.children.length + ' ' + host.offsetHeight + ' ' + (host.textContent || '').slice(0, 80));
      return until(function () { var bs = host.querySelectorAll('button'); for (var i = 0; i < bs.length; i++) if (bs[i].textContent === 'RESUME') return bs[i]; }); });
    }).then(function (b) {
      b.click();
      return until(function () { return label(sc.clicks[0]); });
    }).then(function () { return wait(900); }).then(function () {
      var k = 0;
      return new Promise(function (res) { (function next() { var e = label(sc.clicks[k]); if (e) e.click(); k++; if (k < sc.clicks.length) rT(next, 260); else { mark(); res(); } })(); });
    }).then(function () { return wait(t); }).then(freeze);
  }
  function start() { rT(function () { go().catch(function (e) { document.title = 'FXERR ' + e.message; dbg('ERR ' + e.message + ' ' + (e.stack || '').slice(0, 200)); console.error(e); }); }, 1200); }
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
