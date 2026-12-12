// pgdb.mjs — #178: the runner's service-role db methods over a direct
// Postgres connection (SUPABASE_DB_URL, transaction pooler), replacing
// the Cloudflare + PostgREST gateway hop for the calls where the
// runner's own identity is not the point.
//
// Portable by construction: the driver is INJECTED as
// `query(text, values) -> Promise<{ rows }>`, so this module runs under
// Deno (index.ts hands it an npm:pg client) and under Node (the
// verification harness hands it PGlite / a recording stub) unchanged.
//
// Rules baked in:
//  - rpcAsUser is NOT here and never moves: apply_move / apply_diplomacy
//    keep running through PostgREST with the caller's JWT, so the
//    user's identity is never impersonated by the service connection.
//  - rpc() is whitelist-only (the exact service-role functions the
//    runner already calls through PostgREST) and builds named-argument
//    calls (`p_x := $n`) from the args object, jsonb-casting object
//    values exactly as PostgREST's JSON body did.
//  - Statements are always unnamed (the injected client is called with
//    { text, values } and no statement name), which is what the
//    transaction pooler (port 6543) requires.
//  - Return shapes mirror PostgREST: set-returning functions come back
//    as row arrays; single-record functions as the record; the one
//    jsonb-returning function (runner_settle_context) is unwrapped.

// Return shapes, verified against the deployed functions' declared
// types (pg_proc prorettype, pulled read-only): every runner RPC
// except the two set-returning ones returns a single jsonb value,
// which Postgres surfaces as one row with one column named after the
// function — PostgREST returns that jsonb itself, so unwrap it.
// void_move returns void: it is called, never selected from.
const SET_RPCS = { pending_pump_games: 1, view_leaks: 1 };
const UNWRAP_RPCS = {
  runner_settle_context: 1, finalize_move: 1, settle_bot_action: 1,
  runner_ledger_action: 1, runner_diplomacy: 1, start_game: 1, activate_game: 1,
};
const VOID_RPCS = { void_move: 1 };
const RPC_WHITELIST = {
  finalize_move: 1, settle_bot_action: 1, runner_ledger_action: 1,
  void_move: 1, runner_diplomacy: 1, start_game: 1, activate_game: 1,
  pending_pump_games: 1, view_leaks: 1, runner_settle_context: 1,
};
const LEDGER_COLS = "seq,actor_seat,actor_profile,is_system,action,base_version,resulting_version,prev_hash,entry_hash";
const LEDGER_TAIL = 8;

function ident(name) {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error("pgdb: bad identifier " + JSON.stringify(name));
  return name;
}

export function createPgTransport({ query, gameCols }) {
  if (typeof query !== "function") throw new Error("pgdb: query function required");
  if (!gameCols || typeof gameCols !== "string") throw new Error("pgdb: gameCols required");

  async function one(text, values) {
    const r = await query(text, values);
    return (r.rows && r.rows[0]) || null;
  }
  async function many(text, values) {
    const r = await query(text, values);
    return r.rows || [];
  }

  async function rpc(name, args) {
    if (!RPC_WHITELIST[name]) throw new Error("pgdb: rpc not whitelisted: " + name);
    const keys = Object.keys(args || {});
    const values = [];
    const parts = keys.map((k) => {
      const v = args[k];
      const isObj = v !== null && typeof v === "object";
      values.push(isObj ? JSON.stringify(v) : v);
      return ident(k) + " := $" + values.length + (isObj ? "::jsonb" : "");
    });
    if (VOID_RPCS[name]) {
      await query("select public." + ident(name) + "(" + parts.join(", ") + ")", values);
      return null;
    }
    const rows = await many("select * from public." + ident(name) + "(" + parts.join(", ") + ")", values);
    if (SET_RPCS[name]) return rows;
    if (UNWRAP_RPCS[name]) {
      const row = rows[0];
      return row ? row[name] : null;
    }
    return rows[0] || null;
  }

  return {
    async getGame(id) {
      return one("select " + gameCols + " from public.games where id = $1", [id]);
    },
    async getSeats(id) {
      return many("select * from public.seats where game_id = $1 order by seat_index asc", [id]);
    },
    // One statement, one snapshot — the same contract as the PostgREST
    // embed it replaces: game (getGame's exact columns), state, seed,
    // seats ordered by seat_index, and the newest LEDGER_TAIL ledger
    // rows (seq desc) riding along.
    async getGameContext(id) {
      const row = await one(
        "select (select row_to_json(g) from (select " + gameCols + " from public.games where id = $1) g) as game," +
        " state, seed," +
        " (select coalesce(jsonb_agg(to_jsonb(s) order by s.seat_index), '[]'::jsonb)" +
        "    from public.seats s where s.game_id = $1) as seats," +
        " (select coalesce(jsonb_agg(u.j order by u.seq desc), '[]'::jsonb) from" +
        "    (select t.seq, to_jsonb(t) as j from" +
        "       (select " + LEDGER_COLS + " from public.turn_ledger where game_id = $1" +
        "         order by seq desc limit " + LEDGER_TAIL + ") t) u) as tail" +
        " from public.games where id = $1",
        [id]);
      if (!row) return null;
      return {
        game: row.game,
        state: row.state ?? null,
        seed: row.seed ?? null,
        seats: Array.isArray(row.seats) ? row.seats : null,
        tail: Array.isArray(row.tail) ? row.tail : null,
        tailLimit: LEDGER_TAIL,
      };
    },
    async getSettleContext(id, floorStateVersion) {
      return rpc("runner_settle_context", { p_game_id: id, p_floor_state_version: floorStateVersion });
    },
    async getLedgerFloor(id, stateVersion) {
      const row = await one(
        "select seq from public.turn_ledger where game_id = $1 and resulting_version <= $2 order by seq desc limit 1",
        [id, stateVersion]);
      return row ? row.seq : 0;
    },
    async getState(id) {
      const row = await one("select state from public.games where id = $1", [id]);
      return row ? row.state : null;
    },
    async getSeed(id) {
      const row = await one("select seed from public.games where id = $1", [id]);
      return row ? row.seed : null;
    },
    async getLedger(id, fromSeq) {
      return many(
        "select " + LEDGER_COLS + " from public.turn_ledger where game_id = $1 and seq >= $2 order by seq asc",
        [id, fromSeq]);
    },
    async getOwnView(gameId, profileId) {
      return one("select view, version from public.game_views where game_id = $1 and profile_id = $2",
        [gameId, profileId]);
    },
    async findIdemPrefix(gameId, profileId, prefix) {
      // The prefix is entry-validated to [A-Za-z0-9-] at the HTTP edge,
      // so a plain LIKE with the wildcard appended is exact.
      return many(
        "select seq from public.turn_ledger where game_id = $1 and actor_profile = $2 and idem_key like $3 limit 1",
        [gameId, profileId, prefix + "%"]);
    },
    async getMapRow(mapId, version) {
      const row = await one("select map from public.maps where map_id = $1 and version = $2", [mapId, version]);
      if (!row) throw new Error("no map " + mapId + " v" + version);
      return row.map;
    },
    rpc,
    async listPendingGames() {
      const rows = await rpc("pending_pump_games", {});
      return rows.map((r) => r.game_id);
    },
    async upsertView(gameId, profileId, seatIndex, view, version) {
      await query(
        "insert into public.game_views (game_id, profile_id, seat_index, view, version, updated_at)" +
        " values ($1, $2, $3, $4::jsonb, $5, now())" +
        " on conflict (game_id, profile_id) do update set seat_index = excluded.seat_index," +
        " view = excluded.view, version = excluded.version, updated_at = excluded.updated_at",
        [gameId, profileId, seatIndex, JSON.stringify(view), version]);
    },
    async viewLeaks(gameId, profileId) {
      const rows = await rpc("view_leaks", { p_game_id: gameId, p_profile_id: profileId });
      return rows.map((r) => r.view_leaks);
    },
  };
}
