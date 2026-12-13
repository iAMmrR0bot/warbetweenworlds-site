/*! EPSHOTS TEST-ONLY harness for the even name pill screenshots. Lives only on branch claude/even-pills-shots, never ships. */
(function () {
  'use strict';
  var same = function (u) { try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; } };
  var _f = window.fetch; window.fetch = function (u) { var url = typeof u === 'string' ? u : (u && u.url); return same(url) ? _f.apply(this, arguments) : Promise.reject(new TypeError('eps: offline')); };
  var _o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { if (!same(u)) throw new Error('eps: offline'); return _o.apply(this, arguments); };
  if (navigator.sendBeacon) navigator.sendBeacon = function () { return false; };
  window.WebSocket = function () { throw new Error('eps: offline'); };
  try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); } catch (e) {}
  var Q = new URLSearchParams(location.search);
  var LABEL = ((location.pathname.match(/eps-([a-z0-9]+)/) || [])[1] || 'page').toUpperCase();
  var SET = Q.get('n') || 'tom';
  var NAMES = {
    tom: ['GinTommy', 'mr.ick', 'ConX', 'spicemaster', 'LordLipstick', 'bobthefish', 'BIOSIS', 'KingHossGlute', 'camel', 'Gloop'],
    long: ['GinTommy', 'mr.ick', 'ConX', 'TheMightyKingHossGluteTheThird', 'LordLipstick', 'bobthefish', 'BIOSIS', 'KingHossGlute', 'camel', 'Gloop']
  }[SET] || [];
  var LV = [6, 2, 1, 1, 1, 4, 1, 1, 1, 1];
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  async function untilMyTurn() {
    for (var i = 0; i < 600; i++) { try { if (S && S.players && !isBotId(curId(S)) && !BOT_RUNNING) return true; } catch (e) {} await wait(150); }
    return false;
  }
  window.addEventListener('load', function () {
    window.showFrontDoorChoice = function () {}; window.enterApp = function () {};
    setTimeout(async function () {
      var tag = document.createElement('div');
      tag.setAttribute('style', 'position:fixed;left:50%;bottom:2px;transform:translateX(-50%);z-index:10000;font:10px system-ui;background:#000a;color:#fff;padding:1px 6px;border-radius:4px;pointer-events:none');
      try {
        document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
        MODE = 'quick'; HUMANS = 1; TOTAL = 10;
        CLAIMS = [{ ci: 0, name: 'GinTommy' }];
        finalizeRoster(true); GAME_NAME = ''; GAME_ID++;
        var card = MAP_CARDS.find(function (c) { return c.id === (Q.get('m') || 'civilwar'); });
        await ensureMapForCard(card);
        startGame(rbSettingsForCard(card), card.id);
        if (!(await untilMyTurn())) throw new Error('no human turn');
        await wait(800);
        var ag = document.getElementById('auth-gate'); if (ag) ag.classList.add('hidden');
        var gs = document.getElementById('game-screen'); if (gs) gs.classList.remove('hidden');
        document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
        // look like Tom's online war: his names, levels, one bot seat, a few online lights
        var botSeat = S.players[6] && S.players[6].id;
        S.players.forEach(function (p, i) { if (NAMES[i]) p.name = NAMES[i]; });
        window.isBotId = function (id) { return id === botSeat; };
        var lvOf = {}; S.players.forEach(function (p, i) { if (p.id !== botSeat) lvOf[p.id] = LV[i] || 1; });
        window.ptLvTag = function (pid) { return lvOf[pid] ? ' <span class="pt-lv">Lv ' + lvOf[pid] + '</span>' : ''; };
        var on = {}; [0, 1, 5].forEach(function (i) { if (S.players[i]) on[S.players[i].id] = 1; });
        window.ogPidOn = function (id) { return !!on[id]; };
        try { renderPlayerTable(); } catch (e) {}
        try { if (typeof closeDrawer === 'function') closeDrawer(); } catch (e) {}
        try { ptSetOpen(true, true); } catch (e) {}
        var pf = document.getElementById('pt-full'); if (pf) pf.scrollIntoView({ block: 'end' });
        await wait(700);
        try { renderPlayerTable(); } catch (e) {}
        await wait(500);
        document.querySelectorAll('.toast,#toast').forEach(function (o) { o.style.display = 'none'; });
        var f = document.getElementById('pt-full'), ps = f ? f.querySelectorAll('.pt-r:not(.pt-h) .pt-name') : [];
        var ws = [].map.call(ps, function (e) { return Math.round(e.getBoundingClientRect().width) + (e.scrollWidth > e.clientWidth + 1 ? '…' : ''); });
        tag.textContent = LABEL + ' · test page · ' + innerWidth + 'x' + innerHeight + ' · widths ' + ws.join(',');
        document.documentElement.setAttribute('data-eps', 'ready');
      } catch (e) { tag.textContent = 'eps error: ' + e.message; document.documentElement.setAttribute('data-eps', 'error'); }
      document.body.appendChild(tag);
    }, 2500);
  });
})();
