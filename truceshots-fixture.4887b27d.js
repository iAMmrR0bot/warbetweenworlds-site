/*! TRUCESHOTS: SCREENSHOTS ONLY, never shipped. Active only with ?abshots=1. Fake signed-in general, no network to the game server. */
(function () {
  if (!/[?&]abshots=1(&|$)/.test(location.search)) return;
  var ME = '00000000-0000-4000-8000-00000000000a';
  function answer() { return null; }
  var sess = { access_token: 'abshots', refresh_token: 'abshots', expires_at: 4e9, user: { id: ME, email: 'abshots@example.invalid' } };
  var j = function (o, s) { return new Response(JSON.stringify(o), { status: s || 200, headers: { 'Content-Type': 'application/json' } }); };
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = String(input && input.url || input);
    if (!/supabase\.co\//.test(url)) return realFetch(input, init);
    var args = {}; try { args = JSON.parse(init && init.body || '{}'); } catch (e) { }
    if (/\/functions\/v1\/arcade-move/.test(url)) { if (args.p_view) return Promise.resolve(j({ len: 7 })); return Promise.resolve(j({ message: 'ab_stale' }, 400)); }
    var m = /\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(url);
    if (m) { var a = answer(m[1], args); return Promise.resolve(a ? j(a) : j({ code: 'PGRST202', message: 'shots: not stubbed' }, 404)); }
    if (/\/auth\/v1\/user/.test(url)) return Promise.resolve(j(sess.user));
    if (/\/rest\/v1\//.test(url)) return Promise.resolve(j([]));
    return Promise.resolve(j({ message: 'shots: offline' }, 503));
  };
  function patch() {
    var sb = window.WBW_SB; if (!sb) return false;
    sb.session = function () { return sess; };
    sb.getUser = function () { return sess.user; };
    sb.refresh = function () { return Promise.resolve({ ok: true }); };
    sb.rpc = function (name, args) { var a = answer(name, args || {}); return a ? Promise.resolve(a) : Promise.reject(new Error('shots: not stubbed')); };
    return true;
  }
  if (!patch()) document.addEventListener('DOMContentLoaded', patch);
  var st = document.createElement('style');
  st.textContent = '#auth-gate,#fd1-intro{display:none!important}';
  (document.head || document.documentElement).appendChild(st);
})();
