/*! PSHOTS TEST-ONLY harness for PO-TA-TO before/after shots. Lives only on shots branches, never ships. Runs only with ?pshots=1. */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search);
  if (!Q.get('pshots')) return;
  var SCREEN = Q.get('s') || 'game', CARD = Q.get('c') || 'potato', N = +(Q.get('n') || 12), TURNS = +(Q.get('t') || 0);
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function clean() {
    document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
    var ag = document.getElementById('auth-gate'); if (ag) ag.classList.add('hidden');
    document.documentElement.classList.remove('fd1-on'); var fi = document.getElementById('fd1-intro'); if (fi) fi.style.display = 'none';
    document.querySelectorAll('[role=dialog]').forEach(function (d) { if (!d.closest('#game-screen') && d.offsetParent !== null && /WAR BETWEEN WORLDS|Click to continue/.test(d.textContent || '')) d.style.display = 'none'; });
    document.querySelectorAll('.toast,#toast').forEach(function (o) { o.style.display = 'none'; });
  }
  async function untilMyTurn() {
    for (var i = 0; i < 2000; i++) { try { if (S && S.players && !isBotId(curId(S)) && !BOT_RUNNING) return true; } catch (e) {} await wait(150); }
    return false;
  }
  function endMyTurn() {
    var me = curId(S), guard = 0;
    while (curId(S) === me && guard++ < 20) {
      var t = terrMap(S), mine = Object.keys(t).filter(function (id) { return t[id].owner === me; });
      if (S.toPlace > 0 && mine.length) { try { dispatchAction({ type: 'place', player: me, terr: mine[0], n: S.toPlace }); } catch (e) { doAction({ type: 'place', player: me, terr: mine[0], n: S.toPlace }); } continue; }
      try { dispatchAction({ type: 'endTurn', player: me }); } catch (e) { doAction({ type: 'endTurn', player: me }); }
    }
  }
  window.addEventListener('load', function () {
    setTimeout(async function () {
      var tag = document.createElement('div');
      tag.setAttribute('style', 'position:fixed;left:50%;top:2px;transform:translateX(-50%);z-index:10000;font:10px system-ui;background:#000a;color:#fff;padding:1px 6px;border-radius:4px;pointer-events:none');
      try {
        clean();
        if (SCREEN === 'boards') {
          MODE = 'quick'; HUMANS = 1; TOTAL = 4;
          showScreen('screen-map'); try { renderLineups(); } catch (e) {}
          if (MAP_CARDS.some(function (c) { return c.id === CARD; })) SEL_MAP_CARD = CARD;
          renderMapCards(); try { bfSelIntoView(); } catch (e) {}
          var sel = document.querySelector('[data-card="' + CARD + '"],[data-id="' + CARD + '"]'); if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'center' });
          tag.textContent = 'TEST PAGE · boards';
        } else {
          MODE = 'quick'; HUMANS = 1; TOTAL = N;
          var ci = (typeof PROFILE !== 'undefined' && PROFILE && PROFILE.generalIdx) || 0;
          CLAIMS = [{ ci: ci, name: 'GinTommy' }];
          finalizeRoster(true); GAME_NAME = ''; GAME_ID++;
          var card = MAP_CARDS.find(function (c) { return c.id === CARD; });
          await ensureMapForCard(card);
          startGame(rbSettingsForCard(card), CARD);
          if (!(await untilMyTurn())) throw new Error('no human turn');
          for (var k = 0; k < TURNS; k++) { endMyTurn(); await wait(600); if (!(await untilMyTurn())) throw new Error('no human turn ' + k); }
          await wait(800); clean();
          var gs = document.getElementById('game-screen'); if (gs) gs.classList.remove('hidden');
          try { resetZoom(); } catch (e) {}
          if (SCREEN === 'table') { var tb = document.querySelector('#tab-row [data-drawer=players]'); if (tb) tb.click(); await wait(500); }
          if (SCREEN === 'cards') { var cb = document.querySelector('#tab-row [data-drawer=cards]'); if (cb) cb.click(); await wait(500); }
          tag.textContent = 'TEST PAGE · ' + CARD + ' · ' + N + ' players · ' + SCREEN + ' · seat ' + (S.players.findIndex(function (p) { return !isBotId(p.id); }) + 1) + ' · cards ' + S.players.map(function (p) { return p.cards.length; }).join('');
        }
        document.documentElement.setAttribute('data-pshots', 'ready');
      } catch (e) { tag.textContent = 'pshots error: ' + e.message; document.documentElement.setAttribute('data-pshots', 'error'); }
      document.body.appendChild(tag);
    }, 2500);
  });
})();
