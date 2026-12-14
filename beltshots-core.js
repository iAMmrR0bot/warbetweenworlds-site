/* belt-core.js: the server's side of one online The Belt table. Pure, no I/O. PROPOSED (BELTONLINE1, Dec 14 2026).
 * The rules engine is wow-rules.js, copied byte-for-byte from the live site (wow-rules.a9d50227.js), so the server
 * and every board agree on every move. Exposed as WBW_BELT_ONLINE (global) and module.exports under Node.
 *
 * Hidden information online:
 *  - The board deal comes from a 32-bit seed and is public, so anyone could brute-force the seed and learn the
 *    Tactics deck order and every future roll. So at the deal the deck is reshuffled from a 256-bit secret, and
 *    before EVERY action the engine's rng is re-keyed:  st.rng = HMAC-SHA256(secret, "BELT2|" + st.ply)[0..3].
 *    The secret never leaves the server (belt_state). The game is still a pure function of
 *    (players, seed, secret, actions): replay() rebuilds it exactly.
 *  - A player's view shows their own hand exactly; every other hand only as the table can know it
 *    (st.seen: cards known by kind plus u unknown), no one else's Tactics, no deck order, no rng, no seed, and the
 *    kind a Black Hole took only to the thief and the victim.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.WBW_BELT_ONLINE = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- pure SHA-256 / HMAC (same code as the runner's dice2.mjs) ---------- */
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  function sha256(bytes) {
    var len = bytes.length, total = Math.ceil((len + 9) / 64) * 64, m = new Uint8Array(total);
    m.set(bytes); m[len] = 0x80;
    var dv = new DataView(m.buffer), bitLen = len * 8;
    dv.setUint32(total - 8, Math.floor(bitLen / 4294967296)); dv.setUint32(total - 4, bitLen >>> 0);
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var w = new Uint32Array(64), i;
    for (var off = 0; off < total; off += 64) {
      for (i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
      for (i = 16; i < 64; i++) {
        var x = w[i - 15], y = w[i - 2];
        var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
        var s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var t1 = (h + S1 + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    var out = new Uint8Array(32), ov = new DataView(out.buffer);
    for (i = 0; i < 8; i++) ov.setUint32(i * 4, H[i]);
    return out;
  }
  function ascii(s) { var u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; }
  function hexBytes(hex) { var u = new Uint8Array(hex.length / 2); for (var i = 0; i < u.length; i++) u[i] = parseInt(hex.substr(i * 2, 2), 16); return u; }
  function bytesHex(b) { var s = ''; for (var i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16); return s; }
  function hmac(keyBytes, msgBytes) {
    var k = new Uint8Array(64); k.set(keyBytes.length > 64 ? sha256(keyBytes) : keyBytes);
    var ip = new Uint8Array(64 + msgBytes.length), op = new Uint8Array(96);
    for (var i = 0; i < 64; i++) { ip[i] = k[i] ^ 0x36; op[i] = k[i] ^ 0x5c; }
    ip.set(msgBytes, 64); op.set(sha256(ip), 64);
    return sha256(op);
  }
  var SECRET_RE = /^[0-9a-f]{64}$/;
  function u32(b, o) { return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; }
  function keyed(secret, label) {
    if (!SECRET_RE.test(String(secret))) throw new Error('belt: bad secret');
    return hmac(hexBytes(secret), ascii(label));
  }
  function mulberry(s0) {
    var s = s0 >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0; var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- the deal ---------- */
  // rand() -> uint32 from a crypto source. Returns { st, seed, secret, botSeed }.
  function deal(W, n, rand) {
    var seed = (rand() >>> 0) || 1, b = new Uint8Array(32), i;
    for (i = 0; i < 32; i += 4) { var x = rand() >>> 0; b[i] = x >>> 24; b[i + 1] = (x >>> 16) & 255; b[i + 2] = (x >>> 8) & 255; b[i + 3] = x & 255; }
    var secret = bytesHex(b), botSeed = (rand() >>> 0) || 1;
    var st = W.create({ players: n, seed: seed });
    reshuffleDeck(st, secret);
    return { st: st, seed: seed, secret: secret, botSeed: botSeed };
  }
  function reshuffleDeck(st, secret) {
    var r = mulberry(u32(keyed(secret, 'BELT2-DECK'), 0)), d = st.deck;
    for (var i = d.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = d[i]; d[i] = d[j]; d[j] = t; }
  }
  function rekey(st, secret) { st.rng = u32(keyed(secret, 'BELT2|' + st.ply), 0); }
  // one action, re-keyed first; throws the engine's error string on an illegal action
  // a steal also records who took (last.by), so a view can show the kind to the thief and the victim only
  function play(W, st, secret, a) {
    var by = st.turn; rekey(st, secret);
    var n = W.apply(st, a);
    if (a.t === 'hole' && typeof a.victim === 'number' && a.victim >= 0 && n.last && n.last.t === 'stole') n.last.by = by;   // a victim is only legal when a card was taken
    return n;
  }
  function replay(W, n, seed, secret, acts) {
    var st = W.create({ players: n, seed: seed }); reshuffleDeck(st, secret);
    for (var i = 0; i < (acts || []).length; i++) st = play(W, st, secret, acts[i]);
    return st;
  }

  /* ---------- bots (the same choices as wow-ui runBots) ---------- */
  var RES = ['F', 'A', 'C', 'P'];
  function botAction(W, st, level, botSeed) {
    var p = st.turn, a = null;
    try { a = W.botMove(st, { tier: level, seed: (botSeed + p * 7919) >>> 0 }); } catch (e) { a = null; }
    if (!a || W.check(st, a)) a = st.phase === 'main' ? { t: 'end', drop: undefined } : null;
    if (!a) return null;
    if (a.t === 'end' && W.check(st, a)) {
      var over = W.sum(st.hands[p]) - W.holdLimit(st, p), d = { F: 0, A: 0, C: 0, P: 0 };
      RES.forEach(function (k) { while (over > 0 && d[k] < st.hands[p][k]) { d[k]++; over--; } });
      a = { t: 'end', drop: d };
    }
    var why = a.why; delete a.why;
    if (a.t === 'end' && a.drop === undefined) delete a.drop;
    return { a: a, why: why };
  }
  // run every seat that is not played by a person (kinds[p] !== 'human') until a person's turn or the end.
  // Also plays a timed-out person: force = that seat, played as a bot until their turn passes.
  // trail { states, steps } is appended to: states[i] -> states[i + 1] is steps[i] ({ p, a, why }).
  // Returns the new state. Throws if a bot is stuck (never expected).
  var MAX_STEPS = 800;
  function runBots(W, st, secret, kinds, level, botSeed, trail, force) {
    var guard = 0, forced = force === undefined || force === null ? -1 : force;
    while (st.phase !== 'over') {
      var p = st.turn;
      if (kinds[p] === 'human' && p !== forced) break;
      if (++guard > MAX_STEPS) throw new Error('belt: bots did not finish');
      var wasSetup = st.phase === 'setup';
      var r = botAction(W, st, level, botSeed);
      if (!r) throw new Error('belt: bot has no move');
      st = play(W, st, secret, r.a);
      trail.steps.push({ p: p, a: r.a, why: r.why === undefined ? null : r.why });
      trail.states.push(st);
      // a timed-out person's turn ends with their place (setup) or their end (main)
      if (p === forced && (wasSetup || r.a.t === 'end')) forced = -1;
    }
    return st;
  }

  /* ---------- actions from a person ---------- */
  function int(x, lo, hi) { return typeof x === 'number' && x === Math.floor(x) && x >= lo && x <= hi; }
  function cleanBag(x) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    var out = {}, k;
    for (k in x) { if (RES.indexOf(k) < 0 || !int(x[k], 0, 99)) return null; out[k] = x[k]; }
    return out;
  }
  function cleanSide(x) { return x && typeof x === 'object' && RES.indexOf(x.k) >= 0 && int(x.n, 0, 99) ? { k: x.k, n: x.n } : null; }
  // a whitelisted copy of one action, or null. seat: the sender's seat (cancel carries it as p).
  function cleanAct(a, seat) {
    if (!a || typeof a !== 'object' || typeof a.t !== 'string') return null;
    switch (a.t) {
      case 'place': return int(a.c, 0, 999) && int(a.e, 0, 999) ? { t: 'place', c: a.c, e: a.e } : null;
      case 'roll': return { t: 'roll' };
      case 'hole': {
        if (!int(a.cell, 0, 99)) return null;
        var o = { t: 'hole', cell: a.cell };
        if (a.victim !== undefined && a.victim !== null) { if (!int(a.victim, -1, 3)) return null; o.victim = a.victim; }
        return o;
      }
      case 'tactic': {
        if (['GS', 'SD', 'HJ'].indexOf(a.card) < 0) return null;
        var t = { t: 'tactic', card: a.card };
        if (a.card === 'SD') { t.take = cleanBag(a.take); if (!t.take) return null; }
        if (a.card === 'HJ') {
          if (!Array.isArray(a.lanes) || a.lanes.length > 2 || !a.lanes.every(function (e) { return int(e, 0, 999); })) return null;
          t.lanes = a.lanes.slice();
        }
        return t;
      }
      case 'build': {
        if (a.k === 'lane') return int(a.e, 0, 999) ? { t: 'build', k: 'lane', e: a.e } : null;
        if (a.k === 'outpost' || a.k === 'stronghold') return int(a.c, 0, 999) ? { t: 'build', k: a.k, c: a.c } : null;
        if (a.k === 'tactic') return { t: 'build', k: 'tactic' };
        return null;
      }
      case 'bank': return RES.indexOf(a.give) >= 0 && RES.indexOf(a.get) >= 0 ? { t: 'bank', give: a.give, get: a.get } : null;
      case 'post': {
        var g = cleanSide(a.give), h = cleanSide(a.get);
        return g && h && int(a.lots, 1, 99) ? { t: 'post', give: g, get: h, lots: a.lots } : null;
      }
      case 'fill': return int(a.id, 0, 1e6) && int(a.lots, 1, 99) ? { t: 'fill', id: a.id, lots: a.lots } : null;
      case 'offer': {
        var og = cleanBag(a.give), ot = cleanBag(a.get);
        return og && ot && int(a.to, 0, 3) ? { t: 'offer', to: a.to, give: og, get: ot } : null;
      }
      case 'counter': {
        var cg = cleanBag(a.give), ct = cleanBag(a.get);
        return cg && ct && int(a.id, 0, 1e6) ? { t: 'counter', id: a.id, give: cg, get: ct } : null;
      }
      case 'accept': case 'decline': return int(a.id, 0, 1e6) ? { t: a.t, id: a.id } : null;
      case 'cancel': return int(a.id, 0, 1e6) ? { t: 'cancel', id: a.id, p: seat } : null;
      case 'end': {
        if (a.drop === undefined || a.drop === null) return { t: 'end' };
        var dr = cleanBag(a.drop); return dr ? { t: 'end', drop: dr } : null;
      }
    }
    return null;
  }
  // can seat send this (cleaned) action now? '' or an error code
  function mayAct(st, seat, a) {
    if (st.phase === 'over') return 'bt_over';
    if (a.t === 'cancel') return '';
    if (st.turn !== seat) return 'bt_not_your_turn';
    return '';
  }

  /* ---------- what one seat may see ---------- */
  function viewFor(W, st, seat, withBoard) {
    var v = W.view(st, seat);
    delete v.seed;
    for (var o = 0; o < v.n; o++) {
      if (o === seat) continue;
      var sn = st.seen && st.seen[o], tot = W.sum(st.hands[o]);
      v.hands[o] = sn ? { F: sn.F, A: sn.A, C: sn.C, P: sn.P, u: sn.u } : { F: 0, A: 0, C: 0, P: 0, u: tot };
      v.hands[o].n = tot;
    }
    v.hands[seat].u = 0; v.hands[seat].n = W.sum(st.hands[seat]);
    v.last = redactLast(st.last, seat);
    if (!withBoard) delete v.board;
    return v;
  }
  // a steal names its kind only to the thief (last.by) and the victim (last.from)
  function redactLast(last, seat) {
    if (!last) return last;
    var l = JSON.parse(JSON.stringify(last));
    if (l.t === 'stole' && seat !== l.from && seat !== l.by) delete l.k;
    return l;
  }
  // the per-seat record of one commit: the view now (with the board) and the steps that led there (no board)
  // states: the state before each step and after the last, so steps[i] goes states[i] -> states[i+1].
  function seatPacket(W, trail, seat) {
    var states = trail.states, steps = trail.steps;
    var out = [];
    for (var i = 0; i < steps.length; i++) {
      var after = states[i + 1];
      out.push({ p: steps[i].p, a: steps[i].a, why: steps[i].why === undefined ? null : steps[i].why, v: viewFor(W, after, seat, false) });
    }
    return { view: viewFor(W, states[states.length - 1], seat, true), steps: out, from_ply: states[0].ply };
  }

  /* ---------- whole server steps (belt-move does only the I/O around these) ---------- */
  function turnKey(st) { return st.setup ? 'S' + st.setup.i : 'R' + st.round + ':' + st.turn; }
  function kindsOf(seats, n) { var k = []; for (var i = 0; i < n; i++) { var s = seats.filter(function (x) { return x.seat === i; })[0]; k.push(s ? s.kind : 'bot'); } return k; }
  function packets(W, trail, seats) {
    var p = {}; seats.forEach(function (s) { if (s.kind === 'human' && s.profile_id) p[s.profile_id] = seatPacket(W, trail, s.seat); }); return p;
  }
  // a little time for the board to show the bots' moves before the clock matters (about half a second a move, 30 s at most)
  function grace(trail, firstHuman) { return Math.min(30, Math.ceil((trail.steps.length - (firstHuman ? 1 : 0)) * 0.5)); }
  function commitArgs(W, id, st0, st, trail, seats, firstHuman) {
    return { p_table: id, p_from_ply: st0.ply, p_state: st, p_new_acts: trail.steps.map(function (x) { return x.a; }),
      p_packets: packets(W, trail, seats), p_turn_key: turnKey(st), p_grace: grace(trail, firstHuman) };
  }
  function pickN(rand, n) { var lim = 4294967296 - (4294967296 % n), x; do { x = rand() >>> 0; } while (x >= lim); return x % n; }
  // table: { id, host_id, n, level, status }, seats: [{ seat, profile_id, kind, gen }] (the lobby). botGens: the host's
  // choice of Generals for the bot seats (roster indexes). Returns { err } or { args, seats, trail }.
  function startTable(W, table, seats, actor, botGens, rand) {
    if (table.host_id !== actor) return { err: 'bt_not_host' };
    if (table.status !== 'lobby') return { err: 'bt_stale' };
    var humans = seats.filter(function (s) { return s.kind === 'human' && s.profile_id; });
    if (humans.length < 2) return { err: 'bt_need_players' };
    var n = table.n, used = {}, gens = [], i, g;
    humans.forEach(function (h) { used[h.gen] = 1; });
    (Array.isArray(botGens) ? botGens : []).forEach(function (x) {
      if (gens.length < n - humans.length && int(x, 0, 63) && !used[x]) { used[x] = 1; gens.push(x); }
    });
    for (g = 0; gens.length < n - humans.length && g <= 63; g++) if (!used[g]) { used[g] = 1; gens.push(g); }
    var order = humans.map(function (h) { return { profile_id: h.profile_id, kind: 'human', gen: h.gen }; })
      .concat(gens.map(function (x) { return { profile_id: null, kind: 'bot', gen: x }; }));
    for (i = order.length - 1; i > 0; i--) { var j = pickN(rand, i + 1), t = order[i]; order[i] = order[j]; order[j] = t; }   // seat 0 moves first
    var fin = order.map(function (s, k) { return { seat: k, profile_id: s.profile_id, kind: s.kind, gen: s.gen }; });
    var d = deal(W, n, rand), trail = { states: [d.st], steps: [] };
    var st = runBots(W, d.st, d.secret, kindsOf(fin, n), table.level, d.botSeed, trail);
    var args = commitArgs(W, table.id, d.st, st, trail, fin, false);
    args.p_seats = fin.map(function (s) { return { seat: s.seat, profile_id: s.profile_id || '', kind: s.kind, gen: s.gen }; });
    args.p_seed = d.seed; args.p_secret = d.secret; args.p_bot_seed = d.botSeed;
    return { args: args, seats: fin, trail: trail };
  }
  // one action from a person. store: { state, secret, bot_seed }. Returns { err, detail } or { args, trail, seat }.
  function moveTable(W, table, seats, store, actor, ply, move) {
    var mine = seats.filter(function (s) { return s.profile_id === actor; })[0];
    if (!mine) return { err: 'bt_not_found' };
    if (table.status !== 'active') return { err: 'bt_over' };
    if (mine.kind !== 'human') return { err: 'bt_not_playing' };
    var st0 = store.state;
    if (!int(ply, 0, 1e7) || ply !== st0.ply || st0.ply !== table.ply) return { err: 'bt_stale' };
    var a = cleanAct(move, mine.seat);
    if (!a) return { err: 'bt_illegal' };
    var why = mayAct(st0, mine.seat, a);
    if (why) return { err: why };
    var e = W.check(st0, a);
    if (e) return { err: 'bt_illegal', detail: String(e) };
    var trail = { states: [st0], steps: [] };
    var st = play(W, st0, store.secret, a);
    trail.states.push(st); trail.steps.push({ p: mine.seat, a: a, why: null });
    st = runBots(W, st, store.secret, kindsOf(seats, table.n), table.level, Number(store.bot_seed), trail);
    return { args: commitArgs(W, table.id, st0, st, trail, seats, true), trail: trail, seat: mine.seat };
  }
  // a turn whose clock ran out (now: ms). Returns null (nothing to do) or { args, trail }.
  function timeoutTable(W, table, seats, store, now) {
    if (table.status !== 'active' || !table.turn_deadline || Date.parse(table.turn_deadline) > now) return null;
    var st0 = store.state;
    if (st0.ply !== table.ply || st0.phase === 'over') return null;
    var trail = { states: [st0], steps: [] };
    var st = runBots(W, st0, store.secret, kindsOf(seats, table.n), table.level, Number(store.bot_seed), trail, st0.turn);
    return { args: commitArgs(W, table.id, st0, st, trail, seats, false), trail: trail };
  }

  return {
    sha256: sha256, hmac: hmac, deal: deal, rekey: rekey, play: play, replay: replay, reshuffleDeck: reshuffleDeck,
    botAction: botAction, runBots: runBots, cleanAct: cleanAct, mayAct: mayAct, viewFor: viewFor, seatPacket: seatPacket,
    turnKey: turnKey, kindsOf: kindsOf, startTable: startTable, moveTable: moveTable, timeoutTable: timeoutTable,
    SECRET_RE: SECRET_RE, MAX_STEPS: MAX_STEPS
  };
});
