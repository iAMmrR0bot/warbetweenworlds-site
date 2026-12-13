/*! TBFSHOTS TEST-ONLY harness for the Home top bar fit check. Lives only on branch claude/topbar-fit-shots, never ships. */
(function () {
  'use strict';
  var same = function (u) { try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; } };
  var _f = window.fetch; window.fetch = function (u) { var url = typeof u === 'string' ? u : (u && u.url); return same(url) ? _f.apply(this, arguments) : Promise.reject(new TypeError('tbfshots: offline')); };
  var _o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { if (!same(u)) throw new Error('tbfshots: offline'); return _o.apply(this, arguments); };
  if (navigator.sendBeacon) navigator.sendBeacon = function () { return false; };
  window.WebSocket = function () { throw new Error('tbfshots: offline'); };
  try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); } catch (e) {}
  var Q = new URLSearchParams(location.search);
  var LABEL = ((location.pathname.match(/tbfshots-([a-z0-9]+)/) || [])[1] || 'page').toUpperCase();
  var SCREEN = Q.get('s') || 'home';
  var OUT = Q.get('out') === '1';
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function r(el) { var b = el.getBoundingClientRect(); return Math.round(b.left) + '-' + Math.round(b.right) + ' w' + Math.round(b.width); }
  function measure() {
    var h = document.querySelector('header.top'); if (!h) return 'no header';
    var parts = ['vw' + innerWidth + ' hdr ' + r(h) + ' sw' + h.scrollWidth + ' cls=' + h.className];
    [].forEach.call(h.children, function (c) { var cs = getComputedStyle(c); if (cs.display === 'none') return; var b = c.getBoundingClientRect(); if (!b.width) return; parts.push((c.id || c.className) + ' ' + r(c) + (c.id === 'app-title' ? ' fs' + cs.fontSize : '') + (c.id === 'hb-menu' ? ' [w=' + cs.width + ' bs=' + cs.boxSizing + ' bw=' + cs.borderLeftWidth + ' pl=' + cs.paddingLeft + ' tf=' + cs.transform + ' zm=' + cs.zoom + ' st=' + (c.getAttribute('style')||'') + ' ow=' + c.offsetWidth + ' mnw=' + cs.minWidth + ' mxw=' + cs.maxWidth + ' fx=' + cs.flex + ' mt=' + c.matches('html body:not(.hx-front):not(.hx-gs) header.top > :is(#hb-menu)') + ' mq=' + matchMedia('(max-width:429px)').matches + ' bc=' + document.body.className + ' RULES=' + (function(){var o=[];function walk(rs){[].forEach.call(rs,function(r){if(r.cssRules&&!r.selectorText){if(!r.media||matchMedia(r.media.mediaText).matches)walk(r.cssRules);return}if(r.selectorText&&r.style&&r.style.minWidth){try{if(c.matches(r.selectorText))o.push(r.selectorText.slice(-90)+'{'+r.style.minWidth+(r.style.getPropertyPriority('min-width')?'!':'')+'}')}catch(e){}}})}[].forEach.call(document.styleSheets,function(sh){try{walk(sh.cssRules)}catch(e){}});return o.join(' || ')})() + ' TR=' + cs.transitionProperty + '/' + cs.transitionDuration + ' AN=' + cs.animationName + ']' : '')); });
    var over = [].some.call(h.children, function (c) { var b = c.getBoundingClientRect(); return b.width && b.right > innerWidth + 0.5; });
    parts.push(over ? 'CLIPPED' : 'FITS');
    return parts.join(' | ');
  }
  async function home() {
    document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
    var ag = document.getElementById('auth-gate'); if (ag) ag.classList.add('hidden');
    var sub = document.querySelector('#screen-home .home-sub');
    if (sub && !document.getElementById('home-dm100')) { var d = document.createElement('span'); d.id = 'home-dm100'; d.hidden = true; d.setAttribute('aria-label', 'Messages'); sub.appendChild(d); }
    try { showScreen('screen-home'); } catch (e) {}
    try { if (window.hc100Sync) hc100Sync(); } catch (e) {}
    await wait(900);
    try { showScreen('screen-home'); } catch (e) {}
    document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
    var g = document.getElementById('econ-strip-gold'); if (g) g.textContent = '◆ 7,661 GOLD';
    var l = document.getElementById('econ-strip-level'); if (l) l.textContent = 'LEVEL 6 KNIGHT · 594/1,152 XP';
  }
  async function game() {
    document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
    MODE = 'quick'; HUMANS = 1; TOTAL = 4;
    var ci = (PROFILE && PROFILE.generalIdx) || 0;
    CLAIMS = [{ ci: ci, name: 'GinTommy' }];
    finalizeRoster(true); GAME_NAME = ''; GAME_ID++;
    var card = MAP_CARDS.find(function (c) { return c.id === 'civilwar'; });
    await ensureMapForCard(card);
    startGame(rbSettingsForCard(card), 'civilwar');
    await wait(4000);
    var ag = document.getElementById('auth-gate'); if (ag) ag.classList.add('hidden');
    document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
  }
  window.addEventListener('load', function () {
    setTimeout(async function () {
      var tag = document.createElement('div');
      tag.setAttribute('style', 'position:fixed;left:50%;bottom:2px;transform:translateX(-50%);z-index:10000;font:10px system-ui;background:#000a;color:#fff;padding:1px 6px;border-radius:4px;pointer-events:none');
      try {
        if (SCREEN === 'game') await game(); else await home();
        document.querySelectorAll('.toast,#toast').forEach(function (o) { o.style.display = 'none'; });
        tag.textContent = LABEL + ' · test page';
        var m = measure();
        document.documentElement.setAttribute('data-tbf', m);
        try { parent.postMessage({ tbf: LABEL + ' ' + m }, '*'); } catch (e) {}
      } catch (e) { tag.textContent = 'tbfshots error: ' + e.message; try { parent.postMessage({ tbf: LABEL + ' ERROR ' + e.message }, '*'); } catch (x) {} }
      document.body.appendChild(tag);
    }, 2500);
  });
})();
