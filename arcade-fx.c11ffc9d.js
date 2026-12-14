/*
 * arcade-fx.js — WAR BETWEEN WORLDS · Arcade · EFFECTS switch (ARCADEFX1, Tom 2026-12-14 "All").
 * One row at the foot of the Arcade cabinet list. EFFECTS ON (default) keeps the gold flourishes in the board games
 * (Words bingo burst, the gold shimmer on a win). OFF turns them off. Moves, drops and flips stay; Reduce Motion
 * (the phone's own setting) turns all game motion off whatever this says.
 * Stored on this device: localStorage wbw_arcade_fx ('0' = off). The games read the same key; nothing else does.
 */
(function (global) {
  'use strict';
  if (global.WBW_ARCADE_FX) return;
  var KEY = 'wbw_arcade_fx', doc = global.document;
  function get() { try { return global.localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } }
  function set(on) { try { if (on) global.localStorage.removeItem(KEY); else global.localStorage.setItem(KEY, '0'); } catch (e) { } paint(); }
  var row = null, state = null;
  function paint() {
    if (!row) return;
    var on = get();
    state.textContent = on ? 'ON' : 'OFF';
    row.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function build() {
    row = doc.createElement('button'); row.type = 'button'; row.className = 'wbwa-cab'; row.setAttribute('data-fx', 'ARCADEFX1');
    var left = doc.createElement('span');
    var nm = doc.createElement('span'); nm.className = 'wbwa-cab-name'; nm.textContent = 'EFFECTS';
    var ds = doc.createElement('span'); ds.className = 'wbwa-cab-desc'; ds.textContent = 'Gold bursts and shimmer in the board games.';
    left.appendChild(nm); left.appendChild(ds); row.appendChild(left);
    state = doc.createElement('span'); state.className = 'wbwa-cab-best'; row.appendChild(state);
    row.addEventListener('click', function () { set(!get()); });
    paint();
  }
  // keep the row last in the cabinet list (other cabinets are added later by their own loaders)
  var listMO = null, seenList = null;
  function place() {
    var host = doc.getElementById('arcade-mount'); if (!host) return;
    var list = host.querySelector('.wbwa-cabinets'); if (!list) return;
    if (!row) build();
    if (list.lastElementChild !== row) list.appendChild(row);
    if (seenList !== list && typeof MutationObserver === 'function') {
      if (listMO) listMO.disconnect();
      seenList = list; listMO = new MutationObserver(function () { if (list.lastElementChild !== row) list.appendChild(row); });
      listMO.observe(list, { childList: true });
    }
  }
  global.WBW_ARCADE_FX = { on: get, set: set, place: place };
  function boot() {
    var host = doc.getElementById('arcade-mount');
    if (host && typeof MutationObserver === 'function') new MutationObserver(place).observe(host, { childList: true });
    place();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
