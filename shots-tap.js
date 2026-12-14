/* SHOTS ONLY. Never merge. PROFTAP1 scenarios: ?shot=msgs (Messages, Fellow Soldiers open) &tap=av|nm (tap row 2 portrait or name).
   &empty=1 = nobody has bio/lore. Stand-in server: every game-server request is answered in the page. Nothing reaches the real server. */
(function () {
  'use strict';
  var P = new URLSearchParams(location.search), SHOT = P.get('shot'); if (!SHOT) return;
  var DBG = P.get('dbg') === '1', LOG = [], EMPTY = P.get('empty') === '1';
  var SBURL = 'https://qhcsnngvsdhaesrixaro.supabase.co';
  var ME = 'aaaaaaaa-0000-4000-8000-000000000001', OPP = 'bbbbbbbb-0000-4000-8000-000000000002';
  var now = Date.now();
  try {
    localStorage.clear();
    localStorage.setItem('wbw_sb_session_v1', JSON.stringify({ access_token: 'shots-token', refresh_token: 'shots-refresh', expires_at: Math.floor(now / 1000) + 864000, user: { id: ME, email: 'shots@example.invalid', user_metadata: {} } }));
    localStorage.setItem('wbw_install_later_v1', String(now + 10 * 864e5));
    (P.get('ls') || '').split(',').filter(Boolean).forEach(function (kv) { var i = kv.indexOf(':'); localStorage.setItem(kv.slice(0, i), kv.slice(i + 1)); });
  } catch (e) {}
  var names = {}; names[ME] = 'Commander'; names[OPP] = 'Rook';
  var SOL = [['bbbbbbbb-0000-4000-8000-000000000002','Rook','Camel Hand','#c8463c',900],['cccccccc-0000-4000-8000-000000000003','Vexa','Lord Lipstick','#d66bd0',400],['dddddddd-0000-4000-8000-000000000004','Marlo','Bob the Fish','#3c8fd6',1500],['eeeeeeee-0000-4000-8000-000000000005','Pike','General Biosis','#5fb85a',120],['ffffffff-0000-4000-8000-000000000006','Tamsin','Gloop','#e0a63a',60],['abababab-0000-4000-8000-000000000007','Dorn','Con X','#9a9a9a',300]];
  SOL.forEach(function (x) { names[x[0]] = x[1]; });
  var GEN = {}; SOL.forEach(function (x) { GEN[x[0]] = x; });
  var MINE = { bio: 'Holds the line. Never the door.', lore: { 'Glute Nunray': 'Glute Nunray left the monastery with one vow and two hundred squats a day.\nShe has never lost a hill she chose to sit on.' } };
  function profiles() { return [ME].concat(SOL.map(function (x) { return x[0]; })).map(function (id) { return { id: id, display_name: names[id], username: names[id].toLowerCase(), default_general: 'Glute Nunray', default_color: null, xp: 0, games_played: 5, wins: 2, losses: 3 }; }); }
  function pub(id) {
    var r = { id: id, display_name: names[id] || 'Rook', username: (names[id] || 'rook').toLowerCase(), default_general: id === ME ? 'Glute Nunray' : (GEN[id] ? GEN[id][2] : 'Camel Hand'),
      online: { games: 23, wins: 12, losses: 11, eliminations: 31 }, trophies: [], rating: null, nemesis_vs_me: null };
    r.bio = EMPTY ? null : id === ME ? MINE.bio : 'Slow to anger. Quick to flank.';
    r.general_lore = EMPTY ? null : id === ME ? MINE.lore['Glute Nunray'] : 'Camel Hand crossed the Salt Flats with no map and a full canteen.\nHe trades water for borders and never asks twice.';
    return r;
  }
  function J(body, st) { return new Response(body == null ? '' : JSON.stringify(body), { status: st || 200, headers: { 'Content-Type': 'application/json' } }); }
  function route(url, init) {
    var u = new URL(url), m = (init && init.method) || 'GET';
    var body = null; try { body = init && init.body ? JSON.parse(init.body) : null; } catch (e) {}
    LOG.push(m + ' ' + decodeURIComponent(u.pathname + u.search).slice(0, 110));
    if (u.pathname.indexOf('/auth/v1/') === 0) {
      if (/\/auth\/v1\/user/.test(u.pathname)) return J({ id: ME, email: 'shots@example.invalid', user_metadata: {} });
      return J({ access_token: 'shots-token', refresh_token: 'shots-refresh', expires_in: 864000, user: { id: ME, email: 'shots@example.invalid' } });
    }
    var rp = u.pathname.match(/^\/rest\/v1\/rpc\/(.+)$/);
    if (rp) {
      var fn = rp[1];
      if (fn === 'get_public_profile') return J(pub(body && body.p_id));
      if (fn === 'bio_mine') return J({ bio: EMPTY ? null : MINE.bio, lore: EMPTY ? {} : MINE.lore, max_bio: 100, max_lore: 500 });
      if (fn === 'bio_set') { MINE.bio = body.p_bio || null; return J({ bio: MINE.bio }); }
      if (fn === 'lore_set') { if (body.p_lore) MINE.lore[body.p_general] = body.p_lore; else delete MINE.lore[body.p_general]; return J({ general: body.p_general, lore: body.p_lore || null }); }
      if (fn === 'register_push_subscription') return J(null, 200);
      if (fn === 'fs_list') return J({ soldiers: SOL.map(function (x) { return { id: x[0], name: x[1], username: x[1].toLowerCase() }; }), incoming: [], outgoing: [], recent: [], invites: [] });
      if (fn === 'dm_inbox') return J({ threads: [], groups: [] });
      if (fn === 'presence_beat') return J([SOL[1][0]]);
      if (fn === 'clan_tags') return J({});
      if (/^(my_finished_wars|my_local_replays|notice_pending|forum_unread|war_end_unseen)$/.test(fn)) return J([]);
      return J({ code: 'PGRST202', message: 'shots stand-in: not served' }, 404);
    }
    var t = u.pathname.replace('/rest/v1/', '');
    if (m !== 'GET') return J(null, 201);
    if (t === 'profiles') return J(profiles().map(function (p) { var g = GEN[p.id]; if (g) { p.default_general = g[2]; p.default_color = g[3]; p.xp = g[4]; } return p; }));
    return J([]);
  }
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input && input.url;
    try {
      var u = new URL(url, location.href);
      if (u.origin === SBURL) return Promise.resolve(route(u.href, init || (typeof input === 'object' ? { method: input.method } : {})));
      if (u.origin !== location.origin) { LOG.push('blocked ' + u.host); return Promise.resolve(new Response('', { status: 204 })); }
    } catch (e) {}
    return realFetch(input, init);
  };
  window.WebSocket = function () { LOG.push('ws blocked'); return { readyState: 3, send: function () {}, close: function () {}, addEventListener: function () {}, removeEventListener: function () {} }; };
  try { navigator.sendBeacon = function () { return true; }; } catch (e) {}
  function tag() {
    var d = document.createElement('div'); d.id = 'shots-tag'; d.textContent = P.get('label') || '';
    d.style.cssText = 'position:fixed;right:6px;bottom:6px;z-index:2147483001;font:700 12px system-ui;color:#f0c75e;background:rgba(0,0,0,.75);padding:3px 6px;border-radius:5px;pointer-events:none';
    if (d.textContent) document.body.appendChild(d);
    if (DBG) { var g = document.createElement('pre'); g.style.cssText = 'position:fixed;left:0;right:0;bottom:0;max-height:45vh;overflow:auto;z-index:2147483002;font:10px monospace;background:rgba(0,0,0,.85);color:#9f9;margin:0;padding:4px;white-space:pre-wrap'; document.body.appendChild(g); setInterval(function () { g.textContent = LOG.join('\n'); }, 800); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tag); else tag();
  var n = 0, step = 0, iv = setInterval(function () { n++;
    try {
      if (SHOT === 'msgs' && window.WBW_SB) {
        if (step === 0) { var b = document.getElementById('btn-msg-head'); if (b) { b.click(); step = 1; } }
        else if (step === 1) { var f = document.querySelector('#fh150-friends [data-fh-fold]'); if (f) { if (f.getAttribute('aria-expanded') !== 'true') f.click(); step = 2; } }
        else if (step === 2) { var rows = document.querySelectorAll('#fh150-friends .fh150-row'); var tp = P.get('tap');
          if (rows.length > 1) { if (tp) { var el = rows[1].querySelector(tp === 'nm' ? '.fs100-who' : '.fh150-avw'); if (el) { el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); el.click(); } } step = 3; } }
      }
    } catch (e) { LOG.push('open err ' + e); }
    if (step === 3 || n > 60) clearInterval(iv); }, 900);
  window.WBW_SHOTS = { log: LOG };
})();
