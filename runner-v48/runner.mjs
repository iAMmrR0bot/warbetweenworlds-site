// runner.mjs — the War Between Worlds game runner core (transport-agnostic).
//
// Implements the WIRE-CONTRACT runner semantics over an injected `db`
// interface:
//   getGame(id)            -> games row (no state/seed): { id, name, map_id,
//                             map_version, settings, status, host_id,
//                             current_seat, turn_number, version,
//                             state_version, seed_commitment, turn_hours, ... }
//   getSeats(id)           -> seat rows ordered by seat_index
//   getMap(mapId, version) -> engine map object
//   getState(id)           -> authoritative engine state (server-only), map stripped
//   getSeed(id)            -> the game's seed (server-only, NEVER client-
//                             bound; used only to re-derive the initial
//                             deal for the log redactor's party test, D10)
//   getLedger(id, fromSeq) -> ledger rows with seq >= fromSeq, seq ascending:
//                             { seq, actor_seat, actor_profile, is_system,
//                               action, base_version, resulting_version,
//                               prev_hash, entry_hash }
//   rpc(name, args)        -> calls a Postgres RPC (start_game / finalize_move
//                             / void_move / runner_ledger_action)
//   upsertView(gameId, profileId, seatIndex, view, version)
//   viewLeaks(gameId, profileId) -> string[] (empty = clean)
//   getLedgerFloor(id, stateVersion) -> seq (optional; lag build Step 2)
//   getGameContext(id)     -> OPTIONAL (runner trips, 2026-12-01): ONE read
//                             returning { game, state, seed, seats } from a
//                             single games row select (state + seed + an
//                             embedded seats(*)), i.e. one consistent
//                             snapshot. `game` carries exactly getGame's
//                             columns (never state/seed). Without it the
//                             runner falls back to getGame + getState.
//   getOwnView(id, profileId) -> OPTIONAL (runner-fast, PR #55): the
//                             caller's stored game_views row { view, version }
//                             (blitz's answer when the settle that produced
//                             it happened in a pump this request did not
//                             watch).
//   findIdemPrefix(id, profileId, prefix)
//                          -> OPTIONAL (runner-fast): ledger rows of this
//                             caller whose idem_key starts with prefix
//                             (blitz whole-request idempotency).
//   getSettleContext(id, floorStateVersion)
//                          -> OPTIONAL (DB-side settle, migration 0053):
//                             ONE RPC returning { game, state, seed, seats,
//                             floor, ledger } — the getGameContext snapshot
//                             PLUS the ledger floor for the given
//                             state_version bound (null = the game's own)
//                             and the ledger window from that floor, all
//                             from a single SQL statement. Null when the
//                             database predates 0053; the pump then uses
//                             the getGameContext pattern unchanged.
//
// DB-side settle (0053) contracts the pump relies on:
//   - finalize_move's return carries the post-settle game summary
//     (version / state_version / current_seat / turn_number / status),
//     read inside the settle transaction. Where present it replaces the
//     pump's exit confirm re-read and the per-bot-action game re-read —
//     a stronger source than either (the row lock was held throughout).
//   - settle_bot_action RPC: runner_ledger_action's validation + append
//     and finalize_move in ONE transaction. Used for bot settles when
//     offered; on a "function missing" error the runner falls back to
//     the two-call v23 pattern for the rest of the isolate's life. Any
//     other error stays loud, exactly as a finalize error was before.
//
// MERGED RUNNER (v2.0.30 reconciliation, 2026-12-02): v24 DB-settle
// (above) + PR #55 runner-fast ported in:
//   - blitz action (blitzAsUser): an assault fought to a finish in ONE
//     invocation — auth + context once, one apply_move + one finalize_move
//     per round, so the ledger / replay / hash chain are exactly what N
//     `move` calls would leave. Whole-request idempotent on the caller's
//     idem key (see findIdemPrefix).
//   - moveAsUserFast: apply_move FIRST (it is self-authorizing — RLS +
//     auth.uid(); only the current seat's holder can append), then ONE
//     post-apply context read doubles as the authorization read
//     (opts.authorize) and the pump's entry read (opts.ctx / opts.prefetch).
//   - pumpGame: opts.ctx entry (caller-paid read beats every entry path,
//     incl. the 0053 RPC), ledger-tail window, opts.deferBots (bot turns
//     for other seats handed to a background pump), opts.trustLocal
//     (confirm-re-read skip — ONLY when finalize returned no 0053 summary;
//     the summary is the stronger evidence and is adopted first).
//   - the game-ending move returns its views (collectViews on the Phase-1
//     and Phase-2 finish returns).
// Where #55 and 0053 do the same job (post-finalize read collapse), the
// DB-side summary wins and #55's mechanism is the pre-0053 fallback.
//
// createRunner also takes an optional `timing(name, fn)` hook (Server-Timing
// phases; it must call fn() and return its result unchanged).
//
// The two production transports are: PostgREST + service role (index.ts)
// and, for verification only, direct SQL via sb.py (wire-verify/sql-db.mjs).

const BOT_ACTION_CAP = 500; // per pumpGame call, per the contract
// Tick budget (2026-12-04 hotfix): an all-bot endgame (every human seat
// eliminated) makes one pumpGame call play the rest of the game — up to
// the full 500-action cap per game, and bot-vs-bot Crusade endgames do
// not finish inside one cap. Eight such games in one tick = 2,000+
// settled actions, and the worker is resource-killed (HTTP 546) before
// the tick can answer, so NO game gets its backstop. The tick therefore
// rations bot actions: a per-game slice plus a whole-tick budget. Every
// settled action persists, so endgames still finish — incrementally,
// across ticks — and no single game can starve or kill the tick.
const TICK_GAME_ACTION_CAP = 40; // per game per tick
const TICK_ACTION_BUDGET = 120; // per tick call, across all games

function stripMap(state) {
  if (!state || typeof state !== "object") return state;
  const copy = Object.assign({}, state);
  delete copy.map;
  return copy;
}

function hasError(events) {
  return (events || []).some((e) => e && e.type === "error");
}

// DB-side settle (0053): finalize_move (and settle_bot_action, which
// returns finalize's result) carry the post-settle game summary. It is
// usable only when every field the pump's arithmetic depends on is
// present and numeric — a pre-0053 database returns the old shape and
// the pump keeps its v23 re-reads.
function finSummary(fin) {
  if (!fin || typeof fin !== "object") return null;
  if (typeof fin.version !== "number" || typeof fin.state_version !== "number" ||
      typeof fin.current_seat !== "number" || typeof fin.status !== "string") return null;
  return {
    version: fin.version, state_version: fin.state_version,
    current_seat: fin.current_seat, turn_number: fin.turn_number, status: fin.status,
  };
}
// The game row as the settle transaction left it: the entry row's stable
// fields (map pin, host, settings) merged with the summary. Null when
// the database gave no summary.
function applySummary(game, fin) {
  const s = finSummary(fin);
  return s ? Object.assign({}, game, s) : null;
}
// A "function does not exist" failure from either transport (PostgREST
// schema-cache miss / Postgres undefined_function) — the ONLY settle
// error that may quietly degrade to the v23 call pattern. (Degrading on
// any other error would still be safe from double-append — the combined
// call is one transaction, so a raised settle_bot_action appended
// nothing — but a real finalize failure must stay loud, not be retried
// through the fallback first.)
function isMissingFn(e) {
  const m = String((e && e.message) || e);
  return /PGRST202|does not exist|Could not find the function/.test(m) &&
    /settle_bot_action/.test(m);
}


export function createRunner({ db, engine, Bot2, sim, redact, log = console, timing = null }) {

  // Server-Timing phase hook (index.ts) — a pass-through when absent.
  const phase = (name, fn) => (timing ? timing(name, fn) : fn());

  // DB-side settle (0053): set once the database proves to lack
  // settle_bot_action; the two-call v23 pattern is used from then on.
  let settleBotUnsupported = false;

  // #166: per-worker cache of each game's initial deal (terr -> owner),
  // keyed by game id and guarded by the seed. The deal is a pure
  // function of map + players + settings + seed, all fixed at start, so
  // buildViews pays engine.createGame once per game per isolate instead
  // of once per settle. The SAME owners object is handed to every
  // redactor call for the game — that object identity is what keys the
  // redactor's incremental log cache. Bounded FIFO (128 games).
  const ownersCache = new Map();
  function cachedInitialOwners(game, state, seed) {
    const hit = ownersCache.get(game.id);
    if (hit && hit.seed === seed) return hit.owners;
    const dealt = engine.createGame(state.map, state.players, state.settings || {}, seed);
    const owners = {};
    for (const id in dealt.terr) owners[id] = dealt.terr[id].owner;
    ownersCache.set(game.id, { seed, owners });
    if (ownersCache.size > 128) ownersCache.delete(ownersCache.keys().next().value);
    return owners;
  }

  async function loadStateWithMap(game) {
    // Lag build (Step 2): state and map are independent reads — fetch them
    // in parallel instead of sequentially (the map itself is cached at the
    // transport layer, keyed map_id@map_version).
    const [raw, map] = await Promise.all([
      db.getState(game.id),
      db.getMap(game.map_id, game.map_version),
    ]);
    if (!raw) return null;
    return { state: Object.assign({}, raw, { map }), map };
  }

  // Build every seated human's view from the authoritative state WITHOUT
  // writing anything. Returns { views, seats, finished } where views are
  // { profile_id, seat_index, view } payloads — exactly what regenViews
  // used to upsert, and exactly what finalize_move (migration 0019) now
  // accepts as p_views.
  // For a FINISHED game the views are spectator views (fog-off by ruling);
  // SQL view_leaks has no finished-game exemption, so its findings there are
  // reported separately as post-game disclosures, not leaks.
  // ctx (lag build, Step 2): an optional per-pump cache { seats, seed,
  // initialOwners } so a pump that settles many rows (bot turns) fetches
  // seats and the seed ONCE instead of per buildViews call. The seed never
  // changes within a game; seats are invalidated by pumpGame whenever a
  // system row settles (a boot can change seat state mid-pump). Callers
  // outside pumpGame (the start path) pass no ctx and always read fresh.
  async function buildViews(game, state, ctx) {
    const seats = ctx && ctx.seats ? ctx.seats : await db.getSeats(game.id);
    if (ctx) ctx.seats = seats;
    const finished = state.winner != null || state.winnerTeam != null ||
      game.status === "finished";
    // Addendum C: PUBLIC per-player fields merged into every view at regen —
    // missStreak (seats.consecutive_expiries), booted and abandoned (engine
    // state). Turn/miss/exit state is public by ruling, so this is fog-safe
    // and view_leaks-clean (it checks territories/cards/rng, not public
    // fields).
    const publicFields = {};
    for (const s of seats) {
      const sp = state.players.find((p) => p.id === s.engine_player_id);
      publicFields[s.engine_player_id] = {
        missStreak: s.consecutive_expiries || 0,
        booted: !!(sp && sp.booted),
        abandoned: !!(sp && sp.abandoned),
        surrendered: !!(sp && sp.surrendered),
      };
    }
    // D10: the log redactor's party test (actor vs battle-time defender)
    // needs the initial deal. The deal is a pure function of the seed
    // stored server-side at start, so re-derive it once per build — one
    // createGame over the dealt map/players/settings — and hand every
    // seat's redactor the same owner map. The seed itself never enters a
    // view (createGame's output here is read for terr owners only). If
    // the seed is unavailable (a db without getSeed, a null row), the
    // redactor falls back to its fail-closed base owners.
    let initialOwners;
    if (ctx && ctx.initialOwners) {
      initialOwners = ctx.initialOwners;
    } else if (!finished && typeof db.getSeed === "function" && state.map) {
      const seed = ctx && ctx.seed !== undefined ? ctx.seed : await db.getSeed(game.id);
      if (ctx) ctx.seed = seed;
      if (seed != null) {
        initialOwners = cachedInitialOwners(game, state, seed);
        if (ctx) ctx.initialOwners = initialOwners;
      }
    }
    // Per-player views are independent — generate them in parallel.
    const views = [];
    await Promise.all(seats.filter((s) => s.profile_id).map(async (seat) => {
      const view = finished
        ? redact.redactForSpectator(state)
        : redact.redactForPlayer(state, seat.engine_player_id, initialOwners);
      for (const vp of view.players) {
        const pf = publicFields[vp.id];
        if (pf) { vp.missStreak = pf.missStreak; vp.booted = pf.booted; vp.abandoned = pf.abandoned; vp.surrendered = pf.surrendered; }
      }
      views.push({ profile_id: seat.profile_id, seat_index: seat.seat_index, view: stripMap(view) });
    }));
    if (ctx) ctx.lastViews = views;
    return { views, seats, finished };
  }

  // The SQL view_leaks audit over the STORED rows (it always read them
  // back from the database). Returns { violations, postGameDisclosures }.
  async function auditStoredViews(gameId, seats, finished) {
    const violations = [];
    const postGameDisclosures = [];
    for (const seat of seats.filter((s) => s.profile_id)) {
      let leaks = [];
      try { leaks = await db.viewLeaks(gameId, seat.profile_id); }
      catch (e) { leaks = ["view_leaks error: " + (e && e.message)]; }
      if (leaks && leaks.length) {
        if (finished) postGameDisclosures.push({ profileId: seat.profile_id, violations: leaks });
        else {
          violations.push({ profileId: seat.profile_id, violations: leaks });
          log.error(`[runner] VIEW LEAK game=${gameId} profile=${seat.profile_id}: ${leaks.join("; ")}`);
        }
      }
    }
    return { violations, postGameDisclosures };
  }

  // Regenerate every seated human's view from the authoritative state and
  // upsert them one by one. Returns { violations, postGameDisclosures }.
  // Kept for the start path, where there is no finalize transaction for
  // the views to ride; pumpGame settles through finalize_move instead
  // (Item 29, migration 0019).
  async function regenViews(game, state) {
    const built = await buildViews(game, state);
    const fresh = await db.getGame(game.id);
    const version = fresh ? fresh.version : game.version;
    for (const v of built.views) {
      await db.upsertView(game.id, v.profile_id, v.seat_index, v.view, version);
    }
    return auditStoredViews(game.id, built.seats, built.finished);
  }

  async function startGame(gameId) {
    const game = await db.getGame(gameId);
    if (!game) throw new Error("startGame: no such game " + gameId);
    /* Item 25: a WAITING game is activated, not re-dealt — its state was
       dealt when it went waiting. start_game's waiting branch performs the
       flip + deadline write only when every human seat is filled, and
       refuses (still_waiting) otherwise. */
    if (game.status === "waiting") {
      // Migration 0024: activation goes through activate_game, which reads
      // the stored seed/state in SQL and delegates to start_game's waiting
      // branch. The previous shape passed game.seed/game.state from this
      // layer — but the runner's game reads never select those columns, so
      // both arrived undefined, were stripped from the RPC body, and
      // PostgREST answered PGRST202 (gauntlet re-run leg 4, 2026-12-01:
      // auto-begin 500'd and every waiting game sat unbegun, the tick
      // backstop included, since it drives this same path).
      const resW = await db.rpc("activate_game", { p_game_id: gameId });
      /* Hardening Defect 1 (2026-12-01): activate_game flips status +
         deadline ONLY — it writes no views. The views dealt when the game
         went WAITING cover only the seats that had a profile at deal time;
         the claimer whose claim filled the last seat has NO game_views row
         and openGame bounces him off ENTER GAME ("Your board is not ready
         yet") in a game that already started — indefinitely, if the host
         has walked away, since at activation version == state_version and
         nothing else ever writes his row until another player's first
         finalized move. Regenerate views for EVERY seated player from the
         dealt state, exactly as the lobby start path below does. */
      const loadedW = await loadStateWithMap(await db.getGame(gameId));
      let viewsW = null;
      if (loadedW) viewsW = await regenViews(await db.getGame(gameId), loadedW.state);
      return { activated: true, commitment: resW && resW.commitment, views: viewsW };
    }
    if (game.status !== "lobby") throw new Error("startGame: game not in lobby (status=" + game.status + ")");
    const seats = await db.getSeats(gameId);
    const map = await db.getMap(game.map_id, game.map_version);
    const players = seats.map((s) => {
      const p = {
        id: s.engine_player_id,
        name: s.display_name || s.general_id || s.engine_player_id,
        color: s.color || "#888888",
      };
      if (s.team != null) p.team = s.team;
      return p;
    });
    // Crypto-random 31-bit seed (never 0).
    const buf = new Uint32Array(1);
    let seed = 0;
    while (seed === 0) {
      globalThis.crypto.getRandomValues(buf);
      seed = buf[0] & 0x7fffffff;
    }
    const state = engine.createGame(map, players, game.settings || {}, seed);
    const res = await db.rpc("start_game", {
      p_game_id: gameId, p_seed: seed, p_state: stripMap(state),
    });
    const loaded = await loadStateWithMap(await db.getGame(gameId));
    const views = await regenViews(await db.getGame(gameId), loaded.state);
    return { commitment: res && res.commitment, seed, views };
  }

  // Apply one ledgered action to the authoritative state. For a system
  // endTurn that arrives while units are still to place (the clock's
  // auto-pass), the engine requires placement first (DEPLOY.md §9: "the
  // runner must apply and finalize the system endTurn, including whatever
  // auto-placement the engine needs") — auto-place everything on the
  // current player's strongest border territory as part of the same
  // ledger row's effect.
  //
  // Tom 2026-12-01 (turn timeout over the hand limit): when the CLOCK ends
  // a turn (a system endTurn carrying reason 'timeout' — the tick's
  // auto-pass rows, vacation included) and the current player is over the
  // hand limit, the clock resolves the over-limit BEFORE the turn passes:
  // it trades sets the engine's own auto-pick chooses (findTrade — the
  // same pick the bots make and an un-chosen trade takes), until the hand
  // is at the limit. The trades ride THIS ledger row's finalize, exactly
  // like the auto-placement below; their yield lands in toPlace and is
  // auto-placed by the same path. Deterministic: findTrade is pure and a
  // trade consumes no RNG. A trade the engine refuses in the current
  // phase (e.g. fortify — the forced window lives in place/attack) stops
  // the loop and the hand carries, as it did before this ruling.
  function applyLedgerAction(state, action) {
    let prefixEvents = [];
    let st = state;
    if (action && action.type === "endTurn" && action.reason === "timeout") {
      const lim = st.settings && st.settings.handLimit;
      let guard = 0;
      while (lim !== null && lim !== undefined && guard++ < 20) {
        const curP = st.players[st.turnIdx];
        if (!curP || !Array.isArray(curP.cards) || curP.cards.length <= lim) break;
        const tr = engine.applyAction(st, { type: "trade" });
        if (hasError(tr.events)) break;
        prefixEvents = prefixEvents.concat(tr.events);
        st = tr.state;
      }
    }
    let r = engine.applyAction(st, action);
    if (hasError(r.events) && action.type === "endTurn" && st.toPlace > 0) {
      const cur = st.players[st.turnIdx];
      if (cur) {
        // strongest own territory bordering an enemy/neutral, else strongest own
        let best = null, bestScore = -1;
        const adj = {};
        for (const t of st.map.territories) adj[t.id] = t.borders || [];
        for (const id in st.terr) {
          const t = st.terr[id];
          if (t.owner !== cur.id) continue;
          const foe = (adj[id] || []).some((b) => st.terr[b] && st.terr[b].owner !== cur.id) ? 1 : 0;
          const score = foe * 100000 + t.units;
          if (score > bestScore) { bestScore = score; best = id; }
        }
        // FIX102_DOM: with Domination spawn pending, a single all-in
        // placement is engine-legal only inside the secured-objective
        // zone; the strongest-border pick can sit outside it and would
        // wedge the system endTurn (and the pump) on an illegal place.
        // Try in-zone stacks first (strongest first), then the standing
        // pick; the first placement the engine accepts wins.
        const cands = [];
        if (st.dom && st.dom.spawn > 0) {
          const zone = {};
          for (const zid of st.dom.ids || []) {
            if (st.dom.sec[zid] === true && st.dom.hold[zid] === cur.id && st.terr[zid] && st.terr[zid].owner === cur.id) {
              zone[zid] = true;
              for (const zb of (adj[zid] || [])) if (st.terr[zb] && st.terr[zb].owner === cur.id) zone[zb] = true;
            }
          }
          Object.keys(zone).map((id) => ({ id, units: st.terr[id].units }))
            .sort((a, b) => b.units - a.units).forEach((c) => cands.push(c.id));
        }
        if (best && !cands.includes(best)) cands.push(best);
        for (const candId of cands) {
          const placed = engine.applyAction(st, { type: "place", terr: candId, n: st.toPlace });
          if (!hasError(placed.events)) {
            const r2 = engine.applyAction(placed.state, action);
            if (!hasError(r2.events)) {
              return { state: r2.state, events: prefixEvents.concat(placed.events, r2.events), autoPlaced: candId };
            }
          }
        }
      }
    }
    if (prefixEvents.length) {
      if (hasError(r.events)) return r; // settle failed — the prefix trades die with it, loudly, upstream
      return { state: r.state, events: prefixEvents.concat(r.events) };
    }
    return r;
  }

  // Plan one full turn for a bot seat from its OWN redacted view.
  // Bot2 decides against a scratch copy of the view (with a dummy rngState —
  // decisions only; dice are re-rolled authoritatively on replay). Every
  // action the bot attempts through the wrapped engine is recorded, in
  // order, and returned. Also used by the verification harness to drive
  // human seats from their views.
  function planBotTurn(state, map, seatPid, salt = 0) {
    const view = redact.redactForPlayer(state, seatPid);
    view.map = map;
    view.rngState = 987654321; // scratch only — never persisted, never authoritative
    // The engine's cloneState requires cards/deck arrays; the redacted view
    // deliberately omits them. For the DECISION copy only, substitute inert
    // fog-honest placeholders: opponents' hands are unknown under fog (an
    // empty array is what the bot is entitled to assume), and the deck is
    // an empty pile of the right COUNT (deckCount) — draw order stays secret
    // and any card the scratch game "draws" is discarded by the replay.
    for (const p of view.players) if (!Array.isArray(p.cards)) p.cards = [];
    view.deck = new Array(view.deckCount || 0).fill("A");
    delete view.deckCount;
    const recorded = [];
    const recordingEngine = Object.assign({}, engine, {
      applyAction: (st, action) => {
        const r = engine.applyAction(st, action);
        if (!hasError(r.events)) recorded.push(JSON.parse(JSON.stringify(action)));
        return r;
      },
    });
    const ctx = sim.buildContext(map);
    const bot = new Bot2(recordingEngine, ctx, state.settings || {},
      sim.mulberry32((0x9e3779b9 ^ (state.log ? state.log.length * 2654435761 : 0) ^ (salt * 40503)) >>> 0));
    bot.state = view;
    bot.stopAtDice = true; // bots-2: plan to the next battle only; the pump replans from the real dice
    const pIdx = state.players.findIndex((p) => p.id === seatPid);
    bot.takeTurn(pIdx);
    return recorded;
  }

  /* JOHNNY-GATE ITEM 3 (issue #45): the isLegal GATE. Every action the
     runner itself submits goes through here and is checked against the
     authoritative state BEFORE anything is appended to turn_ledger:
       - engine.isLegal(state, action) === false  ->  REFUSED: no ledger
         row, no version bump, the refusal is recorded on the report.
       - applyLedgerAction rejecting the action   ->  same refusal (the
         old code appended first and voided afterwards, leaving exactly
         the ledger pollution #45 reports: an engine-rejected row plus
         version churn).
     Sole exception: endTurn is NOT pre-checked with isLegal — the engine
     reports isLegal(endTurn) === false whenever placement is outstanding,
     by design, and the runner's sanctioned answer is applyLedgerAction's
     rescue (prefix trades / auto-place, then end). An endTurn is refused
     only when that rescue path itself rejects it. Exported for the
     verification harness, like planBotTurn. */
  // TRUCES x bots (step 13, PROPOSED). TB = the embedded truce-brain (Bot2.TRUCE_BRAIN); null on a bot2 without it.
  const TB = Bot2 && Bot2.TRUCE_BRAIN ? Bot2.TRUCE_BRAIN : null;
  const TBRAIN = Bot2 && Bot2.BRAIN ? Bot2.BRAIN : null;
  function offeredThisTurn(state, pid) {
    const L = state.log || [];
    for (let i = L.length - 1; i >= 0; i--) { const e = L[i]; if (e.type === "turn" || e.type === "start") return false; if (e.type === "truceOffer" && e.player === pid) return true; }
    return false;
  }
  // One diplomacy action for one bot seat: the next answer owed by any live bot seat (seat order; truce-brain answers
  // the oldest offer first), else the on-turn bot's single turn-top offer. Gate (isLegal) -> engine -> runner_diplomacy
  // (0090, service role) -> finalize_move with the redacted views. { wrote:false } when there is nothing to do.
  async function botDiplomacy(game, seats, state, map, report, ctx) {
    if (!TB || typeof engine.trucesOn !== "function" || !engine.trucesOn(state) || state.winner != null || state.winnerTeam != null) return { wrote: false };
    const alive = new Set(state.players.filter((p) => p.alive).map((p) => p.id));
    if (alive.size <= 2) return { wrote: false };
    const bots = seats.filter((s) => s.is_bot && s.control === "bot" && alive.has(s.engine_player_id)).sort((a, b) => a.seat_index - b.seat_index);
    const tbOpts = { map, brain: TBRAIN };
    let pick = null;
    for (const s of bots) { const a = TB.respond(state, s.engine_player_id, engine, tbOpts); if (a) { pick = [s, a]; break; } }
    if (!pick) {
      const cur = bots.find((s) => s.seat_index === game.current_seat);
      if (cur && state.phase === "place" && !offeredThisTurn(state, cur.engine_player_id)) {
        const a = TB.offer(state, cur.engine_player_id, engine, tbOpts); if (a) pick = [cur, a];
      }
    }
    if (!pick) return { wrote: false };
    const [seat, action] = pick;
    if (!engine.isLegal(state, action)) { report.notes.push("truce gate refused " + action.type + " for bot seat " + seat.seat_index); return { wrote: false }; }
    const r = applyLedgerAction(state, action);
    if (hasError(r.events)) { report.notes.push("engine refused bot " + action.type + " for seat " + seat.seat_index); return { wrote: false }; }
    const built = await phase("views", () => buildViews(game, r.state, ctx));
    await db.rpc("runner_diplomacy", { p_game_id: game.id, p_seat_index: seat.seat_index, p_action: action });
    const fin = await phase("finalize", () => db.rpc("finalize_move", { p_game_id: game.id, p_new_state: stripMap(r.state), p_events: r.events || [], p_views: built.views }));
    report.botActions++; report.botDiplomacy = (report.botDiplomacy || 0) + 1;
    return { wrote: true, state: r.state, finished: !!(fin && fin.finished) };
  }

  async function settleBotAction(game, seat, state, action, report, ctx) {
    if (action.type !== "endTurn" && !engine.isLegal(state, action)) {
      report.refused = report.refused || [];
      report.refused.push({ seat: seat.seat_index, type: action.type, reason: "isLegal" });
      report.notes.push("isLegal gate refused " + action.type + " for seat " + seat.seat_index + " — not appended");
      return { ok: false, refused: true, state };
    }
    const r = applyLedgerAction(state, action);
    if (hasError(r.events)) {
      report.refused = report.refused || [];
      report.refused.push({ seat: seat.seat_index, type: action.type, reason: "engine-rejected" });
      report.notes.push("gate refused " + action.type + " for seat " + seat.seat_index + " (engine rejected it) — not appended");
      return { ok: false, refused: true, state };
    }
    state = r.state;
    // Item 29: same transactional settle as Phase 1 (migration 0019).
    // (The stored-view leak audit moved to tick(), lag build Step 2 — it
    // reads back what the finalize transaction provably wrote.)
    // The views are built BEFORE the append now: they depend only on the
    // settled state and the seat rows, never on the ledger append, and
    // the combined call below needs them up front. (v23 appended first;
    // the reorder changes no outcome — buildViews reads no ledger data.)
    const built = await phase("views", () => buildViews(game, state, ctx));
    // DB-side settle (0053): append + finalize in ONE trip when the
    // database offers settle_bot_action. Its validation is
    // runner_ledger_action's own body, so the gate semantics are the
    // database's, unchanged; a finalize raise rolls the append back with
    // it (no pending row left behind) and stays loud, as before.
    let fin = null;
    let combined = false;
    if (!settleBotUnsupported) {
      try {
        fin = await phase("finalize", () => db.rpc("settle_bot_action", {
          p_game_id: game.id, p_seat_index: seat.seat_index, p_action: action,
          p_new_state: stripMap(state), p_events: r.events || [], p_views: built.views,
        }));
        combined = true;
      } catch (e) {
        if (!isMissingFn(e)) throw e;
        settleBotUnsupported = true; // pre-0053 database: v23 pattern below
      }
    }
    if (!combined) {
      await db.rpc("runner_ledger_action", {
        p_game_id: game.id, p_seat_index: seat.seat_index, p_action: action,
      });
      fin = await phase("finalize", () => db.rpc("finalize_move", {
        p_game_id: game.id, p_new_state: stripMap(state), p_events: r.events || [],
        p_views: built.views,
      }));
    }
    report.botActions++;
    // gameAfter: the game row as the settle transaction left it (0053
    // summary), so Phase 2 need not re-read it to learn the seat moved.
    return { ok: true, state, finished: !!(fin && fin.finished), gameAfter: applySummary(game, fin) };
  }

  // The ledger floor for a state_version, falling back to a full read (1)
  // exactly as the inline lookup always did.
  async function ledgerFloor(gameId, stateVersion) {
    if (typeof db.getLedgerFloor !== "function") return 1;
    try {
      const f = await db.getLedgerFloor(gameId, stateVersion);
      return typeof f === "number" && f >= 1 ? f : 1;
    } catch { return 1; }
  }

  // The games row's current_seat holds the engine's current player.
  function localSeatMatches(game, state, seats) {
    if (!Array.isArray(seats) || !state || !Array.isArray(state.players)) return false;
    const s = seats.find((x) => x.seat_index === game.current_seat);
    const cur = state.players[state.turnIdx];
    return !!(s && cur && s.engine_player_id === cur.id);
  }

  // runner-fast: the Phase-1 window from a ledger tail (seq desc, at most
  // LEDGER_TAIL rows): rows from the settled floor (max seq with
  // resulting_version <= stateVersion) on, seq asc — exactly what
  // getLedger(floor) would return at that moment. null when the tail is too
  // short to contain the floor (> LEDGER_TAIL - 1 rows pending): the caller
  // reads the floor as before.
  function windowFromTail(tail, stateVersion, limit) {
    const asc = tail.slice().sort((x, y) => x.seq - y.seq);
    let idx = -1;
    for (let i = asc.length - 1; i >= 0; i--) {
      if (asc[i].resulting_version <= stateVersion) { idx = i; break; }
    }
    if (idx >= 0) return asc.slice(idx);
    if (typeof limit === "number" && asc.length < limit) return asc; // the whole ledger is in the tail
    return null;
  }

  // pumpGame(gameId, opts)
  //   opts.collectViews  — keep the last built views on report.views
  //   opts.knownGame     — (runner trips) a games row this request already
  //                        read (the authorization read, or the pre-apply
  //                        read on the move path). Used ONLY as hints that
  //                        let independent reads run in parallel with the
  //                        entry read: its map_id/map_version (pinned for
  //                        the game's life) and its state_version as the
  //                        ledger-floor bound. Every DECISION still runs on
  //                        the pump's own fresh entry read.
  //   opts.floorHint     — { stateVersion, floor } already resolved by the
  //                        caller (moveAsUser runs it alongside apply_move)
  //   opts.prefetchLedger — fetch the first ledger window in parallel with
  //                        the entry read (needs floorHint)
  //   opts.ctx           — (runner-fast) an entry read the CALLER already
  //                        made (getGameContext shape; may carry a ledger
  //                        tail): the pump spends no entry read of its own.
  //                        Takes precedence over the 0053 settle-context
  //                        RPC — that read is already paid for.
  //   opts.prefetch      — { stateVersion, floor, rows }: a ledger window
  //                        the caller read in the same trip as opts.ctx
  //   opts.trustLocal    — (runner-fast) move path: skip the exit confirm
  //                        re-read when this pump settled rows, voided
  //                        none, and the seat/engine alignment checks out
  //                        locally. Only reached when finalize returned no
  //                        0053 summary (the summary is adopted first and
  //                        is the stronger evidence).
  //   opts.deferBots     — (runner-fast) function: Phase 2 hands a bot
  //                        turn for another seat to it (background pump)
  //                        instead of driving it inside this call
  //   opts.out           — receives { lastGame }: the newest games row this
  //                        pump read with NO write of its own after it, or
  //                        null (moveAsUser's gAfter)
  async function pumpGame(gameId, opts) {
    const report = { gameId, finalized: 0, voided: 0, botActions: 0, violations: [], notes: [] };
    // opts.actionCap (tick budget hotfix): a caller may narrow the bot
    // action cap for this call; absent/invalid values keep the contract
    // cap, so every non-tick caller is behaviour-identical.
    const actionCap = opts && typeof opts.actionCap === "number" && opts.actionCap >= 1
      ? Math.min(BOT_ACTION_CAP, Math.floor(opts.actionCap)) : BOT_ACTION_CAP;
    const known = (opts && opts.knownGame) || null;
    const out = (opts && opts.out) || null;
    if (out) out.lastGame = null;
    // lastFresh: the game row of the newest read this pump made with no
    // write of ours after it. Any write (finalize / void / ledger append)
    // clears it. A read that would only re-fetch lastFresh is the
    // duplicate this pass removes.
    let lastFresh = null;
    const pumpCtx = { seats: null, seed: undefined, initialOwners: undefined };
    let game, state, map;
    let floorFrom = 1;
    let prefetched = null; // first ledger window, fetched alongside the entry read
    let prefetchedProven = false; // window came from the SAME snapshot as the entry read

    // DB-side settle (0053): the whole entry read as one RPC / one SQL
    // statement — game + state + seed + seats, the ledger floor at the
    // caller's bound, and the window from that floor. Because the window
    // and the snapshot are one statement, the window is proven to
    // contain every row the snapshot counts (ledgerUnproven stays
    // false). Absent the function, the v23 entry path below runs
    // unchanged.
    let scUsed = false;
    let entryDone = false;
    // runner-fast (PR #55): a caller-provided entry read takes precedence
    // over every entry path below — the trip is already spent, and in
    // index.ts that read IS the one the caller authorized on. The 0053
    // settle-context RPC remains the entry for callers holding no read
    // (bare pump / tick / sweep). A ctx whose game read failed (null game)
    // falls through to the normal paths, which report it properly.
    const givenCtx = (opts && opts.ctx) || null;
    if (givenCtx && givenCtx.game) {
      const pf = (opts && opts.prefetch) || null;
      game = givenCtx.game;
      lastFresh = game;
      if (game.status !== "active") { report.notes.push("status=" + game.status + " — nothing to pump"); if (out) out.lastGame = lastFresh; return report; }
      if (!givenCtx.state) { report.notes.push("no state yet"); if (out) out.lastGame = lastFresh; return report; }
      const givenMap = (opts && opts.mapPromise)
        ? await phase("ctx", () => opts.mapPromise).catch(() => null) : null;
      map = givenMap || await phase("ctx", () => db.getMap(game.map_id, game.map_version));
      state = Object.assign({}, givenCtx.state, { map });
      if (Array.isArray(givenCtx.seats)) pumpCtx.seats = givenCtx.seats;
      if (givenCtx.seed !== undefined) pumpCtx.seed = givenCtx.seed;
      if (pf && typeof pf.floor === "number") {
        floorFrom = pf.floor;
        if (Array.isArray(pf.rows)) prefetched = pf.rows;
      } else {
        // The entry read carried the ledger tail (index.ts getGameContext
        // embeds it): the window from the settled floor may already be in
        // hand. It is a prefetched window like any other — unproven, so
        // the Phase-1 miss/void re-read logic still guards it.
        const tw = Array.isArray(givenCtx.tail) && game.state_version < game.version
          ? windowFromTail(givenCtx.tail, game.state_version, givenCtx.tailLimit) : null;
        if (tw && tw.length) { floorFrom = tw[0].seq; prefetched = tw; }
        else floorFrom = null; // lazy: read at the fresh state_version before the first window
      }
      entryDone = true;
    }

    if (!entryDone && typeof db.getSettleContext === "function") {
      const fh0 = opts && opts.floorHint;
      const bound = fh0 ? fh0.stateVersion
        : known && typeof known.state_version === "number" ? known.state_version : null;
      // #166: the caller already holds the game's map pins (knownGame) —
      // start the map fetch NOW, in parallel with the settle-context
      // read, instead of after it resolves (the getGameContext branch
      // below already worked this way; this branch serialized).
      const scMapP = known && known.map_id != null
        ? Promise.resolve(db.getMap(known.map_id, known.map_version)).catch(() => null) : null;
      const sc = await phase("ctx", () => db.getSettleContext(gameId, bound)).catch(() => null);
      if (sc && sc.game) {
        game = sc.game;
        lastFresh = game;
        if (game.status !== "active") { report.notes.push("status=" + game.status + " — nothing to pump"); if (out) out.lastGame = lastFresh; return report; }
        if (!sc.state) { report.notes.push("no state yet"); if (out) out.lastGame = lastFresh; return report; }
        map = scMapP && known.map_id === game.map_id && known.map_version === game.map_version
          ? (await scMapP) || await phase("ctx", () => db.getMap(game.map_id, game.map_version))
          : await phase("ctx", () => db.getMap(game.map_id, game.map_version));
        state = Object.assign({}, sc.state, { map });
        if (Array.isArray(sc.seats)) pumpCtx.seats = sc.seats;
        if (sc.seed !== undefined) pumpCtx.seed = sc.seed;
        if (bound != null && bound > game.state_version) {
          // Paranoia, mirroring the v23 hint guard: a bound NEWER than
          // the fresh row could floor past a pending row. Re-read the
          // floor at the fresh value and drop the window.
          floorFrom = await phase("ctx", () => ledgerFloor(gameId, game.state_version));
        } else {
          floorFrom = typeof sc.floor === "number" && sc.floor >= 1 ? sc.floor : 1;
          if (Array.isArray(sc.ledger)) { prefetched = sc.ledger; prefetchedProven = true; }
        }
        scUsed = true;
      }
    }

    if (!entryDone && !scUsed && typeof db.getGameContext === "function") {
      // Runner trips: ONE entry read — game row + state + seed + seats from a
      // single games select (one consistent snapshot; previously getGame,
      // then getState, then getSeats and getSeed inside the first
      // buildViews: four sequential trips). Reads that depend only on
      // values the caller already holds run in the same trip:
      //  - the map, keyed by the known row's map_id@map_version (an online
      //    game pins its map version for life; re-checked below);
      //  - the ledger floor, bounded by the known row's state_version.
      //    state_version only moves forward (finalize advances it; void
      //    steps back games.version, never state_version), so a floor taken
      //    at an OLDER state_version is <= the floor at the fresh one and
      //    its window is a superset — rows already settled are never
      //    candidates (they need resulting_version == state_version + 1)
      //    and void rows still sit after the rows they void. That is the
      //    same reasoning that makes the full read (floor 1) a valid
      //    fallback. If the fresh row is somehow behind the hint, the floor
      //    is re-read at the fresh value (sequential, as before).
      const fh = opts && opts.floorHint;
      const floorP = fh ? Promise.resolve(fh.floor)
        : known && typeof known.state_version === "number" ? ledgerFloor(gameId, known.state_version) : null;
      const floorSv = fh ? fh.stateVersion : known ? known.state_version : null;
      const mapP = known && known.map_id != null
        ? Promise.resolve(db.getMap(known.map_id, known.map_version)).catch(() => null) : null;
      const ledgerP = opts && opts.prefetchLedger && fh
        ? Promise.resolve(db.getLedger(gameId, fh.floor)).catch(() => null) : null;
      const [ctx, floorK, mapK, ledgerK] = await phase("ctx", () =>
        Promise.all([db.getGameContext(gameId), floorP, mapP, ledgerP]));
      if (!ctx || !ctx.game) throw new Error("pumpGame: no such game " + gameId);
      game = ctx.game;
      lastFresh = game;
      if (game.status !== "active") { report.notes.push("status=" + game.status + " — nothing to pump"); if (out) out.lastGame = lastFresh; return report; }
      if (!ctx.state) { report.notes.push("no state yet"); if (out) out.lastGame = lastFresh; return report; }
      map = mapK && known.map_id === game.map_id && known.map_version === game.map_version
        ? mapK : await phase("ctx", () => db.getMap(game.map_id, game.map_version));
      state = Object.assign({}, ctx.state, { map });
      if (Array.isArray(ctx.seats)) pumpCtx.seats = ctx.seats;
      if (ctx.seed !== undefined) pumpCtx.seed = ctx.seed;
      if (floorK != null && floorSv != null && floorSv <= game.state_version) {
        floorFrom = floorK;
        if (ledgerK) prefetched = ledgerK;
      } else {
        floorFrom = await phase("ctx", () => ledgerFloor(gameId, game.state_version));
      }
    } else if (!entryDone && !scUsed) {
      // Transport without getGameContext (the SQL verification transport):
      // the original entry sequence, unchanged.
      game = await db.getGame(gameId);
      if (!game) throw new Error("pumpGame: no such game " + gameId);
      lastFresh = game;
      if (game.status !== "active") { report.notes.push("status=" + game.status + " — nothing to pump"); if (out) out.lastGame = lastFresh; return report; }
      const loaded0 = await loadStateWithMap(game);
      if (!loaded0) { report.notes.push("no state yet"); if (out) out.lastGame = lastFresh; return report; }
      ({ state, map } = loaded0);
      floorFrom = await ledgerFloor(gameId, game.state_version);
    }

    // ---- Phase 1: finalize pending ledger rows, in seq order.
    // Lag build (Step 2) transport diet, semantics unchanged:
    //  - the ledger is fetched through a WINDOW: one narrow floor lookup
    //    (db.getLedgerFloor: the last seq settled at the entry watermark)
    //    replaces the from-seq-1 full download, and later iterations fetch
    //    only the delta appended since the last fetch. Void rows are
    //    in-window by construction: void_move only ever voids the latest
    //    row, so any void that can affect pending work sits after the
    //    watermark row (a void already reflected in the watermark is
    //    settled history and correctly excluded).
    //  - the games row is NOT re-read per iteration: finalize advances
    //    state_version to the candidate's resulting_version by
    //    construction, so the loop carries it locally (a re-read happens
    //    only after a void, whose version step-back is not arithmetic
    //    this layer should guess).
    //  - the stored-view leak audit no longer runs per settle; it moved
    //    to tick() (see below). finalize_move writes exactly the views
    //    built here, in the same transaction.
    //  - (runner trips) the floor lookup moved up to the entry read, where
    //    it runs in parallel with it when the caller holds a known row.
    const ledgerRows = [];
    let ledgerThrough = 0;
    // Runner trips: the move path fetches the first window in PARALLEL with
    // the entry read, so — unlike a window read after the games row — it is
    // not proven to contain every row the entry snapshot counts.
    // `ledgerUnproven` marks that; a candidate miss, or an engine
    // rejection about to be voided, refetches the delta (a read made after
    // the entry read, i.e. exactly the original guarantee) before acting.
    let ledgerUnproven = false;
    function addRows(fresh) {
      for (const r of fresh || []) {
        ledgerRows.push(r);
        if (r.seq > ledgerThrough) ledgerThrough = r.seq;
      }
    }
    async function ledgerWindow() {
      if (prefetched) {
        addRows(prefetched);
        prefetched = null;
        // A window prefetched alongside the entry read is unproven (it
        // may predate rows the snapshot counts) — EXCEPT the 0053
        // settle-context window, which is the same statement/snapshot
        // as the entry read and therefore proven.
        ledgerUnproven = !prefetchedProven;
        return ledgerRows;
      }
      const from = ledgerThrough ? ledgerThrough + 1 : floorFrom;
      addRows(await phase("ledger", () => db.getLedger(gameId, from)));
      ledgerUnproven = false;
      return ledgerRows;
    }
    const processed = new Set();
    function markVoids(rows) {
      // A void row marks BOTH itself and the row it voids as handled: the
      // voided row keeps its original resulting_version, so without this it
      // would look exactly like the next pending row on a later pump and be
      // re-applied (and its void_move refused — it is no longer latest).
      for (const r of rows) {
        if (r.action && r.action.type === "void") {
          processed.add(r.seq);
          if (typeof r.action.voids === "number") processed.add(r.action.voids);
        }
      }
    }
    const findCand = (rows) => rows.find((r) => !processed.has(r.seq) &&
      r.resulting_version === game.state_version + 1 && !(r.action && r.action.type === "void"));
    let guard = 0;
    let confirmReadDone = false;
    while (guard++ < 2000) {
      if (!game || game.status !== "active" && game.status !== "finished") break;
      if (game.state_version >= game.version) {
        // One confirm re-read at exit (lag build, Step 2): a move that
        // landed while this pump was settling must not wait for its own
        // nudge to be noticed.
        // Runner trips: when the row in hand IS a fresh read with no write
        // of ours after it (a pump that settled nothing — its entry read is
        // that read), the confirm re-read would only re-fetch it; skip it.
        // After any finalize/void the row in hand is local arithmetic (or
        // pre-write), so the post-finalize confirm read still happens.
        if (confirmReadDone || lastFresh === game) break;
        if (opts && opts.trustLocal && report.voided === 0 && report.finalized > 0 &&
            localSeatMatches(game, state, pumpCtx.seats)) {
          // runner-fast (PR #55): the row in hand is the post-apply entry
          // read + the state_version finalize set by construction;
          // finalize changes nothing else on a non-finishing settle unless
          // it re-syncs the seat to the engine's turn (the 0022 self-heal)
          // — localSeatMatches checks exactly that alignment. Only
          // reached when no 0053 summary already made this row fresh (the
          // summary sets lastFresh === game and breaks above). A row that
          // lands after this is the next pump's work, exactly as a row
          // landing after the confirm re-read was in v23.
          lastFresh = game;
          break;
        }
        confirmReadDone = true;
        const fresh = await phase("reads", () => db.getGame(gameId));
        if (!fresh) break;
        game = fresh;
        lastFresh = game;
        if (game.state_version >= game.version) break;
      }
      if (floorFrom === null) floorFrom = await phase("ledger", () => ledgerFloor(gameId, game.state_version));
      let rows = await ledgerWindow();
      markVoids(rows);
      let cand = findCand(rows);
      if (!cand && ledgerUnproven) {
        rows = await ledgerWindow();
        markVoids(rows);
        cand = findCand(rows);
      }
      if (!cand) { report.notes.push("no ledger row for resulting_version " + (game.state_version + 1)); break; }
      processed.add(cand.seq);
      const r = applyLedgerAction(state, cand.action);
      if (hasError(r.events)) {
        if (cand.is_system) {
          // void_move refuses system rows — a rejected system action is a
          // hard stop for this game, surfaced loudly rather than looped on.
          report.notes.push("SYSTEM action seq " + cand.seq + " rejected by engine: " +
            JSON.stringify(r.events.find((e) => e.type === "error")) + " — cannot void a system row; stopping");
          log.error("[runner] " + report.notes[report.notes.length - 1]);
          return report;
        }
        if (ledgerUnproven) {
          // Prefetched window: before voiding, look at the rows appended
          // since (a read after the entry read, as the original order
          // guaranteed). If a concurrent pump already voided this row,
          // treat it as handled instead of issuing a refused void.
          markVoids(await ledgerWindow());
          if (processed.has(cand.seq) && ledgerRows.some((x) => x.action && x.action.type === "void" && x.action.voids === cand.seq)) {
            game = await phase("reads", () => db.getGame(gameId)); // version stepped back by that void
            lastFresh = game;
            if (!game) break;
            continue;
          }
        }
        await db.rpc("void_move", { p_game_id: gameId, p_seq: cand.seq });
        lastFresh = null; // wrote
        report.voided++;
        // The void stepped the ledger version back — re-read the games
        // row once (rare path) rather than guessing the arithmetic.
        game = await phase("reads", () => db.getGame(gameId));
        lastFresh = game;
        if (!game) break;
        continue; // state unchanged; version stepped back
      }
      state = r.state;
      // Item 29: the views are built from the state being settled and
      // written by finalize_move in the SAME transaction as the state
      // itself (migration 0019) — no separate regen pass, and no window
      // where state_version has advanced but the views have not. (The
      // SQL leak audit over the stored rows moved to tick(), lag build
      // Step 2 — it reads back what this transaction provably wrote.)
      const built = await phase("views", () => buildViews(game, state, pumpCtx));
      const fin = await phase("finalize", () => db.rpc("finalize_move", {
        p_game_id: gameId, p_new_state: stripMap(state), p_events: r.events || [],
        p_views: built.views,
      }));
      report.finalized++;
      // DB-side settle (0053): when finalize returns its post-settle
      // summary, that row — read inside the settle transaction, under
      // the row lock — is the newest fresh read, so the exit check
      // below skips its confirm re-read (lastFresh === game). A row
      // appended by someone else after this transaction belongs to its
      // own pump (every append path carries one: move, tick, sweep),
      // exactly as a row landing after the confirm re-read did in v23.
      // Pre-0053 (no summary): local arithmetic + lastFresh null, so
      // the confirm re-read runs exactly as in v23.
      const summed = applySummary(game, fin);
      if (summed) { game = summed; lastFresh = game; }
      else {
        lastFresh = null; // wrote
        game = Object.assign({}, game, { state_version: cand.resulting_version });
      }
      if (cand.is_system) pumpCtx.seats = null; // a boot can change seat state mid-pump
      if (fin && fin.finished) {
        report.notes.push("game finished");
        if (opts && opts.collectViews) report.views = pumpCtx.lastViews || null; // runner-fast: the game-ending move still returns its view
        return report;
      }
    }

    // ---- Phase 2: drive bot / bot_takeover seats.
    let failures = 0;
    let replanSalt = 0;
    while (report.botActions < actionCap) {
      // Runner trips: reuse the newest fresh read when nothing was written
      // after it (the Phase-1 confirm read, the entry read of a no-op pump,
      // or the g2 read at the end of the inner loop below) — the re-read
      // would fetch the same row. After any write this pump made, read.
      game = lastFresh || await phase("reads", () => db.getGame(gameId));
      lastFresh = game;
      if (!game || game.status !== "active") break;
      if (game.state_version < game.version) break; // something pending — next pump finalizes
      if (state.winner != null || state.winnerTeam != null) break;
      const seats = pumpCtx.seats || await db.getSeats(gameId);
      pumpCtx.seats = seats;
      // TRUCES x bots (step 13): bot diplomacy first — answers owed by any bot seat (on or off turn), then the on-turn
      // bot's turn-top offer. One action per pass; the loop re-reads and asks again until there is nothing left.
      if (TB) {
        const dip = await botDiplomacy(game, seats, state, map, report, pumpCtx);
        if (dip.wrote) {
          state = dip.state; lastFresh = null;
          if (dip.finished) { if (opts && opts.collectViews) report.views = pumpCtx.lastViews || null; return report; }
          continue;
        }
      }
      const seat = seats.find((s) => s.seat_index === game.current_seat);
      if (!seat || (seat.control !== "bot" && seat.control !== "bot_takeover")) break;

      if (opts && typeof opts.deferBots === "function") {
        // runner-fast (PR #55): every row this pump owed is finalized
        // (Phase 1); a bot turn for ANOTHER seat is not the caller's
        // data — hand it to a background pump (EdgeRuntime.waitUntil in
        // index.ts) so the caller's response does not wait on it. Tick /
        // sweep never pass deferBots. A background pump lost to an
        // isolate kill is re-driven by the tick / sweep backstop (tick
        // candidates include every game whose current seat is a bot).
        report.notes.push("bot seat " + seat.seat_index + " handed to background pump");
        report.botsDeferred = true;
        opts.deferBots();
        break;
      }

      const plan = planBotTurn(state, map, seat.engine_player_id, replanSalt++);
      const actions = plan.length ? plan : [{ type: "endTurn" }];
      let progressed = false;
      for (const action of actions) {
        if (report.botActions >= actionCap) break;
        // Item 3: settle through the isLegal gate — an illegal or rejected
        // action is refused BEFORE any ledger append (no row, no void,
        // no version churn); the plan loop replans from the same state.
        const res = await settleBotAction(game, seat, state, action, report, pumpCtx);
        if (!res.ok) break; // replan from a fresh view
        state = res.state;
        progressed = true;
        if (res.finished) {
          report.notes.push("game finished by bot action");
          if (opts && opts.collectViews) report.views = pumpCtx.lastViews || null; // as the Phase-1 finish above
          return report;
        }
        // DB-side settle (0053): the settle's own summary row replaces
        // this re-read when the database provided one; pre-0053 the
        // re-read runs exactly as in v23.
        const g2 = res.gameAfter || await phase("reads", () => db.getGame(gameId));
        lastFresh = g2 || null;
        if (!g2 || g2.current_seat !== seat.seat_index) break; // turn moved on
      }
      if (!progressed) {
        failures++;
        if (failures >= 3) {
          // Last resort: a bare endTurn through the same gated path so a
          // wedged bot can never hold the game hostage.
          lastFresh = null; // the fallback below writes when it settles
          try {
            const res = await settleBotAction(game, seat, state, { type: "endTurn" }, report, pumpCtx);
            if (res.ok) state = res.state;
            else report.notes.push("bot fallback endTurn also refused by the gate — giving up this pump");
          } catch (e) { report.notes.push("bot fallback failed: " + (e && e.message)); }
          break;
        }
      } else failures = 0;
    }
    if (report.botActions >= actionCap) report.notes.push("bot action cap (" + actionCap + ") reached");
    if (opts && opts.collectViews && pumpCtx) report.views = pumpCtx.lastViews || null;
    if (out) out.lastGame = lastFresh;
    return report;
  }

  // Lag build (Step 4): submit-and-settle. apply_move runs AS THE USER
  // (db.rpcAsUser — PostgREST enforces RLS + auth.uid() exactly as the
  // client's direct call did), then the pump settles in-process and the
  // caller's own fresh view comes back in the same response — the mover
  // never waits on a poll tick. An apply failure returns { ok:false } and
  // the client falls back to the shipped rpc+pump path unchanged. The
  // returned version is re-read from the game row after the pump (never
  // arithmetic — a void or a bot row in the same pump must not skew the
  // base_version of the mover's next move).
  //
  // Runner trips: opts.knownGame is the authorization read (taken BEFORE
  // apply_move). It is used only for reads that apply_move cannot affect,
  // run in the same trip as apply_move: the ledger floor (apply_move appends
  // a row with resulting_version = version + 1 > state_version, so the
  // floor — max seq with resulting_version <= state_version — is unchanged
  // by it) and the pinned map. The pump's entry read (game + state + seed +
  // seats) still happens AFTER apply_move returns, so seat fields the apply
  // may touch are read fresh. The first ledger window rides that same trip
  // (see ledgerUnproven in pumpGame). gAfter reuses the pump's newest read
  // when the pump wrote nothing after it; otherwise it is re-read as before.
  // TRUCES 0090 (PROPOSED): the four truce actions are diplomacy, not moves. They go to apply_diplomacy (any
  // living seat, any phase, on or off turn; never touches turn, phase, units or the clock), everything else to
  // apply_move. The settle after the append is the same pump (engine -> finalize_move -> redacted views).
  const DIPLOMACY = { truceOffer: 1, truceAccept: 1, truceDecline: 1, truceEndAgree: 1 };
  function moveRpc(action) { return action && DIPLOMACY[action.type] === 1 ? "apply_diplomacy" : "apply_move"; }

  async function moveAsUser(gameId, uid, token, action, baseVersion, idemKey, opts) {
    // runner-fast (PR #55): when the caller supplies opts.authorize, the
    // fast path below runs — apply_move first (self-authorizing), the
    // post-apply context read doubling as the authorization read. Without
    // an authorizer this v24 path runs unchanged (verification harness,
    // any caller still holding a pre-apply authorization read).
    if (opts && typeof opts.authorize === "function") return moveAsUserFast(gameId, uid, token, action, baseVersion, idemKey, opts);
    const known = (opts && opts.knownGame) || null;
    const ctxCapable = typeof db.getGameContext === "function";
    // DB-side settle (0053): when the settle-context RPC is offered, the
    // pump needs only the floor BOUND (the known row's state_version),
    // not the floor itself — don't spend the parallel floor read.
    const floorP = known && ctxCapable && typeof db.getSettleContext !== "function" &&
      typeof known.state_version === "number"
      ? ledgerFloor(gameId, known.state_version) : null;
    let applied;
    try {
      const args = { p_game_id: gameId, p_action: action, p_base_version: baseVersion };
      if (idemKey) args.p_idem_key = idemKey;
      applied = await phase("apply", () => db.rpcAsUser(moveRpc(action), args, token));
    } catch (e) {
      return { ok: false, stage: "apply", error: String((e && e.message) || e) };
    }
    const pumpOpts = { collectViews: true, out: {} };
    if (known && ctxCapable && typeof known.state_version === "number") {
      pumpOpts.knownGame = known;
      // floor is null when the settle-context RPC will compute it
      // in-statement; the v23 entry path treats a null floor as "re-read
      // at the fresh state_version", exactly its no-hint behaviour.
      pumpOpts.floorHint = { stateVersion: known.state_version, floor: floorP ? await floorP : null };
      if (floorP) pumpOpts.prefetchLedger = true;
    }
    const rep = await pumpGame(gameId, pumpOpts);
    const mine = rep.views ? rep.views.find((v) => v.profile_id === uid) : null;
    const gAfter = pumpOpts.out.lastGame || await phase("reads", () => db.getGame(gameId));
    return { ok: true, applied, finalized: rep.finalized, voided: rep.voided, version: gAfter ? gAfter.version : undefined, game: gAfter || null, view: mine ? mine.view : null };
  }

  // runner-fast: the move path with the authorization read folded into the
  // pump's entry read. apply_move runs FIRST, as the caller: it is
  // self-authorizing (RLS + auth.uid(); only the current seat's holder can
  // append — 0032) and the caller could invoke it directly anyway, so
  // nothing the runner does with the service role precedes the check. Then
  // ONE trip reads the post-apply context (game + state + seed + seats) and
  // the ledger from the appended row on; opts.authorize(ctx) applies the
  // host / seat / commissioner rule to that read BEFORE the pump writes
  // anything. Trips: apply -> ctx||ledger -> finalize -> confirm read
  // (v23: auth read -> apply||floor -> ctx||ledger -> finalize -> confirm).
  //   opts.authorize(ctx) -> null (allowed) | { status, error }
  //   opts.deferBots       passed through to pumpGame
  async function moveAsUserFast(gameId, uid, token, action, baseVersion, idemKey, opts) {
    let applied;
    try {
      const args = { p_game_id: gameId, p_action: action, p_base_version: baseVersion };
      if (idemKey) args.p_idem_key = idemKey;
      applied = await phase("apply", () => db.rpcAsUser(moveRpc(action), args, token));
    } catch (e) {
      return { ok: false, stage: "apply", error: String((e && e.message) || e) };
    }
    // A fresh append is the ONLY pending row (apply_move refuses while
    // state_version < version), so the window from its seq holds every row
    // Phase 1 can need. A deduped retry may point at old history: no hint.
    const fresh = applied && !applied.deduped && typeof applied.seq === "number" && typeof applied.version === "number";
    const [ctx, rows] = await phase("ctx", () => Promise.all([
      db.getGameContext(gameId).catch(() => null),
      fresh ? Promise.resolve(db.getLedger(gameId, applied.seq)).catch(() => null) : null,
    ]));
    // #166: the context read fixed the game's map pins — start the map
    // fetch now so it overlaps the authorization check and the pump's
    // entry, instead of starting inside the pump after both.
    const mapP = ctx && ctx.game
      ? Promise.resolve(db.getMap(ctx.game.map_id, ctx.game.map_version)).catch(() => null) : null;
    const denied = await opts.authorize(ctx);
    if (denied) return { denied };
    const pumpOpts = { collectViews: true, out: {}, ctx, trustLocal: true };
    if (mapP) pumpOpts.mapPromise = mapP;
    if (opts.deferBots) pumpOpts.deferBots = opts.deferBots;
    if (fresh && Array.isArray(rows)) pumpOpts.prefetch = { stateVersion: applied.version - 1, floor: applied.seq, rows };
    const rep = await pumpGame(gameId, pumpOpts);
    const mine = rep.views ? rep.views.find((v) => v.profile_id === uid) : null;
    const gAfter = pumpOpts.out.lastGame || await phase("reads", () => db.getGame(gameId));
    return { ok: true, applied, finalized: rep.finalized, voided: rep.voided, version: gAfter ? gAfter.version : undefined, game: gAfter || null, view: mine ? mine.view : null };
  }

  // runner-fast: BLITZ — every round of an assault in ONE invocation
  // (design: .channel ATTACK-LATENCY.md §4). Auth + context + seat check
  // ONCE; then per round, with state and version held in memory:
  //   stop rules (exactly the client's blitzOnline, judged on the settled
  //   authoritative state): target owned -> captured; attacker not owner or
  //   <= 1 unit -> attacker_exhausted; phase != attack or a winner -> phase /
  //   winner; round >= max_rounds -> cap; elapsed > budget -> budget;
  //   dice = min(3, units - 1);
  //   apply_move AS THE CALLER (p_base_version = current version,
  //   p_idem_key = idem_key + ":" + i) — one ledger row per round, through
  //   the same SQL gate as every human move;
  //   engine-apply in process (the same applyLedgerAction Phase 1 runs on
  //   the stored row) and finalize_move with that round's views — one
  //   finalize per row, so the ledger, replay, the per-action hash chain
  //   and Item 29's state+views transaction are exactly as N `move` calls
  //   would leave them.
  // apply_move refuses unless state_version == version == base, so the row
  // a round appends is provably the only pending row: the round settles it
  // directly (Phase 1 would pick exactly that row). Anything unexpected — a
  // deduped round, an engine rejection, a failed finalize — hands the game
  // to pumpGame (the general settle path) and stops.
  // Whole-request idempotency: before round 0, any ledger row of this
  // caller keyed idem_key + ":*" means this request already ran (a retried
  // POST): answer the current board with stop "duplicate", fight nothing.
  //   req = { from, to, maxRounds, baseVersion, idemKey }
  //   opts.authorize(ctx) -> null | { status, error }; opts.budgetMs (8000);
  //   opts.deferBots (for the settle-first pump only)
  async function blitzAsUser(gameId, uid, token, req, opts) {
    const o = opts || {};
    const budgetMs = typeof o.budgetMs === "number" ? o.budgetMs : 8000;
    const t0 = Date.now();
    const from = req.from, to = req.to;
    const cap = Math.min(req.maxRounds == null ? 500 : Math.max(0, Math.floor(Number(req.maxRounds) || 0)), 500);
    const idem = req.idemKey || null;
    const res = { ok: true, rounds: 0, captured: false, a_loss: 0, d_loss: 0, stop: null };

    let [ctx, prior] = await phase("ctx", () => Promise.all([
      db.getGameContext(gameId).catch(() => null),
      idem && typeof db.findIdemPrefix === "function" ? db.findIdemPrefix(gameId, uid, idem + ":") : null,
    ]));
    const blitzMapP = ctx && ctx.game
      ? Promise.resolve(db.getMap(ctx.game.map_id, ctx.game.map_version)).catch(() => null) : null;
    const denied = o.authorize ? await o.authorize(ctx) : (ctx && ctx.game ? null : { status: 404, error: "game not found" });
    if (denied) return { denied };
    let pumped = false;
    if (ctx.game.status === "active" && ctx.state && ctx.game.state_version < ctx.game.version) {
      // Owed settles first (apply_move would refuse with pending_finalize).
      await pumpGame(gameId, { ctx, deferBots: o.deferBots });
      ctx = await phase("ctx", () => db.getGameContext(gameId));
      if (!ctx || !ctx.game) return { denied: { status: 404, error: "game not found" } };
      // The pump can return without settling (no candidate, rejected row):
      // never synthesize a settled row after it — answer from a fresh read.
      pumped = true;
    }
    let game = ctx.game;
    const map = ctx.state ? (await blitzMapP) || await phase("ctx", () => db.getMap(game.map_id, game.map_version)) : null;
    let state = ctx.state ? Object.assign({}, ctx.state, { map }) : null;
    const seats = Array.isArray(ctx.seats) ? ctx.seats : await db.getSeats(gameId);
    const mySeat = seats.find((s) => s.profile_id === uid);
    const pctx = { seats, seed: ctx.seed, initialOwners: undefined };
    let version = game.version;
    let lastViews = null;
    let finished = false;

    if (prior && prior.length) { res.stop = "duplicate"; }
    else if (game.status !== "active" || !state) { res.stop = "error"; res.error = "game_not_active"; }
    // FIX102_SND: bulk blitz never fights an S&D war. Its rounds are bare
    // attacks: the bomb would not ride (the client tags it per attack via
    // sndTag) and a round reset mid-blitz would deal a new board under
    // the same from/to. The client blitzes S&D one tagged round at a
    // time through the ordinary move path; refuse the bulk here so a
    // stale client fails safe instead of fighting across a reset.
    else if (state.snd) { res.stop = "error"; res.error = "snd_blitz_unsupported"; }
    else if (!mySeat) { res.stop = "error"; res.error = "not_your_turn"; }
    else if (req.baseVersion != null && req.baseVersion !== version) {
      res.stop = "error"; res.error = "stale_version:" + version; res.conflict = true;
    }
    const cid = mySeat ? mySeat.engine_player_id : null;
    for (let i = 0; !res.stop; i++) {
      const f = state.terr[from], t = state.terr[to];
      if (state.winner != null || state.winnerTeam != null) { res.stop = "winner"; break; }
      if (!f || !t || state.phase !== "attack") { res.stop = "phase"; break; }
      if (t.owner === cid) { res.captured = true; res.stop = "captured"; break; }
      if (f.owner !== cid || f.units <= 1) { res.stop = "attacker_exhausted"; break; }
      if (i >= cap) { res.stop = "cap"; break; }
      if (Date.now() - t0 > budgetMs) { res.stop = "budget"; break; }
      const fB = f.units, tB = t.units;
      const action = { type: "attack", from, to, dice: Math.min(3, f.units - 1) };
      const args = { p_game_id: gameId, p_action: action, p_base_version: version };
      if (idem) args.p_idem_key = idem + ":" + i;
      let applied;
      try {
        applied = await phase("apply", () => db.rpcAsUser("apply_move", args, token));
      } catch (e) {
        const msg = String((e && e.message) || e);
        res.stop = "error"; res.error = msg;
        if (/stale_version|WBW01/.test(msg)) res.conflict = true;
        // An apply failure may be a commit whose answer was lost (transport):
        // settle through the general path and re-read before answering, so
        // the response never advertises a version over an unfinalized row.
        // A definite SQL refusal committed nothing, so the pump is a no-op.
        try { await pumpGame(gameId, { deferBots: o.deferBots }); } catch { /* the re-read below still reports truth */ }
        pumped = true;
        break;
      }
      if (!applied || applied.deduped || applied.version !== version + 1) {
        // A concurrent retry of this same request owns this round (or the
        // ledger moved in a way this loop does not model): settle through
        // the general path and stop.
        await pumpGame(gameId, { deferBots: o.deferBots });
        pumped = true;
        res.stop = applied && applied.deduped ? "duplicate" : "error";
        if (res.stop === "error") res.error = "unexpected apply result";
        break;
      }
      const r = applyLedgerAction(state, action);
      if (hasError(r.events)) {
        // Unreachable while apply_move's legality gate mirrors the engine;
        // if it ever happens the pump voids the row exactly as Phase 1 does.
        await pumpGame(gameId, { deferBots: o.deferBots });
        pumped = true;
        res.stop = "error"; res.error = "engine rejected the round";
        break;
      }
      if (i === 0 && mySeat) {
        // apply_move's own seat write (0021/0032 body: a human acting clears
        // consecutive_expiries and reverts bot_takeover), mirrored on the
        // entry snapshot instead of re-reading seats — the views'
        // missStreak reads consecutive_expiries.
        pctx.seats = seats.map((s) => s.seat_index === mySeat.seat_index
          ? Object.assign({}, s, { consecutive_expiries: 0, control: s.control === "bot_takeover" ? "human" : s.control })
          : s);
      }
      const built = await phase("views", () => buildViews(game, r.state, pctx));
      let fin;
      try {
        fin = await phase("finalize", () => db.rpc("finalize_move", {
          p_game_id: gameId, p_new_state: stripMap(r.state), p_events: r.events || [],
          p_views: built.views,
        }));
      } catch (e) {
        // The round is appended but not settled: settle it through the
        // general path (re-reads the ledger) so the response never says ok
        // over an unfinalized row. If that fails too, the error surfaces.
        await pumpGame(gameId, { deferBots: o.deferBots });
        pumped = true;
        res.stop = "error"; res.error = String((e && e.message) || e);
        break;
      }
      state = r.state;
      version = applied.version;
      lastViews = built.views;
      res.rounds++;
      const fA = state.terr[from], tA = state.terr[to];
      if (tA && tA.owner === cid) {
        res.captured = true;
        res.d_loss += tB;
        res.a_loss += Math.max(0, fB - (fA ? fA.units : 0) - tA.units);
      } else {
        res.a_loss += Math.max(0, fB - (fA ? fA.units : 0));
        res.d_loss += Math.max(0, tB - (tA ? tA.units : 0));
      }
      if (fin && fin.finished) { finished = true; res.stop = "winner"; break; }
      if (res.captured) { res.stop = "captured"; break; }
    }

    // The answer: the caller's own redacted view + the games row.
    let gOut, view = null;
    if (pumped || finished) {
      const [g2, own] = await phase("reads", () => Promise.all([
        db.getGame(gameId),
        !pumped && lastViews ? null : (typeof db.getOwnView === "function" ? db.getOwnView(gameId, uid).catch(() => null) : null),
      ]));
      gOut = g2;
      if (!pumped && lastViews) { const m = lastViews.find((v) => v.profile_id === uid); view = m ? m.view : null; }
      else if (own && g2 && own.version >= g2.state_version) view = own.view;
    } else {
      // Attacks never move the turn, the deadline or the seat: the row is
      // the entry row with the version (== state_version) each finalize set.
      // Synthesize only over rounds this call settled itself (each finalize
      // set state_version = version). With no rounds the entry row is the truth.
      gOut = res.rounds > 0 ? Object.assign({}, game, { version, state_version: version }) : game;
      if (lastViews) { const m = lastViews.find((v) => v.profile_id === uid); view = m ? m.view : null; }
      else if (state && mySeat) {
        // Nothing fought: the settled entry board (no writes) — the same
        // view the stored row holds.
        const b = await phase("views", () => buildViews(game, state, pctx));
        const m = b.views.find((v) => v.profile_id === uid); view = m ? m.view : null;
      }
    }
    if (res.stop === "error" && res.rounds === 0) { res.ok = false; res.stage = "blitz"; }
    return Object.assign(res, { version: gOut ? gOut.version : undefined, game: gOut || null, view });
  }

  // MID-GAME REWIND — the online half (REWIND-DESIGN §5, built
  // 2026-12-03 in the rewind-online lane; rides the next runner redeploy,
  // composed on the NJ-redeploy base). A seated player looks back through
  // a LIVE war: the runner reconstructs the board as of ledger frame
  // `seq` and returns ONLY that player's fog-redacted view of it — the
  // game_views shape, produced by the same buildViews/redactForPlayer
  // code (team merge included) that writes the live views, run on the
  // historical state. The seed, the full state and the raw ledger never
  // leave the server.
  //
  // Safety properties, by construction:
  //   - Reconstruction, not subtraction: createGame with the SAME inputs
  //     startGame used (seats as players, the games-row settings, the
  //     server seed) + the settled action stream, applied through
  //     applyLedgerAction — Phase 1's own apply path, with its timeout
  //     prefix trades / auto-place rescue and the engine wrapper's exit
  //     transforms — so a frame is byte-identical to the state the pump
  //     settled at that point and can never drift from it. Information
  //     revealed after the frame does not exist in the frame state, so
  //     there is nothing to forget to hide.
  //   - The grant is evaluated AS OF the frame: buildViews runs on the
  //     frame state, so the ring (and the team union under teamplay) is
  //     computed from the holdings the frame state records — a territory
  //     since captured is fogged at the frame exactly as it was then.
  //   - The history gate is enforced HERE, on the engine settings the
  //     war runs under (the state's settings block — 0039's note: the
  //     games row carries only the lobby subset), not merely by the
  //     client's missing button: settings.history === false refuses.
  //   - Membership is seat-strict (game_replay's is_game_member rule):
  //     the caller's seat is resolved from the entry read and re-checked
  //     here even when the transport already authorized.
  //   - Read-only: this function performs no writes of any kind.
  // opts.ctx — an entry read the caller already made (getGameContext
  // shape). opts.authorize(ctx) — the transport's authorization callback,
  // same contract as moveAsUser's.
  async function rewindAsUser(gameId, uid, seqWanted, opts) {
    const o = opts || {};
    let ctx = o.ctx || null;
    if (!ctx && typeof db.getGameContext === "function") {
      try { ctx = await phase("ctx", () => db.getGameContext(gameId)); } catch { ctx = null; }
    }
    if (!ctx || !ctx.game) {
      // Transports without getGameContext (the SQL verification
      // transport): the original read sequence.
      const game = await db.getGame(gameId).catch(() => null);
      if (!game) return { denied: { status: 404, error: "game not found" } };
      const [state, seed, seats] = await Promise.all([
        db.getState(gameId).catch(() => null),
        typeof db.getSeed === "function" ? db.getSeed(gameId).catch(() => null) : null,
        db.getSeats(gameId).catch(() => []),
      ]);
      ctx = { game, state, seed, seats };
    }
    if (typeof o.authorize === "function") {
      const denied = await o.authorize(ctx);
      if (denied) return { denied };
    }
    const game = ctx.game;
    const seats = Array.isArray(ctx.seats) ? ctx.seats : await db.getSeats(gameId);
    const mySeat = seats.find((s) => s.profile_id === uid);
    if (!mySeat) return { denied: { status: 403, error: "not a member of this war", code: "42501" } };
    if (game.status !== "active" || !ctx.state) {
      // Rewind is a mid-game surface; a finished war's past is the replay
      // shelf's (game_replay), where fog-off is standing canon.
      return { ok: false, stage: "rewind", error: "game not active", code: "WBW40" };
    }
    const settings = (ctx.state && ctx.state.settings) || game.settings || {};
    if (settings.history === false) {
      return { ok: false, stage: "rewind", error: "history is off for this war", code: "WBW41" };
    }
    const seed = ctx.seed != null ? ctx.seed
      : (typeof db.getSeed === "function" ? await db.getSeed(gameId) : null);
    if (seed == null) return { ok: false, stage: "rewind", error: "no seed on record", code: "WBW40" };
    const map = await phase("ctx", () => db.getMap(game.map_id, game.map_version));

    // The settled action stream: ledger rows in seq order, minus the
    // void markers and the rows they void — exactly the candidates
    // Phase 1 settles, in the same order.
    const rows = await phase("ledger", () => db.getLedger(gameId, 1));
    const voided = new Set();
    for (const r of rows) {
      if (r.action && r.action.type === "void" && typeof r.action.voids === "number") voided.add(r.action.voids);
    }
    const stream = rows.filter((r) => !(r.action && r.action.type === "void") && !voided.has(r.seq));
    const total = stream.length;
    let seq = total;
    if (typeof seqWanted === "number" && Number.isFinite(seqWanted)) seq = Math.floor(seqWanted);
    if (seq < 0) seq = 0;
    if (seq > total) seq = total;

    const players = seats.map((s) => {
      const p = {
        id: s.engine_player_id,
        name: s.display_name || s.general_id || s.engine_player_id,
        color: s.color || "#888888",
      };
      if (s.team != null) p.team = s.team;
      return p;
    });
    let frame = engine.createGame(map, players, game.settings || {}, seed);
    for (let i = 0; i < seq; i++) {
      const r = applyLedgerAction(frame, stream[i].action);
      if (hasError(r.events)) {
        // A settled row the engine now rejects means the reconstruction
        // inputs diverged from the game's own — fail loud, never serve a
        // frame built on a guess.
        throw new Error("rewind: settled action seq " + stream[i].seq +
          " rejected during reconstruction: " +
          JSON.stringify(r.events.find((e) => e.type === "error")));
      }
      frame = r.state;
    }
    frame = Object.assign({}, frame, { map });

    const built = await phase("views", () => buildViews(game, frame, { seats }));
    const mine = built.views.find((v) => v.profile_id === uid);
    if (!mine) return { ok: false, stage: "rewind", error: "no view for caller" };
    let turn = 1;
    for (const e of frame.log || []) if (e && e.type === "turn") turn++;
    const cur = frame.players[frame.turnIdx];
    return {
      ok: true, seq, total,
      turn, phase: frame.phase,
      currentPlayerId: cur ? cur.id : null,
      view: mine.view,
    };
  }

  // Lag build (Step 2): the stored-view leak audit lives here now, off
  // the settle critical path — the tick runs it once per game against the
  // latest stored views. A leak is caught ≤ one tick late instead of
  // synchronously; finalize_move's single transaction already guarantees
  // stored views equal the views built from the settled state.
  async function auditGame(gameId) {
    const g = await db.getGame(gameId);
    if (!g) return { violations: [], postGameDisclosures: [] };
    const seats = await db.getSeats(gameId);
    return auditStoredViews(gameId, seats, g.status === "finished");
  }

  async function tick(gameIds) {
    const reports = [];
    let budget = TICK_ACTION_BUDGET;
    for (const entry of gameIds) {
      // Entries are bare ids, or { id, knownGame } when the caller
      // already holds the game's row (index.ts tickCandidates selects
      // the map pins + state_version, so the pump can start its map
      // fetch in parallel with its entry read).
      const id = typeof entry === "string" ? entry : entry && entry.id;
      const knownGame = entry && typeof entry === "object" ? entry.knownGame : null;
      if (!id) { reports.push({ gameId: id, error: "bad tick entry" }); continue; }
      if (budget <= 0) { reports.push({ gameId: id, skipped: "tick action budget exhausted" }); continue; }
      try {
        const rep = await pumpGame(id, { actionCap: Math.min(TICK_GAME_ACTION_CAP, budget),
          ...(knownGame ? { knownGame } : {}) });
        budget -= rep.botActions || 0;
        try {
          const audit = await auditGame(id);
          rep.violations.push(...audit.violations);
          if (audit.postGameDisclosures.length) rep.postGameDisclosures = audit.postGameDisclosures;
        } catch (e) { rep.notes.push("tick audit failed: " + (e && e.message)); }
        reports.push(rep);
      }
      catch (e) { reports.push({ gameId: id, error: String(e && e.message || e) }); }
    }
    return reports;
  }
  return { startGame, pumpGame, tick, regenViews, planBotTurn, stripMap, settleBotAction, auditGame, moveAsUser, blitzAsUser, rewindAsUser };
}
