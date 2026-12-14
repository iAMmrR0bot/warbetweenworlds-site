/*
 * arcade connect four rules + bot (FIX100_ARCADE_DUO). WAR BETWEEN WORLDS · Arcade.
 * Plain JS, no libraries, no DOM. Runs in the page, in a Web Worker and in node/Deno (server rules check).
 *
 * RULES: 7 columns, 6 rows. Red ('b') moves first, Yellow ('w') second. Drop a disc in a column that is not full;
 * it falls to the lowest empty cell. Four in a row (across, down or diagonal) wins. A full board with no four is a draw.
 *
 * State is an immutable plain object: { v, cells: 42 chars ('.', 'b', 'w'; row 0 = top), turn: 'b'|'w', moves }
 * Moves are column numbers as strings, "1" (left) to "7" (right).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WBW_CONNECT4 = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var RULES = 'connect4-1', COLS = 7, ROWS = 6, N = 42;
  var EMPTY = '..........................................';

  function create() { return { v: RULES, cells: EMPTY, turn: 'b', moves: [] }; }
  function other(t) { return t === 'b' ? 'w' : 'b'; }
  function colOf(move) {
    if (typeof move !== 'string' || !/^[1-7]$/.test(move)) return -1;
    return move.charCodeAt(0) - 49;
  }
  function dropRow(cells, c) {
    for (var r = ROWS - 1; r >= 0; r--) if (cells.charAt(r * COLS + c) === '.') return r;
    return -1;
  }
  var DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
  function lineAt(cells, r, c) {
    var who = cells.charAt(r * COLS + c); if (who === '.') return null;
    for (var d = 0; d < 4; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1], line = [[r, c]];
      for (var s = 1; s < 4; s++) { var rr = r + dr * s, cc = c + dc * s; if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS || cells.charAt(rr * COLS + cc) !== who) break; line.push([rr, cc]); }
      for (var s2 = 1; s2 < 4; s2++) { var r2 = r - dr * s2, c2 = c - dc * s2; if (r2 < 0 || r2 >= ROWS || c2 < 0 || c2 >= COLS || cells.charAt(r2 * COLS + c2) !== who) break; line.unshift([r2, c2]); }
      if (line.length >= 4) return line;
    }
    return null;
  }
  function lastRC(st) {
    var m = st.moves[st.moves.length - 1]; if (!m) return null;
    var c = colOf(m);
    for (var r = 0; r < ROWS; r++) if (st.cells.charAt(r * COLS + c) !== '.') return [r, c];
    return null;
  }
  function statusOf(st) {
    var lr = lastRC(st);
    if (lr) {
      var line = lineAt(st.cells, lr[0], lr[1]);
      if (line) return { over: true, winner: st.cells.charAt(lr[0] * COLS + lr[1]), reason: 'four', line: line, turn: st.turn };
    }
    if (st.moves.length >= N) return { over: true, winner: null, reason: 'full', line: null, turn: st.turn };
    return { over: false, winner: null, reason: null, line: null, turn: st.turn };
  }
  function legalMoves(st) {
    if (statusOf(st).over) return [];
    var out = [];
    for (var c = 0; c < COLS; c++) if (st.cells.charAt(c) === '.') out.push(String(c + 1));
    return out;
  }
  function isLegal(st, move) {
    var c = colOf(move); if (c < 0) return false;
    if (st.cells.charAt(c) !== '.') return false;
    return !statusOf(st).over;
  }
  function apply(st, move) {
    if (!isLegal(st, move)) throw new Error('connect4: illegal move ' + move);
    var c = colOf(move), r = dropRow(st.cells, c), i = r * COLS + c;
    var cells = st.cells.slice(0, i) + st.turn + st.cells.slice(i + 1);
    return { v: RULES, cells: cells, turn: other(st.turn), moves: st.moves.concat([move]) };
  }
  function replay(list) { var s = create(); for (var i = 0; i < (list || []).length; i++) s = apply(s, list[i]); return s; }
  function board(st) {
    var rows = [];
    for (var r = 0; r < ROWS; r++) { var row = []; for (var c = 0; c < COLS; c++) row.push(st.cells.charAt(r * COLS + c)); rows.push(row); }
    return rows;
  }

  /* ---------- bot: negamax + alpha-beta on a mutable array, iterative deepening with a time budget ---------- */
  var TIERS = {
    SQUIRE:  { depth: 2, ms: 200, noise: 40, blunder: 0.25 },
    KNIGHT:  { depth: 5, ms: 500, noise: 6, blunder: 0 },
    WARLORD: { depth: 12, ms: 1200, noise: 0, blunder: 0 }
  };
  var WIN = 100000, INF = 1000000, ORDER = [3, 2, 4, 1, 5, 0, 6];
  var WINDOWS = (function () {
    var w = [];
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) for (var d = 0; d < 4; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1], er = r + 3 * dr, ec = c + 3 * dc;
      if (er < 0 || er >= ROWS || ec < 0 || ec >= COLS) continue;
      var cells = []; for (var s = 0; s < 4; s++) cells.push((r + dr * s) * COLS + c + dc * s);
      w.push(cells);
    }
    return w;
  })();
  function mulberry(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0); };
  }
  function evaluate(b, side) {
    var score = 0;
    for (var i = 0; i < WINDOWS.length; i++) {
      var w = WINDOWS[i], mine = 0, theirs = 0;
      for (var k = 0; k < 4; k++) { var v = b[w[k]]; if (v === side) mine++; else if (v === -side) theirs++; }
      if (mine && theirs) continue;
      if (mine === 3) score += 50; else if (mine === 2) score += 6; else if (mine === 1) score += 1;
      if (theirs === 3) score -= 55; else if (theirs === 2) score -= 6; else if (theirs === 1) score -= 1;
    }
    for (var r = 0; r < ROWS; r++) { var cv = b[r * COLS + 3]; if (cv === side) score += 4; else if (cv === -side) score -= 4; }
    return score;
  }
  function wins(b, i) {
    var r = (i / COLS) | 0, c = i % COLS, who = b[i];
    for (var d = 0; d < 4; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1], n = 1, s;
      for (s = 1; s < 4; s++) { var rr = r + dr * s, cc = c + dc * s; if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS || b[rr * COLS + cc] !== who) break; n++; }
      for (s = 1; s < 4; s++) { var r2 = r - dr * s, c2 = c - dc * s; if (r2 < 0 || r2 >= ROWS || c2 < 0 || c2 >= COLS || b[r2 * COLS + c2] !== who) break; n++; }
      if (n >= 4) return true;
    }
    return false;
  }
  function botMove(st, opts) {
    opts = opts || {};
    var T = TIERS[opts.tier] || TIERS.KNIGHT, rnd = mulberry(opts.seed == null ? (Date.now() & 0xffffffff) : opts.seed);
    var ms = opts.ms != null ? opts.ms : T.ms, t0 = Date.now(), stop = false, nodes = 0;
    var b = new Int8Array(N), h = new Int8Array(COLS), side = st.turn === 'b' ? 1 : -1, filled = st.moves.length;
    for (var i = 0; i < N; i++) { var ch = st.cells.charAt(i); b[i] = ch === 'b' ? 1 : ch === 'w' ? -1 : 0; }
    for (var c = 0; c < COLS; c++) { var r = ROWS - 1; while (r >= 0 && b[r * COLS + c]) r--; h[c] = r; }
    var root = legalMoves(st); if (!root.length) return null;
    // always take a win that is there now
    for (var q = 0; q < ORDER.length; q++) { var cq = ORDER[q]; if (h[cq] < 0) continue; var iq = h[cq] * COLS + cq; b[iq] = side; var w1 = wins(b, iq); b[iq] = 0; if (w1) return { move: String(cq + 1), depth: 1, nodes: 0, score: WIN }; }
    function search(sd, depth, alpha, beta, ply) {
      if ((++nodes & 1023) === 0 && Date.now() - t0 > ms) stop = true;
      if (stop) return 0;
      if (filled + ply >= N) return 0;
      if (depth === 0) return evaluate(b, sd);
      var best = -INF;
      for (var k = 0; k < ORDER.length; k++) {
        var cc = ORDER[k]; if (h[cc] < 0) continue;
        var ii = h[cc] * COLS + cc; b[ii] = sd; h[cc]--;
        var sc = wins(b, ii) ? WIN - ply : -search(-sd, depth - 1, -beta, -alpha, ply + 1);
        h[cc]++; b[ii] = 0;
        if (stop) return 0;
        if (sc > best) best = sc; if (sc > alpha) alpha = sc; if (alpha >= beta) break;
      }
      return best;
    }
    var scores = null, bestC = -1, bestS = -INF, done = 0;
    for (var d = 1; d <= T.depth; d++) {
      var cur = {}, cb = -1, cs = -INF;
      var order = ORDER.slice(); if (bestC >= 0) order.sort(function (x, y) { return ((y === bestC) - (x === bestC)); });
      for (var j = 0; j < order.length; j++) {
        var col = order[j]; if (h[col] < 0) continue;
        var ix = h[col] * COLS + col; b[ix] = side; h[col]--;
        var s = -search(-side, d - 1, -INF, INF, 2);
        h[col]++; b[ix] = 0;
        if (stop) break;
        cur[col] = s; if (s > cs) { cs = s; cb = col; }
      }
      if (stop) { if (d === 1 && cb >= 0) { bestC = cb; bestS = cs; scores = cur; done = 1; } break; }
      bestC = cb; bestS = cs; scores = cur; done = d;
      if (bestS > WIN - 1000 || bestS < -WIN + 1000) break;
    }
    var pick = bestC;
    if (T.noise && scores) {
      var bn = -Infinity;
      for (var k2 in scores) {
        var sv = scores[k2]; if (sv < bestS - 3 * T.noise || sv < -WIN + 1000) continue;
        var ns = sv + Math.floor((rnd() / 4294967296) * (2 * T.noise + 1)) - T.noise;
        if (ns > bn) { bn = ns; pick = +k2; }
      }
    }
    if (T.blunder && (rnd() / 4294967296) < T.blunder) {
      var cand = []; for (var k3 in (scores || {})) if (scores[k3] > -WIN + 1000) cand.push(+k3);
      if (cand.length) pick = cand[Math.floor((rnd() / 4294967296) * cand.length)];
    }
    if (pick < 0) pick = colOf(root[0]);
    return { move: String(pick + 1), depth: done, nodes: nodes, score: bestS };
  }

  return {
    RULES: RULES, COLS: COLS, ROWS: ROWS, TIERS: TIERS,
    create: create, apply: apply, isLegal: isLegal, replay: replay, status: statusOf, legalMoves: legalMoves,
    board: board, botMove: botMove, lastCell: lastRC,
    turn: function (st) { return st.turn; }
  };
});
