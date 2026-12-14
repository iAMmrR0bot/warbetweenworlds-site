/* TEST ONLY. Never merge. ARCADETAP1 check: can I tap my piece while the bot's reply is still sliding in? */
(function () {
  'use strict';
  var P = new URLSearchParams(location.search); if (!P.get('taptest')) return;
  var ui = P.get('taptest') === 'old' ? 'arcade-boards.07c5582b.js' : null;
  var rT = window.setTimeout.bind(window);
  function wait(ms) { return new Promise(function (r) { rT(r, ms); }); }
  function until(fn, ms, step) { var t0 = Date.now(); return new Promise(function (res, rej) { (function k() { var x = fn(); if (x) return res(x); if (Date.now() - t0 > (ms || 20000)) return rej(new Error('timeout')); rT(k, step || 50); })(); }); }
  function load(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  var host;
  function label(L) { var all = host.querySelectorAll('[aria-label]'); for (var i = 0; i < all.length; i++) { var a = all[i].getAttribute('aria-label'); if (a === L || a.indexOf(L + ',') === 0 || a.indexOf(L + ' ') === 0) return all[i]; } return null; }
  function uids() { var u = ['local']; try { var x = window.WBW_SB && WBW_SB.getUser && WBW_SB.getUser(); if (x && x.id) u.push(String(x.id)); } catch (e) {} return u; }
  function out(m) { document.title = 'TAPTEST ' + (ui ? 'old' : 'new') + ' ' + m; var d = document.getElementById('tapres') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'tapres' })); d.style.cssText = 'position:fixed;left:8px;top:8px;z-index:2147483002;font:700 16px system-ui;color:#f0c75e;background:#000;padding:8px'; d.textContent = document.title; }
  function go() {
    try { document.querySelectorAll('dialog[open]').forEach(function (d) { d.close(); }); document.querySelectorAll('[inert]').forEach(function (d) { d.removeAttribute('inert'); }); } catch (e) {}
    var ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#0a0d1d;display:flex;flex-direction:column;padding:6px';
    host = document.createElement('div'); host.style.cssText = 'flex:1;display:flex;flex-direction:column;max-width:420px'; ov.appendChild(host); document.body.appendChild(ov);
    var st = { v: 'chess-1', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', hist: ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -'], moves: [], sans: [] };
    var o = {}; uids().forEach(function (u) { o[u] = { chess: { lvl: 'KNIGHT', side: 'w', seed: 1, state: st, over: false } }; }); localStorage.setItem('wbw_arcade_boards_v1', JSON.stringify(o));
    var R = window.WBW_ARCADE_BOARDS; if (ui) R.files.ui = ui; R.pvp = false;
    var log = [];
    return (window.WBW_CHESS ? Promise.resolve() : load(R.files.chess)).then(function () { return window.WBW_AB_UI ? 0 : load(R.files.ui); })
      .then(function () { return Promise.resolve(window.WBW_AB_UI.open(host, 'chess')); })
      .then(function () { return until(function () { var bs = host.querySelectorAll('button'); for (var i = 0; i < bs.length; i++) if (bs[i].textContent === 'RESUME') return bs[i]; }); })
      .then(function (b) { b.click(); return until(function () { return label('e2'); }); })
      .then(function () { return wait(800); })
      .then(function () { label('e2').click(); return wait(200); })
      .then(function () { label('e4').click(); return until(function () { return host.querySelector('.wbab-fly'); }, 3000, 5); })
      .then(function () { return until(function () { return !host.querySelector('.wbab-fly'); }, 5000, 5); })
      .then(function () { log.push('mine landed'); return until(function () { return host.querySelector('.wbab-fly'); }, 20000, 5); })
      .then(function () {
        log.push('bot sliding');
        label('d2').click();
        var sel = !!host.querySelector('.wbab-sel'), fly = !!host.querySelector('.wbab-fly');
        log.push('tap d2: selected=' + sel + ' slideStill=' + fly);
        if (!sel) return;
        label('d4').click();
        var fly2 = !!host.querySelector('.wbab-fly');
        return wait(4000).then(function () { log.push('moved d4 mid-slide=' + fly2 + ' movelist=' + (host.querySelector('.wbab-movelist') || {}).textContent); });
      })
      .then(function () { out(log.join(' | ')); }, function (e) { out('ERR ' + e.message + ' | ' + log.join(' | ')); });
  }
  function start() { rT(go, 1500); }
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
