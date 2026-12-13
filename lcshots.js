/*! LCSHOTS TEST-ONLY harness: starts an offline Lantern Coast game against bots for phone screenshots. Lives only on branch claude/lantern-coast-board, never ships. */
(function () {
  'use strict';
  var same = function (u) { try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; } };
  var _f = window.fetch; window.fetch = function (u) { var url = typeof u === 'string' ? u : (u && u.url); return same(url) ? _f.apply(this, arguments) : Promise.reject(new TypeError('lcshots: offline')); };
  var _o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { if (!same(u)) throw new Error('lcshots: offline'); return _o.apply(this, arguments); };
  if (navigator.sendBeacon) navigator.sendBeacon = function () { return false; };
  window.WebSocket = function () { throw new Error('lcshots: offline'); };
  try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); } catch (e) {}
  var Q = new URLSearchParams(location.search);
  var SCREEN = Q.get('s') || 'place', FOG = Q.get('f') || '', N = +(Q.get('n') || 4), TURNS = +(Q.get('t') || 0);
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  async function untilMyTurn() {
    for (var i = 0; i < 1200; i++) { try { if (S && S.players && !isBotId(curId(S)) && !BOT_RUNNING) return true; } catch (e) {} await wait(150); }
    return false;
  }
  function endMyTurn() {
    var me = curId(S), guard = 0;
    while (curId(S) === me && guard++ < 20) {
      var t = terrMap(S), mine = Object.keys(t).filter(function (id) { return t[id].owner === me; });
      var defs = {}; MAP.territories.forEach(function (d) { defs[d.id] = d; });
      var ok = mine.filter(function (id) { return !defs[id].noPlacement && !defs[id].placementDisabled; });
      if (S.toPlace > 0 && ok.length) { applyLocal({ type: 'place', player: me, terr: ok[0], n: S.toPlace }); continue; }
      applyLocal({ type: 'endTurn', player: me });
    }
  }
  function applyLocal(a) { try { if (typeof dispatchAction === 'function') return dispatchAction(a); } catch (e) {} try { return doAction(a); } catch (e) { throw e; } }
  window.addEventListener('load', function () {
    setTimeout(async function () {
      var tag = document.createElement('div');
      tag.setAttribute('style', 'position:fixed;left:50%;top:2px;transform:translateX(-50%);z-index:10000;font:10px system-ui;background:#000a;color:#fff;padding:1px 6px;border-radius:4px;pointer-events:none');
      try {
        document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
        MODE = 'quick'; HUMANS = 1; TOTAL = N;
        var ci = (typeof PROFILE !== 'undefined' && PROFILE && PROFILE.generalIdx) || 0;
        CLAIMS = [{ ci: ci, name: 'GinTommy' }];
        finalizeRoster(true); GAME_NAME = ''; GAME_ID++;
        var card = MAP_CARDS.find(function (c) { return c.id === 'lantern'; });
        await ensureMapForCard(card);
        var st = rbSettingsForCard(card); if (FOG) st = Object.assign({}, st, { fog: FOG });
        startGame(st, 'lantern');
        if (!(await untilMyTurn())) throw new Error('no human turn');
        for (var k = 0; k < TURNS; k++) { endMyTurn(); await wait(600); if (!(await untilMyTurn())) throw new Error('no human turn ' + k); }
        await wait(800);
        var ag = document.getElementById('auth-gate'); if (ag) ag.classList.add('hidden');
        var gs = document.getElementById('game-screen'); if (gs) gs.classList.remove('hidden');
        try { resetZoom(); } catch (e) {}
        document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
        var me = curId(S), t = terrMap(S);
        var mine = Object.keys(t).filter(function (id) { return t[id].owner === me; });
        if (SCREEN === 'place' && mine.length) { onTerrClick(mine[Math.floor(mine.length / 2)]); await wait(500); }
        if (SCREEN === 'table') { var tb = document.querySelector('#tab-row [data-drawer=players]'); if (tb) tb.click(); await wait(500); }
        document.documentElement.classList.remove('fd1-on'); var fi = document.getElementById('fd1-intro'); if (fi) fi.style.display = 'none';
        document.querySelectorAll('.toast,#toast').forEach(function (o) { o.style.display = 'none'; });
        tag.textContent = 'TEST PAGE · ' + SCREEN + (FOG ? ' · fog ' + FOG : '') + (TURNS ? ' · turn ' + (TURNS + 1) : '');
        document.documentElement.setAttribute('data-lcshots', 'ready');
      } catch (e) { tag.textContent = 'lcshots error: ' + e.message; document.documentElement.setAttribute('data-lcshots', 'error'); }
      document.body.appendChild(tag);
    }, 2500);
  });
})();
