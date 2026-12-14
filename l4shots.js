/*! L4SHOTS TEST-ONLY harness for launch-feature screenshots (close account, rating, chat filter, quick chat). Lives only on branch claude/launch4-shots, never ships. */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search), SC = Q.get('s') || 'close-before';
  var same = function (u) { try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; } };
  var FAKE = window.L4_FAKE = {};   // rpc name -> json (scenarios fill this)
  var _f = window.fetch;
  window.fetch = function (u, o) {
    var url = typeof u === 'string' ? u : (u && u.url);
    var m = /\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(url || '');
    if (m && Object.prototype.hasOwnProperty.call(FAKE, m[1])) {
      var v = typeof FAKE[m[1]] === 'function' ? FAKE[m[1]](o) : FAKE[m[1]];
      return Promise.resolve(new Response(JSON.stringify(v), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    return same(url) ? _f.apply(this, arguments) : Promise.reject(new TypeError('l4shots: offline'));
  };
  var _o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { if (!same(u)) throw new Error('l4shots: offline'); return _o.apply(this, arguments); };
  if (navigator.sendBeacon) navigator.sendBeacon = function () { return false; };
  window.WebSocket = function () { throw new Error('l4shots: offline'); };
  try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); } catch (e) {}
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var UID = '00000000-0000-4000-8000-00000000a11c';
  var FAKE_SESS = { access_token: 'test', user: { id: UID, email: 'tom@example.test' } };
  function signIn() {
    try { WBW_SB.session = function () { return FAKE_SESS; }; WBW_SB.getUser = function () { return FAKE_SESS.user; }; WBW_SB.authGeneration = function () { return 1; }; } catch (e) {}
  }
  function hideNoise() {
    document.documentElement.classList.remove('fd1-on'); var fi = document.getElementById('fd1-intro'); if (fi) fi.style.display = 'none';
    var ag = document.getElementById('auth-gate'); if (ag) ag.classList.add('hidden');
    document.querySelectorAll('.toast,#toast').forEach(function (o) { o.style.display = 'none'; });
  }
  var SCEN = {};
  SCEN['close-before'] = SCEN['close-after'] = SCEN['close-sheet'] = async function () {
    var on = SC !== 'close-before';
    var st = { v: 1, export: true, close: on, close_days: 14, close_removes_chat: true, pending: null };
    FAKE.my_data_status = st;
    signIn();
    document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
    showScreen('screen-appsettings'); await wait(700);
    await WBW_MYDATA.status(true); await wait(300);
    var md = document.getElementById('md100'); if (md) md.scrollIntoView({ block: 'center' });
    if (SC === 'close-sheet') { document.getElementById('md100-close').click(); await wait(400); }
  };
  SCEN['rating-before'] = SCEN['rating-after'] = async function () {
    var after = SC === 'rating-after';
    var PID = '910abd66-0d33-449d-879e-56050c7e6bf0';
    FAKE.get_public_profile = { id: PID, username: 'GinTommy', display_name: 'GinTommy', default_general: 'Don Meatball',
      online: { games: 13, wins: 11, losses: 2 }, trophies: [],
      rating: after ? { rating: 1772, rd: 143, provisional: false, games: 13 } : null };
    signIn();
    document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
    WBW_TC1.profile(PID, 'GinTommy'); await wait(900);
  };
  SCEN['qc-before'] = SCEN['qc-after'] = async function () {
    document.querySelectorAll('.overlay').forEach(function (o) { o.classList.add('hidden'); });
    quickStartFirstRun();
    for (var i = 0; i < 60 && !(typeof S !== 'undefined' && S && S.players); i++) await wait(250);
    await wait(1200);
    document.querySelectorAll('.overlay,#turn-card').forEach(function (o) { o.classList.add('hidden'); });
    var bots = S.players.filter(function (p) { return isBotId(p.id); }), me = chatSpeaker();
    var b1 = bots[0].id, b2 = (bots[1] || bots[0]).id;
    addChatMsg('lobby', null, b1, 'Good luck');
    addChatMsg('lobby', null, me, 'Good luck');
    addChatMsg('lobby', null, b2, '\uD83D\uDC4D');
    addChatMsg('lobby', null, me, '\uD83D\uDD25');
    openDrawer('chat'); await wait(600);
    var lg = document.getElementById('chat-log'); if (lg) lg.scrollTop = lg.scrollHeight;
  };
  window.L4_SCEN = SCEN;
  window.addEventListener('load', function () {
    setTimeout(async function () {
      var tag = document.createElement('div');
      tag.setAttribute('style', 'position:fixed;left:50%;bottom:2px;transform:translateX(-50%);z-index:100000;font:10px system-ui;background:#000a;color:#fff;padding:1px 6px;border-radius:4px;pointer-events:none');
      try { hideNoise(); await SCEN[SC](); hideNoise(); tag.textContent = 'TEST PAGE · ' + SC; document.documentElement.setAttribute('data-l4', 'ready'); }
      catch (e) { tag.textContent = 'l4shots error: ' + e.message; document.documentElement.setAttribute('data-l4', 'error'); }
      document.body.appendChild(tag);
    }, 2500);
  });
})();
