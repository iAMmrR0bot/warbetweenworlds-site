/*! PMAPS1: player map maker (Settings > MAP MAKER), commissioner review, player maps in Create a War. Needs DB PLAYERMAPS1 (live). */
(function () {
  "use strict";
  var W = 1000, BUCKET = "map-art";
  var TINTS = ["#c9a14a", "#6f9a6a", "#a8695a", "#5f7fa8", "#9a7fb0", "#c08a3e", "#5f9a98", "#b0707a", "#7a8a4a", "#8a6a4a", "#4a6a8a", "#a89a5a"];
  var STATUS = { draft: "DRAFT", private: "PLAYABLE, PRIVATE", pending: "IN REVIEW", approved: "LISTED", rejected: "SENT BACK" };
  var X = {
    root: null, prevFocus: null, view: "mine", comm: false, commUid: null, list: null, err: null, busy: false,
    ed: null, names: {}, online: {}, syncAt: 0, syncing: false
  };

  function $id(i) { return document.getElementById(i); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function say(m) { try { if (typeof toast === "function") toast(m); } catch (e) {} }
  function sess() {
    try {
      var s = window.WBW_SB && WBW_SB.session ? WBW_SB.session() : null;
      return s && s.access_token && s.user && s.user.id ? s : null;
    } catch (e) { return null; }
  }
  function uid() { var s = sess(); return s ? s.user.id : null; }

  async function req(method, path, body, prefer, retried, raw, ctype) {
    var s = sess();
    if (!s) { var e0 = new Error("Sign in to use the map maker."); e0.status = 0; e0.code = "nosession"; throw e0; }
    var gen = WBW_SB.authGeneration ? WBW_SB.authGeneration(s) : null;
    var h = { apikey: WBW_SB.anonKey, Authorization: "Bearer " + s.access_token };
    h["Content-Type"] = ctype || "application/json";
    if (prefer) h.Prefer = prefer;
    if (raw) h["x-upsert"] = "true";
    var res;
    try { res = await fetch(WBW_SB.url + path, { method: method, headers: h, body: body == null ? undefined : raw ? body : JSON.stringify(body) }); }
    catch (e) { var en = new Error("No connection. Try again."); en.status = 0; en.code = "network"; throw en; }
    var txt = await res.text(), j = null;
    try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = null; }
    if (res.status === 401 && !retried && WBW_SB.refresh && (!WBW_SB.authGeneration || gen === WBW_SB.authGeneration())) {
      var r = await WBW_SB.refresh();
      if (r && r.ok) return req(method, path, body, prefer, true, raw, ctype);
    }
    if (!res.ok) {
      var er = new Error((j && (j.message || j.error)) || "HTTP " + res.status);
      er.status = res.status; er.code = j && j.code ? String(j.code) : null; er.details = j && j.details ? String(j.details) : "";
      throw er;
    }
    return j;
  }
  function rpc(n, a) { return req("POST", "/rest/v1/rpc/" + n, a || {}); }
  function errText(e) {
    var m = e && e.message || "Something went wrong.";
    var map = {
      map_limit: "You have 20 maps. Delete one to make another.",
      map_in_review: "This map is in review. It can't change until the review is done.",
      "not your map": "This map belongs to someone else.",
      make_it_playable_first: "Make it playable first.",
      version_limit: "This map has too many versions.",
      map_check_failed: "The map has problems:",
      "commissioner only": "Commissioners only.",
      not_pending: "This map is no longer waiting for review."
    };
    var t = map[m] || m;
    if (m === "map_check_failed" && e.details) t += " " + e.details;
    return t;
  }
  function artUrl(path) { return path && window.WBW_SB ? WBW_SB.url + "/storage/v1/object/public/" + BUCKET + "/" + path : null; }
  var BLANK_ART = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#d9c9a3"/></svg>');
  // Used by index.html (PMAPS1) to draw a player map's board in a war.
  var PM_IMG = {}; // picture of each offered map, for Create a War cards before the map is loaded
  window.WBW_PM_ART = function (m, id) { var p = m ? m.imagePath : (id && PM_IMG[id]); return p ? artUrl(p) : BLANK_ART; };
  window.WBW_PM_NAMES = window.WBW_PM_NAMES || {};

  // ---------------------------------------------------------------------------------------------
  // geometry
  function round1(v) { return Math.round(v * 10) / 10; }
  function area(r) { var a = 0; for (var i = 0, n = r.length; i < n; i++) { var p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  function inside(pt, r) {
    var c = false;
    for (var i = 0, j = r.length - 1; i < r.length; j = i++) {
      var a = r[i], b = r[j];
      if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function center(r) {
    var A = area(r), cx = 0, cy = 0;
    if (Math.abs(A) > 1e-6) {
      for (var i = 0, n = r.length; i < n; i++) { var p = r[i], q = r[(i + 1) % n], f = p[0] * q[1] - q[0] * p[1]; cx += (p[0] + q[0]) * f; cy += (p[1] + q[1]) * f; }
      cx /= 6 * A; cy /= 6 * A;
      if (inside([cx, cy], r)) return [round1(cx), round1(cy)];
    }
    // fall back: best of a coarse grid inside the ring, farthest from its edges
    var xs = r.map(function (p) { return p[0]; }), ys = r.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var best = null, bd = -1;
    for (var gx = 0; gx <= 12; gx++) for (var gy = 0; gy <= 12; gy++) {
      var pt = [x0 + (x1 - x0) * gx / 12, y0 + (y1 - y0) * gy / 12];
      if (!inside(pt, r)) continue;
      var d = edgeDist(pt, r);
      if (d > bd) { bd = d; best = pt; }
    }
    return best ? [round1(best[0]), round1(best[1])] : [round1(r[0][0]), round1(r[0][1])];
  }
  function segDist(p, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0;
    t = Math.max(0, Math.min(1, t));
    var x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1];
    return Math.sqrt(x * x + y * y);
  }
  function edgeDist(p, r) { var d = Infinity; for (var i = 0; i < r.length; i++) d = Math.min(d, segDist(p, r[i], r[(i + 1) % r.length])); return d; }
  function bbox(r) {
    var b = [Infinity, Infinity, -Infinity, -Infinity];
    r.forEach(function (p) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); });
    return b;
  }
  function touches(ra, rb, tol) {
    var A = bbox(ra), B = bbox(rb);
    if (A[0] > B[2] + tol || B[0] > A[2] + tol || A[1] > B[3] + tol || B[1] > A[3] + tol) return false;
    var hits = 0;
    for (var i = 0; i < ra.length; i++) if (edgeDist(ra[i], rb) <= tol) { hits++; if (hits >= 2) return true; }
    for (var k = 0; k < rb.length; k++) if (edgeDist(rb[k], ra) <= tol) { hits++; if (hits >= 2) return true; }
    return false;
  }

  // ---------------------------------------------------------------------------------------------
  // editor model
  function blank() {
    return { name: "New map", width: W, height: 700, minPlayers: 2, maxPlayers: 6, territories: [], continents: [{ id: "c1", name: "Region 1", bonus: 2, territories: [] }] };
  }
  function load(map) {
    var m = JSON.parse(JSON.stringify(map && typeof map === "object" ? map : {}));
    var b = blank();
    m.name = m.name || b.name; m.width = W; m.height = +m.height || b.height;
    m.minPlayers = +m.minPlayers || 2; m.maxPlayers = +m.maxPlayers || 6;
    m.territories = Array.isArray(m.territories) ? m.territories : [];
    m.continents = Array.isArray(m.continents) && m.continents.length ? m.continents : b.continents;
    m.oneWayBorders = Array.isArray(m.oneWayBorders) ? m.oneWayBorders : [];
    m.territories = m.territories.filter(function (t) { return t && typeof t === "object"; });
    m.continents = m.continents.filter(function (c) { return c && typeof c === "object"; });
    m.territories.forEach(function (t) {
      t.borders = Array.isArray(t.borders) ? t.borders : [];
      t.polys = (Array.isArray(t.polys) ? t.polys : []).filter(function (r) { return Array.isArray(r) && r.length >= 3 && r.every(function (p) { return Array.isArray(p) && isFinite(+p[0]) && isFinite(+p[1]); }); })
        .map(function (r) { return r.map(function (p) { return [+p[0], +p[1]]; }); });
    });
    m.oneWayBorders = m.oneWayBorders.filter(function (o) { return Array.isArray(o) && o.length === 2; });
    return m;
  }
  function nextId(list, pre) { var n = 1, ids = {}; list.forEach(function (x) { ids[x.id] = 1; }); while (ids[pre + n]) n++; return pre + n; }
  function terr(id) { var ts = X.ed.map.territories; for (var i = 0; i < ts.length; i++) if (ts[i].id === id) return ts[i]; return null; }
  function cont(id) { var cs = X.ed.map.continents; for (var i = 0; i < cs.length; i++) if (cs[i].id === id) return cs[i]; return null; }
  function tint(cid) { var cs = X.ed.map.continents; for (var i = 0; i < cs.length; i++) if (cs[i].id === cid) return TINTS[i % TINTS.length]; return "#999"; }
  function oneWay(a, b) { return X.ed.map.oneWayBorders.some(function (o) { return o[0] === a && o[1] === b; }); }
  function dirty() { X.ed.dirty = true; paintHead(); }

  // map as saved: continents list their territories from each territory's region
  function toMap() {
    var m = X.ed.map, out = { name: String(m.name || "").trim().slice(0, 40) || "New map", width: W, height: Math.round(m.height) };
    if (m.imagePath) out.imagePath = m.imagePath;
    out.minPlayers = +m.minPlayers; out.maxPlayers = +m.maxPlayers;
    out.territories = m.territories.map(function (t) {
      var c = center(t.polys[0] || [[0, 0], [1, 0], [0, 1]]);
      return { id: t.id, name: String(t.name || "").trim().slice(0, 40), continent: t.continent, x: c[0], y: c[1], borders: t.borders.slice(), polys: t.polys.map(function (r) { return r.map(function (p) { return [round1(p[0]), round1(p[1])]; }); }) };
    });
    out.continents = m.continents.map(function (c) {
      return { id: c.id, name: String(c.name || "").trim().slice(0, 40), bonus: Math.max(0, Math.min(15, parseInt(c.bonus, 10) || 0)), territories: m.territories.filter(function (t) { return t.continent === c.id; }).map(function (t) { return t.id; }) };
    });
    if (m.oneWayBorders.length) out.oneWayBorders = m.oneWayBorders.map(function (o) { return [o[0], o[1]]; });
    return out;
  }
  // quick checks in plain words; the server check is the one that counts
  function localCheck(m) {
    var e = [], ids = {};
    m.territories.forEach(function (t) { ids[t.id] = t; });
    var n = m.territories.length;
    if (n < 6) e.push("Draw at least 6 territories (" + n + " so far).");
    if (n > 250) e.push("At most 250 territories.");
    if (n < 3 * m.maxPlayers) e.push("With " + m.maxPlayers + " players you need at least " + 3 * m.maxPlayers + " territories.");
    if (m.minPlayers > m.maxPlayers) e.push("Fewest players is more than most players.");
    m.territories.forEach(function (t) {
      if (!t.name) e.push("A territory has no name.");
      if (!t.borders.length) e.push((t.name || t.id) + " has no borders.");
      if (t.borders.length > 16) e.push((t.name || t.id) + " has more than 16 borders.");
    });
    m.continents.forEach(function (c) {
      if (!c.territories.length) e.push((c.name || c.id) + " has no territories.");
      else if (c.bonus > 2 * c.territories.length) e.push((c.name || c.id) + ": bonus can be at most " + 2 * c.territories.length + ".");
      if (!c.name) e.push("A region has no name.");
    });
    if (n >= 2 && !e.length) {
      var seen = {}, q = [m.territories[0].id]; seen[q[0]] = 1;
      var adj = {}; m.territories.forEach(function (t) { adj[t.id] = t.borders.slice(); });
      (m.oneWayBorders || []).forEach(function (o) { (adj[o[0]] = adj[o[0]] || []).push(o[1]); });
      while (q.length) { var a = q.shift(); (adj[a] || []).forEach(function (b) { if (!seen[b]) { seen[b] = 1; q.push(b); } }); }
      if (Object.keys(seen).length < n) e.push("Some territories can't be reached. Add borders.");
    }
    return e;
  }

  // ---------------------------------------------------------------------------------------------
  // styles and shell
  function css() {
    if ($id("pmx-css")) return;
    var s = document.createElement("style");
    s.id = "pmx-css";
    s.textContent =
      "#pmx-fld .ghost-btn{font-size:14px;padding:9px 14px;min-height:44px}" +
      "#pmx{position:fixed;inset:0;z-index:99990;display:flex;align-items:stretch;justify-content:center;background:rgba(5,7,16,.8);padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left))}" +
      "#pmx.pmx-hide{display:none}" +
      "#pmx .pmx-card{width:100%;max-width:1180px;display:flex;flex-direction:column;min-height:0;background:linear-gradient(180deg,var(--parchment),var(--parchment-dk));color:var(--ink-on-parch);border:2px solid var(--bronze);border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.6);overflow:hidden}" +
      "#pmx .pmx-head{display:flex;align-items:center;gap:8px;padding:8px 8px 8px 12px;background:var(--ink-navy2);border-bottom:2px solid var(--bronze)}" +
      "#pmx .pmx-head h2{margin:0;flex:1 1 auto;min-width:0;font-size:18px;letter-spacing:.08em;color:var(--gold-hi);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      "#pmx .pmx-hb{min-height:44px;min-width:44px;border:1px solid var(--bronze);border-radius:8px;background:transparent;color:var(--cream);font-size:14px;letter-spacing:.05em;padding:0 12px}" +
      "#pmx .pmx-hb.pmx-x{font-size:26px;line-height:1;padding:0}" +
      "#pmx .pmx-hb.pmx-save{background:var(--bronze);color:#1a1408;font-weight:700}#pmx .pmx-hb[disabled]{opacity:.45}" +
      "#pmx .pmx-tabs{display:flex;border-bottom:1px solid var(--bronze-dk);background:var(--parchment-dk);overflow-x:auto}" +
      "#pmx .pmx-tabs button{flex:1 0 auto;min-height:44px;border:0;border-right:1px solid rgba(93,74,30,.35);background:transparent;color:var(--ink-on-parch);font-size:13px;letter-spacing:.05em;padding:4px 12px}" +
      "#pmx .pmx-tabs button:last-child{border-right:0}#pmx .pmx-tabs button.on{background:var(--ink-navy2);color:var(--gold-hi)}" +
      "#pmx .pmx-body{flex:1 1 auto;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:14px 16px 18px}" +
      "#pmx .pmx-ed{flex:1 1 auto;display:flex;flex-direction:column;min-height:0}" +
      "#pmx .pmx-cv{position:relative;flex:1 1 55%;min-height:180px;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:#1b2238}" +
      "#pmx .pmx-cv svg{display:block;touch-action:manipulation;user-select:none;-webkit-user-select:none}" +
      "#pmx .pmx-zoom{position:sticky;left:8px;top:8px;z-index:2;display:inline-flex;gap:6px;margin:8px 0 -52px 8px}" +
      "#pmx .pmx-zoom button{width:44px;height:44px;border-radius:8px;border:1px solid var(--bronze);background:rgba(13,17,34,.85);color:var(--cream);font-size:22px;line-height:1}" +
      "#pmx .pmx-pane{flex:0 1 auto;max-height:44%;overflow:auto;-webkit-overflow-scrolling:touch;border-top:2px solid var(--bronze);padding:10px 14px 14px}" +
      "@media (min-width:900px){#pmx .pmx-ed{flex-direction:row}#pmx .pmx-cv{flex:1 1 auto}#pmx .pmx-pane{flex:0 0 330px;max-height:none;border-top:0;border-left:2px solid var(--bronze)}}" +
      "#pmx .pmx-lab{font-family:var(--font-head);font-size:12px;letter-spacing:.09em;color:#5f4d27;margin:12px 0 6px}" +
      "#pmx .pmx-lab:first-child{margin-top:2px}" +
      "#pmx .pmx-p{font-size:15px;line-height:1.4;margin:0 0 8px}" +
      "#pmx .pmx-muted{color:#5f4d27;font-size:14px}" +
      "#pmx input[type=text],#pmx input[type=number],#pmx select{font:inherit;font-size:16px;min-height:44px;width:100%;box-sizing:border-box;padding:6px 10px;border:1px solid rgba(93,74,30,.6);border-radius:7px;background:rgba(255,255,255,.7);color:#1a1408}" +
      "#pmx .pmx-two{display:flex;gap:8px}#pmx .pmx-two>*{flex:1 1 0;min-width:0}" +
      "#pmx .pmx-btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}" +
      "#pmx .pmx-b{min-height:44px;padding:0 14px;border-radius:8px;border:1px solid var(--bronze-dk);background:rgba(255,255,255,.45);color:#1a1408;font-size:14px;letter-spacing:.04em}" +
      "#pmx .pmx-b.pri{background:var(--ink-navy2);color:var(--gold-hi);border-color:var(--bronze)}" +
      "#pmx .pmx-b.on{background:var(--ink-navy2);color:var(--gold-hi)}" +
      "#pmx .pmx-b.dng{color:#7a1f12;border-color:#7a1f12}" +
      "#pmx .pmx-b[disabled]{opacity:.45}" +
      "#pmx .pmx-item{border:1px solid rgba(93,74,30,.45);border-radius:8px;padding:10px 12px;margin-bottom:10px;background:rgba(255,255,255,.4)}" +
      "#pmx .pmx-item h3{margin:0 0 4px;font-size:16px;word-break:break-word}" +
      "#pmx .pmx-tag{display:inline-block;font-family:var(--font-head);font-size:11.5px;letter-spacing:.06em;padding:2px 7px;border-radius:5px;background:#1f3550;color:#fff;margin-right:6px}" +
      "#pmx .pmx-tag.pending{background:#8a5a12}#pmx .pmx-tag.approved{background:#2f6a32}#pmx .pmx-tag.rejected{background:#7a1f12}#pmx .pmx-tag.draft{background:#5f4d27}" +
      "#pmx .pmx-reg{display:flex;align-items:center;gap:8px;margin-bottom:8px}#pmx .pmx-reg .sw{flex:0 0 18px;height:18px;border-radius:4px;border:1px solid rgba(0,0,0,.4)}" +
      "#pmx .pmx-reg input[type=text]{flex:1 1 auto}#pmx .pmx-reg input[type=number]{flex:0 0 70px;width:70px}" +
      "#pmx .pmx-err{margin:0;padding-left:18px;font-size:14.5px;line-height:1.45;color:#5a1d10}" +
      "#pmx .pmx-ok{font-size:15px;color:#2f6a32;font-weight:600}" +
      "#pmx .pmx-msg{margin-top:8px;font-size:14.5px;line-height:1.4;color:#5a1d10;min-height:1em}" +
      "#pmx .pmx-empty{font-size:15px;color:#5f4d27;text-align:center;padding:22px 6px;line-height:1.45}" +
      "#pmx .pmx-thumb{width:100%;max-height:220px;border-radius:6px;background:#1b2238;display:block;margin:6px 0}" +
      "#pmx .pmx-file{position:absolute;width:1px;height:1px;opacity:0}";
    document.head.appendChild(s);
  }
  function build() {
    if (X.root) return;
    css();
    var r = document.createElement("div");
    r.id = "pmx"; r.className = "pmx-hide"; r.setAttribute("role", "dialog"); r.setAttribute("aria-modal", "true"); r.setAttribute("aria-label", "Map maker");
    r.innerHTML = '<div class="pmx-card"><div class="pmx-head"></div><div class="pmx-tabs" role="tablist"></div><div class="pmx-main" style="flex:1 1 auto;display:flex;flex-direction:column;min-height:0"></div></div>' +
      '<input type="file" accept="image/png,image/jpeg,image/webp" class="pmx-file" tabindex="-1" aria-hidden="true">';
    document.body.appendChild(r);
    X.root = r;
    r.addEventListener("click", onClick);
    r.addEventListener("change", onChange);
    r.addEventListener("input", onInput);
    r.querySelector(".pmx-file").addEventListener("change", onFile);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && X.root && !X.root.classList.contains("pmx-hide")) back(); });
  }
  function q(sel) { return X.root.querySelector(sel); }
  function open() {
    build();
    X.prevFocus = document.activeElement;
    X.root.classList.remove("pmx-hide");
    X.ed = null;
    showList(X.view === "review" || X.view === "listed" ? X.view : "mine");
    commCheck();
  }
  function close() {
    if (!X.root) return;
    if (X.ed && X.ed.dirty && !confirm("Leave without saving?")) return;
    X.ed = null;
    X.root.classList.add("pmx-hide");
    try { if (X.prevFocus && X.prevFocus.focus) X.prevFocus.focus({ preventScroll: true }); } catch (e) {}
  }
  function back() {
    if (X.ed) { if (X.ed.dirty && !confirm("Leave without saving?")) return; X.ed = null; showList(X.view); return; }
    close();
  }
  async function commCheck() {
    var me = uid();
    if (!me) return;
    if (X.commUid === me) return;
    try { X.comm = (await rpc("is_commissioner")) === true; X.commUid = me; } catch (e) { X.comm = false; }
    if (!X.ed && X.root && !X.root.classList.contains("pmx-hide")) paintTabs();
  }

  // ---------------------------------------------------------------------------------------------
  // list views
  function paintTabs() {
    var t = q(".pmx-tabs");
    if (X.ed) {
      var tabs = X.ed.ro ? [["look", "LOOK"]] : [["setup", "SETUP"], ["draw", "DRAW"], ["edit", "EDIT"], ["borders", "BORDERS"], ["regions", "REGIONS"], ["check", "CHECK"]];
      t.innerHTML = tabs.map(function (b) { return '<button type="button" role="tab" data-tab="' + b[0] + '" class="' + (X.ed.tab === b[0] ? "on" : "") + '" aria-selected="' + (X.ed.tab === b[0]) + '">' + b[1] + "</button>"; }).join("");
      t.hidden = !!X.ed.ro;
      return;
    }
    t.hidden = false;
    var v = [["mine", "MY MAPS"]];
    if (X.comm) v.push(["review", "REVIEW"], ["listed", "LISTED"]);
    t.innerHTML = v.map(function (b) { return '<button type="button" role="tab" data-view="' + b[0] + '" class="' + (X.view === b[0] ? "on" : "") + '" aria-selected="' + (X.view === b[0]) + '">' + b[1] + "</button>"; }).join("");
    t.hidden = v.length < 2;
  }
  function paintHead() {
    var h = q(".pmx-head");
    if (X.ed) {
      var ro = X.ed.ro;
      h.innerHTML = '<button type="button" class="pmx-hb" data-act="back" aria-label="Back to maps">MAPS</button><h2>' + esc(X.ed.map.name || "New map") + "</h2>" +
        (ro ? "" : '<button type="button" class="pmx-hb pmx-save" data-act="save"' + (X.ed.dirty && !X.busy ? "" : " disabled") + ">" + (X.ed.dirty ? "SAVE" : "SAVED") + "</button>") +
        '<button type="button" class="pmx-hb pmx-x" data-act="close" aria-label="Close">×</button>';
    } else {
      h.innerHTML = "<h2>MAP MAKER</h2>" + '<button type="button" class="pmx-hb pmx-x" data-act="close" aria-label="Close">×</button>';
    }
  }
  function showList(v) {
    X.view = v || "mine"; X.list = null; X.err = null;
    paintHead(); paintTabs();
    var main = q(".pmx-main");
    main.innerHTML = '<div class="pmx-body"></div>';
    paintList(); loadList();
  }
  async function loadList() {
    var v = X.view, me = uid();
    if (!me) { X.err = "Sign in to make maps."; paintList(); return; }
    var cols = "id,owner,map_id,name,status,live_version,review_note,updated_at,submitted_at";
    var p = v === "mine" ? "/rest/v1/player_maps?select=" + cols + ",map&owner=eq." + me + "&order=updated_at.desc&limit=50"
      : v === "review" ? "/rest/v1/player_maps?select=" + cols + "&status=eq.pending&order=submitted_at.asc&limit=100"
      : null;
    try {
      var rows;
      if (v === "listed") {
        // every map with a listed version, even if its maker has since made a newer private one
        // ids and versions only; the map itself is fetched once, for the newest listed version
        var lm = await req("GET", "/rest/v1/maps?select=map_id,version&kind=eq.player&listed=eq.true&order=map_id.asc,version.desc&limit=1000") || [];
        var top = {}, ids = [];
        lm.forEach(function (m) { if (m && /^u-[a-z0-9]+$/.test(m.map_id || "") && !top[m.map_id]) { top[m.map_id] = +m.version; ids.push(m.map_id); } });
        rows = ids.length ? await req("GET", "/rest/v1/player_maps?select=" + cols + "&map_id=in.(" + ids.join(",") + ")&limit=400") || [] : [];
        await shownVersions(rows, function (r) { return top[r.map_id]; });
        rows.forEach(function (r) { r.status = "approved"; });
      } else {
        rows = await req("GET", p) || [];
        if (v === "review") {
          // show the version that approval lists, never the editable draft
          await shownVersions(rows, function (r) { return +r.live_version; });
        }
      }
      if (v !== X.view || X.ed) return;
      X.list = rows;
      if (v !== "mine") {
        var need = [];
        X.list.forEach(function (r) { if (r.owner && !X.names[r.owner] && need.indexOf(r.owner) < 0) need.push(r.owner); });
        if (need.length) {
          try { (await req("GET", "/rest/v1/profiles?select=id,username&id=in.(" + need.join(",") + ")") || []).forEach(function (p2) { X.names[p2.id] = p2.username; }); } catch (e) {}
        }
      }
    } catch (e) { X.err = errText(e); }
    if (v === X.view && !X.ed) paintList();
  }
  // replace each row's map and name with those of one saved version (the one approval lists, or the one listed)
  async function shownVersions(rows, ver) {
    var want = rows.filter(function (r) { return /^u-[a-z0-9]+$/.test(r.map_id || "") && ver(r) > 0; });
    var got = {};
    for (var i = 0; i < want.length; i += 50) {
      var or = want.slice(i, i + 50).map(function (r) { return "and(map_id.eq." + r.map_id + ",version.eq." + ver(r) + ")"; });
      (await req("GET", "/rest/v1/maps?select=map_id,version,name,map&kind=eq.player&or=(" + or.join(",") + ")") || [])
        .forEach(function (m) { got[m.map_id + "#" + m.version] = m; });
    }
    rows.forEach(function (r) {
      var m = got[r.map_id + "#" + ver(r)];
      r.map = m ? m.map : null; r.shownVersion = m ? m.version : null;
      if (m && m.name) r.name = m.name;
    });
  }
  function nT(r) { return r.map && Array.isArray(r.map.territories) ? r.map.territories.length : 0; }
  function paintList() {
    var b = q(".pmx-body");
    if (!b) return;
    var v = X.view, h = "";
    if (v === "mine") {
      h += '<p class="pmx-p">Trace territories over your own picture, set borders and regions, then play it with friends or bots. Send it for review to list it for everyone.</p>' +
        '<div class="pmx-btns" style="margin:0 0 14px"><button type="button" class="pmx-b pri" data-act="new">NEW MAP</button></div>';
    }
    if (X.err) h += '<div class="pmx-empty">' + esc(X.err) + "</div>";
    else if (!X.list) h += '<div class="pmx-empty">Loading…</div>';
    else if (!X.list.length) h += '<div class="pmx-empty">' + (v === "mine" ? "No maps yet." : v === "review" ? "Nothing waiting for review." : "No listed player maps.") + "</div>";
    else X.list.forEach(function (r) {
      h += '<div class="pmx-item"><h3>' + esc(r.name) + "</h3>" +
        '<div class="pmx-muted"><span class="pmx-tag ' + esc(r.status) + '">' + (STATUS[r.status] || esc(r.status)) + "</span>" + (r.shownVersion ? "version " + (+r.shownVersion) + " · " : "") + nT(r) + " territories" +
        (v !== "mine" ? " · by " + esc(X.names[r.owner] || "a player") : "") + "</div>" +
        (r.review_note ? '<p class="pmx-p" style="margin-top:6px">Note: ' + esc(r.review_note) + "</p>" : "") +
        '<div class="pmx-btns">' +
        (v === "mine" ? '<button type="button" class="pmx-b pri" data-act="edit" data-id="' + r.id + '">' + (r.status === "pending" ? "LOOK" : "EDIT") + "</button>" +
          (r.live_version ? '<button type="button" class="pmx-b" data-act="play" data-id="' + r.id + '">PLAY</button>' : "") +
          '<button type="button" class="pmx-b dng" data-act="del" data-id="' + r.id + '">DELETE</button>'
          : '<button type="button" class="pmx-b pri" data-act="look" data-id="' + r.id + '">LOOK</button>' +
          (v === "review" ? (r.map ? '<button type="button" class="pmx-b" data-act="approve" data-id="' + r.id + '">APPROVE</button>' : "") + '<button type="button" class="pmx-b dng" data-act="reject" data-id="' + r.id + '">SEND BACK</button>'
            : '<button type="button" class="pmx-b dng" data-act="unlist" data-id="' + r.id + '">UNLIST</button>')) +
        "</div></div>";
    });
    b.innerHTML = h;
  }
  function row(id) { return (X.list || []).filter(function (r) { return r.id === id; })[0] || null; }

  // ---------------------------------------------------------------------------------------------
  // editor
  function openEditor(r, ro) {
    X.ed = { id: r ? r.id : null, row: r, map: load(r ? r.map : null), tab: ro ? "look" : r ? "edit" : "setup", sel: null, pts: [], zoom: 1, dirty: !r, ro: !!ro, checked: null, msg: "" };
    if (r && r.name && !X.ed.map.name) X.ed.map.name = r.name;
    if (r && r.status === "pending" && !ro) { X.ed.ro = true; X.ed.tab = "look"; }
    paintHead(); paintTabs();
    var main = q(".pmx-main");
    main.innerHTML = '<div class="pmx-ed"><div class="pmx-cv"><div class="pmx-zoom"><button type="button" data-act="zin" aria-label="Zoom in">+</button><button type="button" data-act="zout" aria-label="Zoom out">−</button></div><svg></svg></div><div class="pmx-pane"></div></div>';
    q(".pmx-cv svg").addEventListener("click", onSvg);
    paintSvg(); paintPane();
  }
  function fitWidth() { var cv = q(".pmx-cv"); return cv ? Math.max(260, cv.clientWidth) : 600; }
  function paintSvg() {
    var e = X.ed, m = e.map, svg = q(".pmx-cv svg");
    if (!svg) return;
    var w = Math.round(fitWidth() * e.zoom), H = m.height;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("width", w); svg.setAttribute("height", Math.round(w * H / W));
    var k = W / w; e.k = k;
    var u = m.imagePath ? window.WBW_PM_ART(m) : null, h = "";
    h += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#d9c9a3"/>';
    if (u) h += '<image href="' + esc(u) + '" x="0" y="0" width="' + W + '" height="' + H + '" preserveAspectRatio="none"/>';
    var showB = e.tab === "borders" || e.tab === "look" || e.tab === "check";
    m.territories.forEach(function (t) {
      var on = e.sel === t.id, nb = e.sel && e.tab === "borders" && terr(e.sel) && (terr(e.sel).borders.indexOf(t.id) >= 0 || oneWay(e.sel, t.id));
      t.polys.forEach(function (r) {
        h += '<polygon data-t="' + esc(t.id) + '" points="' + r.map(function (p) { return (+p[0] || 0) + "," + (+p[1] || 0); }).join(" ") + '" fill="' + tint(t.continent) + '" fill-opacity="' + (on ? 0.75 : nb ? 0.6 : 0.38) + '" stroke="' + (on ? "#fff" : nb ? "#ffe9a8" : "#1a1408") + '" stroke-width="' + (on || nb ? 3 : 1.5) * k + '" stroke-linejoin="round" role="button" aria-label="' + esc(t.name || "") + '"/>';
      });
    });
    if (showB) {
      var drawn = {};
      m.territories.forEach(function (t) {
        var a = center(t.polys[0] || [[0, 0], [1, 0], [0, 1]]);
        t.borders.forEach(function (bid) {
          var k = t.id < bid ? t.id + "|" + bid : bid + "|" + t.id, o = terr(bid);
          if (drawn[k] || !o || !o.polys[0]) return; drawn[k] = 1;
          var b = center(o.polys[0]);
          h += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="#fff" stroke-width="' + 2 * k + '" stroke-opacity=".8" pointer-events="none"/>';
        });
      });
      m.oneWayBorders.forEach(function (o) {
        var A = terr(o[0]), B = terr(o[1]);
        if (!A || !B || !A.polys[0] || !B.polys[0]) return;
        var a = center(A.polys[0]), b = center(B.polys[0]), dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / L, uy = dy / L;
        var tx = b[0] - ux * 14 * k, ty = b[1] - uy * 14 * k, aw = 7 * k;
        h += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + tx + '" y2="' + ty + '" stroke="#ffd24a" stroke-width="' + 2.5 * k + '" stroke-dasharray="' + 8 * k + " " + 5 * k + '" pointer-events="none"/>' +
          '<polygon points="' + b[0] + "," + b[1] + " " + (tx - uy * aw) + "," + (ty + ux * aw) + " " + (tx + uy * aw) + "," + (ty - ux * aw) + '" fill="#ffd24a" pointer-events="none"/>';
      });
    }
    m.territories.forEach(function (t) {
      if (!t.polys[0]) return;
      var c = center(t.polys[0]);
      h += '<text x="' + c[0] + '" y="' + c[1] + '" text-anchor="middle" dominant-baseline="central" font-size="' + 12 * k + '" font-family="sans-serif" font-weight="700" fill="#1a1408" stroke="#f4ead2" stroke-width="' + 3 * k + '" paint-order="stroke" pointer-events="none">' + esc(t.name || "") + "</text>";
    });
    if (e.tab === "draw" && e.pts.length) {
      h += '<polyline points="' + e.pts.map(function (p) { return p[0] + "," + p[1]; }).join(" ") + '" fill="none" stroke="#fff" stroke-width="' + 3 * k + '" pointer-events="none"/>';
      e.pts.forEach(function (p, i) { h += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i === 0 ? 10 : 6) * k + '" fill="' + (i === 0 ? "#ffd24a" : "#fff") + '" stroke="#1a1408" stroke-width="' + 2 * k + '" pointer-events="none"/>'; });
    }
    svg.innerHTML = h;
  }
  function svgPt(ev) {
    var svg = q(".pmx-cv svg"), p = svg.createSVGPoint();
    p.x = ev.clientX; p.y = ev.clientY;
    var r = p.matrixTransform(svg.getScreenCTM().inverse());
    return [Math.max(0, Math.min(W, r.x)), Math.max(0, Math.min(X.ed.map.height, r.y))];
  }
  function snap(p) {
    var best = null, bd = 14 * (X.ed.k || 1);
    X.ed.map.territories.forEach(function (t) { t.polys.forEach(function (r) { r.forEach(function (v) { var d = Math.hypot(v[0] - p[0], v[1] - p[1]); if (d < bd) { bd = d; best = v; } }); }); });
    return best ? [best[0], best[1]] : [round1(p[0]), round1(p[1])];
  }
  function onSvg(ev) {
    var e = X.ed;
    if (!e) return;
    var tg = ev.target && ev.target.getAttribute ? ev.target.getAttribute("data-t") : null;
    if (!tg && e.tab !== "draw") tg = hitTerr(svgPt(ev));
    if (e.tab === "draw") {
      if (e.ro) return;
      var p = snap(svgPt(ev));
      if (e.pts.length >= 3 && Math.hypot(p[0] - e.pts[0][0], p[1] - e.pts[0][1]) <= 18 * (e.k || 1)) { finishShape(); return; }
      if (e.pts.length >= 200) return;
      e.pts.push(p); paintSvg(); paintPane();
      return;
    }
    if (e.tab === "borders" && !e.ro) {
      if (!tg) { e.sel = null; paintSvg(); paintPane(); return; }
      if (!e.sel || e.sel === tg) { e.sel = e.sel === tg ? null : tg; paintSvg(); paintPane(); return; }
      toggleBorder(e.sel, tg); return;
    }
    e.sel = tg || null;
    if (e.tab !== "edit" && e.tab !== "look" && tg && !e.ro) e.tab = "edit";
    paintTabs(); paintSvg(); paintPane();
  }
  function inRing(p, r) {
    var c = false;
    for (var i = 0, j = r.length - 1; i < r.length; j = i++) {
      if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
    }
    return c;
  }
  function hitTerr(p) {
    var ts = X.ed.map.territories;
    for (var i = ts.length - 1; i >= 0; i--) for (var j = 0; j < ts[i].polys.length; j++) if (inRing(p, ts[i].polys[j])) return ts[i].id;
    return null;
  }
  function finishShape() {
    var e = X.ed, m = e.map;
    if (e.pts.length < 3) return;
    var ring = e.pts.slice();
    if (Math.abs(area(ring)) < 30) { e.msg = "That shape is too small."; e.pts = []; paintSvg(); paintPane(); return; }
    if (m.territories.length >= 250) { e.msg = "At most 250 territories."; return; }
    var id = nextId(m.territories, "t"), c = e.lastCont && cont(e.lastCont) ? e.lastCont : m.continents[0].id;
    m.territories.push({ id: id, name: "Territory " + id.slice(1), continent: c, borders: [], polys: [ring] });
    e.pts = []; e.sel = id; e.msg = ""; dirty();
    paintSvg(); paintPane();
    var inp = q("#pmx-tname"); if (inp) { try { inp.focus(); inp.select(); } catch (er) {} }
  }
  function toggleBorder(a, b) {
    var e = X.ed, A = terr(a), B = terr(b), ow = !!e.oneway;
    if (!A || !B) return;
    if (ow) {
      var i = e.map.oneWayBorders.findIndex(function (o) { return o[0] === a && o[1] === b; });
      if (i >= 0) e.map.oneWayBorders.splice(i, 1);
      else {
        if (A.borders.indexOf(b) >= 0) { A.borders.splice(A.borders.indexOf(b), 1); B.borders.splice(B.borders.indexOf(a), 1); }
        e.map.oneWayBorders.push([a, b]);
      }
    } else if (A.borders.indexOf(b) >= 0) {
      A.borders.splice(A.borders.indexOf(b), 1); B.borders.splice(B.borders.indexOf(a), 1);
    } else {
      if (A.borders.length >= 16 || B.borders.length >= 16) { e.msg = "A territory can have at most 16 borders."; paintPane(); return; }
      e.map.oneWayBorders = e.map.oneWayBorders.filter(function (o) { return !(o[0] === a && o[1] === b || o[0] === b && o[1] === a); });
      A.borders.push(b); B.borders.push(a);
    }
    e.msg = ""; dirty(); paintSvg(); paintPane();
  }
  function autoBorders() {
    var m = X.ed.map, ts = m.territories, added = 0;
    for (var i = 0; i < ts.length; i++) for (var j = i + 1; j < ts.length; j++) {
      var A = ts[i], B = ts[j];
      if (A.borders.indexOf(B.id) >= 0 || oneWay(A.id, B.id) || oneWay(B.id, A.id)) continue;
      if (A.borders.length >= 16 || B.borders.length >= 16) continue;
      var hit = A.polys.some(function (ra) { return B.polys.some(function (rb) { return touches(ra, rb, 6); }); });
      if (hit) { A.borders.push(B.id); B.borders.push(A.id); added++; }
    }
    X.ed.msg = added ? "Added " + added + " border" + (added === 1 ? "" : "s") + " between touching territories." : "No new touching territories found.";
    if (added) dirty();
    paintSvg(); paintPane();
  }
  function delTerr(id) {
    var m = X.ed.map;
    m.territories = m.territories.filter(function (t) { return t.id !== id; });
    m.territories.forEach(function (t) { t.borders = t.borders.filter(function (b) { return b !== id; }); });
    m.oneWayBorders = m.oneWayBorders.filter(function (o) { return o[0] !== id && o[1] !== id; });
    X.ed.sel = null; dirty(); paintSvg(); paintPane();
  }
  function opt(v, label, cur) { return '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? " selected" : "") + ">" + esc(label) + "</option>"; }
  function paintPane() {
    var e = X.ed, m = e.map, p = q(".pmx-pane"), h = "";
    if (!p) return;
    var t = e.sel ? terr(e.sel) : null;
    if (e.tab === "setup") {
      h += '<div class="pmx-lab">MAP NAME</div><input type="text" id="pmx-name" maxlength="40" value="' + esc(m.name) + '">' +
        '<div class="pmx-lab">PICTURE</div><p class="pmx-p pmx-muted">PNG, JPEG or WebP. It is shrunk to fit 2 MB.</p>' +
        '<div class="pmx-btns" style="margin-top:0"><button type="button" class="pmx-b pri" data-act="pick">' + (m.imagePath ? "CHANGE PICTURE" : "ADD PICTURE") + "</button>" +
        (m.imagePath ? '<button type="button" class="pmx-b" data-act="noimg">REMOVE</button>' : "") + "</div>" +
        (m.imagePath ? "" : '<div class="pmx-lab">BOARD HEIGHT</div><select id="pmx-h">' + [500, 600, 700, 800, 1000, 1200].map(function (v) { return opt(v, v + " (width 1000)", m.height); }).join("") + "</select>") +
        '<div class="pmx-lab">PLAYERS</div><div class="pmx-two"><label class="pmx-muted">Fewest<select id="pmx-min">' + [2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return opt(n, n, m.minPlayers); }).join("") + "</select></label>" +
        '<label class="pmx-muted">Most<select id="pmx-max">' + [2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return opt(n, n, m.maxPlayers); }).join("") + "</select></label></div>" +
        '<p class="pmx-p pmx-muted" style="margin-top:8px">Next: DRAW your territories.</p>';
    } else if (e.tab === "draw") {
      h += '<p class="pmx-p">Tap to place corners. Tap the gold first corner to close the shape. Corners snap to nearby corners so neighbours share an edge.</p>' +
        '<p class="pmx-p pmx-muted">' + m.territories.length + " territories · " + e.pts.length + " corners placed</p>" +
        '<div class="pmx-btns"><button type="button" class="pmx-b pri" data-act="finish"' + (e.pts.length >= 3 ? "" : " disabled") + '>CLOSE SHAPE</button><button type="button" class="pmx-b" data-act="undo"' + (e.pts.length ? "" : " disabled") + '>UNDO CORNER</button><button type="button" class="pmx-b" data-act="cancel"' + (e.pts.length ? "" : " disabled") + ">CLEAR</button></div>";
    } else if (e.tab === "edit" || e.tab === "look") {
      if (e.tab === "look") h += lookHead();
      if (!t) h += '<p class="pmx-p pmx-muted">Tap a territory.</p>';
      else if (e.ro) {
        h += '<div class="pmx-lab">TERRITORY</div><p class="pmx-p"><b>' + esc(t.name) + "</b> · " + esc((cont(t.continent) || {}).name || "") + "</p>" +
          '<p class="pmx-p pmx-muted">Borders: ' + esc(t.borders.map(function (b) { return (terr(b) || {}).name || b; }).join(", ") || "none") + "</p>";
      } else {
        h += '<div class="pmx-lab">TERRITORY NAME</div><input type="text" id="pmx-tname" maxlength="40" value="' + esc(t.name) + '">' +
          '<div class="pmx-lab">REGION</div><select id="pmx-tcont">' + m.continents.map(function (c) { return opt(c.id, c.name || c.id, t.continent); }).join("") + "</select>" +
          '<p class="pmx-p pmx-muted" style="margin-top:8px">' + t.borders.length + " borders</p>" +
          '<div class="pmx-btns"><button type="button" class="pmx-b dng" data-act="tdel">DELETE TERRITORY</button></div>';
      }
    } else if (e.tab === "borders") {
      h += '<p class="pmx-p">Tap a territory, then tap each neighbour to add or remove a border.</p>' +
        '<div class="pmx-btns" style="margin-top:0"><button type="button" class="pmx-b pri" data-act="auto">AUTO BORDERS</button>' +
        '<button type="button" class="pmx-b' + (e.oneway ? " on" : "") + '" data-act="oneway" aria-pressed="' + !!e.oneway + '">ONE-WAY: ' + (e.oneway ? "ON" : "OFF") + "</button></div>" +
        '<p class="pmx-p pmx-muted" style="margin-top:8px">AUTO BORDERS links territories whose edges touch. ONE-WAY lets troops attack only from the first territory to the second.</p>' +
        (t ? '<p class="pmx-p"><b>' + esc(t.name) + "</b>: " + t.borders.length + " borders</p>" : "");
    } else if (e.tab === "regions") {
      h += '<p class="pmx-p">Holding every territory in a region pays its bonus each turn (0 to 15).</p>';
      m.continents.forEach(function (c, i) {
        var n = m.territories.filter(function (x) { return x.continent === c.id; }).length;
        h += '<div class="pmx-reg"><span class="sw" style="background:' + TINTS[i % TINTS.length] + '"></span><input type="text" maxlength="40" data-cname="' + esc(c.id) + '" value="' + esc(c.name) + '" aria-label="Region name">' +
          '<input type="number" min="0" max="15" inputmode="numeric" data-cbonus="' + esc(c.id) + '" value="' + esc(c.bonus) + '" aria-label="Bonus">' +
          '<button type="button" class="pmx-b dng" data-act="cdel" data-c="' + esc(c.id) + '" aria-label="Delete region"' + (m.continents.length < 2 ? " disabled" : "") + ">×</button></div>" +
          '<p class="pmx-p pmx-muted" style="margin:-4px 0 10px 26px">' + n + " territories</p>";
      });
      h += '<div class="pmx-btns"><button type="button" class="pmx-b pri" data-act="cadd"' + (m.continents.length >= 60 ? " disabled" : "") + ">ADD REGION</button></div>" +
        '<p class="pmx-p pmx-muted" style="margin-top:8px">Put a territory in a region from EDIT.</p>';
    } else if (e.tab === "check") {
      var st = e.row ? e.row.status : "draft", errs = localCheck(toMap());
      h += '<div class="pmx-lab">STATUS</div><p class="pmx-p"><span class="pmx-tag ' + esc(st) + '">' + (STATUS[st] || st) + "</span>" + (e.row && e.row.live_version ? "version " + e.row.live_version : "") + "</p>" +
        (e.row && e.row.review_note ? '<p class="pmx-p">Note from review: ' + esc(e.row.review_note) + "</p>" : "") +
        '<div class="pmx-lab">PROBLEMS</div>' +
        (e.checked ? (e.checked.length ? '<ul class="pmx-err">' + e.checked.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : '<p class="pmx-ok">No problems found.</p>')
          : errs.length ? '<ul class="pmx-err">' + errs.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : '<p class="pmx-ok">Looks ready. Make it playable to check it for good.</p>') +
        '<div class="pmx-btns"><button type="button" class="pmx-b pri" data-act="playable"' + (X.busy || st === "pending" ? " disabled" : "") + ">MAKE PLAYABLE</button>" +
        (e.row && e.row.live_version ? '<button type="button" class="pmx-b" data-act="play" data-id="' + e.row.id + '">PLAY</button>' : "") + "</div>" +
        '<p class="pmx-p pmx-muted" style="margin-top:8px">Playable maps can be picked in Create a War for private wars with friends or bots. Wars on a map that is not listed give no gold, XP or rating.</p>' +
        (e.row && st === "private" ? '<div class="pmx-lab">LIST IT FOR EVERYONE</div><p class="pmx-p pmx-muted">A commissioner checks the playable version first.</p><div class="pmx-btns"><button type="button" class="pmx-b" data-act="submit"' + (X.busy ? " disabled" : "") + ">SEND FOR REVIEW</button></div>" : "");
    }
    h += '<div class="pmx-msg" role="status">' + esc(e.msg || "") + "</div>";
    p.innerHTML = h;
  }
  function lookHead() {
    var r = X.ed.row || {}, m = X.ed.map, h = "";
    h += '<div class="pmx-lab">MAP</div><p class="pmx-p"><b>' + esc(m.name) + "</b> · " + m.territories.length + " territories · " + m.continents.length + " regions · " + m.minPlayers + "-" + m.maxPlayers + " players</p>" +
      '<p class="pmx-p pmx-muted">' + m.continents.map(function (c) { return esc(c.name) + " +" + esc(c.bonus); }).join(" · ") + "</p>";
    if (X.comm && r.status === "pending" && r.owner !== uid()) h += '<div class="pmx-btns"><button type="button" class="pmx-b pri" data-act="approve" data-id="' + r.id + '">APPROVE</button><button type="button" class="pmx-b dng" data-act="reject" data-id="' + r.id + '">SEND BACK</button></div>';
    if (r.status === "pending" && r.owner === uid()) h += '<p class="pmx-p pmx-muted">In review. You can change it once the review is done.</p>';
    return h;
  }

  // ---------------------------------------------------------------------------------------------
  // actions
  async function save(quiet) {
    var e = X.ed;
    if (!e || e.ro || X.busy) return false;
    X.busy = true; paintHead();
    try {
      var id = await rpc("player_map_save", { p_id: e.id, p_map: toMap() });
      e.id = id; e.dirty = false;
      var rows = await req("GET", "/rest/v1/player_maps?select=id,owner,map_id,name,status,live_version,review_note,updated_at,submitted_at&id=eq." + id);
      e.row = rows && rows[0] || e.row;
      if (!quiet) e.msg = "Saved.";
      return true;
    } catch (er) { e.msg = errText(er); return false; }
    finally { X.busy = false; if (X.ed === e) { paintHead(); paintPane(); } }
  }
  async function makePlayable() {
    var e = X.ed;
    if (e.dirty && !(await save(true))) return;
    if (!e.id) return;
    X.busy = true; paintPane();
    try {
      e.checked = await rpc("player_map_check", { p_map: toMap() }) || [];
      if (e.checked.length) { e.msg = "Fix these first."; return; }
      var v = await rpc("player_map_make_playable", { p_id: e.id });
      var rows = await req("GET", "/rest/v1/player_maps?select=id,owner,map_id,name,status,live_version,review_note,updated_at,submitted_at&id=eq." + e.id);
      e.row = rows && rows[0] || e.row;
      e.msg = "Playable as version " + v + ". Pick it in Create a War.";
      X.syncAt = 0; sync();
    } catch (er) { e.msg = errText(er); if (er.details && /map_check_failed/.test(er.message || "")) e.checked = er.details.split("; "); }
    finally { X.busy = false; if (X.ed === e) paintPane(); }
  }
  async function submit() {
    var e = X.ed;
    if (!e || !e.row) return;
    if (!confirm("Send this map for review? It is made playable as it is now, and you can't change it until the review is done.")) return;
    if (e.dirty && !(await save(true))) return;
    X.busy = true; paintPane();
    try {
      // the reviewed version must be the map as it is now
      e.checked = await rpc("player_map_check", { p_map: toMap() }) || [];
      if (e.checked.length) { e.msg = "Fix these first."; return; }
      await rpc("player_map_make_playable", { p_id: e.row.id });
      X.syncAt = 0; sync();
      await rpc("player_map_submit", { p_id: e.row.id });
      e.row.status = "pending"; e.ro = true; e.tab = "look"; e.msg = "Sent for review.";
      paintHead(); paintTabs(); paintSvg();
    } catch (er) { e.msg = errText(er); if (er.details && /map_check_failed/.test(er.message || "")) e.checked = er.details.split("; "); }
    finally { X.busy = false; if (X.ed === e) paintPane(); }
  }
  async function review(id, ok) {
    var note = null;
    if (!ok) { note = prompt("Why is it being sent back? The maker sees this note.", ""); if (note === null) return; }
    else if (!confirm("List this map for everyone?")) return;
    try {
      await rpc("player_map_review", { p_id: id, p_approve: ok, p_note: note });
      say(ok ? "Map listed." : "Map sent back.");
      X.ed = null; showList("review");
    } catch (er) { say(errText(er)); }
  }
  async function unlist(id) {
    var note = prompt("Why is it being taken down? The maker sees this note.", "");
    if (note === null) return;
    try { await rpc("player_map_unlist", { p_id: id, p_note: note }); say("Map taken down."); showList("listed"); }
    catch (er) { say(errText(er)); }
  }
  async function del(id) {
    var r = row(id);
    if (!confirm("Delete " + (r ? r.name : "this map") + "? Wars already started on it keep going.")) return;
    try { await rpc("player_map_delete", { p_id: id }); showList("mine"); X.syncAt = 0; sync(); }
    catch (er) { say(errText(er)); }
  }
  // shrink the picture to fit the bucket's 2 MB, keeping its shape
  function onFile(ev) {
    var f = ev.target.files && ev.target.files[0];
    ev.target.value = "";
    if (!f || !X.ed) return;
    var e = X.ed, me = uid();
    if (!me) { e.msg = "Sign in first."; paintPane(); return; }
    e.msg = "Loading the picture…"; paintPane();
    var url = URL.createObjectURL(f), img = new Image();
    img.onload = async function () {
      URL.revokeObjectURL(url);
      var w = img.naturalWidth, h = img.naturalHeight, ratio = h / w;
      if (ratio * W < 200 || ratio * W > 4000) { e.msg = "That picture is too wide or too tall. Height must be 0.2 to 4 times the width."; paintPane(); return; }
      var cw = Math.min(2000, w), blob = null;
      for (var tries = 0; tries < 6 && !blob; tries++) {
        var c = document.createElement("canvas");
        c.width = cw; c.height = Math.round(cw * ratio);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        var b = await new Promise(function (res) { c.toBlob(res, "image/webp", 0.85); });
        if (!b || b.type !== "image/webp") b = await new Promise(function (res) { c.toBlob(res, "image/jpeg", 0.85); });
        if (b && b.size <= 1900000) blob = b; else cw = Math.round(cw * 0.75);
      }
      if (!blob) { e.msg = "Could not shrink that picture under 2 MB."; paintPane(); return; }
      var ext = blob.type === "image/webp" ? "webp" : "jpg", path = me + "/m" + Date.now().toString(36) + "." + ext;
      e.msg = "Uploading…"; paintPane();
      try {
        await req("POST", "/storage/v1/object/" + BUCKET + "/" + path, blob, null, false, true, blob.type);
        if (X.ed !== e) return;
        var oldH = e.map.height, newH = Math.round(W * ratio);
        e.map.imagePath = path; e.map.height = newH;
        if (oldH !== newH && e.map.territories.length) {
          var k = newH / oldH;
          e.map.territories.forEach(function (t) { t.polys.forEach(function (r) { r.forEach(function (p) { p[1] = round1(p[1] * k); }); }); });
        }
        e.msg = "Picture added."; dirty(); paintSvg(); paintPane();
      } catch (er) { e.msg = errText(er); paintPane(); }
    };
    img.onerror = function () { URL.revokeObjectURL(url); e.msg = "That file is not a picture this browser can read."; paintPane(); };
    img.src = url;
  }
  // open Create a War with this map picked
  function play(id) {
    var r = row(id) || (X.ed && X.ed.row && X.ed.row.id === id ? X.ed.row : null);
    if (!r || !r.map_id) return;
    if (X.ed && X.ed.dirty && !confirm("Leave without saving?")) return;
    X.ed = null;
    X.root.classList.add("pmx-hide");
    X.syncAt = 0;
    sync().then(function () {
      try { if (typeof window.om226Pick === "function") window.om226Pick(r.map_id, 0); } catch (e) {}
      try { if (window.WBW_ONLINE && WBW_ONLINE.enter) WBW_ONLINE.enter({ create: true }); } catch (e) {}
      var t0 = Date.now();
      (function tick() {
        var mp = $id("on-map");
        if (mp && [].some.call(mp.options, function (o) { return o.value === r.map_id; })) {
          if (mp.value !== r.map_id) { mp.value = r.map_id; mp.dispatchEvent(new Event("change", { bubbles: true })); }
          vis();
          try { mp.scrollIntoView({ block: "center" }); } catch (e) {}
          return;
        }
        if (Date.now() - t0 < 15000) setTimeout(tick, 250);
      })();
    });
  }

  // ---------------------------------------------------------------------------------------------
  // events
  function onClick(ev) {
    var b = ev.target.closest ? ev.target.closest("button") : null;
    if (!b || !X.root.contains(b)) return;
    var a = b.getAttribute("data-act"), id = b.getAttribute("data-id");
    if (b.hasAttribute("data-view")) { showList(b.getAttribute("data-view")); return; }
    if (b.hasAttribute("data-tab") && X.ed) {
      X.ed.tab = b.getAttribute("data-tab"); X.ed.msg = ""; X.ed.checked = null;
      if (X.ed.tab !== "draw") X.ed.pts = [];
      if (X.ed.tab === "borders" && X.ed.sel && !terr(X.ed.sel)) X.ed.sel = null;
      paintTabs(); paintSvg(); paintPane(); return;
    }
    var e = X.ed;
    switch (a) {
      case "close": close(); break;
      case "back": back(); break;
      case "new":
        if (X.list && X.list.length >= 20) { say("You have 20 maps. Delete one to make another."); break; }
        openEditor(null, false); break;
      case "edit": openEditor(row(id), false); break;
      case "look": if (row(id) && row(id).map) openEditor(row(id), true); else say("No playable version to show."); break;
      case "del": del(id); break;
      case "play": play(id); break;
      case "approve": review(id, true); break;
      case "reject": review(id, false); break;
      case "unlist": unlist(id); break;
      case "save": save(false); break;
      case "zin": if (e) { e.zoom = Math.min(6, e.zoom * 1.5); paintSvg(); } break;
      case "zout": if (e) { e.zoom = Math.max(1, e.zoom / 1.5); paintSvg(); } break;
      case "pick": q(".pmx-file").click(); break;
      case "noimg": if (e) { delete e.map.imagePath; dirty(); paintSvg(); paintPane(); } break;
      case "finish": finishShape(); break;
      case "undo": if (e) { e.pts.pop(); paintSvg(); paintPane(); } break;
      case "cancel": if (e) { e.pts = []; paintSvg(); paintPane(); } break;
      case "tdel": if (e && e.sel && confirm("Delete this territory?")) delTerr(e.sel); break;
      case "auto": autoBorders(); break;
      case "oneway": if (e) { e.oneway = !e.oneway; paintPane(); } break;
      case "cadd":
        if (e) { var cid = nextId(e.map.continents, "c"); e.map.continents.push({ id: cid, name: "Region " + cid.slice(1), bonus: 2, territories: [] }); e.lastCont = cid; dirty(); paintSvg(); paintPane(); }
        break;
      case "cdel":
        if (e && e.map.continents.length > 1) {
          var c = b.getAttribute("data-c"), first = e.map.continents.filter(function (x) { return x.id !== c; })[0];
          var n = e.map.territories.filter(function (t) { return t.continent === c; }).length;
          if (n && !confirm("Its " + n + " territories move to " + first.name + ".")) break;
          e.map.territories.forEach(function (t) { if (t.continent === c) t.continent = first.id; });
          e.map.continents = e.map.continents.filter(function (x) { return x.id !== c; });
          if (e.lastCont === c) e.lastCont = null;
          dirty(); paintSvg(); paintPane();
        }
        break;
      case "playable": makePlayable(); break;
      case "submit": submit(); break;
    }
  }
  function onInput(ev) {
    var e = X.ed, t = ev.target;
    if (!e || e.ro) return;
    if (t.id === "pmx-name") { e.map.name = t.value; dirty(); var h2 = q(".pmx-head h2"); if (h2) h2.textContent = t.value || "New map"; return; }
    if (t.id === "pmx-tname" && e.sel) { var x = terr(e.sel); if (x) { x.name = t.value; dirty(); paintSvg(); } return; }
    if (t.hasAttribute("data-cname")) { var c = cont(t.getAttribute("data-cname")); if (c) { c.name = t.value; dirty(); } return; }
    if (t.hasAttribute("data-cbonus")) { var c2 = cont(t.getAttribute("data-cbonus")); if (c2) { c2.bonus = Math.max(0, Math.min(15, parseInt(t.value, 10) || 0)); dirty(); } return; }
  }
  function onChange(ev) {
    var e = X.ed, t = ev.target;
    if (!e || e.ro) return;
    if (t.id === "pmx-min") { e.map.minPlayers = +t.value; if (e.map.maxPlayers < e.map.minPlayers) e.map.maxPlayers = e.map.minPlayers; dirty(); paintPane(); }
    else if (t.id === "pmx-max") { e.map.maxPlayers = +t.value; if (e.map.minPlayers > e.map.maxPlayers) e.map.minPlayers = e.map.maxPlayers; dirty(); paintPane(); }
    else if (t.id === "pmx-h") {
      var oh = e.map.height, nh = +t.value;
      if (e.map.territories.some(function (x) { return x.polys.some(function (r) { return r.some(function (p) { return p[1] > nh; }); }); })) { e.msg = "Some territories sit below that height."; t.value = oh; paintPane(); return; }
      e.map.height = nh; dirty(); paintSvg();
    }
    else if (t.id === "pmx-tcont" && e.sel) { var x = terr(e.sel); if (x) { x.continent = t.value; e.lastCont = t.value; dirty(); paintSvg(); } }
    else if (t.hasAttribute("data-cbonus")) paintPane();
  }
  window.addEventListener("resize", function () { if (X.ed && X.root && !X.root.classList.contains("pmx-hide")) paintSvg(); });

  // ---------------------------------------------------------------------------------------------
  // player maps in Create a War
  async function sync() {
    var me = uid();
    if (!me || X.syncing) return;
    if (Date.now() - X.syncAt < 20000) return;
    var om = typeof window.bx100OnlineMaps === "function" ? window.bx100OnlineMaps() : null;
    if (!Array.isArray(om)) return;
    X.syncing = true;
    try {
      var rows = await req("GET", "/rest/v1/maps?select=map_id,version,name,owner,listed,minp:map->minPlayers,maxp:map->maxPlayers,img:map->>imagePath&kind=eq.player&or=(listed.eq.true,owner.eq." + me + ")&order=version.desc&limit=400");
      X.syncAt = Date.now();
      var pick = {};
      (rows || []).forEach(function (r) {
        if (!r || !/^u-/.test(r.map_id || "")) return;
        var mine = r.owner === me;
        if (pick[r.map_id]) return; // newest first
        if (!mine && !r.listed) return;
        pick[r.map_id] = r;
      });
      Object.keys(pick).forEach(function (id) {
        var r = pick[id], e = null;
        for (var i = 0; i < om.length; i++) if (om[i].id === id) e = om[i];
        if (!e) { e = { id: id }; om.push(e); }
        e.version = +r.version; e.min = +r.minp || 2; e.max = +r.maxp || 10; e.pm = true; e.listed = !!r.listed; e.mine = r.owner === me;
        PM_IMG[id] = typeof r.img === "string" && /^[0-9a-f-]{36}\/[A-Za-z0-9_.-]{1,80}$/.test(r.img) ? r.img : null;
        window.WBW_PM_NAMES[id] = r.name + (r.listed ? "" : " (private)");
        X.online[id] = e;
      });
      // a map no longer offered: drop it from the list (wars already started keep their pinned version)
      for (var k = om.length - 1; k >= 0; k--) if (om[k].pm && !pick[om[k].id]) { delete X.online[om[k].id]; om.splice(k, 1); }
      paintSelects();
    } catch (e) { /* try again later */ }
    finally { X.syncing = false; }
  }
  function paintSelects() {
    var sels = document.querySelectorAll("select#on-map");
    for (var i = 0; i < sels.length; i++) {
      var s = sels[i];
      [].slice.call(s.options).forEach(function (o) { if (/^u-/.test(o.value) && !X.online[o.value]) o.remove(); });
      Object.keys(X.online).forEach(function (id) {
        var o = [].filter.call(s.options, function (x) { return x.value === id; })[0];
        if (!o) { o = document.createElement("option"); o.value = id; s.appendChild(o); }
        o.textContent = window.WBW_PM_NAMES[id] || id;
      });
    }
    vis();
  }
  // a map that isn't listed can only be played in a private war
  function vis() {
    var mp = $id("on-map"), v = $id("on-visibility");
    if (!mp || !v) return;
    var e = X.online[mp.value], priv = !!(e && !e.listed);
    [].forEach.call(v.options, function (o) { if (o.value !== "private") o.disabled = priv; });
    if (priv && v.value !== "private") { v.value = "private"; v.dispatchEvent(new Event("change", { bubbles: true })); }
  }
  document.addEventListener("change", function (ev) { if (ev.target && ev.target.id === "on-map") vis(); }, true);

  // ---------------------------------------------------------------------------------------------
  // settings row
  function settingsRow() {
    var scr = $id("screen-appsettings");
    if (!scr || $id("pmx-fld")) return;
    var grid = scr.querySelector(".form-grid");
    if (!grid) return;
    css();
    var f = document.createElement("div");
    f.className = "fld"; f.id = "pmx-fld";
    f.innerHTML = '<label>MAP MAKER</label><div><button type="button" class="ghost-btn" id="pmx-go">MAKE A MAP</button></div>';
    var sfx = $id("app-sfx"), before = sfx ? sfx.closest(".fld") : null;
    if (before && before.parentNode === grid) grid.insertBefore(f, before); else grid.appendChild(f);
    $id("pmx-go").addEventListener("click", function () { open(); });
  }
  function watch() {
    settingsRow();
    var on = $id("screen-online");
    if (on && window.MutationObserver) new MutationObserver(function () { if (!on.classList.contains("hidden")) { sync(); paintSelects(); } }).observe(on, { attributes: true, attributeFilter: ["class"], childList: true });
    var st = $id("screen-appsettings");
    if (st && window.MutationObserver) new MutationObserver(settingsRow).observe(st, { childList: true, subtree: true });
    setTimeout(sync, 4000);
  }
  window.WBW_PMAPS = { open: open, play: play, sync: function () { X.syncAt = 0; return sync(); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch); else watch();
})();
