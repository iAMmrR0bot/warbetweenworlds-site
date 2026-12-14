/*! BELTSHOTS TEST-ONLY stand-in server for BELTONLINE1 shots and a click-through test. Lives only on branch
   claude/belt-online-shots, never ships. Nothing reaches the real server: every Supabase request is answered here, and
   window.WBW_BELT_NET is an in-page table server built on the same belt-core.js + wow-rules.js the real one uses.
   ?s=setup|invite|lobby|game|wait|chat|over  (before page: setup|game)  &fast=1 plays other seats quickly  &dbg=1 log */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search), S = Q.get('s') || 'setup', DBG = Q.get('dbg') === '1';
  var SBURL = 'https://qhcsnngvsdhaesrixaro.supabase.co';
  var ME = 'aaaaaaaa-0000-4000-8000-000000000001', GL = 'aaaaaaaa-0000-4000-8000-0000000000a2', RK = 'aaaaaaaa-0000-4000-8000-0000000000a3', JX = 'aaaaaaaa-0000-4000-8000-0000000000a4';
  var PEOPLE = {}; PEOPLE[ME] = { id: ME, name: 'Commander', username: 'Commander' }; PEOPLE[GL] = { id: GL, name: 'Gloop', username: 'Gloop' }; PEOPLE[RK] = { id: RK, name: 'Rook', username: 'Rook' }; PEOPLE[JX] = { id: JX, name: 'Jinx', username: 'Jinx' };
  var LOG = [];
  try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); } catch (e) { }
  try {
    localStorage.clear();
    localStorage.setItem('wbw_online_profile_v1:' + ME, JSON.stringify({ username: 'Commander', display_name: 'Commander' }));
    localStorage.setItem('wbw_sb_session_v1', JSON.stringify({ access_token: 'shots-token', refresh_token: 'shots-refresh', expires_at: Math.floor(Date.now() / 1000) + 864000, user: { id: ME, email: 'shots@example.invalid', user_metadata: {} } }));
    localStorage.setItem('wbw_wow_key_seen', '1');
    localStorage.setItem('wbw_wow_pref', JSON.stringify({ gen: 1, players: 4, level: 'KNIGHT' }));
  } catch (e) { }
  function J(body, st) { return new Response(body == null ? 'null' : JSON.stringify(body), { status: st || 200, headers: { 'Content-Type': 'application/json' } }); }
  function route(u, init) {
    LOG.push(((init && init.method) || 'GET') + ' ' + decodeURIComponent(u.pathname).slice(0, 90));
    if (/client_errors/.test(u.pathname) && init && init.body) LOG.push('ERR ' + String(init.body).slice(0, 220));
    if (u.pathname.indexOf('/auth/v1/') === 0) {
      if (/\/auth\/v1\/user/.test(u.pathname)) return J({ id: ME, email: 'shots@example.invalid', user_metadata: {} });
      return J({ access_token: 'shots-token', refresh_token: 'shots-refresh', expires_in: 864000, user: { id: ME, email: 'shots@example.invalid' } });
    }
    var rp = u.pathname.match(/^\/rest\/v1\/rpc\/(.+)$/);
    if (rp) {
      if (/^(my_finished_wars|my_local_replays|notice_pending|dm_inbox|forum_unread|war_end_unseen)$/.test(rp[1])) return J([]);
      if (rp[1] === 'fs_list') return J({ soldiers: [PEOPLE[GL], PEOPLE[RK], PEOPLE[JX]] });
      return J({ code: 'PGRST202', message: 'shots stand-in: not served' }, 404);
    }
    if ((init && init.method || 'GET') !== 'GET') return J(null, 201);
    if (u.pathname.replace('/rest/v1/', '') === 'profiles') return J([{ id: ME, display_name: 'Commander', username: 'Commander', default_general: 'Glute Nunray', rating: 1200, gold: 500, xp: 0, games_played: 5, wins: 2, losses: 3 }]);
    return J([]);
  }
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input && input.url;
    try {
      var u = new URL(url, location.href);
      if (u.origin === SBURL) return Promise.resolve(route(u, init || {}));
      if (u.origin !== location.origin) return Promise.resolve(new Response('', { status: 204 }));
    } catch (e) { }
    return realFetch(input, init);
  };
  window.WebSocket = function () { return { readyState: 3, send: function () { }, close: function () { }, addEventListener: function () { }, removeEventListener: function () { } }; };
  try { navigator.sendBeacon = function () { return true; }; } catch (e) { }

  /* ---------------- the in-page table server (only on the after page) ---------------- */
  var B = window.WBW_BELT_ONLINE;
  var rand = function () { var a = new Uint32Array(1); crypto.getRandomValues(a); return a[0]; };
  var TABLES = {}, CHAT = [], CHATID = 0, LISTEN = [], OTHER_DELAY = Q.get('fast') === '1' ? 400 : 2600;
  function W() { return window.WBW_WOW; }
  function err(code) { var e = new Error(code); e.message = code; return Promise.reject(e); }
  function later(v) { return new Promise(function (r) { setTimeout(function () { r(JSON.parse(JSON.stringify(v))); }, 120); }); }
  function tjson(t) {
    var mine = t.seats.filter(function (s) { return s.profile_id === ME; })[0];
    return { id: t.id, status: t.status, n: t.n, clock: t.clock, level: t.level, ply: t.ply, turn_seat: t.turn_seat, turn_deadline: t.turn_deadline, winner_seat: t.winner_seat,
      reason: null, host: PEOPLE[t.host_id], is_host: t.host_id === ME, created_at: t.created_at, started_at: t.started_at || null, ended_at: null, now: new Date().toISOString(),
      my_seat: mine ? mine.seat : null, my_kind: mine ? mine.kind : null,
      seats: t.seats.map(function (s) { return { seat: s.seat, kind: s.kind, gen: s.gen, person: s.profile_id ? PEOPLE[s.profile_id] : null }; }) };
  }
  function lobby(id, host, n, clock, level, seats) {
    var t = { id: id, host_id: host, n: n, clock: clock, level: level, status: 'lobby', ply: 0, turn_seat: null, turn_deadline: null, winner_seat: null, created_at: new Date(Date.now() - 6e5).toISOString(), seats: seats, packets: {} };
    TABLES[id] = t; return t;
  }
  function commit(t, res, startSeats) {
    var a = res.args, st = a.p_state;
    if (startSeats) { t.seats = startSeats.map(function (s) { return { seat: s.seat, profile_id: s.profile_id || null, kind: s.kind, gen: s.gen }; }); t.store = { secret: a.p_secret, bot_seed: a.p_bot_seed }; t.status = 'active'; t.started_at = new Date().toISOString(); }
    t.store.state = st; t.ply = st.ply; t.turn_seat = st.phase === 'over' ? null : st.turn;
    var secs = t.clock === 'daily' ? 86400 : 120;
    t.turn_deadline = st.phase === 'over' ? null : new Date(Date.now() + (secs + a.p_grace) * 1000).toISOString();
    if (st.phase === 'over') { t.status = 'finished'; t.winner_seat = st.winner; }
    Object.keys(a.p_packets).forEach(function (pid) { t.packets[pid] = a.p_packets[pid]; });
    LISTEN.forEach(function (l) { if (l.topic === 'belt:' + t.id + ':' + ME) setTimeout(function () { l.on(l.topic, 'belt_view', { t: t.id, ply: t.ply }); }, 30); });
    scheduleOthers(t);
    return t.packets[ME];
  }
  // the other people at the table: play as a bot would, after a short think
  function scheduleOthers(t) {
    clearTimeout(t.other);
    if (t.status !== 'active') return;
    var s = t.seats.filter(function (x) { return x.seat === t.turn_seat; })[0];
    if (!s || s.kind !== 'human' || s.profile_id === ME || t.hold) return;
    t.other = setTimeout(function () {
      var st = t.store.state, r = B.botAction(W(), st, t.level, 12345);
      if (!r) return;
      var res = B.moveTable(W(), { status: t.status, n: t.n, ply: t.ply, level: t.level }, t.seats, t.store, s.profile_id, st.ply, r.a);
      if (res.err) { LOG.push('other ' + res.err); return; }
      commit(t, res);
    }, OTHER_DELAY);
  }
  function soldier(id) { return PEOPLE[id]; }
  window.WBW_BELT_NET = {
    available: function () { return true; },
    me: function () { return ME; },
    list: function () { return later(Object.keys(TABLES).map(function (k) { return tjson(TABLES[k]); }).filter(function (t) { return t.my_kind; })); },
    soldiers: function () { return later([soldier(GL), soldier(RK), soldier(JX)]); },
    create: function (o) {
      var id = 'tbl-' + Math.random().toString(16).slice(2, 10), seats = [{ seat: 0, profile_id: ME, kind: 'human', gen: o.gen }];
      o.invite.forEach(function (u, i) { seats.push({ seat: i + 1, profile_id: u, kind: 'invited', gen: null }); });
      for (var i = seats.length; i < o.n; i++) seats.push({ seat: i, profile_id: null, kind: 'open', gen: null });
      var t = lobby(id, ME, o.n, o.clock, o.level, seats);
      // the first friend joins a moment later
      setTimeout(function () { var s = t.seats.filter(function (x) { return x.kind === 'invited'; })[0]; if (s && t.status === 'lobby') { s.kind = 'human'; s.gen = 4; LISTEN.forEach(function (l) { if (l.topic === 'belt:' + t.id + ':' + ME) l.on(l.topic, 'belt_table', { t: t.id }); }); } }, 1500);
      return later(tjson(t));
    },
    respond: function (tid, yes, gen) { var t = TABLES[tid]; if (!t) return err('bt_not_found'); var s = t.seats.filter(function (x) { return x.profile_id === ME; })[0]; if (!s || s.kind !== 'invited') return err('bt_not_invited'); if (yes) { s.kind = 'human'; s.gen = gen; } else { s.kind = 'open'; s.profile_id = null; } return later(tjson(t)); },
    leave: function (tid) { var t = TABLES[tid]; if (!t) return err('bt_not_found'); var s = t.seats.filter(function (x) { return x.profile_id === ME; })[0]; if (t.status === 'lobby' && t.host_id === ME) t.status = 'closed'; else if (s) s.kind = t.status === 'lobby' ? 'open' : 'left'; return later({ ok: true }); },
    table: function (tid) { var t = TABLES[tid]; return t ? later(tjson(t)) : err('bt_not_found'); },
    view: function (tid, have) {
      var t = TABLES[tid]; if (!t) return err('bt_not_found');
      if (t.status === 'lobby' || t.status === 'closed') return later({ table: tjson(t), view: null });
      var p = t.packets[ME], mine = t.seats.filter(function (x) { return x.profile_id === ME; })[0];
      var out = { table: tjson(t), seat: mine.seat, ply: t.ply, from_ply: p.from_ply, view: p.view };
      if (have === p.from_ply) out.steps = p.steps;
      return later(out);
    },
    start: function (tid, gens) {
      var t = TABLES[tid]; if (!t) return err('bt_not_found');
      var res = B.startTable(W(), { host_id: t.host_id, status: t.status, n: t.n, level: t.level, id: t.id }, t.seats.map(function (s) { return { seat: s.seat, profile_id: s.kind === 'human' ? s.profile_id : null, kind: s.kind, gen: s.gen }; }), ME, gens, rand);
      if (res.err) return err(res.err);
      var pk = commit(t, res, res.seats), mine = t.seats.filter(function (x) { return x.profile_id === ME; })[0];
      return later({ ok: true, table: tjson(t), seat: mine.seat, view: pk.view, steps: pk.steps, from_ply: pk.from_ply });
    },
    move: function (tid, ply, a) {
      var t = TABLES[tid]; if (!t) return err('bt_not_found');
      var res = B.moveTable(W(), { status: t.status, n: t.n, ply: t.ply, level: t.level }, t.seats, t.store, ME, ply, a);
      if (res.err) return err(res.err);
      var pk = commit(t, res);
      return later({ ok: true, table: tjson(t), seat: res.seat, view: pk.view, steps: pk.steps, from_ply: pk.from_ply });
    },
    nudge: function (tid) { return later({ ok: true }); },
    chatList: function (tid, after) { return later({ messages: CHAT.filter(function (m) { return m.t === tid && m.id > (after || 0) && (!m.to || m.to.id === ME || m.from.id === ME); }).map(function (m) { return { id: m.id, mine: m.from.id === ME, from: m.from, to: m.to, body: m.body, at: m.at }; }), open: true }); },
    chatSend: function (tid, body, to) {
      if (!body || !body.trim()) return err('bt_chat_empty'); if (body.length > 200) return err('bt_chat_long');
      CHAT.push({ id: ++CHATID, t: tid, from: PEOPLE[ME], to: to ? PEOPLE[to] : null, body: body, at: new Date().toISOString() });
      return later({ ok: true });
    },
    listen: function (topics, on, ok) {
      var me = topics.map(function (t) { return { topic: t, on: on }; });
      me.forEach(function (x) { LISTEN.push(x); }); setTimeout(function () { topics.forEach(function (t) { if (ok) ok(t, true); }); }, 50);
      return { send: function (t, ev, p) { if (ev === 'vc') setTimeout(function () { fakeVc(t, JSON.parse(JSON.stringify(p))); }, 40); return true; }, up: function () { return true; }, close: function () { LISTEN = LISTEN.filter(function (x) { return me.indexOf(x) < 0; }); } };
    }
  };
  /* ---------------- voice stand-in: Gloop is on voice (a real WebRTC peer inside this page), Rook is not ---------------- */
  var VC = { pc: null, sid: 'gloop1', talk: 0 };
  function vcOut(t, m) { m.f = GL; LISTEN.forEach(function (l) { if (l.topic === t) setTimeout(function () { l.on(t, 'vc', m); }, 40); }); }
  function tone(freq) { var ac = new (window.AudioContext || window.webkitAudioContext)(), o = ac.createOscillator(), g = ac.createGain(), d = ac.createMediaStreamDestination(); o.frequency.value = freq; g.gain.value = .05; o.connect(g); g.connect(d); o.start(); return d.stream; }
  function fakeVc(t, m) {
    LOG.push('vc> ' + m.k + (m.to ? ' to ' + m.to.slice(-3) : ''));
    if (m.to && m.to !== GL) return;
    if (m.k === 'ask' || m.k === 'hi') vcOut(t, { k: 'here', to: ME, s: VC.sid });
    if (m.k === 'sdp' && m.d.type === 'offer') {
      if (VC.pc) VC.pc.close();
      var pc = VC.pc = new RTCPeerConnection({ iceServers: [] });
      tone(330).getAudioTracks().forEach(function (tr, i, a) { pc.addTrack(tr); });
      var dc = pc.createDataChannel('talk', { negotiated: true, id: 0 });
      dc.onopen = function () { LOG.push('vc dc open'); setInterval(function () { VC.talk = VC.talk ? 0 : 1; try { dc.send(String(VC.talk)); } catch (e) { } }, 1600); };
      pc.onicecandidate = function (ev) { if (ev.candidate) vcOut(t, { k: 'ice', to: ME, s: VC.sid, c: ev.candidate.toJSON() }); };
      pc.onconnectionstatechange = function () { LOG.push('vc gloop ' + pc.connectionState); };
      pc.setRemoteDescription(m.d).then(function () { return pc.setLocalDescription(); }).then(function () { vcOut(t, { k: 'sdp', to: ME, s: VC.sid, d: { type: 'answer', sdp: pc.localDescription.sdp } }); });
    }
    if (m.k === 'ice' && VC.pc) VC.pc.addIceCandidate(m.c).catch(function () { });
    if (m.k === 'bye' && VC.pc) { VC.pc.close(); VC.pc = null; }
  }
  if (S === 'voice') try {
    var RPC = window.RTCPeerConnection, n = 0;
    window.RTCPeerConnection = function (cfg) {
      var pc = new RPC(cfg), id = 'pc' + (++n) + (cfg && cfg.iceServers && cfg.iceServers.length ? 'm' : 'g');
      pc.addEventListener('icecandidate', function (e) { LOG.push(id + ' cand ' + (e.candidate ? (e.candidate.type || '?') + ' ' + (e.candidate.protocol || '') : 'end')); });
      pc.addEventListener('icegatheringstatechange', function () { LOG.push(id + ' gather ' + pc.iceGatheringState); });
      pc.addEventListener('connectionstatechange', function () { LOG.push(id + ' conn ' + pc.connectionState); });
      pc.addEventListener('signalingstatechange', function () { LOG.push(id + ' sig ' + pc.signalingState); });
      return pc;
    };
    window.RTCPeerConnection.prototype = RPC.prototype;
    window.addEventListener('error', function (e) { LOG.push('JSERR ' + (e.message || '') + ' ' + (e.lineno || '')); });
    window.addEventListener('unhandledrejection', function (e) { LOG.push('REJ ' + String(e.reason && (e.reason.message || e.reason)).slice(0, 160)); });
  } catch (e) { }
  if (S === 'voice') try { navigator.mediaDevices.getUserMedia = function () { return Promise.resolve(tone(440)); }; } catch (e) { }
  function say(tid, who, body, to) { CHAT.push({ id: ++CHATID, t: tid, from: PEOPLE[who], to: to ? PEOPLE[to] : null, body: body, at: new Date(Date.now() - 6e4).toISOString() }); }
  // a table already a few rounds in, stopped on my turn after my roll (every seat played by bots to get there)
  function midGame(id, seatWanted, phaseWanted) {
    var seats = [{ seat: 0, profile_id: GL, kind: 'human', gen: 4 }, { seat: 1, profile_id: ME, kind: 'human', gen: 1 }, { seat: 2, profile_id: null, kind: 'bot', gen: 7 }, { seat: 3, profile_id: RK, kind: 'human', gen: 2 }];
    var t = lobby(id, GL, 4, 'live', 'KNIGHT', seats); t.hold = true;
    var d = B.deal(W(), 4, rand), st = d.st, acts = 0, trail = { states: [st], steps: [] };
    t.store = { secret: d.secret, bot_seed: d.botSeed }; t.status = 'active'; t.started_at = new Date(Date.now() - 9e5).toISOString();
    for (var g = 0; g < 2000; g++) {
      if (st.phase === 'over') break;
      if (st.turn === seatWanted && st.round >= 5 && st.phase === phaseWanted) break;
      var r = B.botAction(W(), st, 'KNIGHT', d.botSeed); st = B.play(W(), st, d.secret, r.a); acts++;
      if (g > 1990) break;
    }
    // the last few moves are the packet, so the board plays them back the first time
    t.store.state = st; t.ply = st.ply; t.turn_seat = st.turn; t.turn_deadline = new Date(Date.now() + 95e3).toISOString();
    var pk = { view: B.viewFor(W(), st, 1, true), steps: [], from_ply: st.ply };
    t.packets[ME] = pk;
    return t;
  }

  /* ---------------- drive to the screen ---------------- */
  var tries = 0;
  function click(sel, txt) {
    var els = Array.prototype.slice.call(document.querySelectorAll(sel)).filter(function (e) { return !txt || e.textContent.indexOf(txt) >= 0; });
    if (els[0]) els[0].click(); return !!els[0];
  }
  function after(ms, f) { setTimeout(f, ms); }
  // click when the element shows up (the friends list loads after the screen paints)
  function waitClick(sel, cb, n) { n = n || 0; if (click(sel)) { if (cb) after(300, cb); return; } if (n < 40) setTimeout(function () { waitClick(sel, cb, n + 1); }, 250); }
  function go() {
    tries++;
    if (typeof window.WBW_WOW_OPEN !== 'function' || typeof window.showScreen !== 'function') { if (tries < 80) return setTimeout(go, 250); return; }
    var ttl = document.getElementById('screen-title');
    if (ttl && ttl.offsetParent !== null && getComputedStyle(ttl).display !== 'none' && tries < 60) { ttl.click(); var b = ttl.querySelector('button,.title-inner'); if (b) b.click(); return setTimeout(go, 600); }
    var before = !B;
    window.WBW_WOW_OPEN({ gen: 1, players: 4 }).then(function () {
      if (before) { if (S === 'game') after(400, function () { click('.wows-root [data-a="start"]'); }); return; }
      var mg = midGame('tbl-mid', S === 'wait' ? 0 : 1, 'main');
      if (S === 'wait') { mg.hold = false; OTHER_DELAY = +(Q.get('delay') || 8000); scheduleOthers(mg); }
      lobby('tbl-inv', JX, 3, 'daily', 'WARLORD', [{ seat: 0, profile_id: JX, kind: 'human', gen: 9 }, { seat: 1, profile_id: ME, kind: 'invited', gen: null }, { seat: 2, profile_id: null, kind: 'open', gen: null }]);
      lobby('tbl-lob', ME, 4, 'live', 'KNIGHT', [{ seat: 0, profile_id: ME, kind: 'human', gen: 1 }, { seat: 1, profile_id: GL, kind: 'human', gen: 4 }, { seat: 2, profile_id: RK, kind: 'invited', gen: null }, { seat: 3, profile_id: null, kind: 'open', gen: null }]);
      say('tbl-mid', GL, 'gl hf'); say('tbl-mid', RK, 'who has crystals? I can give fuel'); say('tbl-mid', GL, 'save me a plasma next turn', ME);
      // re-show the setup screen so the panel reads the tables above
      window.WBW_WOW_UI.close(); window.WBW_WOW_UI.open(null, { gen: 1, players: 4 });
      if (S === 'invite') waitClick('.wows-root [data-on="invite"]', function () { waitClick('.wows-root [data-on="pick"]'); });
      if (S === 'lobby') waitClick('.wows-root [data-on="lobby"]');
      if (S === 'voice') waitClick('.wows-root [data-on="play"]', function () { after(2500, function () { waitClick('.wow-root [data-a="voice"]', function () { if (Q.get('ring') === '1') after(3000, function () { var G = window.WBW_WOW_UI._g(), v = G && G.on && G.on.vc; if (v) { v.talk[GL] = 1; v.talkMe = 1; vcOut('beltvc:' + G.on.tid, { k: 'here', to: ME, s: VC.sid }); LOG.push('ring set'); } }); if (Q.get('sheet') === '1') after(4000, function () { waitClick('.wow-root [data-a="more"]'); }); }); }); });
      if (S === 'game' || S === 'chat' || S === 'over') waitClick('.wows-root [data-on="play"]', function () {
        if (S === 'chat') after(1500, function () { waitClick('.wow-root [data-a="chat"]'); });
      });
      if (S === 'wait') waitClick('.wows-root [data-on="play"]'); // someone else's turn: Gloop is up
      // the whole path: new table, invite, friend joins, start, play
      if (S === 'flow') waitClick('.wows-root [data-on="invite"]', function () { waitClick('.wows-root [data-on="pick"]', function () { waitClick('.wows-root [data-on="create"]', function () { after(2200, function () { waitClick('.wows-root [data-on="start"]'); }); }); }); });
    });
  }
  setTimeout(go, 1500);
  if (DBG) { var dd = function () { var g = document.createElement('pre'); g.id = 'beltdbg'; g.style.cssText = 'position:fixed;left:0;right:0;bottom:0;max-height:40vh;overflow:auto;z-index:2147483002;font:10px monospace;background:rgba(0,0,0,.85);color:#9f9;margin:0;padding:4px;white-space:pre-wrap;pointer-events:none'; document.body.appendChild(g); setInterval(function () { var G = window.WBW_WOW_UI && window.WBW_WOW_UI._g && window.WBW_WOW_UI._g(); g.textContent = 'G=' + !!G + (G ? ' on=' + !!G.on + ' ply=' + G.st.ply + ' turn=' + G.st.turn + ' phase=' + G.st.phase + ' me=' + G.save.human : '') + ' fx=' + JSON.stringify(window.__wowFx || []) + '\n' + LOG.slice(-(+Q.get('n') || 12)).join('\n'); }, 800); }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', dd); else dd(); }
  window.__beltshots = { TABLES: TABLES, LOG: LOG };
})();
