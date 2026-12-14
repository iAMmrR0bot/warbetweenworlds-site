/*
 * arcade hangman rules + bot (FIX100_ARCADE_DUO). WAR BETWEEN WORLDS · Arcade.
 * Plain JS, no libraries, no DOM. Runs in the page and in Deno (server rules check).
 *
 * RULES: one hidden word, two players take turns. On your turn guess one letter or the whole word.
 * Finish the word (last letter or right word) and you win. A wrong letter or a wrong word is a miss.
 * The man has 6 pieces; whoever makes the 6th miss loses. Red ('b') goes first.
 *
 * The word stays hidden: online the server picks it and writes each move with its result, so every player
 * (and replay) sees only what has been revealed. Raw moves (what a player sends): "E" or "=WORD".
 * Public moves (what is stored): "E:" + one char per letter ('E' where the guess hit, '.' elsewhere),
 * "=WORD:WORD" (right) or "=WORD:-" (wrong). The move that ends the game ends with "#" + the word.
 * State: { v, len, mask, guessed, misses, tries (wrong words), turn, moves, word|null, last: { mover, hit, kind } }
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WBW_HANGMAN = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var RULES = 'hangman-1', MAX = 6;
  // FROZEN: the server picks online words by index into this list. Never edit it while games are live;
  // a new list needs a new RULES version.
  var WORDS = 'ALMOND ANCHOR APPLE ARCHER ARMOR ARROW AUTUMN BADGE BAKER BALLOON BANNER BARREL BASKET BATTLE BEACH BEACON BEARD BEETLE BELL BENCH BICYCLE BISCUIT BLANKET BLIZZARD BOTTLE BRANCH BREAD BRICK BRIDGE BRONZE BUCKET BUGLE BUTTER BUTTON CABIN CACTUS CAMEL CAMERA CAMPFIRE CANDLE CANNON CANOE CANVAS CAPTAIN CARPET CARROT CASTLE CATTLE CAVERN CELLAR CHAIR CHALK CHARIOT CHEESE CHERRY CHIMNEY CIRCLE CLIFF CLOCK CLOUD CLOVER COBRA COCONUT COFFEE COMET COMPANY COMPASS COPPER CORAL COTTON COUNTRY COWBOY CRANE CRAYON CREEK CRICKET CROWN CRYSTAL CURTAIN CUSHION DAGGER DANCER DESERT DIAMOND DINNER DOCTOR DOLPHIN DONKEY DRAGON DRAWER DRUMMER DUNGEON EAGLE EMPIRE ENGINE FALCON FARMER FEATHER FENCE FIDDLE FIELD FINGER FLAG FLAME FLOWER FOREST FORGE FORTRESS FOSSIL FOUNTAIN FRIEND FROST GALAXY GARDEN GARRISON GENERAL GIANT GINGER GIRAFFE GLACIER GLOVE GOBLET GOLDEN GRAPE GRAVEL GRIFFIN GUITAR HAMMER HARBOR HARP HARVEST HAWK HELMET HERO HILLTOP HONEY HORIZON HORSE ISLAND IVORY JACKET JAGUAR JELLY JEWEL JUNGLE KETTLE KINGDOM KITTEN KNAPSACK KNIGHT LADDER LANTERN LEGEND LEMON LETTER LIBRARY LIGHTHOUSE LIZARD LOBSTER LOCKET MAGNET MANGO MAPLE MARBLE MARKET MEADOW MEDAL MESSAGE METEOR MINSTREL MIRROR MOAT MONKEY MOUNTAIN MUFFIN MUSEUM NAPKIN NEEDLE NOODLE NUTMEG OCEAN OLIVE ORANGE ORBIT ORCHARD OUTPOST OYSTER PADDLE PALACE PANDA PARADE PARROT PEACH PEARL PEBBLE PENCIL PEPPER PICNIC PILLOW PILOT PIRATE PLANET PLUM POCKET POTATO PRINCE PUMPKIN PUPPET PUZZLE PYRAMID QUARTZ QUEEN QUILT QUIVER RABBIT RADIO RAINBOW RAMPART RAVEN RIBBON RIVER ROCKET SADDLE SAILOR SALMON SANDAL SAPPHIRE SCARF SCHOOL SCROLL SENTRY SHADOW SHIELD SIEGE SILVER SKETCH SOLDIER SPEAR SPIDER SPIRAL SQUIRREL STABLE STAIRS STATUE STORM STREAM SUMMER SUNSET SWORD TABLE TEMPLE TENNIS THUNDER TICKET TIGER TOMATO TORCH TOWER TRACTOR TRAIN TREASURE TRUMPET TRUMPETER TULIP TUNNEL TURTLE UMBRELLA VALLEY VELVET VIKING VIOLIN VOLCANO VOYAGE WAGON WALNUT WALRUS WARRIOR WATER WEATHER WHISTLE WINDOW WINTER WIZARD WOLF WOODEN YELLOW ZEBRA ZIPPER'.split(' ');

  function other(t) { return t === 'b' ? 'w' : 'b'; }
  function dots(n) { var s = ''; for (var i = 0; i < n; i++) s += '.'; return s; }
  function create(len) {
    if (typeof len !== 'number' || len < 4 || len > 12) throw new Error('hangman: bad length');
    return { v: RULES, len: len, mask: dots(len), guessed: '', misses: 0, tries: [], turn: 'b', moves: [], word: null, last: null };
  }
  function lenOf(moves) {
    for (var i = 0; i < moves.length; i++) {
      var m = /^[A-Z]:([A-Z.]{4,12})(#[A-Z]{4,12})?$/.exec(moves[i]); if (m) return m[1].length;
      var s = /^=([A-Z]{4,12}):/.exec(moves[i]); if (s) return s[1].length;
    }
    return 0;
  }
  function statusOf(st) {
    var mover = st.last ? st.last.mover : null;
    if (st.mask.indexOf('.') < 0) return { over: true, winner: mover, reason: 'solved', turn: st.turn };
    if (st.misses >= MAX) return { over: true, winner: other(mover), reason: 'hanged', turn: st.turn };
    return { over: false, winner: null, reason: null, turn: st.turn };
  }
  function parseRaw(raw) {
    if (typeof raw !== 'string') return null;
    if (/^[A-Z]$/.test(raw)) return { kind: 'letter', c: raw };
    var s = /^=([A-Z]{4,12})$/.exec(raw); if (s) return { kind: 'solve', w: s[1] };
    return null;
  }
  function isLegal(st, raw) {
    if (statusOf(st).over) return false;
    var p = parseRaw(raw); if (!p) return false;
    if (p.kind === 'letter') return st.guessed.indexOf(p.c) < 0;
    return p.w.length === st.len && st.tries.indexOf(p.w) < 0;
  }
  function legalMoves(st) {
    if (statusOf(st).over) return [];
    var out = []; for (var i = 0; i < 26; i++) { var c = String.fromCharCode(65 + i); if (st.guessed.indexOf(c) < 0) out.push(c); }
    return out;
  }
  // write the public move for a raw move against the secret word (server, or the page in a game vs the bot)
  function annotate(st, raw, word) {
    if (!isLegal(st, raw)) throw new Error('hangman: illegal move');
    if (typeof word !== 'string' || word.length !== st.len || !/^[A-Z]+$/.test(word)) throw new Error('hangman: bad word');
    for (var k = 0; k < st.len; k++) if (st.mask.charAt(k) !== '.' && st.mask.charAt(k) !== word.charAt(k)) throw new Error('hangman: word does not match');
    var p = parseRaw(raw), pub, ends;
    if (p.kind === 'letter') {
      var hits = '', mask = '';
      for (var i = 0; i < word.length; i++) {
        var ch = word.charAt(i); hits += ch === p.c ? ch : '.';
        mask += st.mask.charAt(i) !== '.' ? st.mask.charAt(i) : (ch === p.c ? ch : '.');
      }
      pub = p.c + ':' + hits;
      ends = mask.indexOf('.') < 0 || (hits.indexOf(p.c) < 0 && st.misses + 1 >= MAX);
    } else {
      var right = p.w === word;
      pub = '=' + p.w + ':' + (right ? p.w : '-');
      ends = right || st.misses + 1 >= MAX;
    }
    return ends ? pub + '#' + word : pub;
  }
  function apply(st, move) {
    if (statusOf(st).over) throw new Error('hangman: game over');
    var m = /^([A-Z]):([A-Z.]{4,12})(?:#([A-Z]{4,12}))?$/.exec(move), s, word = null, n;
    if (m) {
      if (m[2].length !== st.len || st.guessed.indexOf(m[1]) >= 0) throw new Error('hangman: illegal move ' + move);
      var mask = '', hit = false;
      for (var i = 0; i < st.len; i++) {
        var h = m[2].charAt(i);
        if (h !== '.' && h !== m[1]) throw new Error('hangman: bad move ' + move);
        if (h !== '.') { if (st.mask.charAt(i) !== '.') throw new Error('hangman: bad move ' + move); hit = true; }
        mask += h !== '.' ? h : st.mask.charAt(i);
      }
      word = m[3] || null;
      n = { v: RULES, len: st.len, mask: mask, guessed: st.guessed + m[1], misses: st.misses + (hit ? 0 : 1), tries: st.tries,
        turn: other(st.turn), moves: st.moves.concat([move]), word: null, last: { mover: st.turn, hit: hit, kind: 'letter', c: m[1] } };
    } else if ((s = /^=([A-Z]{4,12}):([A-Z]{4,12}|-)(?:#([A-Z]{4,12}))?$/.exec(move))) {
      if (s[1].length !== st.len || st.tries.indexOf(s[1]) >= 0) throw new Error('hangman: illegal move ' + move);
      var ok = s[2] !== '-';
      if (ok && s[2] !== s[1]) throw new Error('hangman: bad move ' + move);
      word = s[3] || null;
      n = { v: RULES, len: st.len, mask: ok ? s[1] : st.mask, guessed: st.guessed, misses: st.misses + (ok ? 0 : 1),
        tries: ok ? st.tries : st.tries.concat([s[1]]), turn: other(st.turn), moves: st.moves.concat([move]), word: null,
        last: { mover: st.turn, hit: ok, kind: 'solve', w: s[1] } };
    } else throw new Error('hangman: bad move ' + move);
    var over = statusOf(n).over;
    if (over !== !!word) throw new Error('hangman: bad ending ' + move);
    if (word) {
      if (word.length !== st.len) throw new Error('hangman: bad move ' + move);
      for (var k = 0; k < st.len; k++) if (n.mask.charAt(k) !== '.' && n.mask.charAt(k) !== word.charAt(k)) throw new Error('hangman: bad move ' + move);
      n.word = word;
    }
    return n;
  }
  function replay(list, len) {
    list = list || [];
    var L = len || lenOf(list); if (!L) throw new Error('hangman: length unknown');
    var s = create(L); for (var i = 0; i < list.length; i++) s = apply(s, list[i]); return s;
  }
  function pickIndex(u32) { return (u32 >>> 0) % WORDS.length; }

  /* ---------- bot: never sees the word. It keeps the list words that fit what is known and guesses from them. ---------- */
  var TIERS = {
    SQUIRE:  { noise: 0.6, solveAt: 1, solveChance: 0.5 },
    KNIGHT:  { noise: 0.15, solveAt: 2, solveChance: 0.85 },
    WARLORD: { noise: 0, solveAt: 2, solveChance: 1 }
  };
  var FREQ = 'ETAOINSRHLDCUMFPGWYBVKXJQZ';
  function mulberry(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function fits(st, w) {
    if (w.length !== st.len || st.tries.indexOf(w) >= 0) return false;
    for (var i = 0; i < w.length; i++) {
      var k = st.mask.charAt(i), c = w.charAt(i);
      if (k !== '.') { if (k !== c) return false; } else if (st.guessed.indexOf(c) >= 0) return false;
    }
    return true;
  }
  function candidates(st) { var o = []; for (var i = 0; i < WORDS.length; i++) if (fits(st, WORDS[i])) o.push(WORDS[i]); return o; }
  function botMove(st, opts) {
    opts = opts || {};
    var T = TIERS[opts.tier] || TIERS.KNIGHT, rnd = mulberry(opts.seed == null ? (Date.now() & 0xffffffff) : opts.seed);
    if (statusOf(st).over) return null;
    var cands = candidates(st), left = 0;
    for (var i = 0; i < st.len; i++) if (st.mask.charAt(i) === '.') left++;
    if (cands.length && cands.length <= T.solveAt && rnd() < T.solveChance) return { move: '=' + cands[Math.floor(rnd() * cands.length)] };
    var count = {}, best = null, bestS = -1;
    for (var j = 0; j < cands.length; j++) {
      var seen = {};
      for (var q = 0; q < cands[j].length; q++) { var c = cands[j].charAt(q); if (st.guessed.indexOf(c) < 0 && !seen[c]) { seen[c] = 1; count[c] = (count[c] || 0) + 1; } }
    }
    for (var f = 0; f < FREQ.length; f++) {
      var L = FREQ.charAt(f); if (st.guessed.indexOf(L) >= 0) continue;
      var sc = (count[L] || 0) / (cands.length || 1) + (25 - f) / 2600;   // ties go to common letters
      if (T.noise) sc += (rnd() - 0.5) * 2 * T.noise;
      if (sc > bestS) { bestS = sc; best = L; }
    }
    if (!best) return cands.length ? { move: '=' + cands[0] } : null;
    return { move: best, left: left, candidates: cands.length };
  }

  return {
    RULES: RULES, MAX: MAX, WORDS: WORDS, TIERS: TIERS,
    create: create, apply: apply, annotate: annotate, isLegal: isLegal, replay: replay, status: statusOf,
    legalMoves: legalMoves, lenOf: lenOf, pickIndex: pickIndex, botMove: botMove, candidates: candidates,
    turn: function (st) { return st.turn; }
  };
});
