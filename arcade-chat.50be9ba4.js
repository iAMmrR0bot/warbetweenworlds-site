/*
 * arcade-chat.js — WAR BETWEEN WORLDS · Arcade · chat between the two generals of an online Arcade game.
 * ARCADECHAT1 (Tom 2026-12-14 "Add a chat online words with generals", "Any thing that has online chess checkers etc should
 * have a chat", "No bots on those"): one chat, shared by Words with Generals, chess and checkers; online games only, never
 * against a bot. Lines go through the PROPOSED RPCs arcade_chat_send / arcade_chat_list (0006_arcade_chat.sql): the two
 * players only, 200 characters, rate-limited, open while the game runs and for 24 hours after. Polled while the game is on
 * screen (4 s with the chat open, 12 s closed); no alerts. Every on-screen string is functional and PROPOSED.
 * Use: var c = WBW_ARCADE_CHAT.create({ host, title, btnClass }); put c.button where it belongs; c.setGame(id or null);
 * c.hide(); c.destroy(). host is the positioned element the panel covers; title() gives the other general's name.
 */
(function (global) {
  'use strict';
  var STR = {
    chat: 'CHAT', close: 'CLOSE', send: 'SEND', ph: 'Message',                 /* PROPOSED */
    none: 'No messages yet. Say hello.', shut: 'This chat is closed.',        /* PROPOSED */
    wait: 'Loading.',                                                          /* PROPOSED */
    quick: ['Good luck!', 'Nice move!', 'Good game!'],                         /* PROPOSED */
    errs: { ab_rate: 'Too fast. Wait a moment and send again.', ab_chat_closed: 'This chat is closed.', /* PROPOSED */
      ab_chat_long: 'Keep it under 200 characters.', ab_not_found: 'That game is gone.' },
    netErr: 'Could not send. Check your connection and try again.'            /* PROPOSED */
  };
  var SEEN_KEY = 'wbw_arcade_chat_seen', MAX = 200;
  var CSS = [
    '.wac-badge{display:inline-block;min-width:18px;height:18px;line-height:18px;margin-left:5px;padding:0 5px;border-radius:9px;background:#b8432f;color:#fff;',
    'font-size:11px;font-family:var(--font-body,"Alegreya",Georgia,serif);font-weight:700;letter-spacing:0;text-align:center;vertical-align:1px;text-decoration:none}',
    '.wac-panel{position:absolute;inset:0;z-index:10;display:flex;flex-direction:column;background:var(--ink-navy,#0a0d1d);color:var(--cream,#efe6cc);',
    'font-family:var(--font-body,"Alegreya",Georgia,serif);touch-action:pan-x pan-y}',
    '.wac-panel[hidden]{display:none}',
    '.wac-panel *{box-sizing:border-box}',
    '.wac-head{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:7px 8px;border-bottom:1px solid var(--bronze-dk,#5d4a1e)}',
    '.wac-t{flex:1 1 auto;min-width:0;font-family:var(--font-head,"Cinzel",serif);font-size:14px;letter-spacing:1px;color:var(--gold-hi,#f0c75e);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.wac-x{font-family:var(--font-head,"Cinzel",serif);font-size:12px;font-weight:700;letter-spacing:1px;background:var(--wood,#241708);color:var(--gold-hi,#f0c75e);',
    'border:1px solid var(--bronze,#8a6d2f);border-radius:6px;padding:0 10px;min-height:36px;cursor:pointer}',
    '.wac-list{flex:1 1 auto;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding:10px;-webkit-overflow-scrolling:touch}',
    '.wac-b{max-width:80%;padding:7px 11px;border-radius:12px;font-size:15px;line-height:1.3;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}',
    '.wac-b.them{align-self:flex-start;background:#1b2140;border:1px solid #2a3260;border-bottom-left-radius:3px}',
    '.wac-b.me{align-self:flex-end;background:var(--bronze-dk,#5d4a1e);color:var(--parchment,#e9dcba);border-bottom-right-radius:3px}',
    '.wac-chips{flex:0 0 auto;display:flex;gap:6px;padding:6px 10px 0;overflow-x:auto}',
    '.wac-chip{flex:0 0 auto;min-height:36px;padding:0 12px;border-radius:18px;border:1px solid var(--bronze,#8a6d2f);background:var(--wood,#241708);color:var(--cream,#efe6cc);font-family:inherit;font-size:14px;cursor:pointer}',
    '.wac-chip[disabled]{opacity:.4}',
    '.wac-form{flex:0 0 auto;display:flex;gap:8px;padding:8px 10px 4px}',
    '.wac-form input{flex:1 1 auto;min-width:0;min-height:44px;border-radius:8px;border:2px solid var(--bronze,#8a6d2f);background:#0d1122;color:var(--cream,#efe6cc);',
    'font-size:16px;padding:0 10px;font-family:inherit;user-select:text;-webkit-user-select:text}',
    '.wac-send{flex:0 0 auto;min-height:44px;padding:0 16px;font-family:var(--font-head,"Cinzel",serif);font-size:12.5px;font-weight:700;letter-spacing:.5px;',
    'background:var(--bronze-dk,#5d4a1e);color:var(--parchment,#e9dcba);border:2px solid var(--gold,#d4af37);border-radius:8px;cursor:pointer}',
    '.wac-send[disabled]{opacity:.4;cursor:default}',
    '.wac-note{min-height:20px;margin:2px 10px 8px;font-size:12.5px;font-style:italic;color:var(--cream-dim,#b3a888);text-align:center}',
    '.wac-note.bad{color:#e88a7a;font-style:normal}'
  ].join('');

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function seenAll() { try { var v = JSON.parse(global.localStorage.getItem(SEEN_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
  function seenOf(id) { return +seenAll()[id] || 0; }
  function seenSet(id, n) {
    var all = seenAll(); if ((+all[id] || 0) >= n) return; all[id] = n;
    var ks = Object.keys(all); if (ks.length > 60) ks.slice(0, ks.length - 60).forEach(function (k) { delete all[k]; });
    try { global.localStorage.setItem(SEEN_KEY, JSON.stringify(all)); } catch (e) { }
  }
  function code(e) { return (/ab_[a-z_]+/.exec(String((e && e.message) || '')) || [])[0]; }
  function defaultRpc(n, a) {
    var s = null; try { s = global.WBW_SB; if (!(s && s.rpc && s.session && s.session())) s = null; } catch (e) { s = null; }
    if (!s) return Promise.reject(new Error('signed out'));
    try { return Promise.resolve(s.rpc(n, a || {})); } catch (e) { return Promise.reject(e); }
  }

  function create(o) {
    o = o || {};
    var rpc = o.rpc || defaultRpc;
    var game = null, open = false, msgs = [], last = 0, ok = true, loaded = false, err = '', sending = false, loading = false, dead = false, tick = 0;

    var button = el('button', o.btnClass || 'wac-btn', STR.chat); button.type = 'button'; button.hidden = true;
    button.setAttribute('data-wac', 'chat'); button.addEventListener('click', function () { show(); });

    var panel = el('div', 'wac-panel'); panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('data-wac', 'panel');
    var style = el('style'); style.textContent = CSS; panel.appendChild(style);
    var head = el('div', 'wac-head'), title = el('div', 'wac-t'); head.appendChild(title);
    var xb = el('button', 'wac-x', STR.close); xb.type = 'button'; xb.addEventListener('click', function () { hide(); }); head.appendChild(xb);
    panel.appendChild(head);
    var list = el('div', 'wac-list'); list.setAttribute('aria-live', 'polite'); panel.appendChild(list);
    var chips = el('div', 'wac-chips');
    STR.quick.forEach(function (q) { var b = el('button', 'wac-chip', q); b.type = 'button'; b.addEventListener('click', function () { send(q); }); chips.appendChild(b); });
    panel.appendChild(chips);
    var form = el('form', 'wac-form'), inp = el('input'), sb = el('button', 'wac-send', STR.send);
    inp.type = 'text'; inp.maxLength = MAX; inp.placeholder = STR.ph; inp.autocomplete = 'off';
    inp.setAttribute('enterkeyhint', 'send'); inp.setAttribute('aria-label', STR.ph);
    sb.type = 'submit'; form.appendChild(inp); form.appendChild(sb);
    form.addEventListener('submit', function (e) { e.preventDefault(); send(inp.value); });
    panel.appendChild(form);
    var note = el('p', 'wac-note'); note.setAttribute('role', 'status'); panel.appendChild(note);
    /* keys typed into the chat stay in the chat (the boards treat Enter / Escape as game keys) */
    panel.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); hide(); } });
    if (o.host) o.host.appendChild(panel);
    /* the button carries the badge's style too, since it can sit outside the panel */
    var bstyle = el('style'); bstyle.textContent = '.wac-badge{display:inline-block;min-width:18px;height:18px;line-height:18px;margin-left:5px;padding:0 5px;border-radius:9px;background:#b8432f;color:#fff;font-size:11px;font-weight:700;letter-spacing:0;text-align:center;vertical-align:1px;text-decoration:none}';

    function unread() { if (!game) return 0; var s = seenOf(game), n = 0; msgs.forEach(function (m) { if (!m.mine && m.id > s) n++; }); return n; }
    function paintBtn() {
      button.hidden = !game; if (!game) return;
      button.textContent = STR.chat;
      var u = unread(); if (u) { button.appendChild(bstyle); button.appendChild(el('span', 'wac-badge', u > 9 ? '9+' : String(u))); }
      button.setAttribute('aria-label', STR.chat + (u ? ' (' + u + ')' : ''));
    }
    function paint() {
      if (!open) return;
      var who = ''; try { who = o.title ? String(o.title() || '') : ''; } catch (e) { }
      title.textContent = STR.chat + (who ? ' · ' + who : '');
      list.textContent = '';
      if (!msgs.length) list.appendChild(el('p', 'wac-note', loaded ? (ok ? STR.none : STR.shut) : STR.wait));
      msgs.forEach(function (m) { list.appendChild(el('div', 'wac-b ' + (m.mine ? 'me' : 'them'), m.body)); });
      list.scrollTop = list.scrollHeight;
      var can = ok && !sending;
      inp.disabled = !ok; sb.disabled = !can;
      Array.prototype.forEach.call(chips.children, function (b) { b.disabled = !can; });
      note.textContent = err || (!ok && msgs.length ? STR.shut : '');
      note.classList.toggle('bad', !!err);
    }
    function load() {
      if (!game || loading || dead) return Promise.resolve();
      var id = game; loading = true;
      return rpc('arcade_chat_list', { p_game: id, p_after: last }).then(function (r) {
        loading = false; if (game !== id || dead) return;
        r = r && typeof r === 'object' ? r : {};
        (Array.isArray(r.messages) ? r.messages : []).forEach(function (x) {
          var mid = x ? Number(x.id) : 0;
          if (mid > last) { msgs.push({ id: mid, mine: !!x.mine, body: String(x.body == null ? '' : x.body).slice(0, MAX) }); last = mid; }
        });
        if (msgs.length > 200) msgs = msgs.slice(-200);
        ok = r.open !== false; loaded = true;
        if (open && last) seenSet(id, last);
        paint(); paintBtn();
      }, function (e) {
        loading = false; if (game !== id) return;
        var k = code(e); if (k === 'ab_chat_closed' || k === 'ab_not_found') { ok = false; loaded = true; }
        paint();
      });
    }
    function send(text) {
      text = String(text || '').replace(/\s+/g, ' ').trim();
      if (!text || sending || !game || !ok) return;
      if (text.length > MAX) { err = STR.errs.ab_chat_long; paint(); return; }
      var id = game; sending = true; err = ''; paint();
      rpc('arcade_chat_send', { p_game: id, p_body: text }).then(function () {
        sending = false; if (game !== id) return;
        if (inp.value.replace(/\s+/g, ' ').trim() === text) inp.value = '';
        return load();
      }, function (e) {
        sending = false; if (game !== id) return;
        var k = code(e); if (k === 'ab_chat_closed' || k === 'ab_not_found') ok = false;
        err = (k && STR.errs[k]) || STR.netErr; paint();
      });
    }
    function show() { if (!game || dead) return; open = true; err = ''; panel.hidden = false; if (last) seenSet(game, last); paint(); paintBtn(); load(); }
    function hide() { open = false; panel.hidden = true; try { if (document.activeElement === inp) inp.blur(); } catch (e) { } paintBtn(); }
    function setGame(id) {
      id = typeof id === 'string' && id ? id : null;
      if (id === game) { paintBtn(); return; }
      hide(); game = id; msgs = []; last = 0; ok = true; loaded = false; err = ''; sending = false; inp.value = '';
      paintBtn(); if (game) load();
    }
    /* look for new lines only while the game is on screen: every 4 s open, every 12 s closed, never once the chat has closed */
    var timer = setInterval(function () {
      if (dead) return;
      if (!game || !panel.isConnected) return;
      if (!open && button.offsetParent === null) return;
      try { if (document.hidden) return; } catch (e) { }
      if (!open && (++tick % 3 || (loaded && !ok))) return;
      load();
    }, 4000);
    function destroy() { dead = true; clearInterval(timer); if (panel.parentNode) panel.parentNode.removeChild(panel); if (button.parentNode) button.parentNode.removeChild(button); }

    return { button: button, panel: panel, setGame: setGame, show: show, hide: hide, destroy: destroy,
      isOpen: function () { return open; }, game: function () { return game; }, unread: unread };
  }

  global.WBW_ARCADE_CHAT = { create: create, STR: STR };
})(typeof window !== 'undefined' ? window : this);
