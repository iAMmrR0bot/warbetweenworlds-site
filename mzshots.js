/*! MZSHOTS TEST-ONLY harness for Maze screenshots. Lives only on branch claude/mazelook1-shots, never ships. */
(function () {
  'use strict';
  var same = function (u) { try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; } };
  var _f = window.fetch; window.fetch = function (u) { var url = typeof u === 'string' ? u : (u && u.url); return same(url) ? _f.apply(this, arguments) : Promise.reject(new TypeError('mzshots: offline')); };
  var _o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { if (!same(u)) throw new Error('mzshots: offline'); return _o.apply(this, arguments); };
  if (navigator.sendBeacon) navigator.sendBeacon = function () { return false; };
  window.WebSocket = function () { throw new Error('mzshots: offline'); };
  try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); } catch (e) {}
  var Q = new URLSearchParams(location.search);
  var LABEL = ((location.pathname.match(/mzshots-([a-z0-9]+)/) || [])[1] || 'page').toUpperCase(); var AFTER = LABEL !== 'BEFORE'; var INSET = +(Q.get('i') || 0);
  var SCREEN = Q.get('s') || 'none';
  var DBG = Q.get('dbg') === '1';
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function rect(el) { if (!el) return '-'; var r = el.getBoundingClientRect(); if (!r.width && !r.height) return 'none'; return Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height); }
  function dbg2() {
    var out=['MZ1ON='+(typeof MZ1ON!=='undefined'?MZ1ON:'undef')+' mz1On='+(typeof mz1On==='function'?mz1On():'nofn')+' cls='+(document.getElementById('board')||{}).getAttribute('class')+' walls='+!!document.querySelector('g.mz2-walls')];
    [].slice.call(document.querySelectorAll('svg#board text.units')).filter(function(x){return x.textContent.length>=1}).slice(0,6).forEach(function(x){var c=getComputedStyle(x);out.push(JSON.stringify({t:x.textContent,fs:x.getAttribute('font-size'),tl:x.getAttribute('textLength'),cfs:c.fontSize,ff:c.fontFamily,sw:c.strokeWidth,bw:Math.round(x.getBBox().width),r:Math.round(x.getBoundingClientRect().width)}));});
    [].slice.call(document.querySelectorAll('svg#board path.wash')).slice(0,4).forEach(function(w){out.push('wash '+w.getAttribute('fill')+' op='+w.getAttribute('opacity')+' bb='+Math.round(w.getBoundingClientRect().width));});
    var d=document.createElement('pre');d.textContent=out.join('\n');d.setAttribute('style','position:fixed;inset:0;z-index:10001;margin:0;font:10px/1.25 monospace;background:#000d;color:#0f0;overflow:auto;white-space:pre-wrap');document.body.appendChild(d);
  }
  function dbg() {
    var out = ['vp ' + innerWidth + 'x' + innerHeight + ' gs.class=' + (document.getElementById('game-screen') || {}).className + ' body=' + document.body.className];
    ['game-head', 'btn-home', 'game-title', 'tab-row', 'turn-bar', 'tbar-row1', 'tbar-phases', 'tbar-cards', 'board-hint', 'tbar-row2', 'tbar-draft', 'tbar-cardsline', 'board-region', 'game-flow', 'board-panel', 'board', 'turn-plaque', 'ptable', 'pt-strip', 'drawer', 'move-panel', 'econ-strip'].forEach(function (id) { var e = document.getElementById(id); out.push(id + ' ' + rect(e) + (e ? ' [' + e.className + ']' : '')); });
    document.querySelectorAll('.board-tools,#cx100-dock,[id*=dock],header.top').forEach(function (e) { out.push((e.id || e.tagName + '.' + e.className) + ' ' + rect(e)); });
    function lab(e){return (e.tagName||'')+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className?'.'+e.className.trim().split(/\s+/).join('.'):'');}
    [[30,innerHeight-60],[30,innerHeight-110],[30,innerHeight-160],[30,innerHeight-210],[30,innerHeight-260],[30,innerHeight-310],[innerWidth-60,90]].forEach(function(pt){var st=document.elementsFromPoint(pt[0],pt[1]).slice(0,4).map(function(e){var p=e.closest&&e.closest('[id]');return lab(e)+(p&&p!==e?'<'+p.id:'');});out.splice(1,0,'@'+pt.join(',')+' '+st.join(' | '));});
    var gh=document.getElementById('game-head'); if(gh){ [].forEach.call(gh.querySelectorAll('button'),function(b){out.splice(1,0,'GH '+lab(b)+' '+rect(b)+' txt='+(b.textContent||'').trim().slice(0,20)+' disp='+getComputedStyle(b).display+' html='+b.innerHTML.slice(0,60));}); }
    var tb=document.getElementById('turn-bar'); if(tb){var cs=getComputedStyle(tb);out.splice(1,0,'TB h='+cs.height+' top='+cs.top+' bot='+cs.bottom+' maxh='+cs.maxHeight+' disp='+cs.display);[].forEach.call(tb.querySelectorAll('*'),function(e){if(e.closest('svg'))return;var r=e.getBoundingClientRect();if(r.height>2)out.splice(1,0,'TBC '+lab(e)+' '+rect(e));});}
    var d = document.createElement('pre'); d.id = 'lsb-dbg'; d.textContent = out.join('\n');
    d.setAttribute('style', 'position:fixed;inset:0;z-index:10001;margin:0;font:10px/1.25 monospace;background:#000d;color:#0f0;overflow:auto;white-space:pre-wrap');
    document.body.appendChild(d);
  }
  async function untilMyTurn() {
    for (var i = 0; i < 400; i++) { try { if (S && S.players && !isBotId(curId(S)) && !BOT_RUNNING) return true; } catch (e) {} await wait(150); }
    return false;
  }
  window.addEventListener('load', function () {
    setTimeout(async function () {
      var tag = document.createElement('div');
      tag.setAttribute('style', 'position:fixed;left:50%;top:2px;transform:translateX(-50%);z-index:10000;font:10px system-ui;background:#000a;color:#fff;padding:1px 6px;border-radius:4px;pointer-events:none');
      try {
        document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
        MODE = 'quick'; HUMANS = 1; TOTAL = 4;
        var ci = (PROFILE && PROFILE.generalIdx) || 0;
        CLAIMS = [{ ci: ci, name: 'GinTommy' }];
        finalizeRoster(true); GAME_NAME = ''; GAME_ID++;
        var card = MAP_CARDS.find(function (c) { return c.id === 'themaze'; });
        await ensureMapForCard(card);
        var st = rbSettingsForCard(card); if (Q.get('f')) st.fog = Q.get('f'); startGame(st, 'themaze');
        if (!(await untilMyTurn())) throw new Error('no human turn');
        await wait(800);
        var ag = document.getElementById('auth-gate'); if (ag) ag.classList.add('hidden');
        var gs = document.getElementById('game-screen'); if (gs) gs.classList.remove('hidden');
        if (INSET && gs) { gs.style.setProperty('--lsl', INSET + 'px'); gs.style.setProperty('--lsrr', INSET + 'px'); await wait(300); }
        try { resetZoom(); } catch (e) {}
        document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
        var me = curId(S), t = terrMap(S);
        var mine = Object.keys(t).filter(function (id) { return t[id].owner === me; });
        if (SCREEN === 'place' && mine.length) { onTerrClick(mine[Math.floor(mine.length / 2)]); await wait(500); }
        if (SCREEN === 'attack' && mine.length) {
          var sel = document.getElementById('tbar-inc'); if (sel && sel.options.length) { sel.value = sel.options[sel.options.length - 1].value; sel.dispatchEvent(new Event('change', { bubbles: true })); }
          await wait(300); onTerrClick(mine[Math.floor(mine.length / 2)]); await wait(500);
          var ap = document.getElementById('tbar-apply'); if (ap) ap.click(); await wait(1500);
          t = terrMap(S); var adj = {}; (MAP.territories || []).forEach(function (q) { adj[q.id] = (adj[q.id] || []).concat(q.borders || []); (q.borders || []).forEach(function (b) { (adj[b] = adj[b] || []).push(q.id); }); }); var src = null, dst = null;
          Object.keys(t).forEach(function (id) { if (src || t[id].owner !== me || t[id].units < 3) return; (adj[id] || []).forEach(function (n) { if (!dst && t[n] && t[n].owner !== me) { src = id; dst = n; } }); });
          if (src) { onTerrClick(src); await wait(400); onTerrClick(dst); await wait(800); }
        }
        if (SCREEN === 'table') { var tb = document.querySelector('#tab-row [data-drawer=players]'); if (tb) tb.click(); await wait(500); }
        if (Q.get('u') === '1') { var tu = terrMap(S), vals = [1, 2, 3, 5, 8, 12, 24, 47, 100, 3, 1, 6], k = 0; Object.keys(tu).forEach(function (id) { tu[id].units = vals[(k++ * 7) % vals.length]; }); try { refresh(); } catch (e) {} await wait(600); }
        document.querySelectorAll('.toast,#toast').forEach(function (o) { o.style.display = 'none'; });
        tag.textContent = LABEL + ' · test page';
        try { window.showScreen = function () {}; } catch (e) {}
        document.documentElement.setAttribute('data-mzshots', 'ready');
      } catch (e) { tag.textContent = 'mzshots error: ' + e.message; document.documentElement.setAttribute('data-mzshots', 'error'); }
      document.body.appendChild(tag);
      if (DBG) dbg(); if (Q.get('dbg') === '2') dbg2();
    }, 2500);
  });
})();
