/* I18N1 — WAR BETWEEN WORLDS language picker. English is the default and the source text.
   A player's pick lives on this device only (localStorage wbw_lang_v1). The browser's own language is never used.
   With English picked this file does nothing but wire the Settings picker: no observer, no extra work.
   With another language it loads that language's word list and swaps exact English UI strings in the page
   (text, placeholder, title, aria-label, alt, and alert/confirm/prompt). Names of generals, maps, skins and
   territories are not in the word lists, so they stay as they are. Player-written text (chat, DMs, posts) is skipped. */
(function () {
  'use strict';
  var KEY = 'wbw_lang_v1';
  var LANGS = { en: 'English', es: 'Español', pt: 'Português', fr: 'Français', de: 'Deutsch' };
  var FILES = { es:'i18n-es.a3946b8c.js',pt:'i18n-pt.9477a0dc.js',fr:'i18n-fr.d0f7e609.js',de:'i18n-de.e0d026f6.js' };
  // Player-written text is never translated: chat, DMs, posts, war / clan / tournament / league / trophy / map names, player names.
  var SKIP = 'svg,canvas,script,style,textarea,code,pre,[contenteditable],[data-noi18n],bdi,' +
    '.chat-msg,.fm-post,.fm-posts,.fm-rt>b,.fm-th,#on-chat-list,.wac-b,.sbx-text,.sbx-note,.rx100-who,' +
    '.dm100-b,.dm100-from,.dm100-nm>b,.dm100-pv,.dm100-mn,.dm100-picks span,#dm100 [role=log],' +
    '#game-title,#pv100-war,.hr-name,.hr-map,.uc1-mname,.hf-pk-name,.db-war>span,#on-back+.online-h,.online-row .grow>b,' +
    '.prow .grow>b,.pt-name,#banner-name,.elim-name,.pass-name,.bc-name,.ann-name,.rc96-nm,.dg1-nm,.bt100-who,.bt100-tn,' +
    '.cname-l,.fs100-who>b,.fs100-chip>span,td.lb1-nm,.si1-nm,.uc1-tname,.clan1-nm,.cont-holder,.pk96-name,.name-plate,' +
    '.t100-who>b,.t100-hm>b,.t100-hm>h3,.t100-champ>b,#t100-lgpick,#t100-lgsel,#tourney-detail>h3,' +
    '.trophy-item .tn,.tc1-nm,#tc1-lb h3,.pmx-item>h3,.hf-su-go>span,' +
    '.wbab-who>b,.wbab-name,.wbdu-who>b,.wbdu-name,.wgw-who>b,.wbwa-name';
  // Elements whose own text is a name, but whose child elements are UI (continent rows).
  var SKIPTEXT = '.cont-name';
  // Words inside a pattern that may be translated (game phases); any other filled-in value (names) stays as written.
  var TERMS = /^(draft|deploy|reinforce|attack|fortify|trade|place|setup|claim)$/i;
  // The live board is never watched: it changes every frame and holds no UI words.
  var HOT = '#board';
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  var lang = 'en';
  try { var v = localStorage.getItem(KEY); if (v && LANGS[v]) lang = v; } catch (e) {}
  var dict = null, pats = null, generic = null, cache = null;
  var orig = new WeakMap(), wrote = new WeakMap(), origA = new WeakMap(), wroteA = new WeakMap();
  var mo = null, pathSet = null, hotEl = null, nWrote = 0, stats = { recs: 0 };

  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function compile(d) {
    dict = Object.create(null); pats = Object.create(null); generic = []; cache = new Map();
    Object.keys(d).forEach(function (k) {
      if (k.indexOf('{') < 0 || !/\{\d+\}/.test(k)) { dict[k] = d[k]; return; }
      var parts = k.split(/(\{\d+\})/), src = '^', order = [];
      parts.forEach(function (p, i) {
        var m = /^\{(\d+)\}$/.exec(p);
        if (m) { order.push(+m[1]); src += (i === parts.length - 2 && parts[parts.length - 1] === '') ? '([\\s\\S]+)' : '([\\s\\S]+?)'; }
        else src += esc(p);
      });
      var lit = k.replace(/\{\d+\}/g, '').length;
      var pat = { re: new RegExp(src + '$'), order: order, out: d[k], lit: lit };
      if (/^\{\d+\}/.test(k)) generic.push(pat);
      else { var b = k.slice(0, 2); (pats[b] = pats[b] || []).push(pat); }
    });
    var by = function (a, b) { return b.lit - a.lit; };
    Object.keys(pats).forEach(function (b) { pats[b].sort(by); }); generic.sort(by);
  }
  function viaPat(list, core) {
    for (var i = 0; i < list.length; i++) {
      var m = list[i].re.exec(core); if (!m) continue;
      var p = list[i], vals = {};
      p.order.forEach(function (n, j) { var g = m[j + 1]; vals[n] = (j > 0 && TERMS.test(g) && dict[g] !== undefined) ? dict[g] : g; });
      return p.out.replace(/\{(\d+)\}/g, function (x, n) { return vals[n] !== undefined ? vals[n] : x; });
    }
    return null;
  }
  function tr(s) {
    if (!dict || !s || !/[A-Za-z]/.test(s)) return null;
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), core = m[2];
    if (!core) return null;
    var hit = cache.get(core);
    if (hit === undefined) {
      hit = dict[core];
      if (hit === undefined) {
        var norm = core.replace(/\s+/g, ' ');
        hit = dict[norm];
        if (hit === undefined) hit = viaPat(pats[norm.slice(0, 2)] || [], norm);
        if (hit == null) hit = viaPat(generic, norm);
      }
      if (hit == null) hit = null;
      if (cache.size > 20000) cache.clear();
      cache.set(core, hit);
    }
    return hit == null ? null : m[1] + hit + m[3];
  }
  function skipped(el) { try { return !!(el && el.closest && el.closest(SKIP)); } catch (e) { return false; } }
  function skipText(t) { var p = t.parentElement; if (!p) return true; try { return p.matches(SKIPTEXT) || skipped(p); } catch (e) { return false; } }
  function doText(t) {
    var d = t.data;
    if (wrote.get(t) === d) return;          // our own write
    orig.set(t, d);                           // new English from the game
    var o = tr(d);
    if (o != null && o !== d) {
      var pe = t.parentNode;                  // a value-less <option> takes its value from its text: pin the English first
      if (pe && pe.nodeName === 'OPTION' && !pe.hasAttribute('value')) pe.setAttribute('value', pe.textContent);
      wrote.set(t, o); nWrote++; t.data = o;
    } else wrote.delete(t);
  }
  function doAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i], v = el.getAttribute(a); if (v == null) continue;
      var w = wroteA.get(el); if (w && w[a] === v) continue;
      var oa = origA.get(el) || {}; oa[a] = v; origA.set(el, oa);
      var o = tr(v);
      if (o != null && o !== v) { w = w || {}; w[a] = o; wroteA.set(el, w); nWrote++; el.setAttribute(a, o); }
    }
  }
  function walkIn(root) {
    if (root.nodeType === 3) { if (!skipText(root)) doText(root); return; }
    if (root.nodeType !== 1 || skipped(root)) return;
    doAttrs(root);
    var tw = document.createTreeWalker(root, 5, { acceptNode: function (n) {
      if (n.nodeType === 1) { if (n.matches(SKIP)) return 2; doAttrs(n); return 3; }
      return n.parentElement && n.parentElement.matches(SKIPTEXT) ? 3 : 1; } });
    var n, list = [];
    while ((n = tw.nextNode())) list.push(n);
    for (var i = 0; i < list.length; i++) doText(list[i]);
  }
  var FULL = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS };
  var SHALLOW = { childList: true, attributes: true, attributeFilter: ATTRS };
  // Watch the whole page except the board: the nodes on the way down to the board are watched one level deep,
  // everything beside them in full.
  function observeAll() {
    if (!mo || !document.body) return;
    var pend = mo.takeRecords(); mo.disconnect(); pathSet = new Set();
    hotEl = document.querySelector(HOT);
    if (!hotEl || !document.body.contains(hotEl)) { hotEl = null; mo.observe(document.body, FULL); }
    else (function go(n) {
      if (n === hotEl) return;
      if (!n.contains(hotEl)) { mo.observe(n, FULL); return; }
      pathSet.add(n); mo.observe(n, SHALLOW);
      for (var c = n.firstElementChild; c; c = c.nextElementSibling) go(c);
    })(document.body);
    if (pend.length) onMut(pend);
  }
  function onMut(recs) {
    var redo = false; stats.recs += recs.length;
    for (var i = 0; i < recs.length; i++) {
      var r = recs[i];
      if (r.type === 'childList') {
        var onPath = pathSet && pathSet.has(r.target);
        for (var j = 0; j < r.addedNodes.length; j++) {
          var a = r.addedNodes[j];
          if (onPath && a.nodeType === 1) { if (hotEl && (a === hotEl || a.contains(hotEl) || a.matches(HOT) || a.querySelector(HOT))) { redo = true; continue; } mo.observe(a, FULL); }
          walkIn(a);
        }
        if (onPath && hotEl) for (var k = 0; k < r.removedNodes.length; k++) { var x = r.removedNodes[k]; if (x === hotEl || (x.nodeType === 1 && x.contains(hotEl))) redo = true; }
      }
      else if (r.type === 'characterData') { if (!skipText(r.target)) doText(r.target); }
      else if (r.type === 'attributes') { if (!skipped(r.target)) doAttrs(r.target); }
    }
    if (redo) observeAll();
  }
  function restoreAll() {
    var body = document.body; if (!body) return;
    var tw = document.createTreeWalker(body, 5), n;
    while ((n = tw.nextNode())) {
      if (n.nodeType === 3) { var o = orig.get(n); if (o !== undefined && wrote.get(n) === n.data) n.data = o; wrote.delete(n); }
      else { var oa = origA.get(n), w = wroteA.get(n); if (oa && w) Object.keys(w).forEach(function (a) { if (n.getAttribute(a) === w[a]) n.setAttribute(a, oa[a]); }); wroteA.delete(n); }
    }
  }
  function start() {
    if (!document.body) { document.addEventListener('DOMContentLoaded', start, { once: true }); return; }
    walkIn(document.body);
    if (!mo) { mo = new MutationObserver(onMut); }
    observeAll();
  }
  function stop() { if (mo) { mo.takeRecords(); mo.disconnect(); } pathSet = null; restoreAll(); dict = null; nWrote = 0; }
  function load(l, done) {
    if (l === 'en') { done(true); return; }
    if (window.__WBW_I18N && window.__WBW_I18N[l]) { done(true); return; }
    var s = document.createElement('script');
    s.src = FILES[l]; s.async = true;
    s.onload = function () { done(!!(window.__WBW_I18N && window.__WBW_I18N[l])); };
    s.onerror = function () { done(false); };
    (document.head || document.documentElement).appendChild(s);
  }
  function apply(l, cb) {
    load(l, function (ok) {
      if (!ok) { if (cb) cb(false); return; }
      stop(); lang = l;
      try { document.documentElement.lang = l; } catch (e) {}
      if (l !== 'en') { compile(window.__WBW_I18N[l]); start(); }
      syncPicker();
      if (cb) cb(true);
    });
  }
  // dialogs
  ['alert', 'confirm', 'prompt'].forEach(function (f) {
    var orig0 = window[f]; if (typeof orig0 !== 'function') return;
    window[f] = function (msg) {
      var a = Array.prototype.slice.call(arguments);
      if (dict && typeof msg === 'string') { var o = tr(msg); if (o != null) a[0] = o; }
      return orig0.apply(window, a);
    };
  });
  // The game's own code reads labels back (textContent / innerHTML) and compares them with English.
  // While a language is on, those reads return the English the game wrote, so nothing in the game changes.
  function enOf(n) { var o = orig.get(n); return (o !== undefined && wrote.get(n) === n.data) ? o : n.data; }
  function enText(el) { var out = '', tw = document.createTreeWalker(el, 4), n; while ((n = tw.nextNode())) out += enOf(n); return out; }
  function isSvg(el) { return el.namespaceURI === 'http://www.w3.org/2000/svg'; }
  var TC = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
  var IH = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  try {
    if (TC && TC.get) Object.defineProperty(Node.prototype, 'textContent', { configurable: true, enumerable: TC.enumerable, set: TC.set, get: function () {
      var s = TC.get.call(this);
      if (!dict || !nWrote || !s) return s;
      var t = this.nodeType;
      if (t === 3) return enOf(this);
      if ((t !== 1 && t !== 11) || (t === 1 && isSvg(this))) return s;
      return enText(this);
    } });
    if (IH && IH.get) Object.defineProperty(Element.prototype, 'innerHTML', { configurable: true, enumerable: IH.enumerable, set: IH.set, get: function () {
      var s = IH.get.call(this);
      if (!dict || !nWrote || !s || isSvg(this)) return s;
      var tw = document.createTreeWalker(this, 5), n, hit = false;
      while ((n = tw.nextNode())) { if (n.nodeType === 3 ? (wrote.get(n) === n.data && orig.has(n)) : wroteA.has(n)) { hit = true; break; } }
      if (!hit) return s;
      var c = this.cloneNode(true), a = document.createTreeWalker(this, 5), b = document.createTreeWalker(c, 5), x, y;
      while ((x = a.nextNode()) && (y = b.nextNode())) {
        if (x.nodeType === 3) { if (wrote.get(x) === x.data && orig.has(x)) y.data = orig.get(x); }
        else { var oa = origA.get(x), w = wroteA.get(x); if (oa && w) Object.keys(w).forEach(function (k) { if (x.getAttribute(k) === w[k]) y.setAttribute(k, oa[k]); }); }
      }
      return IH.get.call(c);
    } });
  } catch (e) {}
  window.wbwEn = function (el) { if (!el) return ''; if (!dict) return el.textContent; return el.nodeType === 3 ? enOf(el) : enText(el); };
  // Set an element's text, marking it as a name (never translated) or as UI text.
  window.wbwTx = function (el, v, isName) { if (!el) return; if (isName) el.setAttribute('data-noi18n', ''); else el.removeAttribute('data-noi18n'); el.textContent = v; };
  window.wbwT = function (s) { var o = tr(s); return o == null ? s : o; };
  window.WBW_I18N_API = { lang: function () { return lang; }, set: function (l, cb) { if (!LANGS[l]) return; try { localStorage.setItem(KEY, l); } catch (e) {} apply(l, cb); }, langs: LANGS, stats: stats, skip: SKIP };
  // Settings picker (#app-lang)
  function syncPicker() { var p = document.getElementById('app-lang'); if (p && p.value !== lang) p.value = lang; }
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t || t.id !== 'app-lang') return;
    var l = t.value, prev = lang; if (!LANGS[l]) return;
    t.disabled = true;
    window.WBW_I18N_API.set(l, function (ok) { t.disabled = false; if (!ok) { try { localStorage.setItem(KEY, prev); } catch (e) {} t.value = prev; } });
  });
  document.addEventListener('DOMContentLoaded', syncPicker, { once: true });
  if (lang !== 'en') apply(lang); else syncPicker();
})();
