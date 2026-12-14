/* PREVIEW-ONLY demo stand-in for the map maker screenshots. Never ships to main.
   Active only with ?pmdemo=1. Answers every Supabase call from made-up data in memory. */
(function () {
  if (!/[?&]pmdemo=1\b/.test(location.search)) return;
  var Q = new URLSearchParams(location.search), GO = Q.get("go") || "";
  var ME = "00000000-0000-4000-8000-0000000000a1", MARLA = "00000000-0000-4000-8000-0000000000b2";
  var V = (function () {
// wbw-map/1 — the one map data format for War Between Worlds.
//
// Design rule: the RULES layer is exactly the flat shape the engine already
// reads (client engine and runner engine alike): territories, continents and
// the optional edge lists / modifiers at the top level. Nothing in that layer
// is renamed or moved, so a canonical map is playable by today's engine with
// no code change. The format adds one block, `wbwMap`, that nothing in the
// game reads today: header facts (key, version, size, seats), the rule
// modules the map uses, and the art layer description. The editor, the
// validator and the future map list read `wbwMap`; the engine ignores it.
//
// toCanonical(map, {key, version}) -> canonical map (input untouched)
// toEngine(canon)                 -> the exact object the engine reads today
// rulesLayer(map)                 -> the subset the engine reads (for hashing)

const FORMAT = "wbw-map/1";

// Top-level keys the engine (runner + client) reads for play.
const RULE_KEYS = [
  "id", "territories", "continents",
  "oneWayBorders", "attackBorders", "viewBorders", "fortifyBorders", "artilleryBorders",
  "borderMods", "deck", "card_sets", "cardResetAt", "setupUnits",
  "scenario", "objectives", "snd", "santa", "factories", "seatSlots",
  "seaLaneIncome", "borderModSides",
];
// Seat limits the database reads (seats_map_player_cap / _floor triggers).
const SEAT_KEYS = ["minPlayers", "maxPlayers"];
// Presentation keys the client reads to draw the board.
const ART_KEYS = ["name", "width", "height", "board", "plateUri", "wrap_edges", "routes", "walls", "scenarios", "source", "version"];
// Territory fields that carry rules (everything else on a territory is art).
const TERR_RULE_FIELDS = [
  "id", "name", "continent", "x", "y", "borders",
  "noPlacement", "noPlace", "placementDisabled", "presetNeutral", "maxUnits",
  "capital", "capitalSeat", "start", "startByPlayers", "allocatedUnits", "allocatedSeat",
  "seaLane", "defDiceMod", "atkDiceMod",
];
const TERR_ART_FIELDS = ["polys", "nameX", "nameY"];

// Rule modules: the core every map gets, plus board-specific extensions.
// A player map may use only PLAYER_MODULES (see validate.mjs).
const PLAYER_MODULES = ["core", "oneWay"];

function detectModules(map) {
  const m = new Set(["core"]);
  const T = map.territories || [];
  const has = (k) => Array.isArray(map[k]) ? map[k].length > 0 : map[k] != null;
  if (has("oneWayBorders")) m.add("oneWay");
  if (has("attackBorders")) m.add("attackOnly");
  if (has("viewBorders")) m.add("view");
  if (has("fortifyBorders")) m.add("fortifyOnly");
  if (has("artilleryBorders")) m.add("artillery");
  if (has("borderMods")) m.add("borderMods");
  if (has("deck") || has("card_sets") || has("cardResetAt")) m.add("cards");
  if (has("setupUnits")) m.add("setupUnits");
  if (has("scenario") || has("scenarios")) m.add("scenario");
  if (has("objectives")) m.add("objectives");
  if (has("snd")) m.add("snd");
  if (has("santa")) m.add("santa");
  if (has("factories") || (map.continents || []).some((c) => c.factory)) m.add("factories");
  if (has("seatSlots")) m.add("seatSlots");
  if (has("wrap_edges") && map.wrap_edges.length) m.add("wrap");
  if (T.some((t) => t.seaLane || t.defDiceMod != null || t.atkDiceMod != null)) m.add("diceMods");
  if (T.some((t) => t.presetNeutral != null)) m.add("neutrals");
  if (T.some((t) => t.capital != null || t.capitalSeat != null)) m.add("capitals");
  if (T.some((t) => t.noPlacement || t.noPlace || t.placementDisabled)) m.add("noPlacement");
  if (T.some((t) => t.maxUnits != null)) m.add("maxUnits");
  if (T.some((t) => t.start != null || t.startByPlayers != null || t.allocatedUnits != null)) m.add("startPositions");
  if (map.id === "lantern-wbw1") m.add("lantern");
  if (/^roses-wg/.test(map.id || "")) m.add("roses");
  return [...m];
}

function num(v) { return typeof v === "number" && isFinite(v) ? v : null; }

function boardSize(map) {
  const w = num(map.width) ?? num(map.board && map.board.width);
  const h = num(map.height) ?? num(map.board && map.board.height);
  if (w != null && h != null) return { width: w, height: h, from: num(map.width) != null ? "top" : "board" };
  // Older boards carry no size: the anchors define the extent.
  let mx = 0, my = 0;
  for (const t of map.territories || []) { if (t.x > mx) mx = t.x; if (t.y > my) my = t.y; }
  return { width: Math.ceil(mx), height: Math.ceil(my), from: "anchors" };
}

function artKind(map) {
  const T = map.territories || [];
  if (map.plateUri) return "plate";                    // painted plate shipped with the map
  if (T.length && Array.isArray(T[0].polys)) return "traced"; // polygons drawn by the client
  return "client";                                      // art lives in the client (board-art.js / lazy webp)
}

function toCanonical(map, opts = {}) {
  if (!map || !Array.isArray(map.territories) || !Array.isArray(map.continents)) throw new Error("not a map");
  const size = boardSize(map);
  const out = {};
  for (const k of Object.keys(map)) if (k !== "wbwMap") out[k] = map[k]; // every original key, original order, same values
  out.wbwMap = {
    format: FORMAT,
    key: opts.key ?? map.id ?? null,
    version: opts.version ?? null,
    name: map.name ?? null,
    origin: opts.origin ?? "official",
    width: size.width, height: size.height, sizeFrom: size.from,
    minPlayers: num(map.minPlayers), maxPlayers: num(map.maxPlayers),
    territories: map.territories.length, continents: map.continents.length,
    modules: detectModules(map),
    art: { kind: artKind(map), image: opts.image ?? null },
  };
  return out;
}

function toEngine(canon) {
  const out = {};
  for (const k of Object.keys(canon)) if (k !== "wbwMap") out[k] = canon[k];
  return out;
}

function rulesLayer(map) {
  const out = {};
  for (const k of [...RULE_KEYS, ...SEAT_KEYS]) if (map[k] !== undefined) out[k] = map[k];
  out.territories = (map.territories || []).map((t) => {
    const o = {};
    for (const f of Object.keys(t)) if (!TERR_ART_FIELDS.includes(f)) o[f] = t[f];
    return o;
  });
  return out;
}

// Map checks for wbw-map/1. Two profiles:
//   "official" — reports problems on today's boards (warnings, never blocks).
//   "player"   — the gate a player-made map must pass before it can be saved.


const PLAYER_LIMITS = {
  minTerritories: 6, maxTerritories: 250,
  maxContinents: 60, minBonus: 0, maxBonus: 15,
  maxBonusPerTerritory: 2,          // a continent pays at most 2 per territory in it
  minSeats: 2, maxSeats: 10, minTerritoriesPerSeat: 3,
  maxNameLen: 40, maxBordersPerTerritory: 16,
  maxBytes: 600 * 1024, minSize: 200, maxSize: 4000,
};
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/;

function validate(map, profile = "official", L = PLAYER_LIMITS) {
  const errors = [], warnings = [];
  const P = profile === "player";
  const bad = (msg) => (P ? errors : warnings).push(msg);
  const T = Array.isArray(map.territories) ? map.territories : null;
  const C = Array.isArray(map.continents) ? map.continents : null;
  if (!T || !T.length) { errors.push("no territories"); return { ok: false, errors, warnings }; }
  if (!C) { errors.push("no continents list"); return { ok: false, errors, warnings }; }

  const ids = new Map();
  for (const t of T) {
    if (typeof t.id !== "string" || !t.id) { errors.push("territory without id"); continue; }
    if (ids.has(t.id)) errors.push("duplicate territory id " + t.id);
    ids.set(t.id, t);
    if (P && !ID_RE.test(t.id)) errors.push("bad territory id " + t.id);
    if (typeof t.name !== "string" || !t.name.trim()) bad("territory " + t.id + " has no name");
    else if (P && t.name.length > L.maxNameLen) errors.push("territory name too long: " + t.id);
    if (typeof t.x !== "number" || typeof t.y !== "number") errors.push("territory " + t.id + " has no position");
  }
  const cids = new Map();
  for (const c of C) {
    if (typeof c.id !== "string" || !c.id) { errors.push("continent without id"); continue; }
    if (cids.has(c.id)) errors.push("duplicate continent id " + c.id);
    cids.set(c.id, c);
    if (!Array.isArray(c.territories) || !c.territories.length) bad("continent " + c.id + " is empty");
    for (const tid of c.territories || []) if (!ids.has(tid)) errors.push("continent " + c.id + " lists unknown territory " + tid);
    if (typeof c.bonus !== "number" || !isFinite(c.bonus)) errors.push("continent " + c.id + " has no bonus");
    if (P) {
      if (!Number.isInteger(c.bonus) || c.bonus < L.minBonus || c.bonus > L.maxBonus) errors.push("continent " + c.id + " bonus out of range " + L.minBonus + "-" + L.maxBonus);
      const n = (c.territories || []).length;
      if (n && c.bonus > n * L.maxBonusPerTerritory) errors.push("continent " + c.id + " bonus too high for its size");
      if (typeof c.name !== "string" || !c.name.trim() || c.name.length > L.maxNameLen) errors.push("continent " + c.id + " needs a name");
    }
  }
  for (const t of T) {
    if (t.continent != null && !cids.has(t.continent)) bad("territory " + t.id + " points at unknown continent " + t.continent);
    const bs = t.borders || [];
    if (P && bs.length > L.maxBordersPerTerritory) errors.push("territory " + t.id + " has too many borders");
    for (const b of bs) {
      if (b === t.id) errors.push("territory " + t.id + " borders itself");
      else if (!ids.has(b)) errors.push("territory " + t.id + " borders unknown " + b);
    }
  }
  for (const k of ["oneWayBorders", "attackBorders", "viewBorders", "fortifyBorders", "artilleryBorders"]) {
    for (const e of map[k] || []) {
      if (!Array.isArray(e) || e.length !== 2 || !ids.has(e[0]) || !ids.has(e[1])) { bad(k + " has a bad entry " + JSON.stringify(e).slice(0, 60)); }
    }
  }

  // Reachability on the attack graph (symmetric borders + one-way + attack-only).
  const out = new Map([...ids.keys()].map((k) => [k, new Set()]));
  const inn = new Map([...ids.keys()].map((k) => [k, new Set()]));
  const add = (a, b) => { if (out.has(a) && out.has(b) && a !== b) { out.get(a).add(b); inn.get(b).add(a); } };
  for (const t of T) for (const b of t.borders || []) { add(t.id, b); add(b, t.id); }
  for (const e of [...(map.oneWayBorders || []), ...(map.attackBorders || [])]) if (Array.isArray(e)) add(e[0], e[1]);
  if (map.id === "lantern-wbw1") for (const e of map.artilleryBorders || []) if (Array.isArray(e)) add(e[0], e[1]);
  const reach = (start, g) => { const seen = new Set([start]), q = [start]; while (q.length) for (const n of g.get(q.pop())) if (!seen.has(n)) { seen.add(n); q.push(n); } return seen; };
  const first = T[0].id;
  const fwd = reach(first, out), back = reach(first, inn);
  const unreachable = [...ids.keys()].filter((k) => !fwd.has(k) || !back.has(k));
  const isolated = [...ids.keys()].filter((k) => !out.get(k).size && !inn.get(k).size);
  if (isolated.length) bad(isolated.length + " territories with no borders: " + isolated.slice(0, 5).join(", "));
  if (unreachable.length) bad(unreachable.length + " territories not reachable both ways from " + first + ": " + unreachable.slice(0, 5).join(", "));

  const mods = detectModules(map);
  if (P) {
    const extra = mods.filter((m) => !PLAYER_MODULES.includes(m));
    if (extra.length) errors.push("rules not available on player maps: " + extra.join(", "));
    if (T.length < L.minTerritories || T.length > L.maxTerritories) errors.push("territory count must be " + L.minTerritories + "-" + L.maxTerritories);
    if (C.length > L.maxContinents) errors.push("at most " + L.maxContinents + " continents");
    const maxP = map.maxPlayers, minP = map.minPlayers ?? 2;
    if (!Number.isInteger(maxP) || maxP < L.minSeats || maxP > L.maxSeats) errors.push("maxPlayers must be " + L.minSeats + "-" + L.maxSeats);
    if (!Number.isInteger(minP) || minP < L.minSeats || (Number.isInteger(maxP) && minP > maxP)) errors.push("minPlayers must be 2-maxPlayers");
    if (Number.isInteger(maxP) && T.length < maxP * L.minTerritoriesPerSeat) errors.push("need at least " + L.minTerritoriesPerSeat + " territories per seat");
    const sz = boardSize(map);
    if (sz.from === "anchors" || sz.width < L.minSize || sz.height < L.minSize || sz.width > L.maxSize || sz.height > L.maxSize) errors.push("board size missing or out of range");
    for (const t of T) {
      if (t.x < 0 || t.y < 0 || t.x > sz.width || t.y > sz.height) errors.push("territory " + t.id + " anchor is off the board");
      if (!Array.isArray(t.polys) || !t.polys.length) errors.push("territory " + t.id + " has no outline");
    }
    const bytes = new TextEncoder().encode(JSON.stringify(map)).length;
    if (bytes > L.maxBytes) errors.push("map too large: " + bytes + " bytes");
    for (const k of ["plateUri"]) if (map[k] != null) errors.push(k + " not allowed (art is uploaded separately)");
  }
  return { ok: errors.length === 0, errors, warnings, modules: mods };
}

    return { validate: validate };
  })();
  var DEMO = {"name":"Three Isles","width":1000,"height":700,"imagePath":"00000000-0000-4000-8000-0000000000a1/demo.jpg","minPlayers":2,"maxPlayers":4,"territories":[{"id":"t1","name":"Gull Point","continent":"west","x":509,"y":397.9,"borders":["t2","t6","t13"],"polys":[[[325,325],[530.2,325],[594.9,357.9],[615.4,397.6],[505.7,395.8],[505.4,425.8],[530.9,483.4],[464.8,473]]]},{"id":"t2","name":"Saltmarsh","continent":"west","x":336.6,"y":474,"borders":["t1","t3"],"polys":[[[325,325],[464.8,473],[417.4,464.5],[399.3,500.9],[352.8,460],[325,543.2],[289.6,496.7],[256.3,487.6],[199.3,514.7]]]},{"id":"t3","name":"Hollow Bay","continent":"west","x":137.7,"y":412.6,"borders":["t2","t4"],"polys":[[[325,325],[199.3,514.7],[185.2,473],[105.3,494],[162.7,415.7],[106.1,410.8],[37,397],[53.4,358.1],[65.7,325]]]},{"id":"t4","name":"Red Cliffs","continent":"west","x":152.8,"y":258.5,"borders":["t3","t5"],"polys":[[[325,325],[65.7,325],[65.7,293.4],[125.3,275.1],[122.2,245.5],[176.2,241.9],[193.6,224],[148.4,138]]]},{"id":"t5","name":"Fenwick","continent":"west","x":305.7,"y":164.5,"borders":["t4","t6"],"polys":[[[325,325],[148.4,138],[206.4,145.9],[242.3,129.2],[285.2,131.5],[325,178.5],[358.9,160.2],[396.1,156.6],[463.8,115.5]]]},{"id":"t6","name":"Stonewatch","continent":"west","x":513.1,"y":227.7,"borders":["t5","t1","t9"],"polys":[[[325,325],[463.8,115.5],[506.1,133.3],[545.1,155.7],[573.1,186.3],[537.6,241.7],[513.3,277.9],[623.6,288.6],[530.2,325]]]},{"id":"t7","name":"Northcape","continent":"north","x":821.8,"y":320.8,"borders":["t8","t10","t14"],"polys":[[[718.8,237.5],[854.3,237.5],[924.8,262.6],[859.5,272.7],[890.7,304.9],[881.2,328.3],[867.4,351.9],[803,326.7],[807.4,371.4],[784.2,392.5],[751.3,395.8],[718.8,368.3]]]},{"id":"t8","name":"Ironwood","continent":"north","x":606.5,"y":323.3,"borders":["t7","t9"],"polys":[[[718.8,237.5],[718.8,368.3],[683,411],[655.5,387.3],[630.8,370.3],[597.2,366.2],[594.5,333.1],[551.2,331.2],[583.5,290.5],[529.3,284.8],[523.7,261.3],[491.7,237.5]]]},{"id":"t9","name":"Kestrel","continent":"north","x":607.7,"y":159.6,"borders":["t8","t10","t6"],"polys":[[[718.8,237.5],[491.7,237.5],[524.5,213.8],[550.5,195.4],[532.2,164.4],[549.9,143.2],[602.4,148],[604.6,116.6],[645.8,127.3],[664,107.8],[688.9,92.3],[718.8,131.9]]]},{"id":"t10","name":"Tarn","continent":"north","x":816,"y":164.2,"borders":["t9","t7"],"polys":[[[718.8,237.5],[718.8,131.9],[752.9,71.5],[763.2,132.2],[791,128.5],[817.1,133.4],[815.8,162.9],[868.6,153.8],[862.4,181.2],[930.9,184.5],[898.3,215.6],[854.3,237.5]]]},{"id":"t11","name":"Southreach","continent":"south","x":822,"y":578.5,"borders":["t12","t14"],"polys":[[[737.5,512.5],[878.5,512.5],[897,531.9],[897.3,552.4],[852.7,557.6],[832.5,565.6],[834,586.7],[833.7,614.4],[810.7,623],[794.7,647.8],[757.4,609.1],[737.5,628.1]]]},{"id":"t12","name":"Amberly","continent":"south","x":644.7,"y":581.6,"borders":["t11","t13"],"polys":[[[737.5,512.5],[737.5,628.1],[709.5,648.5],[697.6,607],[671.2,612.5],[645,610.4],[621.6,601.6],[599.5,589.6],[563.2,580.8],[624.4,540.8],[550.7,535.3],[578.9,512.5]]]},{"id":"t13","name":"Low Fields","continent":"south","x":652.6,"y":449.7,"borders":["t12","t14","t1"],"polys":[[[737.5,512.5],[578.9,512.5],[573.4,492.5],[607.4,480],[600.4,458.8],[632.7,453.9],[654.1,448.3],[629.5,398.2],[660.7,396.5],[700,423.8],[718.5,420.3],[737.5,399.1]]]},{"id":"t14","name":"Cairn","continent":"south","x":825,"y":442.2,"borders":["t13","t11","t7"],"polys":[[[737.5,512.5],[737.5,399.1],[766.1,373.7],[784.5,401.3],[809.8,403.3],[827.4,417.3],[871.4,409.5],[876.4,434.9],[855.5,466.2],[856.7,482.7],[898.5,492.9],[878.5,512.5]]]}],"continents":[{"id":"west","name":"West Isle","bonus":4,"territories":["t1","t2","t3","t4","t5","t6"]},{"id":"north","name":"North Isle","bonus":3,"territories":["t7","t8","t9","t10"]},{"id":"south","name":"South Isle","bonus":3,"territories":["t11","t12","t13","t14"]}],"oneWayBorders":[["t13","t4"]]};
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function small(name, n) {
    var m = clone(DEMO); m.name = name; m.territories = m.territories.slice(0, n);
    var ids = {}; m.territories.forEach(function (t) { ids[t.id] = 1; });
    m.territories.forEach(function (t) { t.borders = t.borders.filter(function (b) { return ids[b]; }); });
    m.continents = m.continents.map(function (c) { c.territories = c.territories.filter(function (t) { return ids[t]; }); return c; }).filter(function (c) { return c.territories.length; });
    m.oneWayBorders = []; return m;
  }
  function withId(m, id, name) { m = clone(m); m.id = id; if (name) m.name = name; return m; }
  var now = "2026-12-14T03:40:00Z";
  var DB = {
    files: {}, n: 0,
    player_maps: [
      { id: "aaaaaaaa-0000-4000-8000-000000000001", owner: ME, map_id: "u-3isles00001a", name: "Three Isles", status: "private", map: withId(DEMO, "u-3isles00001a"), live_version: 1, review_note: null, updated_at: now, submitted_at: null },
      { id: "aaaaaaaa-0000-4000-8000-000000000002", owner: ME, map_id: "u-frost000002b", name: "Frost Reach", status: "draft", map: small("Frost Reach", 4), live_version: null, review_note: null, updated_at: "2026-12-13T22:10:00Z", submitted_at: null },
      { id: "aaaaaaaa-0000-4000-8000-000000000003", owner: ME, map_id: "u-harbor00003c", name: "Old Harbor", status: "rejected", map: small("Old Harbor", 9), live_version: 2, review_note: "Two territories on the east side have no borders.", updated_at: "2026-12-12T18:00:00Z", submitted_at: null },
      { id: "aaaaaaaa-0000-4000-8000-000000000004", owner: MARLA, map_id: "u-dust000004dd", name: "Dust Kingdoms", status: "pending", map: small("Dust Kingdoms", 5), live_version: 1, review_note: null, updated_at: now, submitted_at: now }
    ],
    maps: [
      { map_id: "u-3isles00001a", version: 1, name: "Three Isles", owner: ME, listed: false, map: withId(DEMO, "u-3isles00001a") },
      { map_id: "u-harbor00003c", version: 2, name: "Old Harbor", owner: ME, listed: false, map: withId(small("Old Harbor", 9), "u-harbor00003c") },
      { map_id: "u-dust000004dd", version: 1, name: "Dust Kingdoms", owner: MARLA, listed: false, map: withId(DEMO, "u-dust000004dd", "Dust Kingdoms") }
    ],
    profiles: [{ id: MARLA, username: "Marla" }, { id: ME, username: "Captain Reyes" }]
  };
  DB.files[ME + "/demo.jpg"] = "pmdemo-isles.jpg";
  window.__PMDEMO = { DB: DB, ME: ME, DEMO: DEMO };

  function json(status, obj) {
    return Promise.resolve(new Response(obj === undefined ? "" : JSON.stringify(obj), { status: status, headers: { "content-type": "application/json" } }));
  }
  function err(msg, details) { return json(400, { code: "WBW10", message: msg, details: details || null }); }
  function pick(row, sel) {
    if (!sel || sel === "*") return row;
    var o = {};
    sel.split(",").forEach(function (part) {
      var m = /^(?:(\w+):)?(\w+)(?:->>?(\w+))?$/.exec(part); if (!m) return;
      o[m[1] || m[3] || m[2]] = m[3] ? (row[m[2]] || {})[m[3]] : row[m[2]];
    });
    return o;
  }
  function hdr(init, k) {
    var h = init.headers; if (!h) return "";
    if (typeof h.get === "function") return h.get(k) || "";
    for (var x in h) if (x.toLowerCase() === k.toLowerCase()) return h[x];
    return "";
  }
  function handle(url, init) {
    var u = new URL(url), p = u.pathname, qs = u.searchParams, method = (init.method || "GET").toUpperCase();
    var body = function () { try { return typeof init.body === "string" ? JSON.parse(init.body || "{}") : {}; } catch (e) { return {}; } };
    var single = /vnd\.pgrst\.object/.test(hdr(init, "Accept"));
    if (p.indexOf("/auth/v1/") === 0) return json(401, { error: "demo" });
    if (p.indexOf("/storage/v1/object/map-art/") === 0 && method === "POST") {
      var key = decodeURIComponent(p.slice("/storage/v1/object/map-art/".length));
      DB.files[key] = URL.createObjectURL(init.body instanceof Blob ? init.body : new Blob([init.body]));
      return json(200, { Key: "map-art/" + key });
    }
    var rows;
    if (p === "/rest/v1/player_maps") {
      rows = DB.player_maps.slice();
      qs.forEach(function (v, k) {
        var m = /^eq\.(.*)$/.exec(v);
        if (m && ["owner", "status", "id"].indexOf(k) >= 0) rows = rows.filter(function (r) { return String(r[k]) === m[1]; });
        var mi = /^in\.\((.*)\)$/.exec(v);
        if (mi && k === "map_id") { var ms = mi[1].split(","); rows = rows.filter(function (r) { return ms.indexOf(r.map_id) >= 0; }); }
        if (mi && k === "status") { var set = mi[1].split(","); rows = rows.filter(function (r) { return set.indexOf(r.status) >= 0; }); }
      });
      if (/^updated_at\.desc/.test(qs.get("order") || "")) rows.sort(function (a, b) { return b.updated_at.localeCompare(a.updated_at); });
      rows = rows.map(function (r) { return pick(r, qs.get("select")); });
      return json(200, single ? rows[0] || null : rows);
    }
    if (p === "/rest/v1/maps") {
      rows = DB.maps.slice().sort(function (a, b) { return b.version - a.version; });
      if (qs.get("kind") === "eq.player" && !qs.get("or")) rows = rows.filter(function (r) { return r.listed || r.owner === ME; });
      if (qs.get("map_id")) { var id = qs.get("map_id").replace(/^eq\./, ""); rows = rows.filter(function (r) { return r.map_id === id; }); }
      if (qs.get("listed") === "eq.true") rows = rows.filter(function (r) { return r.listed; });
      if (qs.get("or")) { var pairs = []; qs.get("or").replace(/map_id\.eq\.([^,]+),version\.eq\.(\d+)/g, function (_, a1, b1) { pairs.push(a1 + "#" + b1); }); rows = rows.filter(function (r) { return pairs.indexOf(r.map_id + "#" + r.version) >= 0; }); }
      if (qs.get("version")) { var vv = +qs.get("version").replace(/^eq\./, ""); rows = rows.filter(function (r) { return r.version === vv; }); }
      rows = rows.map(function (r) { return pick(r, qs.get("select")); });
      return json(200, single ? rows[0] || null : rows);
    }
    if (p === "/rest/v1/profiles") { rows = DB.profiles.map(function (r) { return pick(r, qs.get("select")); }); return json(200, single ? rows[0] || null : rows); }
    var rpc = /^\/rest\/v1\/rpc\/(\w+)$/.exec(p);
    if (rpc) {
      var a = body(), n = rpc[1];
      var R = function (id) { return DB.player_maps.filter(function (r) { return r.id === id; })[0]; };
      switch (n) {
        case "is_commissioner": return json(200, true);
        case "player_map_check": return json(200, V.validate(a.p_map, "player").errors);
        case "player_map_save": {
          var r = a.p_id ? R(a.p_id) : null;
          if (a.p_id && (!r || r.owner !== ME)) return err("not your map");
          if (r && r.status === "pending") return err("map_in_review");
          if (!r) { DB.n++; r = { id: "aaaaaaaa-0000-4000-8000-0000000001" + (10 + DB.n), owner: ME, map_id: "u-new" + (1e7 + DB.n).toString(16).slice(-9), status: "draft", live_version: null, review_note: null, submitted_at: null }; DB.player_maps.push(r); }
          r.map = clone(a.p_map); r.map.id = r.map_id; r.name = (a.p_map.name || "Untitled map").slice(0, 40); r.updated_at = new Date().toISOString();
          if (r.status === "rejected") r.status = "draft";
          return json(200, r.id);
        }
        case "player_map_make_playable": {
          var r2 = R(a.p_id), e = V.validate(r2.map, "player").errors;
          if (e.length) return err("map_check_failed", e.slice(0, 20).join("; "));
          var ver = 0; DB.maps.forEach(function (m) { if (m.map_id === r2.map_id) ver = Math.max(ver, m.version); }); ver++;
          DB.maps.push({ map_id: r2.map_id, version: ver, name: r2.name, owner: ME, listed: false, map: clone(r2.map) });
          r2.live_version = ver; r2.status = "private"; r2.review_note = null; return json(200, ver);
        }
        case "player_map_submit": { var r3 = R(a.p_id); if (r3.status !== "private") return err("make_it_playable_first"); r3.status = "pending"; r3.submitted_at = new Date().toISOString(); return json(200, null); }
        case "player_map_review": {
          var r4 = R(a.p_id); r4.status = a.p_approve ? "approved" : "rejected"; r4.review_note = a.p_note || null;
          if (a.p_approve) DB.maps.forEach(function (m) { if (m.map_id === r4.map_id && m.version === r4.live_version) m.listed = true; });
          return json(200, r4.status);
        }
        case "player_map_unlist": { var r5 = R(a.p_id); r5.status = "rejected"; r5.review_note = a.p_note; DB.maps.forEach(function (m) { if (m.map_id === r5.map_id) m.listed = false; }); return json(200, null); }
        case "player_map_delete": DB.player_maps = DB.player_maps.filter(function (r) { return r.id !== a.p_id; }); return json(200, null);
        default: return json(200, null);
      }
    }
    if (method === "GET") return json(200, single ? null : []);
    return json(200, null);
  }
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || String(input);
    if (/\.supabase\.co\//.test(url)) { try { return handle(url, init || {}); } catch (e) { return json(500, { message: String(e) }); } }
    if (/sentry\.io|posthog\.com/.test(url)) return json(200, {});
    return realFetch(input, init);
  };
  var RealWS = window.WebSocket;
  window.WebSocket = function (u, pr) {
    if (/supabase\.co/.test(String(u))) return { readyState: 0, send: function () {}, close: function () {}, addEventListener: function () {}, removeEventListener: function () {} };
    return new RealWS(u, pr);
  };
  window.WebSocket.prototype = RealWS.prototype;
  ["CONNECTING", "OPEN", "CLOSING", "CLOSED"].forEach(function (k, i) { window.WebSocket[k] = i; });

  function setup() {
    try {
      var sb = window.WBW_SB || (window.WBW_SB = {});
      sb.session = function () { return { access_token: "demo", user: { id: ME }, expires_at: 9e9 }; };
      window.econSignedIn = function () { return true; };
      window.maybeOfferTutorial = function () {};
      sb.getUser = function () { return { id: ME, email: "demo@example.com" }; };
      document.querySelectorAll(".overlay").forEach(function (o) { o.classList.add("hidden"); });
      if (!document.getElementById("pmdemo-css")) { var st = document.createElement("style"); st.id = "pmdemo-css"; st.textContent = "#auth-gate,#fd1-intro,#pmdemo-hide{display:none!important}"; document.head.appendChild(st); }
      if (typeof window.WBW_PM_ART === "function" && !window.WBW_PM_ART.__demo) {
        var orig = window.WBW_PM_ART;
        window.WBW_PM_ART = function (m, id) { var p = m ? m.imagePath : null; if (!m && id) DB.maps.forEach(function (r) { if (r.map_id === id && r.map && r.map.imagePath) p = r.map.imagePath; }); return p && DB.files[p] ? DB.files[p] : orig(m, id); };
        window.WBW_PM_ART.__demo = 1;
      }
    } catch (e) { console.warn("pmdemo setup", e); }
  }
  function go() {
    setup();
    try {
      if (GO === "settings") {
        showScreen("screen-appsettings");
        setTimeout(function () {
          var el = document.getElementById("pmx-fld") || [].slice.call(document.querySelectorAll("#screen-appsettings .fld")).filter(function (f) { return /SOUND|SFX/i.test(f.textContent); })[0];
          if (el) el.scrollIntoView({ block: "center" });
        }, 400);
      } else if (GO === "maker") {
        if (window.WBW_PMAPS) WBW_PMAPS.open();
      } else if (GO === "create") {
        if (window.WBW_PMAPS) WBW_PMAPS.sync();
        setTimeout(function () { if (window.WBW_PMAPS && WBW_PMAPS.play) WBW_PMAPS.play("u-3isles00001a"); }, 800);
      } else if (GO === "board") {
        var id = "u-3isles00001a", m = withId(DEMO, id);
        normalizeAnchorMap(m); MAP_CACHE[id] = m; MAP = m; CUR_MAP_ID = id; MAP_IS_FALLBACK = false;
        try { continentIdxInit(); } catch (e) {}
        try { buildBoardStatic(); } catch (e) { console.warn(e); }
        FINAL_PLAYERS = [
          { id: "you", name: "You", color: COMMANDERS[0].color, commanderIdx: 0, isBot: false },
          { id: "b1", name: "Marla", color: COMMANDERS[2].color, commanderIdx: 2, isBot: true },
          { id: "b2", name: "Bot", color: COMMANDERS[4].color, commanderIdx: 4, isBot: true }
        ];
        PLAYER_META = {};
        startGame(parityFormTerms(readSettingsForm()), id);
      }
    } catch (e) { console.warn("pmdemo go", e); var d = document.createElement("pre"); d.textContent = "pmdemo: " + (e && e.stack || e); d.style.cssText = "position:fixed;left:0;bottom:0;z-index:99999;background:#000;color:#f66;font-size:11px;max-height:40vh;overflow:auto;margin:0"; document.body.appendChild(d); }
  }
  window.addEventListener("error", function (e) {
    var d = document.getElementById("pmdemo-err") || document.body && document.body.appendChild(Object.assign(document.createElement("pre"), { id: "pmdemo-err" }));
    if (!d || !Q.get("errs")) return;
    d.style.cssText = "position:fixed;left:0;top:0;z-index:99999;background:#000;color:#f66;font-size:11px;max-height:30vh;overflow:auto;margin:0;white-space:pre-wrap";
    d.textContent += (e.message || "") + " @" + (e.filename || "").split("/").pop() + ":" + e.lineno + "\n";
  });
  function dbg(t) {
    if (!Q.get("errs") || !document.body) return;
    var d = document.getElementById("pmdemo-dbg") || document.body.appendChild(Object.assign(document.createElement("pre"), { id: "pmdemo-dbg" }));
    d.style.cssText = "position:fixed;left:0;bottom:0;z-index:99999;background:#000;color:#9f9;font-size:11px;max-height:30vh;overflow:auto;margin:0;white-space:pre-wrap";
    d.textContent += t + "\n";
  }
  window.__pmdbg = dbg;
  setTimeout(function () {
    if (!Q.get("errs")) return;
    try {
      var ss = window.showScreen; if (typeof ss === "function") window.showScreen = function (id) { dbg("showScreen " + id); return ss.apply(this, arguments); };
      var on = window.WBW_ONLINE; if (on && on.enter) { var en = on.enter; on.enter = function (o) { var S = window.WBW_SB; dbg("enter " + JSON.stringify(o) + " sess=" + !!(S && S.session && S.session())); try { return en.apply(this, arguments); } catch (e) { dbg("enter threw " + e); throw e; } }; }
      else dbg("no WBW_ONLINE.enter");
    } catch (e) { dbg("wrap " + e); }
    setInterval(function () { var v = [].filter.call(document.querySelectorAll(".screen,#game-screen,#auth-gate"), function (x) { return !x.classList.contains("hidden"); }).map(function (x) { return x.id; }).join(","); if (v !== window.__pmv) { window.__pmv = v; dbg("visible: " + v); } }, 500);
  }, 1500);
  window.addEventListener("unhandledrejection", function (e) {
    if (!Q.get("errs")) return;
    var d = document.getElementById("pmdemo-err") || document.body.appendChild(Object.assign(document.createElement("pre"), { id: "pmdemo-err" }));
    d.style.cssText = "position:fixed;left:0;top:0;z-index:99999;background:#000;color:#f66;font-size:11px;max-height:30vh;overflow:auto;margin:0;white-space:pre-wrap";
    var r = e.reason; d.textContent += "rejection: " + (r && (r.stack || r.message) || r) + "\n";
  });
  window.addEventListener("load", function () { setTimeout(go, 1800); setTimeout(setup, 4000); });
})();
