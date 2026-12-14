/* SHOTS ONLY. Never merge. ARCADEABC1 before/after: ?arcshot=before|after[&fav=id,id] */
(function () {
  'use strict';
  var P = new URLSearchParams(location.search), m = P.get('arcshot'); if (!m) return;
  if (m === 'before') window.WBW_ARCADE_ABC = { place: function () {}, favs: function () { return []; } };
  try { localStorage.setItem('wbw_arcade_v1', JSON.stringify({ fav: (P.get('fav') || '').split(',').filter(Boolean) })); } catch (e) {}
  function go() {
    try { document.querySelectorAll('dialog[open]').forEach(function (d) { d.close(); }); document.querySelectorAll('[inert]').forEach(function (d) { d.removeAttribute('inert'); }); } catch (e) {}
    var ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#0a0d1d;display:flex;flex-direction:column;padding:8px';
    var host = document.getElementById('arcade-mount'); host.style.cssText = 'flex:1;min-height:0;display:flex;flex-direction:column'; ov.appendChild(host); document.body.appendChild(ov);
    var tag = document.createElement('div'); tag.textContent = m === 'before' ? 'BEFORE (live)' : 'AFTER'; tag.style.cssText = 'position:fixed;right:10px;top:10px;z-index:2147483001;font:700 13px system-ui;color:' + (m === 'before' ? '#9aa' : '#f0c75e') + ';background:rgba(0,0,0,.7);padding:4px 7px;border-radius:5px'; document.body.appendChild(tag);
    var ens = window.WBW_ARCADE ? Promise.resolve() : (window.WBW_ARCADE_ENSURE ? window.WBW_ARCADE_ENSURE() : Promise.reject(new Error('no arcade')));
    ens.then(function () { window.WBW_ARCADE.mount(host, {}); setTimeout(function () { document.title = 'ARCSHOT DONE ' + m; }, 1500); }, function (e) { document.title = 'ARCSHOT ERR ' + e.message; });
  }
  setTimeout(go, 1800);
})();
