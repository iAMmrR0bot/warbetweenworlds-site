/* arcade duo bot worker (FIX100_ARCADE_DUO): runs Connect Four's botMove off the main thread so the board never freezes
   while the bot thinks. Message in: { id, url, global, state, tier, seed, ms }. It loads the engine sidecar named by the
   page (same origin, content-hashed name) once, then answers { id, ok, r: { move, depth, nodes, score, ms } } or
   { id, ok: false, err }. No network beyond that one engine file. */
'use strict';
self.onmessage = function (e) {
  var d = e.data || {};
  try {
    if (typeof d.url !== 'string' || !/^arcade-connect4\.[0-9a-f]{8}\.js$/.test(d.url) || d.global !== 'WBW_CONNECT4') throw new Error('bad engine');
    if (!self.WBW_CONNECT4) importScripts(d.url);
    var api = self.WBW_CONNECT4;
    if (!api || typeof api.botMove !== 'function') throw new Error('engine missing');
    var t0 = Date.now();
    var r = api.botMove(d.state, { tier: d.tier, seed: d.seed | 0, ms: d.ms });
    if (!r) throw new Error('no move');
    self.postMessage({ id: d.id, ok: true, r: { move: r.move, depth: r.depth, nodes: r.nodes, score: r.score, ms: Date.now() - t0 } });
  } catch (x) {
    self.postMessage({ id: d.id, ok: false, err: String((x && x.message) || x) });
  }
};
