/*! OATHSHOTS TEST-ONLY harness for OATHGOLD1 screenshots. Not part of the game: drop oathshots*.{html,js} before ship. */
(function () {
  'use strict';
  // Keep the page offline: no calls to live Supabase, Sentry or PostHog from this test page.
  var same = function (u) { try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; } };
  var _f = window.fetch; window.fetch = function (u) { var url = typeof u === 'string' ? u : (u && u.url); return same(url) ? _f.apply(this, arguments) : Promise.reject(new TypeError('oathshots: offline')); };
  var _o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { if (!same(u)) throw new Error('oathshots: offline'); return _o.apply(this, arguments); };
  if (navigator.sendBeacon) navigator.sendBeacon = function () { return false; };
  window.WebSocket = function () { throw new Error('oathshots: offline'); };
  try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); } catch (e) {}

  var AFTER = /oathshots-after/.test(location.pathname);
  var SCREEN = (new URLSearchParams(location.search).get('s') || 'spoils');
  var UID = '00000000-0000-4000-8000-0000000000a1';
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  function prep() {
    document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
    window.econSignedIn = function () { return true; };
    var sb = window.WBW_SB || (window.WBW_SB = {});
    sb.session = function () { return { user: { id: UID } }; };
    sb.getUser = function () { return { id: UID }; };
    // Server answer for a marked player: oath_status oathbreaker true -> oath_my_gold_mult 0.75.
    sb.rpc = function (name) { return Promise.resolve(name === 'oath_my_gold_mult' ? 0.75 : { data: [] }); };
  }

  var SHOTS = {
    // Same marked player, same war: daily war 94 -> 70 (cut 24); pot stake 50 pays 80 -> 72 (only the 30 above the stake is cut, by 8).
    spoils: async function () {
      document.getElementById('defeat-overlay').classList.remove('hidden');
      econRenderSpoils(AFTER ? { gold: 70, xp: 15, server: true, parts: { play: 63, finish: 31, oathbreaker: -24 } }
                             : { gold: 94, xp: 15, server: true, parts: { play: 63, finish: 31 } }, false);
      window.WBW_WAGER = { api: { spoils: function () { return Promise.resolve(Object.assign({ pot: { stake: 50, credit: 80 } }, AFTER ? { oathCut: 8 } : {})); } } };
      wagerAppendSpoils('test'); await wait(400);
    },
    rules: async function () {
      rbOpen('', ''); RB.tab = 'core'; rbRender();
      var el = [].slice.call(document.querySelectorAll('#rules-body p')).find(function (x) { return x.textContent.indexOf('OATHBREAKER') >= 0; });
      if (!el) throw new Error('rules paragraph not found');
      el.scrollIntoView({ block: 'center' }); el.style.outline = '2px solid #f0c75e'; el.style.outlineOffset = '3px';
    },
    // Arcade win popup: the reward line comes from the page's own WBW_ARCADE_REWARD.textFor, shown in a copy of the
    // Words end-of-game panel (same styles); a real arcade game can't be finished by script.
    // Server answers from the local Postgres test: unmarked 70 gold (level 10); marked 52 gold (level 7), cut 18.
    arcade: async function () {
      var r = AFTER ? { gold: 52, xp: 20, levelGold: 7, oathCut: 18, used: 1, booked: true, server: true }
                    : { gold: 70, xp: 20, levelGold: 10, used: 1, booked: true, server: true };
      var m = document.createElement('div');
      m.setAttribute('style', 'position:fixed;inset:0;background:rgba(10,13,29,.86);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:18px;text-align:center;z-index:9999');
      var mk = function (txt, st) { var p = document.createElement('p'); p.textContent = txt; p.setAttribute('style', st); m.appendChild(p); };
      mk('YOU WIN', 'font-family:var(--font-head,"Cinzel",serif);font-size:22px;letter-spacing:2px;color:var(--gold-hi,#f0c75e);margin:0');
      mk('Final score 312 to 287', 'font-size:15px;margin:0;max-width:300px;color:#e8e2c8');
      mk(window.WBW_ARCADE_REWARD.textFor(r), 'font-size:14px;margin:0;max-width:300px;color:var(--gold-hi,#f0c75e)');
      document.body.appendChild(m);
    },
    orders: async function () {
      try { showScreen('screen-home'); } catch (e) {}
      try { renderHome(); } catch (e) {}
      window.WBW_STICKY1.paint(); await wait(600); window.WBW_STICKY1.paint(); await wait(300);
      var c = document.getElementById('sk1-orders'); if (!c) throw new Error('War Orders card not found');
      c.scrollIntoView({ block: 'center' }); c.style.outline = '2px solid #f0c75e'; c.style.outlineOffset = '3px';
    }
  };

  window.addEventListener('load', function () {
    setTimeout(async function () {
      var tag = document.createElement('div');
      tag.setAttribute('style', 'position:fixed;left:6px;bottom:6px;z-index:10000;font:12px system-ui;background:#000a;color:#fff;padding:3px 6px;border-radius:4px');
      try { prep(); await SHOTS[SCREEN](); tag.textContent = (AFTER ? 'AFTER' : 'BEFORE') + ' · ' + SCREEN + ' · test page'; document.documentElement.setAttribute('data-oathshots', 'ready'); }
      catch (e) { tag.textContent = 'oathshots error: ' + e.message; document.documentElement.setAttribute('data-oathshots', 'error'); }
      document.body.appendChild(tag);
    }, 2000);
  });
})();
