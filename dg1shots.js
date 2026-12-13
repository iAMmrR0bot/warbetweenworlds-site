/*! DG1SHOTS TEST-ONLY harness for DERANGED1 screenshots. Not part of the game: lives only on branch claude/deranged1-shots, never ships. */
(function () {
  'use strict';
  var same = function (u) { try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; } };
  var _f = window.fetch; window.fetch = function (u) { var url = typeof u === 'string' ? u : (u && u.url); return same(url) ? _f.apply(this, arguments) : Promise.reject(new TypeError('dg1shots: offline')); };
  var _o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { if (!same(u)) throw new Error('dg1shots: offline'); return _o.apply(this, arguments); };
  if (navigator.sendBeacon) navigator.sendBeacon = function () { return false; };
  window.WebSocket = function () { throw new Error('dg1shots: offline'); };
  try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); } catch (e) {}
  var AFTER = /dg1shots-after/.test(location.pathname);
  var SCREEN = new URLSearchParams(location.search).get('s') || 'award';
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  window.addEventListener('load', function () {
    setTimeout(async function () {
      var tag = document.createElement('div');
      tag.setAttribute('style', 'position:fixed;left:6px;bottom:6px;z-index:10000;font:11px system-ui;background:#000a;color:#fff;padding:2px 6px;border-radius:4px');
      try {
        document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
        var rec = await (await _f('dg1shots-rec.json')).json();
        rc96Open(function () { return rec; });
        for (var i = 0; i < 100 && (!RC96.model || document.getElementById('rc96-main').classList.contains('hidden')); i++) await wait(100);
        if (!RC96.model) throw new Error('recap did not load');
        await wait(300);
        document.querySelectorAll('.overlay,[role=dialog]').forEach(function (o) { if (o.id !== 'rc96-overlay' && !o.closest('#rc96-overlay')) o.style.display = 'none'; });
        if (SCREEN === 'award') {
          var h = [].slice.call(document.querySelectorAll('#rc96-overlay .rc96-h')).find(function (x) { return x.textContent === 'BEST ATTACK'; });
          h.scrollIntoView({ block: 'start' });
        }
        tag.textContent = (AFTER ? 'AFTER' : 'BEFORE') + ' · test page';
        document.documentElement.setAttribute('data-dg1shots', 'ready');
      } catch (e) { tag.textContent = 'dg1shots error: ' + e.message; document.documentElement.setAttribute('data-dg1shots', 'error'); }
      document.body.appendChild(tag);
    }, 2500);
  });
})();
