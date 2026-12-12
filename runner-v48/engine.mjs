// engine.mjs — portable loader for the UMD/CommonJS game sources
// (engine.js, sim.js, bot2.js) that works in Node AND Deno.
//
// The sources are plain scripts that assign to module.exports (engine.js is
// UMD; sim.js/bot2.js are CommonJS with require() calls). We evaluate the
// source text inside a function scope that provides a module/exports shim
// and a require() shim wired to a tiny in-memory module registry, so no
// filesystem module resolution is ever needed at run time.
//
// Source discovery (loadEngineSet):
//   1. explicit sources passed by the caller, else
//   2. read the files from disk (Node: node:fs; Deno: Deno.readTextFile),
//      trying, relative to this module: ./<name>, ../<name>, ../../<name>,
//      ../../../<name>. In the repo tree the runner lives at
//      supabase/functions/runner/, so ../../engine.js is the canonical file.
//      For a Supabase deploy, copy engine.js / sim.js / bot2.js next to this
//      file (see RUNNER-README.md) and the ./<name> candidate hits.

export function evalCjs(source, requireShim, filename = "source.js") {
  if (source.startsWith("#!")) source = source.slice(source.indexOf("\n") + 1); // node shebang (sim.js/bot2.js)
  const module = { exports: {} };
  const requireFn = requireShim || ((name) => {
    throw new Error(`evalCjs(${filename}): require('${name}') not provided by shim`);
  });
  // The sources reference `require.main` (sim.js main guard) — provide it.
  requireFn.main = undefined;
  const fn = new Function(
    "module", "exports", "require", "__filename", "__dirname",
    source + "\n;return module.exports;"
  );
  return fn(module, module.exports, requireFn, filename, ".");
}

// Minimal stubs for the Node builtins sim.js imports at top level. fs/path
// are only used inside functions the bot path never calls (loadEngine's
// disk path, CLI main); the stubs fail loud if that ever changes.
function nodeBuiltinStub(name) {
  if (name === "fs") {
    return {
      existsSync: () => false,
      readFileSync: () => { throw new Error("fs.readFileSync unavailable in eval sandbox"); },
      writeFileSync: () => { throw new Error("fs.writeFileSync unavailable in eval sandbox"); },
    };
  }
  if (name === "path") {
    return {
      resolve: (...p) => p.join("/"),
      basename: (p) => String(p).split("/").pop(),
      join: (...p) => p.join("/"),
    };
  }
  throw new Error("evalCjs: unsupported builtin require '" + name + "'");
}

// ---------------------------------------------------------------------------
// EXIT handlers (Addendum C — "dropping your helmet", Tom 2026-11-30;
// ABANDON added 2026-12-01, Tom's ruling "ABANDON = LOSS + NEUTRAL
// CONVERSION": abandoning converts the seat exactly like a surrender).
// The SQL side ledgers ONE system action per exit — {type:'boot', player,
// ...} when a seat misses two consecutive turns (migration 0013), or
// {type:'abandon', player, ...} when the seated player declares it
// themselves (migration 0041, abandon_game), or {type:'surrender',
// player, ...} when the table has unanimously accepted that player's
// surrender (migration 0047, vote_surrender — the ENDGAME cascade S-1:
// the identical transform serves surrender, miss-boot and commissioner
// boot). All exits share ONE set of board semantics, implemented here
// in the shared engine wrapper so the runner, replay, and any verifier
// reproduce them from the ledger alone, deterministically (no RNG):
//   - ALL of the player's territories become owner 'neutral', units unchanged
//   - the player is alive=false, flagged (booted=true / abandoned=true /
//     surrendered=true), and their cards are removed
//   - if the exiting player is the current player, the turn advances exactly
//     as endTurn does — implemented by zeroing toPlace/capturedThisTurn (the
//     unplaced income and any pending card draw die with the exit) and then
//     running a real engine endTurn, whose finishTurn runs checkWinner and
//     deals the next alive player their turn-start income
//   - if the exiting player is not current, the wrapper mirrors the engine's
//     checkWinner (solo + C-5 team shapes) so a last-player-standing win is
//     still declared
// An exit is NOT an elimination: the emitted event is {type:'boot'|'abandon'|
// 'surrender', ...}, never 'elimination' — no killer, no reserves/cards
// capture, no nemesis credit (finalize_move only books 'elimination'
// events; the abandoner's LOSS is booked by abandon_game itself,
// migration 0041; the surrenderer's plain LOSS by vote_surrender at
// effect, migration 0047 — cascade S-8: an elimination with cause =
// surrender and no `by`).
// D11 (src #43): the exit event (and any win it causes) is also appended
// to state.log — previously the boot event reached only finalize_move's
// p_events, so the fog redactor's ownership replay never learned the
// empire had gone grey and kept the booted player as battle-time defender.
// ---------------------------------------------------------------------------
function applyExit(engine, state, action, kind) {
  const flag = kind === "abandon" ? "abandoned" : kind === "surrender" ? "surrendered" : "booted";
  const pid = action.player;
  const err = (reason) => ({ state, events: [{ type: "error", reason, action: kind }] });
  const idx = state.players.findIndex((p) => p.id === pid);
  if (idx < 0) return err(kind + ": no such player " + JSON.stringify(pid));
  if (!state.players[idx].alive) return err(kind + ": player " + pid + " is not alive");
  if (state.winner || state.winnerTeam) return err(kind + ": game is over");

  // Deep clone (map reattached by reference — the engine treats it read-only).
  const clone = JSON.parse(JSON.stringify(state, (k, v) => (k === "map" ? undefined : v)));
  clone.map = state.map;
  const p = clone.players[idx];
  let terrCount = 0;
  for (const id in clone.terr) {
    if (clone.terr[id].owner === pid) { clone.terr[id].owner = "neutral"; terrCount++; }
  }
  const cardsRemoved = p.cards.length;
  p.cards = [];
  const events = [{ type: kind, player: pid, territories: terrCount, cardsRemoved }];

  // Mirror of the engine's checkWinner (solo + C-5 team shapes).
  function mirrorCheckWinner(st, evts) {
    if (st.winner || st.winnerTeam) return;
    const alive = st.players.filter((pl) => pl.alive);
    const teamMode = !!st.settings.teamplay && st.players.length > 1 &&
      st.players.every((pl) => pl.team !== undefined && pl.team !== null) &&
      new Set(st.players.map((pl) => pl.team)).size >= 2;
    if (teamMode) {
      if (alive.length > 0 && alive.every((pl) => pl.team === alive[0].team)) {
        const wt = alive[0].team;
        st.winnerTeam = wt;
        evts.push({
          type: "win", team: wt,
          players: alive.map((pl) => pl.id),
          members: st.players.filter((pl) => pl.team === wt).map((pl) => pl.id),
        });
      }
    } else if (alive.length === 1 && st.players.length > 1) {
      st.winner = alive[0].id;
      evts.push({ type: "win", player: st.winner });
    }
  }

  if (state.turnIdx === idx) {
    // The engine refuses endTurn for a dead current player ("no active
    // player"), so the alive flag flips only AFTER the engine has run the
    // turn advance (finishTurn deals the next player their income against
    // the already-neutral board). The win check is then mirrored on the
    // post-advance state, where the exited player is dead.
    clone.toPlace = 0;
    clone.capturedThisTurn = false;
    const r = engine.applyAction(clone, { type: "endTurn" });
    if ((r.events || []).some((e) => e && e.type === "error")) {
      return err(kind + ": turn advance failed: " + JSON.stringify(r.events));
    }
    const out = r.state;
    const op = out.players.find((pl) => pl.id === pid);
    op.alive = false;
    op[flag] = true;
    const allEvents = events.concat(r.events);
    mirrorCheckWinner(out, allEvents);
    // D11 (src #43): the exit must land in state.log like every engine
    // event — applyAction's concat is the only other door, and this
    // wrapper bypasses it. The log is what the fog redactor replays:
    // without the exit event the replay keeps the exited player as
    // battle-time defender of land that is already grey. Order mirrors
    // the engine's own: the exit first, then the turn-advance events it
    // caused, then the mirrored win (if any) that the advance produced.
    // (out.log currently holds clone.log ++ r.events, the engine's
    // concat; rebuild it exactly.)
    const winTail = allEvents.slice(1 + r.events.length);
    out.log = clone.log.concat([events[0]], r.events, winTail);
    return { state: out, events: allEvents };
  }

  p.alive = false;
  p[flag] = true;
  mirrorCheckWinner(clone, events);
  // D11 (src #43): log the exit (and any win it causes) — see above.
  for (const ev of events) clone.log.push(ev);
  return { state: clone, events };
}

function applyBoot(engine, state, action) { return applyExit(engine, state, action, "boot"); }
function applyAbandon(engine, state, action) { return applyExit(engine, state, action, "abandon"); }
function applySurrender(engine, state, action) { return applyExit(engine, state, action, "surrender"); }

function wrapEngineWithBoot(engine) {
  const wrapped = Object.assign({}, engine, {
    applyAction: (state, action) => {
      let res = null;
      if (action && action.type === "boot") res = applyBoot(engine, state, action);
      else if (action && action.type === "abandon") res = applyAbandon(engine, state, action);
      else if (action && action.type === "surrender") res = applySurrender(engine, state, action);
      else return engine.applyAction(state, action);
      // TRUCES: an exit that leaves two generals turns every truce off, silently (as the engine's own applyAction does)
      if (res.state !== state && typeof engine.trucesLastTwo === "function") engine.trucesLastTwo(res.state);
      return res;
    },
    isLegal: (state, action) => {
      if (action && (action.type === "boot" || action.type === "abandon" || action.type === "surrender")) {
        const p = state.players.find((pl) => pl.id === action.player);
        return !!p && p.alive && !state.winner && !state.winnerTeam;
      }
      return engine.isLegal(state, action);
    },
  });
  return wrapped;
}

export function loadEngineFromSource(engineSrc) {
  const raw = evalCjs(engineSrc, nodeBuiltinStub, "engine.js");
  for (const k of ["createGame", "applyAction", "viewFor", "isLegal", "findTrade", "incomeFor"]) {
    if (typeof raw[k] !== "function") throw new Error("engine.js missing export " + k);
  }
  return wrapEngineWithBoot(raw);
}

export function loadBotFromSources({ simSrc, bot2Src }) {
  const sim = evalCjs(simSrc, nodeBuiltinStub, "sim.js");
  const bot2 = evalCjs(bot2Src, (name) => {
    if (name === "./sim.js" || name === "./sim") return sim;
    return nodeBuiltinStub(name);
  }, "bot2.js");
  if (typeof bot2.Bot2 !== "function") throw new Error("bot2.js missing Bot2 export");
  if (typeof sim.buildContext !== "function") throw new Error("sim.js missing buildContext export");
  return { Bot2: bot2.Bot2, sim, assault: bot2.assault, ALL_FLAGS: bot2.ALL_FLAGS };
}

async function readFirstCandidate(name, explicit) {
  if (explicit) return explicit;
  const rels = ["./" + name, "../" + name, "../../" + name, "../../../" + name];
  const errors = [];
  for (const rel of rels) {
    const url = new URL(rel, import.meta.url);
    try {
      if (typeof Deno !== "undefined" && Deno.readTextFile) {
        return await Deno.readTextFile(url);
      }
      const fs = await import("node:fs");
      return fs.readFileSync(url, "utf8");
    } catch (e) { errors.push(rel + ": " + (e && e.code || e && e.message)); }
  }
  throw new Error("could not locate " + name + " (tried " + errors.join("; ") + ")");
}

let _cache = null;
/* Runner trips (2026-12-01): explicit sources (the Deno entry hands in the
   byte-exact embeds from sources.mjs on EVERY request) used to bypass the
   cache, so engine.js / sim.js / bot2.js were re-evaluated per call. Memoize
   them too, keyed by the three source strings: a length check first (cheap
   mismatch), then ===, which is a pointer compare when the caller passes the
   same module constants each time (the production case). The PROMISE is
   cached so concurrent first calls share one evaluation; a failed load
   evicts itself. Different sources (a test harness) get their own entry. */
const _explicit = [];
const EXPLICIT_MAX = 4;
function sameSrc(a, b) {
  if (a === b) return true;
  if (a == null || b == null) return false;
  return a.length === b.length && a === b;
}
// Loads { engine, Bot2, sim } once per process (per distinct explicit sources).
export async function loadEngineSet(sources = {}) {
  const explicit = !!(sources.engineSrc || sources.simSrc || sources.bot2Src);
  if (!explicit && _cache) return _cache;
  if (explicit) {
    const hit = _explicit.find((e) => sameSrc(e.engineSrc, sources.engineSrc) &&
      sameSrc(e.simSrc, sources.simSrc) && sameSrc(e.bot2Src, sources.bot2Src));
    if (hit) return hit.promise;
  }
  const promise = (async () => {
    const [engineSrc, simSrc, bot2Src] = await Promise.all([
      readFirstCandidate("engine.js", sources.engineSrc),
      readFirstCandidate("sim.js", sources.simSrc),
      readFirstCandidate("bot2.js", sources.bot2Src),
    ]);
    const engine = loadEngineFromSource(engineSrc);
    const { Bot2, sim } = loadBotFromSources({ simSrc, bot2Src });
    return { engine, Bot2, sim };
  })();
  if (!explicit) {
    const set = await promise;
    _cache = set;
    return set;
  }
  const entry = { engineSrc: sources.engineSrc, simSrc: sources.simSrc, bot2Src: sources.bot2Src, promise };
  _explicit.push(entry);
  if (_explicit.length > EXPLICIT_MAX) _explicit.shift();
  promise.catch(() => { const i = _explicit.indexOf(entry); if (i >= 0) _explicit.splice(i, 1); });
  return promise;
}
// GENERATED by ../build-sources.mjs — do not edit by hand.
// Byte-exact embeds of engine.js / sim.js / bot2.js for the deploy bundle.
