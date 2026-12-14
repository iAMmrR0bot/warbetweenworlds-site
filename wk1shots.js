/*! WK1SHOTS TEST-ONLY harness for phone screenshots of the weekly challenge. Lives only on test branches, never ships. ?s=home|signed|play|end|endranked|fail */
(function () {
  'use strict';
  var same = function (u) { try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; } };
  var _f = window.fetch; window.fetch = function (u) { var url = typeof u === 'string' ? u : (u && u.url); return same(url) ? _f.apply(this, arguments) : Promise.reject(new TypeError('wk1shots: offline')); };
  if (navigator.sendBeacon) navigator.sendBeacon = function () { return false; };
  window.WebSocket = function () { throw new Error('wk1shots: offline'); };
  try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); } catch (e) {}
  var Q = new URLSearchParams(location.search), SCREEN = Q.get('s') || 'home';
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function mock(state) {
    var U = { id: '00000000-0000-4000-8000-00000000test' };
    WBW_SB.session = function () { return { user: U, access_token: 'x' }; };
    WBW_SB.getUser = function () { return U; };
    WBW_SB.select = function (q) { if (/^challenge_runs/.test(q)) return Promise.resolve(state === 'done' ? [{ week: 'x', ended_at: '2026-12-14T15:00:00Z', won: true, turns: 2 }] : []); return Promise.resolve([]); };
    WBW_SB.rpc = function (name) {
      if (name === 'challenge_board') return Promise.resolve(state === 'done' ? { friends: [{ name: 'Ann', is_me: false, won: true, turns: 1 }, { name: 'Tom', is_me: true, won: true, turns: 2 }, { name: 'Bo', is_me: false, won: false, turns: 2 }], top: [{ name: 'Ann', is_me: false, turns: 1 }, { name: 'Rex', is_me: false, turns: 1 }, { name: 'Tom', is_me: true, turns: 2 }, { name: 'Lia', is_me: false, turns: 2 }], clears: 4 } : { friends: [], top: [{ name: 'Ann', is_me: false, turns: 1 }, { name: 'Rex', is_me: false, turns: 2 }], clears: 2 });
      if (name === 'challenge_start') return Promise.resolve({ first: true, ended: false, won: null, turns: null });
      if (name === 'challenge_finish') return Promise.resolve({ booked: true, won: true, turns: 1, gold: 282, xp: 50 });
      return Promise.reject({ code: 'nosb' });
    };
  }
  function clean() {
    document.documentElement.classList.remove('fd1-on'); var fi = document.getElementById('fd1-intro'); if (fi) fi.style.display = 'none';
    var ag = document.getElementById('auth-gate'); if (ag) ag.classList.add('hidden');
    document.querySelectorAll('.toast,#toast').forEach(function (o) { o.style.display = 'none'; });
  }
  window.addEventListener('load', function () {
    setTimeout(async function () {
      var tag = document.createElement('div');
      tag.setAttribute('style', 'position:fixed;left:50%;bottom:2px;transform:translateX(-50%);z-index:10000;font:10px system-ui;background:#000a;color:#fff;padding:1px 6px;border-radius:4px;pointer-events:none');
      try {
        try { localStorage.removeItem('wbw_weekly1_v1'); } catch (e) {}
        if (SCREEN === 'signed' || SCREEN === 'endranked') mock(SCREEN === 'signed' ? 'done' : 'new');
        clean(); showScreen('screen-home'); renderHome(); await wait(900); renderHome(); await wait(400); clean();
        if (SCREEN !== 'home' && SCREEN !== 'signed') {
          var b = document.getElementById('wk1-go'); if (!b) throw new Error('no challenge card');
          b.click(); await wait(2500); clean();
          document.querySelectorAll('.overlay:not(#wk1-end)').forEach(function (o) { o.classList.add('hidden'); });
          try { resetZoom(); } catch (e) {}
          if (SCREEN === 'end' || SCREEN === 'endranked') { S.winner = 'p1'; await wait(900); }
          if (SCREEN === 'fail') { S.players[0].alive = false; await wait(900); }
        }
        tag.textContent = 'TEST PAGE · ' + SCREEN;
        document.documentElement.setAttribute('data-wk1shots', 'ready');
      } catch (e) { tag.textContent = 'wk1shots error: ' + e.message; document.documentElement.setAttribute('data-wk1shots', 'error'); }
      document.body.appendChild(tag);
    }, 2500);
  });
})();
