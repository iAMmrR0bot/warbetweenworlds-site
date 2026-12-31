/*! PONG1: live Pong between two generals (Tom 2026-12-26 "You should make Pong playable online").
   Loaded on the first tap of PLAY ONLINE. Pong against the computer is untouched.
   How the two phones stay in step: no shared clock. Each phone owns its paddle, so it moves at once. Between two hits the ball is a
   formula both phones know. The general who has to return it decides on their own phone whether they got it, and always sees it at
   its true speed; the other phone draws the ball leaving a little slower, so the answer is there when it lands. Every message carries
   the newest hit, so a lost message, a dropped line or a reload heals with the next one.
   Nothing repeats outside a match: invites and answers ring (realtime), the chat reads when it is rung. */
(function (global) {
  'use strict';
  if (global.WBW_PONG) return;

  /* ---------------------------------------------------------------- the match itself, no page and no network in here */
  const W = 360, H = 480, PH = 64, R = 6, PLANE = 30, FAR = W - PLANE, LAST = 14, WIN = 5, VER = 1;
  const START = 240, TOP = 580, SERVE_MS = 900, COUNT_MS = 3200, SIDE = PH / 2 + R;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
  function fold(y) {   // walls at R and H - R
    const span = H - 2 * R; let z = (y - R) % (2 * span); if (z < 0) z += 2 * span;
    return R + (z > span ? 2 * span - z : z);
  }
  // A rally event: n counts from 0 in match m, by = who wrote it, to = who must return it, k: s serve, h hit, e end.
  function good(e, m) {
    return !!e && typeof e === 'object' && e.m === m && Number.isInteger(e.n) && num(e.n, 0, 1e5) && (e.by === 0 || e.by === 1) && e.to === 1 - e.by &&
      (e.k === 's' || e.k === 'h' || e.k === 'e') && Array.isArray(e.sc) && e.sc.length === 2 && e.sc.every(x => Number.isInteger(x) && num(x, 0, WIN)) &&
      (e.k === 'e' ? Math.max(e.sc[0], e.sc[1]) === WIN && e.sc[0] !== e.sc[1] : Math.max(e.sc[0], e.sc[1]) < WIN) &&
      num(e.y, 0, H) && num(e.vx, 60, TOP + 1) && num(e.vy, -TOP - 1, TOP + 1) && num(e.p, 0, 5000);
  }
  /* o: {seat, m, sid, joined, now(), send(packet), on(what, data), rnd()} */
  function createMatch(o) {
    const me = o.seat, now = o.now, rnd = o.rnd || Math.random;
    const s = {
      w: W, h: H, online: true, dims: { paddleW: 10, paddleH: PH, ballR: R, playerX: 14, aiX: W - 24 },
      playerY: H / 2 - PH / 2, aiY: H / 2 - PH / 2, ball: { x: W / 2, y: H / 2 }, score: 0, conceded: 0, count: 0
    };
    let m = o.m, cur = null, t0 = 0, state = 'wait', ready = 0, target = null, key = 0, hold = 0, ghost = null, settle = null;
    let last = 0, took = 0, told = -1, sentAt = -1e9, sentY = -1, sentV = 0, away = false, stopped = false, vel = 0;
    const peer = { here: false, sid: '', seen: -1, ready: 0, heard: -1e9, away: false, awayAt: 0, y: s.aiY, q: 0, at: 0, t: 0, tAt: 0, rtt: 0, old: false };
    const lags = [];
    const slack = () => { if (!lags.length) return peer.rtt ? clamp(peer.rtt + 40, 30, 900) : 190; const a = lags.slice().sort((x, y) => x - y); return a[a.length >> 1]; };
    const dist = e => e.k === 's' ? FAR - W / 2 : FAR - PLANE;
    const coast = (y, v, ms) => clamp(y + v * clamp(ms, 0, 250) / 1000, 0, H - PH);   // where the other phone draws a paddle that was at y, moving at v, ms ago
    const flight = e => dist(e) / e.vx * 1000;

    function packet(extra) {
      const t = told = Math.max(Math.round(now()), told + 1);   // PONG2: never the same time twice, so their order is always clear
      const p = { v: VER, s: me, i: o.sid, j: o.joined, m, r: ready, k: cur ? cur.n : -1, y: Math.round(s.playerY * 10) / 10, q: Math.round(vel), t };
      if (away) p.a = 1;
      if (peer.t) { p.o = peer.t; p.d = Math.round(t - peer.tAt); }
      if (cur) p.e = cur;
      sentAt = now(); sentY = p.y; sentV = p.q;
      o.send(Object.assign(p, extra));
    }
    function setState(x) { if (state === x) return; state = x; o.on('state', x); }
    function scores(e) { const a = e.sc[me], b = e.sc[1 - me]; if (a !== s.score || b !== s.conceded) { const up = a + b > s.score + s.conceded; s.score = a; s.conceded = b; o.on('score', up); } }
    // take e as the running flight. at: when it starts on this phone
    function adopt(e, at) {
      cur = e; took = now(); t0 = at + e.p; hold = 0; settle = null; scores(e);
      if (e.k === 'e') { setState('over'); o.on('over', { m: e.m, mine: e.sc[me], theirs: e.sc[1 - me] }); }
      else setState('play');
    }
    function author(e) { e.m = m; e.by = me; e.to = 1 - me; e.n = cur && cur.m === m ? cur.n + 1 : 0; adopt(e, now()); packet(); }
    function serve(sc, p) {
      const a = rnd() * .6 - .3;
      return { k: 's', y: H / 2, vx: START * Math.cos(a), vy: START * Math.sin(a), p, sc };
    }
    function begin() {   // both are ready: the starter serves, turn about from match to match
      if (state === 'play' || !peer.here || ready !== m || peer.ready !== m || (cur && cur.m === m)) return;
      if (m % 2 === (me === 0 ? 1 : 0)) author(serve([0, 0], COUNT_MS));
    }
    function hear(e) {   // the other phone's newest event
      if (!good(e, m) || (cur && cur.m === m && e.n <= cur.n)) return;
      const t = now();
      if (cur && cur.m === m && e.n === cur.n + 1 && e.by !== me && cur.by === me) {
        const lag = t - (t0 - cur.p) - cur.p - flight(cur);
        if (e.k === 'h' && !peer.away && lag > -200 && lag < 1200) { lags.push(clamp(lag, 15, 900)); if (lags.length > 6) lags.shift(); }
        const from = place(t), left = Math.max(0, FAR - from.x);
        settle = { e, from: from.g, at: t, ms: clamp(left / (cur.vx * 2.6) * 1000, 0, 300) };
        return;
      }
      adopt(e, t);   // after a reload or a long gap: go on from here
      if (e.to === me && e.k !== 'e' && t0 < t + 900) hold = t0 = t + 900;
    }
    // where the ball of an outgoing flight is drawn: g = share of the way, 0 to 1
    function going(t) {
      const S = slack(), F = flight(cur), half = cur.k === 's' ? S / 2 : 0, start = t0 + half;
      if (t <= start) return 0;
      const T = F + S - half, x = (t - start) / T, a = (1 + T / F) / 2, near = .95;
      const g = z => a * z - (a - 1) * z * z;   // leaves near true speed, slows on the way; a < 2 as long as T < 3F
      const aa = Math.min(a, 1.9), gg = z => aa * z - (aa - 1) * z * z;
      const f = a < 1.9 ? g : gg;
      if (x < 1 && f(x) < near) return f(x);
      let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const c = (lo + hi) / 2; if (f(c) < near) lo = c; else hi = c; }
      const v = aa - 2 * (aa - 1) * lo;   // speed there, then it eases up to the paddle and waits for the answer
      return 1 - (1 - near) * Math.exp(-Math.max(.25, v) * (x - lo) / (1 - near));
    }
    function place(t) {
      let g;
      if (settle) { const z = settle.ms ? clamp((t - settle.at) / settle.ms, 0, 1) : 1; g = settle.from + (1 - settle.from) * z; }
      else g = going(t);
      const d = dist(cur);
      return { g, x: FAR - d + d * g, y: fold(cur.y + cur.vy * g * d / cur.vx) };
    }
    function paddle(dt) {
      const before = s.playerY;
      if (key) target = s.playerY + PH / 2 + key * 1e4;
      if (target != null) { const d = target - (s.playerY + PH / 2), step = 560 * dt; if (Math.abs(d) > .5) s.playerY += clamp(d, -step, step); }
      if (key) target = null;
      s.playerY = clamp(s.playerY, 0, H - PH);
      vel = dt > 0 ? vel * .5 + (s.playerY - before) / dt * .5 : vel; if (Math.abs(vel) < 4) vel = 0;
      const want = coast(peer.y, peer.q, now() - peer.at);
      s.aiY += clamp((want - s.aiY) * (1 - Math.exp(-dt / .045)), -760 * dt, 760 * dt);
    }
    function defend(t) {
      if (t < t0) { s.ball.x = cur.k === 's' ? W / 2 : FAR; s.ball.y = cur.y; return; }
      const d = dist(cur), at = z => fold(cur.y + cur.vy * z / cur.vx);
      const gone = (t - t0) / 1000 * cur.vx;
      if (gone < d) { s.ball.x = PLANE + d - gone; s.ball.y = at(gone); return; }
      const c = s.playerY + PH / 2, out = d + PLANE - LAST, end = Math.min(gone, out);
      for (let z = d; ; z = Math.min(end, z + 3)) {   // at the paddle, and the last 16 px beside it, as in Pong against the computer
        if (Math.abs(at(z) - c) <= SIDE) {
          const y = at(z), a = clamp((y - c) / (PH / 2), -1, 1), sp = Math.min(TOP, Math.hypot(cur.vx, cur.vy) * 1.025 + 4);
          author({ k: 'h', y, vx: sp * Math.cos(a), vy: sp * Math.sin(a), p: 0, sc: cur.sc.slice(), py: s.playerY });
          s.ball.x = PLANE; s.ball.y = y; o.on('hit', 0); return;
        }
        if (z >= end) break;
      }
      s.ball.x = PLANE + d - gone; s.ball.y = at(gone);
      if (gone < out) return;
      ghost = { x: s.ball.x, y: cur.y + cur.vy * gone / cur.vx, vx: -cur.vx, vy: cur.vy, at: t };
      const sc = cur.sc.slice(); sc[1 - me]++;
      if (sc[1 - me] >= WIN) author({ k: 'e', y: H / 2, vx: START, vy: 0, p: 0, sc }); else author(serve(sc, SERVE_MS));
    }
    function attack(t) {
      const b = place(t); s.ball.x = b.x; s.ball.y = b.y;
      if (!settle || t < settle.at + settle.ms) return;
      const e = settle.e;
      if (e.k === 'h') {   // it left their paddle: make it touch
        if (num(e.py, 0, H - PH)) { peer.y = e.py; peer.at = t; }
        s.aiY = clamp(s.aiY, e.y - SIDE, e.y - PH + SIDE); s.aiY = clamp(s.aiY, 0, H - PH);
        s.ball.x = FAR; s.ball.y = e.y; o.on('hit', 1);
      } else ghost = { x: FAR, y: cur.y + cur.vy * dist(cur) / cur.vx, vx: cur.vx, vy: cur.vy, at: t };
      adopt(e, t);
    }
    return {
      s, peer,
      get state() { return state; }, get m() { return m; }, get event() { return cur; }, get ready() { return ready; },
      slack, lags,
      target(y) { target = typeof y === 'number' ? y : null; if (target != null) key = 0; },
      key(d) { key = d; },
      // one picture. Returns true while something moves
      step(dtMax) {
        const t = now(), gap = last ? t - last : 16; last = t;
        const dt = Math.min(gap / 1000, dtMax || .033);
        paddle(dt);
        if (state === 'play' && cur) {
          // a stutter must not cost the ball: the flight I have to return waits with me, and after a real gap it waits a moment more
          const lost = t - Math.max(t - gap, took);
          if (cur.to === me && lost > 60) { t0 += lost - 17; if (lost > 700) { t0 += 900; hold = t + 900; } }
          if (cur.to === me) defend(t); else attack(t);
          s.count = cur.n === 0 && t < t0 ? Math.max(1, Math.ceil((t0 - t) / 1000 - .2)) : 0;
        }
        if (ghost) {
          const z = (t - ghost.at) / 1000, x = ghost.x + ghost.vx * z;
          if (x < -R - 2 || x > W + R + 2) { ghost = null; if (state === 'over') s.ball.x = -50; }
          else { s.ball.x = x; s.ball.y = fold(ghost.y + ghost.vy * z); }
        }
        if (!stopped && state === 'play') {
          // each message is counted twice on our plan, so say where the paddle is only when the other phone would draw it wrong
          const q = t - sentAt, off = Math.abs(s.playerY - coast(sentY, sentV, q)), mine = cur && cur.to === me, un = cur && cur.by === me && peer.seen < cur.n;
          if (off > (mine ? 10 : 24) && q >= (mine ? 90 : 200) || off > 3 && vel === 0 && q >= 250 || un && q >= clamp(peer.rtt + 350, 400, 1200) || q >= 500) packet();
        }
        return state === 'play' || !!ghost;
      },
      get holding() { return hold > now(); },
      hello() { packet({ x: 1 }); },
      setReady() { if (state === 'over' && ready <= m) { m++; cur = null; s.score = s.conceded = 0; lags.length = Math.min(lags.length, 3); setState('wait'); o.on('score', false); } ready = m; packet(); begin(); },
      setAway(x) { if (away === x) return; away = x; packet(); },
      bye() { packet({ b: 1 }); },
      stop() { stopped = true; },
      since() { return peer.away ? now() - peer.awayAt : now() - peer.heard; },
      receive(p) {
        const t = now();
        if (!p || typeof p !== 'object') return;
        if (p.v !== VER) { if (num(p.v, 0, 1e6) && p.s === 1 - me && !peer.old) { peer.old = true; o.on('version', p.v > VER); } return; }
        if (p.s === me) { if (typeof p.i === 'string' && p.i !== o.sid && num(p.j, 0, 1e15) && (p.j > o.joined || (p.j === o.joined && p.i > o.sid))) o.on('taken'); return; }
        if (p.s !== 1 - me || typeof p.i !== 'string' || !num(p.t, 0, 1e15)) return;
        // PONG2: from an earlier visit of theirs, or older than what we have. "I left" too: a late one must not end a match that goes on
        if (peer.sid && p.i !== peer.sid) { if (!(num(p.j, 0, 1e15) && (p.j > peer.joined || p.j === peer.joined && p.i > peer.sid))) return; peer.seen = -1; peer.t = 0; }
        if (p.i === peer.sid && p.t < peer.t) return;
        const was = peer.here;
        if (p.b) { peer.sid = p.i; peer.joined = num(p.j, 0, 1e15) ? p.j : 0; peer.t = p.t; peer.tAt = t; peer.here = false; peer.ready = 0; peer.heard = -1e9; if (was) o.on('bye'); return; }
        peer.sid = p.i; peer.joined = p.j; peer.here = true; peer.heard = t; peer.t = p.t; peer.tAt = t;
        if (num(p.k, -1, 1e5) && p.m === m) peer.seen = p.k;
        if (!!p.a !== peer.away) { peer.away = !!p.a; peer.awayAt = t; o.on('away', peer.away); }
        if (num(p.y, 0, H - PH)) { peer.y = p.y; peer.q = num(p.q, -600, 600) ? p.q : 0; peer.at = t; }
        if (num(p.o, 0, 1e15) && num(p.d, 0, 60000)) { const r = t - p.o - p.d; if (r >= 0 && r < 5000) peer.rtt = peer.rtt ? peer.rtt * .8 + r * .2 : r; }
        // they are a match ahead (a result reached them that we missed)
        if (Number.isInteger(p.m) && p.m === m + 1 && state === 'wait') { m = p.m; cur = null; ready = 0; s.score = s.conceded = 0; setState('wait'); o.on('score', false); }
        if (Number.isInteger(p.r)) { const r = p.r; if (r !== peer.ready) { peer.ready = r; o.on('ready', r); } }
        if (!was) o.on('here');
        if (p.x) packet();   // they just came in: tell them where we are
        hear(p.e); begin();
        // the last point may have got lost on the way: say it again to a phone that is still playing on. And they may be a match ahead of me
        if (state === 'over' && cur && p.m === m && num(p.k, -1, 1e5) && p.k < cur.n && t - sentAt >= 180) packet();
        if (state === 'play' && Number.isInteger(p.m) && p.m > m) o.on('ahead');
      }
    };
  }

  /* ---------------------------------------------------------------- the line: one socket, two topics */
  const doc = global.document;
  const SB = () => { try { return global.WBW_SB && WBW_SB.session && WBW_SB.session() ? WBW_SB : null; } catch (e) { return null; } };
  const uid = () => { const b = SB(); try { return b ? String(b.session().user && b.session().user.id || b.getUser().id) : null; } catch (e) { return null; } };
  const token = () => { try { return SB().session().access_token || ''; } catch (e) { return ''; } };
  function createLine(on) {
    let ws = null, ref = 0, beat = 0, again = 0, tries = 0, live = true, tok = '', refused = 0, asked = 0, heard = 0, okAt = 0, want = [];
    const joined = new Map();   // topic -> join ref, ok
    const clock = () => global.performance.now();
    const say = (topic, event, payload, jr) => { if (ws && ws.readyState === 1) try { ws.send(JSON.stringify({ topic, event, payload, ref: String(++ref), join_ref: jr })); } catch (e) { } return String(ref); };
    const TRIES = 8, SILENT = 10000;   // PONG2: a join without an answer counts as lost after 10 s; after eight more tries in a row it says so and waits for a tap
    function drop() { clearTimeout(beat); joined.forEach(j => clearTimeout(j.t)); joined.clear(); asked = 0; if (ws) { ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null; try { ws.close(); } catch (e) { } ws = null; } }
    function later() {
      const up = joined.size; if (okAt && clock() - okAt > SILENT) tries = 0;   // it had held
      okAt = 0; drop(); if (up) on.down();
      if (!live || again || !want.length || doc.hidden) return;
      if (tries >= TRIES) return on.stuck();
      again = setTimeout(open, Math.min(15000, 500 * Math.pow(2, tries++)));
    }
    function join(topic) { const jr = String(ref + 1), j = { jr, ok: false, t: setTimeout(() => { if (joined.get(topic) === j && !j.ok) later(); }, SILENT) }; joined.set(topic, j); say(topic, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, private: true }, access_token: tok }, jr); }
    function pulse() {
      const t = token(); if (t && t !== tok) { tok = t; joined.forEach((j, topic) => say(topic, 'access_token', { access_token: t }, j.jr)); }
      asked = clock(); say('phoenix', 'heartbeat', {});
      clearTimeout(beat); beat = setTimeout(() => { if (asked) later(); else pulse(); }, 25000);
    }
    function open() {
      clearTimeout(again); again = 0; drop(); tok = token();
      const b = SB(); if (!live || !b || !tok || !want.length || doc.hidden) return;
      try { ws = new WebSocket(b.url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(b.anonKey) + '&vsn=1.0.0'); } catch (e) { return later(); }
      ref = 0; beat = setTimeout(later, 10000); ws.onclose = ws.onerror = later;
      ws.onopen = () => { want.forEach(join); clearTimeout(beat); pulse(); };
      ws.onmessage = ev => {
        let x; try { x = JSON.parse(ev.data); } catch (e) { return; }
        heard = clock(); asked = 0;
        const j = x && joined.get(x.topic); if (!j) return;
        if (x.event === 'phx_reply' && x.ref === j.jr) {
          if (x.payload && x.payload.status === 'ok') { j.ok = true; clearTimeout(j.t); okAt = clock(); refused = 0; on.up(x.topic.slice(9)); return; }
          const topic = x.topic, first = !refused++;
          drop(); Promise.race([Promise.resolve(first && b.refresh ? b.refresh() : 0), new Promise(r => setTimeout(r, SILENT))]).catch(() => { }).then(() => { if (!live || ws) return; if (first) open(); else { on.refused(topic.slice(9)); if (want.length) later(); } });
        } else if (x.event === 'phx_error' || x.event === 'phx_close') { if (x.ref == null || String(x.ref) === j.jr) later(); }   // PONG2: the server closes a join we left with a delay and names it by its number; the new join on the same topic stays
        else if (x.event === 'broadcast' && x.payload) on.message(x.topic.slice(9), x.payload.event, x.payload.payload);
      };
    }
    const wake = () => { if (!doc.hidden && live && want.length) { tries = refused = 0; if (!ws) open(); else if (clock() - heard > 4000) api.check(); } };
    doc.addEventListener('visibilitychange', wake); global.addEventListener('online', wake);
    const api = {
      // the topics this screen needs now
      want(list) {
        const next = list.map(x => 'realtime:' + x), old = want; want = next; if (next.join() !== old.join()) tries = 0;
        if (!next.length) { clearTimeout(again); again = 0; drop(); return; }
        if (!ws) { if (!again) open(); return; }
        if (ws.readyState !== 1) return;   // still opening: it joins what is wanted then
        old.filter(x => next.indexOf(x) < 0 && joined.has(x)).forEach(x => { clearTimeout(joined.get(x).t); say(x, 'phx_leave', {}, joined.get(x).jr); joined.delete(x); });
        next.filter(x => !joined.has(x)).forEach(join);
      },
      send(topic, event, payload) { const j = joined.get('realtime:' + topic); if (j && j.ok) say('realtime:' + topic, 'broadcast', { type: 'broadcast', event, payload }, j.jr); },
      ok(topic) { const j = joined.get('realtime:' + topic); return !!(j && j.ok) && clock() - heard < 6000; },
      joined(topic) { const j = joined.get('realtime:' + topic); return !!(j && j.ok); },
      get stuck() { return !ws && !again && tries >= TRIES; },
      retry() { tries = refused = 0; if (!ws) open(); },
      // ask the server for a sign of life; no answer in 3 s means the line is dead
      check() { if (!ws || ws.readyState !== 1 || asked) return; pulse(); const mine = ws; setTimeout(() => { if (ws === mine && asked) later(); }, 3000); },
      end() { live = false; clearTimeout(again); drop(); doc.removeEventListener('visibilitychange', wake); global.removeEventListener('online', wake); }
    };
    return api;
  }

  /* ---------------------------------------------------------------- words on screen */
  const T = {
    title: 'PONG', back: 'BACK', liveH: 'PLAY A GENERAL', liveSub: 'Live, both of you at once. First to 5 points.',
    pick: 'CHALLENGE', pickH: 'Choose a fellow soldier', none: 'No fellow soldiers yet. Add them in Online Mode.',
    findH: 'OR PLAY ANY GENERAL', find: 'FIND AN OPPONENT', looking: 'Looking for a general', lookingS: 'Good for 30 minutes. The match shows here.', cancel: 'CANCEL',
    gamesH: 'YOUR GAMES', invited: 'Wants to play', sent: 'Challenge sent', open: 'Ready to play', over: 'Finished', unplayed: 'Not played',
    accept: 'ACCEPT', decline: 'DECLINE', join: 'JOIN', view: 'OPEN',
    err: 'Could not do that. Check your connection and try again.', load: 'Loading…',
    errs: { ab_not_soldier: 'You can only challenge your fellow soldiers.', ab_rate: 'Too many new games today. Try again tomorrow.', ab_cap: 'You have too many games open. Finish one first.', ab_cap_them: 'They have too many games open.', ab_over: 'This game is over.', ab_not_found: 'This game is over.', ab_kind: 'Online Pong is not open yet.' },
    sentTo: n => 'Challenge sent to ' + n + '.', sentSub: 'The match opens here when they accept. You can leave and come back.', unsend: 'CANCEL CHALLENGE',
    declined: n => n + ' declined.', called: 'The challenge was cancelled.',
    waitFor: n => 'Waiting for ' + n + '.', waitSub: 'It starts when you are both here.',
    here: n => n + ' is here.', ready: 'READY', isReady: 'You are ready.', gone: n => n + ' left.',
    drag: 'Drag anywhere to move your paddle.', keys: 'Move the mouse, or use the up and down arrows.',
    slow: n => 'Waiting for ' + n + '…', away: n => n + ' stepped away.', left: s => s + ' s', line: 'Reconnecting…', stuck: 'No connection.', stuckMenu: 'No connection. Go back and open Pong again.', retry: 'TRY AGAIN',
    win: 'YOU WIN', lose: 'YOU LOSE', games: (a, b) => 'Games ' + a + '-' + b, again: 'PLAY AGAIN', leave: 'LEAVE', leaveAsk: 'Leave this match?', leaveSub: 'It counts as a loss.', keep: 'KEEP PLAYING',
    leftWin: n => n + ' left.', leftLose: 'You were gone too long.', lost: 'No connection. The match stopped.',
    taken: 'You opened this match on another screen.', old: 'Refresh the page to play online.', theyOld: n => n + ' needs to refresh the page.', get: 'Get ready'
  };
  const CSS = `
  .wpo{box-sizing:border-box;position:relative;width:100%;max-width:560px;margin:0 auto;height:100%;display:flex;flex-direction:column;background:var(--ink-navy,#0a0d1d);color:var(--cream,#efe6cc);border:2px solid var(--bronze,#8a6d2f);border-radius:10px;overflow:hidden;font-family:var(--font-body,"Alegreya",Georgia,serif);-webkit-tap-highlight-color:transparent}
  .wpo *{box-sizing:border-box}.wpo [hidden]{display:none!important}
  .wpo-head{flex:none;display:flex;align-items:center;gap:8px;padding:6px 8px;border-bottom:1px solid var(--bronze-dk,#5d4a1e);min-height:52px}
  .wpo-head h2{flex:1 1 auto;margin:0;text-align:center;font:700 19px/1.2 var(--font-head,"Cinzel",serif);letter-spacing:2px;color:var(--gold-hi,#f0c75e)}
  .wpo-hbtn{font:700 12px/1.2 var(--font-head,"Cinzel",serif);letter-spacing:1px;background:var(--wood,#241708);color:var(--gold-hi,#f0c75e);border:1px solid var(--bronze,#8a6d2f);border-radius:6px;min-height:44px;min-width:76px;padding:6px 10px;cursor:pointer}
  .wpo-slot{min-width:76px;display:flex;justify-content:flex-end}
  .wpo-body{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
  .wpo-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;padding:12px;-webkit-overflow-scrolling:touch}
  .wpo-sec{border:1px solid var(--bronze-dk,#5d4a1e);border-radius:8px;padding:12px;background:rgba(36,23,8,.45)}
  .wpo-now{margin-bottom:12px;padding:4px 12px;border-color:var(--gold,#d4af37)}
  .wpo-k{font:700 13px/1.3 var(--font-head,"Cinzel",serif);letter-spacing:1.5px;color:var(--gold-hi,#f0c75e);margin:0 0 6px}
  .wpo-k2{font:11px/1.3 var(--font-head,"Cinzel",serif);letter-spacing:1.5px;color:var(--cream-dim,#b3a888);margin:16px 0 4px}
  .wpo-sub{font-size:14px;line-height:1.35;color:var(--cream-dim,#b3a888);margin:0}
  .wpo-big{display:block;width:100%;min-height:48px;margin-top:12px;font:700 15px/1.2 var(--font-head,"Cinzel",serif);letter-spacing:2px;background:var(--bronze-dk,#5d4a1e);color:var(--parchment,#e9dcba);border:2px solid var(--gold,#d4af37);border-radius:8px;cursor:pointer}
  .wpo-big.alt{background:var(--wood,#241708);color:var(--gold-hi,#f0c75e);border-color:var(--bronze,#8a6d2f)}.wpo-big[disabled]{opacity:.5;cursor:default}
  .wpo-row{display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--bronze-dk,#5d4a1e);min-height:56px}.wpo-row:last-child{border-bottom:0}
  .wpo-who{flex:1 1 auto;min-width:0}.wpo-who b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wpo-who span{display:block;font-size:13px;color:var(--cream-dim,#b3a888)}.wpo-who .hot{color:var(--gold-hi,#f0c75e)}
  .wpo-row button{flex:none;min-height:44px;min-width:44px;padding:6px 12px;font:700 12px/1.2 var(--font-head,"Cinzel",serif);letter-spacing:1px;border-radius:6px;border:1px solid var(--bronze,#8a6d2f);background:var(--wood,#241708);color:var(--gold-hi,#f0c75e);cursor:pointer}
  .wpo-msg{min-height:20px;font-size:14px;color:#ff9aa2;margin:8px 0 0}
  .wpo-game{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;outline:none}
  .wpo-hud{flex:none;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px;padding:6px 12px}
  .wpo-side{min-width:0}.wpo-side.them{text-align:right}
  .wpo-nm{display:block;font:700 13px/1.3 var(--font-head,"Cinzel",serif);letter-spacing:.5px;color:#f0c75e;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.them .wpo-nm{color:#e98266}
  .wpo-pts{font:700 28px/1 var(--font-head,"Cinzel",serif);font-variant-numeric:tabular-nums;color:#f0c75e}.wpo-pts i{font-style:normal;color:var(--cream-dim,#b3a888);padding:0 8px}.wpo-pts b+i+b{color:#e98266}
  .wpo-court{position:relative;flex:0 1 auto;min-height:0;aspect-ratio:3/4;max-width:100%;margin:0 auto;width:100%}
  .wpo-court canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}
  .wpo-tip{flex:1 1 0;min-height:22px;display:flex;align-items:center;justify-content:center;text-align:center;padding:2px 12px;font-size:14px;color:var(--cream-dim,#b3a888)}
  .wpo-say{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(290px,88%);text-align:center;background:rgba(10,13,29,.94);border:2px solid var(--bronze,#8a6d2f);border-radius:10px;padding:16px;z-index:3}
  .wpo-say.bare{background:none;border:0;padding:0;top:36%;pointer-events:none}
  .wpo-say h3{margin:0 0 4px;font:700 20px/1.25 var(--font-head,"Cinzel",serif);letter-spacing:1px;color:var(--gold-hi,#f0c75e);overflow-wrap:anywhere}.wpo-say.bare h3{font-size:72px;letter-spacing:0;text-shadow:0 3px 12px #000}.wpo-say.small{top:22%}.wpo-say.small h3{font-size:24px}
  .wpo-say p{margin:0;font-size:15px;line-height:1.35}
  .wpo-toast{position:absolute;left:8px;right:8px;top:8px;z-index:4;padding:8px 12px;border-radius:8px;background:rgba(27,33,64,.96);border:1px solid #2a3260;font-size:15px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;pointer-events:none}
  @media (orientation:landscape) and (max-height:520px){
    .wpo{max-width:none;border-radius:0}
    .wpo.in .wpo-head{position:absolute;inset:0 0 auto;border:0;z-index:5;pointer-events:none}.wpo.in .wpo-head>*{pointer-events:auto}.wpo.in .wpo-head h2{visibility:hidden}
    .wpo-game{display:grid;grid-template-columns:1fr auto 1fr;grid-template-rows:1fr;align-items:center}
    .wpo-hud{display:contents}.wpo-hud .wpo-side{grid-row:1;padding:52px 14px 0}.wpo-side.me{grid-column:1;text-align:right}.wpo-side.them{grid-column:3;text-align:left}
    .wpo-pts{display:none}.wpo-side::after{content:attr(data-n);display:block;font:700 44px/1.1 var(--font-head,"Cinzel",serif);color:#f0c75e}.wpo-side.them::after{color:#e98266}
    .wpo-court{grid-column:2;grid-row:1;height:100%;width:auto}.wpo-tip{display:none}
  }`;

  /* ---------------------------------------------------------------- the screens */
  const el = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const nameOf = x => String(x || 'General').slice(0, 40);
  const noTr = n => { n.setAttribute('data-noi18n', ''); return n; };
  const why = e => { const k = (/ab_[a-z_]+/.exec(String(e && e.message || '')) || [])[0]; return k && T.errs[k] || T.err; };
  const rpc = (name, args) => { const b = SB(); return b ? Promise.resolve().then(() => b.rpc(name, args || {})) : Promise.reject(new Error('signed out')); };
  const wins = (moves, side) => (moves || []).filter(x => String(x).slice(0, 2) === side + ':').length;
  const played = moves => (moves || []).filter(x => /^[wb]:/.test(x));

  let VIEW = null;
  function close() { if (VIEW) { const v = VIEW; VIEW = null; v.close(); } }

  // Claim only the Arcade mount being opened. The portal, alert, cabinet and
// tournament loaders can all finish asynchronously. Switch at mount time.
function claimScreen(host, incoming) {
  const pong = global.WBW_PONG?.current?.();
  const words = host.__wgw;
  function stay(text) {
    if (typeof global.toast === 'function') global.toast(text);
    else global.alert(text);
    throw Object.assign(new Error(text), {back:true});
  }
  if (pong?.room?.busy()) stay('Finish your live Pong match before switching games.');
  if (incoming !== 'words' && words && host.contains(words.el) && !words.el.hidden) {
    words.hide();
    if (!words.el.hidden) stay('Finish the Words quiz before switching games.');
  }
  if (pong && host.contains(pong.root)) global.WBW_PONG.close();
  if (host.querySelector('.wbab-root')) global.WBW_AB_UI.close();
  if (host.querySelector('.wbdu-root')) global.WBW_DUO_UI.close();
}
function soleScreen(root) {
  if (!root.isConnected || !root.getClientRects().length || root.closest('[hidden],[inert]')) return false;
  const boards = root.parentNode.querySelectorAll(':scope > :is(.wbab-root,.wbdu-root,.wgw-root,.wbpo-root)');
  return !Array.from(boards).some(b=>b!==root && b.getClientRects().length);
}

  function open(host, opts) {
    claimScreen(host,'pong');host.__boardTicket=null;
    opts = opts || {}; close();

    const me = uid(); if (!me) throw new Error('signed out');
    const cab = host.querySelector('.wbwa-root'), shown = cab ? cab.style.display : '';
    const root = el('div', 'wpo wbpo-root'); root.setAttribute('data-game', 'pong');
    const style = el('style'); style.textContent = CSS; root.append(style);
    const head = el('div', 'wpo-head'), slot = el('span', 'wpo-slot'), body = el('div', 'wpo-body');
    const backB = btn('wpo-hbtn', T.back, () => back());
    head.append(backB, el('h2', '', T.title), slot); root.append(head, body);
    if (cab) cab.style.display = 'none';
    host.append(root);

    let screen = '', room = null, dead = false, visible = true, epoch = 0, toastT = 0, ringT = 0, rung = true, chatCache = null;
    const mine = 'pongme:' + me;
    const line = createLine({
      up(topic) { if (topic === mine) { if (screen === 'menu') refresh(); else if (screen === 'sent') reread(); } else if (room && topic === room.topic) room.up(); },
      down() { if (room) room.down(); },
      stuck() { if (room) room.down(); else say(T.stuckMenu); },
      refused(topic) { if (room && topic === room.topic) reread(); },
      message(topic, event, p) {
        if (topic === mine && event === 'ring') { if (screen === 'menu') refresh(p && p.s === 'active' ? p.id : null); else if (screen === 'sent' && p && p.id === sentId) reread(); return; }
        if (room && topic === room.topic) { if (event === 'p') room.match.receive(p); else if (event === 'chat') { rung = true; if (chatLoad && !ringT) ringT = setTimeout(() => { ringT = 0; if (chatLoad) chatLoad(); }, 250); } }
      }
    });
    // The Arcade's own chat. It looks for new lines on a timer; here it only reaches the server when the other phone rang.
    let chat = null, chatLoad = null, seenId = 0, newsOn = false;
    // It lives only as long as a match's room.
    function chatOn(id) {
      if (!global.WBW_ARCADE_CHAT) return;
      try {
      chat = global.WBW_ARCADE_CHAT.create({
        host: root, btnClass: 'wpo-hbtn', title: () => room ? room.them : '',
        rpc(name, args) {
          if (name === 'arcade_chat_list') {
            if (!rung && chatCache) return Promise.resolve(Object.assign({}, chatCache, { messages: [], removed: [] }));
            rung = false;
            return rpc(name, args).then(r => { chatCache = r; news(r); return r; }, e => { rung = true; throw e; });
          }
          return rpc(name, args).then(r => { rung = true; if (room) line.send(room.topic, 'chat', { n: r && r.id }); return r; });
        }
      });
      slot.append(chat.button);
      // a ring reads at once instead of on the next look
      chat.setGame(id);
      chatLoad = () => { if (!chat || !room) return; if (chat.isOpen()) chat.show(); else rpc('arcade_chat_list', { p_game: room.id, p_after: seenId }).then(r => { news(r); }, () => { }); };
      } catch (e) { chat = null; }
    }
    function news(r) {
      const list = r && Array.isArray(r.messages) ? r.messages : [], first = !newsOn; newsOn = true; let line2 = null;
      list.forEach(x => { if (+x.id > seenId) { seenId = +x.id; if (!x.mine && !x.removed) line2 = String(x.body || ''); } });
      if (line2 && room && !first && !(chat && chat.isOpen())) toast(room.them + ': ' + line2);
    }
    function toast(text) {
      if (!room || !room.court) return; clearTimeout(toastT);
      let t = room.court.querySelector('.wpo-toast'); if (!t) { t = noTr(el('div', 'wpo-toast')); t.setAttribute('role', 'status'); room.court.append(t); }
      t.textContent = text; toastT = setTimeout(() => t.remove(), 5000);
    }

    /* ---- menu ---- */
    let find = null, games = null, now = null, msg = null, sentId = null, list = [], seeking = false, seekOk = true;
    const say = t => { if (msg) msg.textContent = t || ''; };
    function show(name) { screen = name; epoch++; body.replaceChildren(); root.classList.toggle('in', name === 'room'); }
    function lines() { if (dead) return; line.want(!visible && !room ? [] : room ? [room.topic] : [mine]); }
    function leaveRoom() { if (room) { room.end(); room = null; } if (chat) { chat.destroy(); chat = chatLoad = null; } seenId = 0; newsOn = false; rung = true; chatCache = null; }
    function menu(note) {
      leaveRoom(); show('menu'); lines();
      const sc = el('div', 'wpo-scroll'), sec = el('div', 'wpo-sec');
      sec.append(el('p', 'wpo-k', T.liveH), el('p', 'wpo-sub', T.liveSub), btn('wpo-big', T.pick, pick));
      now = el('div', 'wpo-sec wpo-now'); now.hidden = true; sc.append(now);   // who waits for you comes first
      find = el('div'); msg = el('p', 'wpo-msg', note || ''); msg.setAttribute('role', 'status'); games = el('div'); sec.append(find, msg, games);window.WBW_ROOMS?.buttons(sec,'pong'); sc.append(sec); body.append(sc);
      paint(); refresh();
    }
    function refresh(started) {
      const at = epoch;
      return rpc('arcade_list').then(d => {
        if (dead || at !== epoch || screen !== 'menu') return;
        list = (d && Array.isArray(d.games) ? d.games : []).filter(g => g && g.kind === 'pong' && typeof g.id === 'string');
        const was = seeking; seekOk = !!d && Array.isArray(d.seeking); seeking = seekOk && d.seeking.indexOf('pong') >= 0;
        // looking, and somebody turned up: go straight in
        const g = started && was && !seeking && list.find(x => x.id === started && x.via === 'match' && x.state !== 'over');
        if (g) enter(g.id, true); else paint();
      }, () => { if (!dead && at === epoch) say(T.err); });
    }
    function row(name, sub, hot, buttons) {
      const r = el('div', 'wpo-row'), w = el('div', 'wpo-who'); w.append(noTr(el('b', '', name)), el('span', hot ? 'hot' : '', sub)); r.append(w); buttons.forEach(b => r.append(b)); return r;
    }
    const act = (b, p) => { b.disabled = true; say(''); return p.catch(e => { b.disabled = false; if (!dead) say(why(e)); throw e; }); };
    function paint() {
      if (screen !== 'menu') return;
      find.replaceChildren(); games.replaceChildren(); now.replaceChildren(); now.hidden = true;
      if (seekOk) {
        if (seeking) find.append(row(T.looking, T.lookingS, false, [btn('', T.cancel, e => act(e.target, rpc('arcade_seek_cancel', { p_kind: 'pong' })).then(() => refresh(), () => { }))]));
        else find.append(el('p', 'wpo-k2', T.findH), btn('wpo-big alt', T.find, e => act(e.target, rpc('arcade_seek', { p_kind: 'pong' })).then(d => { if (dead || screen !== 'menu') return; if (d && d.matched && d.game) enter(d.game.id, true); else refresh(); }, () => { })));
      }
      list.slice(0, 12).forEach(g => {
        const n = nameOf(g.opponent_name), live = g.state === 'yours' || g.state === 'theirs';
        if (g.state === 'invited') now.append(row(n, T.invited, true, [btn('', T.accept, e => act(e.target, rpc('arcade_respond', { p_game: g.id, p_accept: true })).then(() => enter(g.id, true), () => refresh())), btn('', T.decline, e => act(e.target, rpc('arcade_respond', { p_game: g.id, p_accept: false })).then(() => refresh(), () => refresh()))]));
        else if (g.state === 'sent') games.append(row(n, T.sent, false, [btn('', T.view, () => sent(g.id, n))]));
        else if (live) now.append(row(n, T.open, true, [btn('', T.join, () => enter(g.id))]));
        else games.append(row(n, !g.winner && g.reason === 'timeout' ? T.unplayed : T.over + (g.winner ? ' · ' + (g.winner === g.my_side ? 'You win' : 'You lose') : ''), false, []));
      });
      now.hidden = !now.firstChild; if (games.firstChild) games.prepend(el('p', 'wpo-k2', T.gamesH));
    }
    function pick() {
      show('pick'); lines(); const at = epoch;
      const sc = el('div', 'wpo-scroll'), sec = el('div', 'wpo-sec'), box = el('div'); msg = el('p', 'wpo-msg');
      sec.append(el('p', 'wpo-k', T.pickH), box, msg); sc.append(sec); body.append(sc); box.append(el('p', 'wpo-sub', T.load));
      rpc('fs_list').then(d => {
        if (dead || at !== epoch) return; box.replaceChildren();
        const all = (d && Array.isArray(d.soldiers) ? d.soldiers : []).filter(x => x && typeof x.id === 'string');
        if (!all.length) box.append(el('p', 'wpo-sub', T.none));
        all.forEach(x => box.append(row(nameOf(x.name || x.username), x.username ? '@' + nameOf(x.username) : '', false, [btn('', T.pick, e =>
          act(e.target, rpc('arcade_challenge', { p_kind: 'pong', p_opponent: x.id })).then(g => { if (!dead && at === epoch && g) sent(g.id, nameOf(x.name || x.username)); }, () => { }))])));
      }, () => { if (!dead && at === epoch) box.replaceChildren(el('p', 'wpo-sub', T.err)); });
    }
    /* ---- my challenge is out ---- */
    let sentName = '';
    function sent(id, n) {
      leaveRoom(); sentId = id; sentName = n; show('sent'); lines();
      const sc = el('div', 'wpo-scroll'), sec = el('div', 'wpo-sec'); msg = el('p', 'wpo-msg');
      sec.append(noTr(el('p', 'wpo-k', T.sentTo(n))), el('p', 'wpo-sub', T.sentSub), btn('wpo-big alt', T.unsend, e => act(e.target, rpc('arcade_respond', { p_game: id, p_accept: false })).then(() => menu(), () => reread())), msg);
      sc.append(sec); body.append(sc); reread();
    }
    function reread() {   // what became of the game on screen
      const id = room ? room.id : sentId, at = epoch; if (!id) return;
      rpc('arcade_game', { p_game: id }).then(g => {
        if (dead || at !== epoch) return;
        if (screen === 'sent') { if (g.status === 'active') enter(id, true); else if (g.status !== 'invited') menu(g.status === 'declined' ? T.declined(sentName) : T.called); }
        else if (room) room.row(g);
      }, e => { if (!dead && at === epoch && /ab_not_found/.test(String(e && e.message))) menu(T.errs.ab_over); });
    }
    /* ---- the court ---- */
    function enter(id, fresh) {
      leaveRoom(); show('room'); const at = epoch;
      body.append(el('p', 'wpo-sub', T.load)); body.lastChild.style.padding = '16px';
      const ask = again => Promise.race([rpc('arcade_game', { p_game: id }), new Promise((_, no) => setTimeout(() => no(new Error('silent')), 10000))]).catch(e => { if (again && !dead && at === epoch && /^silent$/.test(String(e && e.message))) return ask(false); throw e; });   // PONG2
      ask(true).then(g => {
        if (dead || at !== epoch) return;
        if (!g || g.kind !== 'pong' || (g.status !== 'active' && g.status !== 'finished')) return menu(g && g.status === 'invited' ? '' : T.errs.ab_over);
        room = createRoom(g, fresh); const on = line.joined(room.topic); lines(); chatOn(g.id); if (on) room.up();   // Play Again after somebody left: the line never went away, so nobody else says hello
      }, e => { if (!dead && at === epoch) menu(why(e)); });
    }
    function createRoom(g, fresh) {
      const id = g.id, seat = g.my_side === 'b' ? 0 : 1, other = seat ? 'b' : 'w', them = nameOf((g.my_side === 'w' ? g.black : g.white).name || (g.my_side === 'w' ? g.black : g.white).username);
      const topic = 'pong:' + id, clock = () => global.performance.now();
      let moves = g.moves || [], raf = 0, ended = false, told = false, leftWhy = '', cardKey = '', downAt = 0, checkAt = 0, bookedM = 0, over = null, ahead = false, readAt = -1e9;
      let hud = [], bookT = 0;
      body.replaceChildren();
      const game = el('div', 'wpo-game'), top = el('div', 'wpo-hud'), a = el('div', 'wpo-side me'), b = el('div', 'wpo-side them'), pts = el('div', 'wpo-pts');
      a.append(el('span', 'wpo-nm', 'You')); b.append(noTr(el('span', 'wpo-nm', them)));
      const p1 = el('b', '', '0'), p2 = el('b', '', '0'); pts.append(p1, el('i', '', '-'), p2); pts.setAttribute('aria-live', 'polite');
      top.append(a, pts, b);
      const court = el('div', 'wpo-court'), canvas = el('canvas'), card = el('div', 'wpo-say'), tip = el('div', 'wpo-tip', global.matchMedia && global.matchMedia('(hover:hover) and (pointer:fine)').matches ? T.keys : T.drag);
      const dpr = clamp(global.devicePixelRatio || 1, 1, 2); canvas.width = W * dpr; canvas.height = H * dpr; canvas.setAttribute('aria-label', 'Pong');
      card.hidden = true; card.setAttribute('role', 'status'); court.append(canvas, card); game.append(top, court, tip); game.tabIndex = 0; body.append(game);
      const ctx = canvas.getContext('2d', { alpha: false });
      const sid = Array.from(global.crypto.getRandomValues(new Uint8Array(6)), x => x.toString(16).padStart(2, '0')).join('');

      const match = createMatch({
        seat, m: played(moves).length + 1, sid, joined: Date.now(), now: clock,
        send: p => line.send(topic, 'p', p),
        on(what, d) {
          if (what === 'state' && d === 'play') line.retry();   // a match begins with all its tries
          if (what === 'score') score();
          else if (what === 'over') { over = d; leftWhy = ''; book(d.m, d.mine, d.theirs, 'score', 0); }
          else if (what === 'here' && !told) { told = true; rpc('pong_here', { p_game: id }).catch(() => { told = false; }); }
          else if (what === 'bye' && match.state === 'play') return finish('left');
          else if (what === 'ahead') ahead = true;
          else if (what === 'taken') return stop(T.taken);
          else if (what === 'version') return stop(d ? T.old : T.theyOld(them));
          paintCard(); run();
        }
      });
      const s = match.s;
      function series(over){return window.WBW_ROOMS?.scoreboard(body,id,over,()=>[s.score===WIN-1?g.my_side:null,s.conceded===WIN-1?other:null])}
      function score() { series(false);p1.textContent = a.dataset.n = s.score; p2.textContent = b.dataset.n = s.conceded; }
      score();
      // tell the server how match n ended. Both phones do; the second one changes nothing
      function book(n, x, y, how, tries) {
        if (bookedM >= n) return;
        rpc('pong_result', { p_game: id, p_n: n, p_mine: x, p_theirs: y, p_how: how }).then(r => { bookedM = Math.max(bookedM, n); if (r && r.moves) { moves = r.moves; series(true);if (how === 'left' && ended && over && over.m === n) said(n); if (!ended || how === 'left') paintCard(); } },
          e => { if (/ab_(stale|over|illegal|not_found)/.test(String(e && e.message)) || tries > 5) return; bookT = setTimeout(() => book(n, x, y, how, tries + 1), [2000, 4000, 8000, 15000, 30000, 60000][tries]); });
      }
      // match n as the server has it. When each of us thinks the other one left, the first report counts, and both cards say so
      function said(n) {
        const k = /^([wb]):(\d)-(\d)$/.exec(played(moves)[n - 1] || ''), iw = g.my_side === 'w'; if (!k) return;
        const x = +(iw ? k[2] : k[3]), y = +(iw ? k[3] : k[2]);
        over = { m: n, mine: x, theirs: y, how: Math.max(x, y) === WIN ? 'score' : k[1] === g.my_side ? 'left' : 'quit' };
        if (over.how === 'left') leftWhy = T.leftWin(them);
      }
      function finish(how) {   // left: they are gone. quit: I go
        if (match.state !== 'play') return;
        const n = match.m; over = { m: n, mine: s.score, theirs: s.conceded, how };
        book(n, s.score, s.conceded, how, 0);
        if (how === 'left') { leftWhy = T.leftWin(them); match.stop(); fresh = false; again(); }
      }
      // a match that ended without a last point: this room starts over with a new one on top of it
      function again() { ended = true; cancelAnimationFrame(raf); raf = 0; paintCard(); }
      function stop(text) { ended = true; match.stop(); cancelAnimationFrame(raf); raf = 0; line.want([]); put('x' + text, text, '', [[T.leave, () => menu()]]); }

      function put(k, h, p, buttons, bare) {
        if (cardKey === k) return; cardKey = k; card.hidden = !k; card.classList.toggle('bare', !!bare); card.classList.toggle('small', bare === 'small'); card.replaceChildren(); if (!k) return;
        const w = (tag, x) => { const n = el(tag, '', x); if (x.indexOf(them) >= 0) noTr(n); card.append(n); }; w('h3', h); if (p) w('p', p);
        (buttons || []).forEach((x, i) => card.append(btn('wpo-big' + (i ? ' alt' : ''), x[0], x[1])));
      }
      const secs = ms => Math.max(0, Math.ceil(ms / 1000));
      const GONE = 20000;
      function paintCard() {
        const st = match.state, w = wins(moves, g.my_side), l = wins(moves, other), t = clock();
        if (asking) return;
        if (over && (st === 'over' || ended)) {
          const won = over.how === 'left' || over.how !== 'quit' && over.mine > over.theirs, line3 = [over.how === 'left' ? leftWhy : over.how === 'quit' ? T.leftLose : over.mine + '-' + over.theirs, w + l > 1 ? T.games(w, l) : ''].filter(Boolean).join(' · ');
          const wait = match.ready > over.m;
          if (body.querySelector('.series-live')?.state) return put('series'+line3,won?T.win:T.lose,line3,[[T.leave,()=>menu()]]);
          if (!ended) put('over' + line3 + wait + match.peer.here + match.peer.ready, won ? T.win : T.lose, line3 + (match.peer.here ? match.peer.ready > over.m ? ' · ' + T.here(them) : '' : ' · ' + T.gone(them)), match.peer.here ? [[T.again, () => { over = null; match.setReady(); paintCard(); run(); }], [T.leave, () => menu()]] : [[T.leave, () => menu()]]);
          else put('ended' + line3, won ? T.win : T.lose, line3, [[T.again, () => enter(id)], [T.leave, () => menu()]]);
          return;
        }
        if (ended) return;
        if (line.stuck && st !== 'play') { put('stuck', T.stuck, '', [[T.retry, () => { line.retry(); paintCard(); }], [T.leave, () => menu()]]); return; }
        if (!line.joined(topic)) { put('line', T.line, '', [[T.leave, () => back()]].slice(st === 'play' ? 1 : 0)); return; }
        if (st === 'wait') {
          if (!match.peer.here) put('wait' + fresh, T.waitFor(them), T.waitSub);
          else if (match.ready !== match.m) put('here' + (match.peer.ready === match.m), T.here(them), '', [[T.ready, () => { match.setReady(); focus(); paintCard(); run(); }]]);
          else put('ready', T.isReady, T.waitFor(them));
          return;
        }
        if (st === 'play') {
          const gone = match.since(), e = match.event;
          if (match.peer.away && gone > 400) put('away' + secs(GONE - gone), T.away(them), T.left(secs(GONE - gone)));
          else if (gone > 1800 && e.to !== seat || gone > 5000) put('slow' + secs(GONE - gone), T.slow(them), gone > 5000 ? T.left(secs(GONE - gone)) : '');
          else if (s.count) put('c' + s.count, String(s.count), '', [], true);
          else if (match.holding) put('get', T.get, '', [], 'small');
          else put('', '');
        }
      }
      function frame() {
        raf = 0; if (ended || dead) return;
        const busy = match.step();
        draw();
        const t = clock();
        if (match.state === 'play') {
          paintCard();
          const gone = match.since();
          if (!line.ok(topic)) { if (t - checkAt > 2500) { checkAt = t; line.check(); } if (!line.joined(topic)) downAt = downAt || t; } else downAt = 0;
          if (gone > 2500 && t - checkAt > 2500) { checkAt = t; line.check(); }
          if (ahead && t - readAt > 2500) { readAt = t; reread(); }   // they are at the next match already: how did this one end?
          if (gone > GONE && line.ok(topic) && !downAt) { finish('left'); return; }
          if (downAt && t - downAt > 45000) { stop(T.lost); return; }
        }
        if (busy || moving) run();
      }
      let moving = false;
      function run() { if (!raf && !ended && !dead && !doc.hidden && visible) raf = requestAnimationFrame(frame); }
      function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const paintP = global.WBW_ARCADE && global.WBW_ARCADE.paintPong; if (paintP) paintP(ctx, s);
      }
      /* hands: on the court the paddle goes to the finger, as in Pong against the computer; beside or below it the paddle moves with the finger */
      let grab = null;
      function box() { const r = canvas.getBoundingClientRect(), h = Math.min(r.height, r.width * H / W), w = h * W / H; return { x: r.left + (r.width - w) / 2, y: r.top + (r.height - h) / 2, w, h, k: H / h }; }
      const aim = e => { if (!grab) return; match.target(grab.abs ? (e.clientY - grab.b.y) * grab.b.k : grab.c + (e.clientY - grab.y) * grab.b.k * 1.15); poke(); };
      function poke() { moving = match.state !== 'play'; clearTimeout(poke.t); if (moving) poke.t = setTimeout(() => { moving = false; }, 600); run(); }
      game.addEventListener('pointerdown', e => {
        if (e.target.closest('button')) return; focus();
        const z = box(); grab = { id: e.pointerId, b: z, y: e.clientY, c: s.playerY + PH / 2, abs: e.clientX >= z.x && e.clientX <= z.x + z.w && e.clientY >= z.y && e.clientY <= z.y + z.h };
        try { game.setPointerCapture(e.pointerId); } catch (x) { } aim(e); e.preventDefault();
      });
      game.addEventListener('pointermove', e => { if (grab && e.pointerId === grab.id) aim(e); else if (!grab && e.pointerType === 'mouse') { const z = box(); match.target((e.clientY - z.y) * z.k); poke(); } });
      const letGo = e => { if (grab && e.pointerId === grab.id) grab = null; };
      game.addEventListener('pointerup', letGo); game.addEventListener('pointercancel', letGo);
      const dir = k => k === 'ArrowUp' || k === 'w' || k === 'W' ? -1 : k === 'ArrowDown' || k === 's' || k === 'S' ? 1 : 0; let held = 0;
      const keydown = e => { if (chat && chat.isOpen()) return; const d = dir(e.key); if (d) { held = d; match.key(d); poke(); e.preventDefault(); e.stopPropagation(); } };
      const keyup = e => { const d = dir(e.key); if (d && d === held) { held = 0; match.key(0); } };
      root.addEventListener('keydown', keydown); root.addEventListener('keyup', keyup);
      function focus() { try { game.focus({ preventScroll: true }); } catch (e) { } }

      /* leaving on purpose, in the middle of a match */
      let asking = false;
      function ask() {
        asking = true; cardKey = '';
        put('ask', T.leaveAsk, T.leaveSub, [[T.keep, () => { asking = false; cardKey = ''; put('', ''); card.hidden = true; paintCard(); focus(); }], [T.leave, () => { asking = false; r.quit(); menu(); }]]);
      }
      const r = {
        id, topic, them, match, court,
        up() { match.hello(); downAt = 0; if (match.state === 'play') reread(); paintCard(); run(); },
        down() { paintCard(); run(); },
        row(x) {   // the server's word, after a gap or a refusal
          moves = x.moves || moves; const done = played(moves);
          if (x.status !== 'active' && x.status !== 'finished') return menu(T.errs.ab_over);
          if (match.state === 'play' && done.length >= match.m) {   // they finished it without me
            said(match.m); match.stop(); again();
          }
        },
        seen(v) { if (match.state === 'play') { match.setAway(!v); if (v) reread(); } else if (v) { match.setAway(false); match.hello(); } else match.bye(); if (v) { paintCard(); run(); } },
        busy: () => match.state === 'play' && !ended, ask, quit() { finish('quit'); match.bye(); match.stop(); ended = true; },
        end() { clearTimeout(poke.t); cancelAnimationFrame(raf); if (!ended && match.state !== 'play') match.bye(); ended = true; match.stop(); root.removeEventListener('keydown', keydown); root.removeEventListener('keyup', keyup); }
      };
      draw(); paintCard(); setTimeout(focus, 0);
      return r;
    }

    function back() {
      if (chat && chat.isOpen()) { chat.hide(); return; }
      if (room && room.busy()) { room.ask(); return; }
      if (screen === 'menu') { close(); if (opts.onClose) opts.onClose(); } else menu();
    }
    /* on screen or not: the page itself, and the Arcade's drawer around it */
    const seen = () => { const v = !doc.hidden && shownNow; if (v === visible) return; visible = v; if (room) room.seen(v); lines(); if (v && !room) { if (screen === 'menu') refresh(); else if (screen === 'sent') reread(); } };
    let shownNow = true;
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(x => { shownNow = x[x.length - 1].isIntersecting; seen(); }) : null; if (io) io.observe(root);
    doc.addEventListener('visibilitychange', seen);
    const goodbye = () => { if (room && !room.busy()) room.match.bye(); };
    global.addEventListener('pagehide', goodbye);
    const view = VIEW = {
      root,
      close() {
        if (room && room.busy()) room.quit();
        leaveRoom(); dead = true; line.end(); clearTimeout(toastT); clearTimeout(ringT); if (io) io.disconnect();
        doc.removeEventListener('visibilitychange', seen); global.removeEventListener('pagehide', goodbye);
        root.remove(); if (cab) cab.style.display = shown;
      },
      get room() { return room; }, get screen() { return screen; }
    };
    if (opts.game) { if (opts.invited) menu(); else enter(opts.game, true); } else menu();
    return view;
  }

  global.WBW_PONG = { open, close, current: () => VIEW, createMatch, T };
})(typeof window !== 'undefined' ? window : this);
