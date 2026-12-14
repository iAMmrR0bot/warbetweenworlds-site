/*! REPORTS1: commissioners read and close player reports (Settings > PLAYER REPORTS). Needs DB 0008 (live). */
(function () {
  "use strict";
  var REASONS = { chat: "ABUSIVE CHAT", cheating: "CHEATING", name: "OFFENSIVE NAME", other: "SOMETHING ELSE" };
  var KINDS = { chess: "Chess", checkers: "Checkers", words: "Words", connect4: "Connect Four", hangman: "Hangman" };
  var X = { comm: false, commUid: null, nOpen: 0, view: "open", list: null, err: false, names: {}, openId: null, root: null, prevFocus: null, at: 0, busy: false };

  function $id(i) { return document.getElementById(i); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function sess() {
    try {
      var s = window.WBW_SB && WBW_SB.session ? WBW_SB.session() : null;
      return s && s.access_token && s.user && s.user.id ? s : null;
    } catch (e) { return null; }
  }
  function uid() { var s = sess(); return s ? s.user.id : null; }

  async function req(method, path, body, prefer, retried) {
    var s = sess();
    if (!s) { var e0 = new Error("signed out"); e0.status = 0; e0.code = "nosession"; throw e0; }
    var gen = WBW_SB.authGeneration ? WBW_SB.authGeneration(s) : null;
    var h = { apikey: WBW_SB.anonKey, Authorization: "Bearer " + s.access_token, "Content-Type": "application/json" };
    if (prefer) h.Prefer = prefer;
    var res;
    try { res = await fetch(WBW_SB.url + path, { method: method, headers: h, body: body == null ? undefined : JSON.stringify(body) }); }
    catch (e) { var en = new Error("offline"); en.status = 0; en.code = "network"; throw en; }
    var txt = await res.text(), j = null;
    try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = null; }
    if (res.status === 401 && !retried && WBW_SB.refresh && (!WBW_SB.authGeneration || gen === WBW_SB.authGeneration())) {
      var r = await WBW_SB.refresh();
      if (r && r.ok) return req(method, path, body, prefer, true);
    }
    if (!res.ok) { var er = new Error((j && j.message) || "HTTP " + res.status); er.status = res.status; er.code = j && j.code ? String(j.code) : null; throw er; }
    return j;
  }
  function rpc(n, a) { return req("POST", "/rest/v1/rpc/" + n, a || {}); }

  function when(iso) {
    try {
      var d = new Date(iso);
      return d.toLocaleDateString(undefined, { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    } catch (e) { return ""; }
  }
  function who(id) { return id ? X.names[id] || "player " + String(id).slice(0, 8) : "deleted account"; }

  // ---- commissioner check and open count --------------------------------------------------------
  async function check(force) {
    var me = uid();
    if (!me) { X.comm = false; X.commUid = null; X.nOpen = 0; paint(); return false; }
    if (X.commUid !== me) {
      X.commUid = me;
      try { var sx = window.WBW_SUGGEST && WBW_SUGGEST._x; X.comm = !!(sx && sx.commUid === me && sx.comm); } catch (e) { X.comm = false; }
      X.nOpen = 0; force = true; paint();
    }
    if (!force && Date.now() - X.at < 30000) return X.comm;
    X.at = Date.now();
    try {
      X.comm = (await rpc("is_commissioner")) === true;
      if (X.comm) {
        var rows = await req("GET", "/rest/v1/player_reports?select=id&status=eq.open&limit=100");
        X.nOpen = (rows || []).length;
      } else X.nOpen = 0;
    } catch (e) { /* keep what we had */ }
    if (uid() === me) paint();
    return X.comm;
  }
  function badge(host, n) {
    if (!host) return;
    var b = host.querySelector(".rpx-badge");
    if (!n) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement("span"); b.className = "rpx-badge"; host.appendChild(b); }
    b.textContent = n > 99 ? "99+" : String(n);
    b.setAttribute("aria-label", n + " open");
  }
  function paint() {
    var f = $id("rpx-fld");
    if (f) f.hidden = !X.comm;
    badge($id("rpx-go"), X.comm ? X.nOpen : 0);
    if (X.root) X.root.querySelectorAll(".rpx-tabs button").forEach(function (b) {
      if (b.getAttribute("data-v") === "open") badge(b, X.comm ? X.nOpen : 0);
    });
  }

  // ---- settings row ----------------------------------------------------------------------------
  function row() {
    var scr = $id("screen-appsettings");
    if (!scr) return;
    if (!$id("rpx-fld")) {
      var grid = scr.querySelector(".form-grid");
      if (!grid) return;
      var f = document.createElement("div");
      f.className = "fld"; f.id = "rpx-fld"; f.hidden = true;
      f.innerHTML = '<label>PLAYER REPORTS</label><div class="rpx-row"><button type="button" class="ghost-btn" id="rpx-go">REPORTS</button></div>';
      var sbx = $id("sbx-fld");
      if (sbx && sbx.parentNode === grid) grid.insertBefore(f, sbx.nextSibling);
      else {
        var sfx = $id("app-sfx"), before = sfx ? sfx.closest(".fld") : null;
        if (before && before.parentNode === grid) grid.insertBefore(f, before); else grid.appendChild(f);
      }
      $id("rpx-go").addEventListener("click", function () { open(); });
    } else {
      // keep it right under the suggestion box row if that row arrived later
      var s2 = $id("sbx-fld"), me = $id("rpx-fld");
      if (s2 && me && s2.nextSibling !== me && s2.parentNode === me.parentNode) s2.parentNode.insertBefore(me, s2.nextSibling);
    }
    paint();
  }

  // ---- the sheet -------------------------------------------------------------------------------
  function css() {
    if ($id("rpx-css")) return;
    var s = document.createElement("style");
    s.id = "rpx-css";
    s.textContent =
      ".rpx-row{display:flex;gap:8px;flex-wrap:wrap}.rpx-row .ghost-btn{font-size:14px;padding:9px 14px;min-height:44px;position:relative}" +
      "#rpx-fld[hidden]{display:none!important}" +
      ".rpx-badge{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 6px;margin-left:6px;border-radius:10px;background:var(--danger,#b3261e);color:#fff;font:700 12px/1 var(--font-body);letter-spacing:0}" +
      "#rpx{position:fixed;inset:0;z-index:99991;display:flex;align-items:stretch;justify-content:center;background:rgba(5,7,16,.78);padding:max(10px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left))}" +
      "#rpx.rpx-hide{display:none}" +
      "#rpx .rpx-card{width:100%;max-width:640px;display:flex;flex-direction:column;min-height:0;background:linear-gradient(180deg,var(--parchment),var(--parchment-dk));color:var(--ink-on-parch);border:2px solid var(--bronze);border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.6);overflow:hidden}" +
      "#rpx .rpx-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 10px 8px 16px;background:var(--ink-navy2);border-bottom:2px solid var(--bronze)}" +
      "#rpx .rpx-head h2{margin:0;font-size:19px;letter-spacing:.08em;color:var(--gold-hi)}" +
      "#rpx .rpx-x{width:44px;height:44px;border:1px solid var(--bronze);border-radius:8px;background:transparent;color:var(--cream);font-size:26px;line-height:1}" +
      "#rpx .rpx-tabs{display:flex;border-bottom:1px solid var(--bronze-dk);background:var(--parchment-dk)}" +
      "#rpx .rpx-tabs button{flex:1 1 0;min-height:44px;border:0;border-right:1px solid rgba(93,74,30,.35);background:transparent;color:var(--ink-on-parch);font-size:13px;letter-spacing:.05em;display:flex;align-items:center;justify-content:center;padding:4px}" +
      "#rpx .rpx-tabs button:last-child{border-right:0}#rpx .rpx-tabs button.on{background:var(--ink-navy2);color:var(--gold-hi)}" +
      "#rpx .rpx-body{flex:1 1 auto;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:14px 16px 18px}" +
      "#rpx .rpx-lab{font-family:var(--font-head);font-size:12px;letter-spacing:.09em;color:#5f4d27;margin:14px 0 6px}" +
      "#rpx .rpx-item{border:1px solid rgba(93,74,30,.45);border-radius:8px;padding:10px 12px;margin-bottom:10px;background:rgba(255,255,255,.4)}" +
      "#rpx button.rpx-item{display:block;width:100%;text-align:left;font-family:var(--font-body);color:inherit;min-height:44px}" +
      "#rpx .rpx-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;font-size:12.5px;color:#5f4d27;margin-bottom:5px}" +
      "#rpx .rpx-tag{font-family:var(--font-head);font-size:11.5px;letter-spacing:.06em;padding:2px 7px;border-radius:5px;background:#7a1f12;color:#fff}" +
      "#rpx .rpx-tag.done{background:#1f3550}" +
      "#rpx .rpx-who{font-size:15px;line-height:1.4;word-break:break-word}#rpx .rpx-who b{font-weight:700}" +
      "#rpx .rpx-text{white-space:pre-wrap;word-break:break-word;font-size:15px;line-height:1.4}" +
      "#rpx .rpx-clip{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:#3a2f16;margin-top:4px}" +
      "#rpx .rpx-kv{display:flex;gap:10px;font-size:14px;line-height:1.4;padding:2px 0}#rpx .rpx-kv span{flex:0 0 96px;color:#5f4d27}#rpx .rpx-kv b{font-weight:600;word-break:break-word;min-width:0}" +
      "#rpx .rpx-chat{border:1px solid rgba(93,74,30,.45);border-radius:8px;background:rgba(255,255,255,.35);padding:8px 10px;max-height:46vh;overflow:auto;-webkit-overflow-scrolling:touch}" +
      "#rpx .rpx-line{font-size:14px;line-height:1.4;padding:3px 0;word-break:break-word;white-space:pre-wrap}" +
      "#rpx .rpx-line b{font-weight:700;margin-right:6px}#rpx .rpx-line.them b{color:#7a1f12}#rpx .rpx-line.rep b{color:#1f3550}" +
      "#rpx .rpx-line i{font-style:normal;font-size:12px;color:#5f4d27;margin-left:6px}" +
      "#rpx .rpx-back{min-height:44px;border:0;background:transparent;color:#5f4d27;font-size:15px;padding:0 4px;margin:-6px 0 6px}" +
      "#rpx .rpx-act{width:100%;margin-top:16px;min-height:52px}" +
      "#rpx .rpx-msg{margin-top:10px;font-size:15px;line-height:1.4;color:#5a1d10;min-height:1em}" +
      "#rpx .rpx-empty{font-size:15px;color:#5f4d27;text-align:center;padding:22px 6px;line-height:1.45}" +
      "@media (prefers-reduced-motion:no-preference){#rpx .rpx-card{animation:rpxIn .16s ease-out}}@keyframes rpxIn{from{transform:translateY(10px);opacity:.6}to{transform:none;opacity:1}}" +
      "body.hz-calm #rpx .rpx-card{animation:none}";
    document.head.appendChild(s);
  }
  function build() {
    if (X.root) return X.root;
    css();
    var r = document.createElement("div");
    r.id = "rpx"; r.className = "rpx-hide";
    r.setAttribute("role", "dialog"); r.setAttribute("aria-modal", "true"); r.setAttribute("aria-labelledby", "rpx-h");
    r.innerHTML = '<div class="rpx-card"><div class="rpx-head"><h2 id="rpx-h" class="chiseled">PLAYER REPORTS</h2>' +
      '<button type="button" class="rpx-x" aria-label="Close">×</button></div>' +
      '<div class="rpx-tabs" role="tablist"><button type="button" role="tab" data-v="open">OPEN</button>' +
      '<button type="button" role="tab" data-v="closed">CLOSED</button></div><div class="rpx-body"></div></div>';
    document.body.appendChild(r);
    X.root = r;
    r.querySelector(".rpx-x").addEventListener("click", close);
    r.addEventListener("click", function (e) { if (e.target === r) close(); });
    r.querySelectorAll(".rpx-tabs button").forEach(function (b) {
      b.addEventListener("click", function () { view(b.getAttribute("data-v")); });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && X.root && !X.root.classList.contains("rpx-hide")) {
        e.stopPropagation();
        if (X.openId) { X.openId = null; renderList(); } else close();
      }
    }, true);
    return r;
  }
  function body() { return X.root.querySelector(".rpx-body"); }
  function open() {
    build();
    X.prevFocus = document.activeElement;
    X.root.classList.remove("rpx-hide");
    view("open");
    try { X.root.querySelector(".rpx-x").focus({ preventScroll: true }); } catch (e) {}
  }
  function close() {
    if (!X.root) return;
    X.root.classList.add("rpx-hide");
    try { if (X.prevFocus && X.prevFocus.focus) X.prevFocus.focus({ preventScroll: true }); } catch (e) {}
  }
  function view(v) {
    X.view = v === "closed" ? "closed" : "open";
    X.openId = null; X.list = null; X.err = false;
    X.root.querySelectorAll(".rpx-tabs button").forEach(function (b) {
      var on = b.getAttribute("data-v") === X.view;
      b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false");
    });
    paint(); renderList(); load();
  }

  async function load() {
    var v = X.view;
    var p = "/rest/v1/player_reports?select=id,reporter,reported,game_id,game_kind,reason,note,chat,status,created_at,reviewed_by,reviewed_at" +
      "&status=eq." + v + "&order=" + (v === "open" ? "created_at.desc" : "reviewed_at.desc.nullslast") + "&limit=100";
    try {
      var rows = await req("GET", p);
      if (v !== X.view) return;
      X.list = rows || []; X.err = false;
      if (v === "open") X.nOpen = X.list.length;
      var need = [];
      X.list.forEach(function (r) {
        [r.reporter, r.reported, r.reviewed_by].forEach(function (a) { if (a && !X.names[a] && need.indexOf(a) < 0) need.push(a); });
      });
      if (need.length) {
        try {
          var ps = await req("GET", "/rest/v1/profiles?select=id,username&id=in.(" + need.join(",") + ")");
          (ps || []).forEach(function (p2) { X.names[p2.id] = p2.username; });
        } catch (e) {}
      }
    } catch (e) { if (v === X.view) X.err = true; }
    if (v !== X.view) return;
    paint();
    if (X.openId) renderOne(); else renderList();
  }

  function renderList() {
    var b = body(), h = "";
    if (X.err) h = '<div class="rpx-empty">Could not load reports.<br><button type="button" class="ghost-btn" data-a="retry" style="margin-top:10px">TRY AGAIN</button></div>';
    else if (!X.list) h = '<div class="rpx-empty">Loading…</div>';
    else if (!X.list.length) h = '<div class="rpx-empty">' + (X.view === "open" ? "No open reports." : "No closed reports.") + "</div>";
    else X.list.forEach(function (r) {
      h += '<button type="button" class="rpx-item" data-id="' + esc(r.id) + '"><div class="rpx-meta"><span class="rpx-tag' + (r.status === "closed" ? " done" : "") + '">' +
        esc(REASONS[r.reason] || r.reason) + "</span><span>" + esc(when(r.created_at)) + "</span>" +
        (r.game_kind ? "<span>" + esc(KINDS[r.game_kind] || r.game_kind) + "</span>" : "") + "</div>" +
        '<div class="rpx-who"><b>' + esc(who(r.reported)) + "</b> reported by " + esc(who(r.reporter)) + "</div>" +
        (r.note ? '<div class="rpx-text rpx-clip">' + esc(r.note) + "</div>" : "") + "</button>";
    });
    b.innerHTML = h;
    var rt = b.querySelector('[data-a="retry"]');
    if (rt) rt.addEventListener("click", function () { X.err = false; X.list = null; renderList(); load(); });
    b.querySelectorAll("button.rpx-item").forEach(function (el) {
      el.addEventListener("click", function () { X.openId = el.getAttribute("data-id"); renderOne(); body().scrollTop = 0; });
    });
  }

  function renderOne() {
    var r = (X.list || []).filter(function (x) { return String(x.id) === String(X.openId); })[0];
    if (!r) { X.openId = null; renderList(); return; }
    var chat = Array.isArray(r.chat) ? r.chat : [];
    var lines = chat.length ? chat.map(function (c) {
      var them = c && c.from === "reported";
      return '<div class="rpx-line ' + (them ? "them" : "rep") + '"><b>' + esc(who(them ? r.reported : r.reporter)) + "</b>" +
        esc(c && c.body) + "<i>" + esc(c && c.at ? when(c.at) : "") + "</i></div>";
    }).join("") : '<div class="rpx-line">No chat in this game.</div>';
    var closed = r.status === "closed";
    body().innerHTML = '<button type="button" class="rpx-back" data-a="back">‹ REPORTS</button>' +
      '<div class="rpx-meta"><span class="rpx-tag' + (closed ? " done" : "") + '">' + esc(REASONS[r.reason] || r.reason) + "</span><span>" + esc(when(r.created_at)) + "</span></div>" +
      '<div class="rpx-kv"><span>Reported</span><b>' + esc(who(r.reported)) + "</b></div>" +
      '<div class="rpx-kv"><span>Reported by</span><b>' + esc(who(r.reporter)) + "</b></div>" +
      (r.game_kind ? '<div class="rpx-kv"><span>Game</span><b>' + esc(KINDS[r.game_kind] || r.game_kind) + "</b></div>" : "") +
      (closed ? '<div class="rpx-kv"><span>Closed by</span><b>' + esc(who(r.reviewed_by)) + (r.reviewed_at ? ", " + esc(when(r.reviewed_at)) : "") + "</b></div>" : "") +
      '<div class="rpx-lab">DETAILS</div><div class="rpx-text">' + (r.note ? esc(r.note) : "None given.") + "</div>" +
      '<div class="rpx-lab">CHAT AT THE TIME OF THE REPORT</div><div class="rpx-chat">' + lines + "</div>" +
      '<button type="button" class="' + (closed ? "ghost-btn" : "gold-btn") + ' rpx-act" data-a="set">' + (closed ? "REOPEN" : "CLOSE REPORT") + "</button>" +
      '<div class="rpx-msg" id="rpx-msg" role="status"></div>';
    var b = body();
    b.querySelector('[data-a="back"]').addEventListener("click", function () { X.openId = null; renderList(); });
    b.querySelector('[data-a="set"]').addEventListener("click", function () { setStatus(r, closed ? "open" : "closed"); });
  }

  async function setStatus(r, st) {
    if (X.busy) return;
    var me = uid(), btn = body().querySelector('[data-a="set"]'), msg = $id("rpx-msg");
    if (!me) return;
    X.busy = true;
    if (btn) btn.disabled = true;
    if (msg) msg.textContent = "Saving…";
    var patch = st === "closed"
      ? { status: "closed", reviewed_by: me, reviewed_at: new Date().toISOString() }
      : { status: "open", reviewed_by: null, reviewed_at: null };
    try {
      var rows = await req("PATCH", "/rest/v1/player_reports?id=eq." + encodeURIComponent(r.id), patch, "return=representation");
      if (!rows || !rows.length) throw new Error("not saved");
      X.list = (X.list || []).filter(function (x) { return x !== r; });
      X.nOpen = Math.max(0, X.nOpen + (st === "closed" ? -1 : 1));
      if (st === "closed" && !X.names[me]) {
        try { var ps = await req("GET", "/rest/v1/profiles?select=id,username&id=eq." + me); if (ps && ps[0]) X.names[me] = ps[0].username; } catch (e) {}
      }
      X.openId = null; X.busy = false; paint(); renderList();
      var lst = body();
      var note = document.createElement("div");
      note.className = "rpx-msg"; note.setAttribute("role", "status");
      note.textContent = st === "closed" ? "Report closed." : "Report reopened.";
      lst.insertBefore(note, lst.firstChild);
    } catch (e) {
      X.busy = false;
      if (btn) btn.disabled = false;
      if (msg) msg.textContent = e.code === "network" ? "Not saved: you are offline." : "Not saved. Try again.";
    }
  }

  // ---- boot ------------------------------------------------------------------------------------
  function boot() {
    try { css(); row(); } catch (e) {}
    var scr = $id("screen-appsettings");
    if (scr && window.MutationObserver) {
      var was = scr.classList.contains("hidden");
      new MutationObserver(function () {
        var h = scr.classList.contains("hidden");
        if (was && !h) { try { row(); } catch (e) {} check(false).catch(function () {}); }
        was = h;
      }).observe(scr, { attributes: true, attributeFilter: ["class"] });
      if (!was) check(false).catch(function () {});
    }
    // the suggestion box adds its row on DOMContentLoaded; sit right under it
    setTimeout(function () { try { row(); } catch (e) {} }, 0);
    try {
      if (window.WBW_SB && WBW_SB.onAuthChange) WBW_SB.onAuthChange(function (s) {
        if (s && s.access_token) setTimeout(function () { check(true).catch(function () {}); }, 1500);
        else { X.comm = false; X.commUid = null; X.nOpen = 0; paint(); close(); }
      });
    } catch (e) {}
    setTimeout(function () { check(false).catch(function () {}); }, 4000);
  }
  window.WBW_REPORTS = { open: open, close: close, check: check, _x: X };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(boot, 0); });
  else boot();
})();
