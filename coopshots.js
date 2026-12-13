/* TEST-ONLY screenshot harness for COOP1 (co-op Shadow Horde). Never ships. */
(function(){
  var q=new URLSearchParams(location.search); if(q.get('shot')!=='1')return;
  var S=q.get('s')||'start', N=q.get('n')||'Tom', T=q.get('t')||'0';
  var sleep=function(t){return new Promise(function(r){setTimeout(r,t)})};
  function $(s){return document.querySelector(s)}
  async function until(f,ms){var t0=Date.now();while(Date.now()-t0<(ms||20000)){var v=f();if(v)return v;await sleep(200)}throw new Error('timeout')}
  function hide(){document.querySelectorAll('.overlay,#auth-gate,#turn-card').forEach(function(e){e.classList.add('hidden')})}
  function setName(){try{PROFILE={displayName:N}}catch(e){try{window.PROFILE={displayName:N}}catch(_){}}}
  var LG=[];function log(m){LG.push(m);if(q.get('dbg')!=='1')return;var d=document.getElementById('csdbg');if(!d){d=document.createElement('div');d.id='csdbg';d.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:99999;background:rgba(0,0,0,.85);color:#7f7;font:11px monospace;padding:4px;max-height:40%;overflow:auto;pointer-events:none';document.body.appendChild(d)}d.textContent=LG.slice(-14).join('\n')}
  window.addEventListener('error',function(e){log('ERR '+e.message+' '+(e.filename||'').split('/').pop()+':'+e.lineno)});
  window.addEventListener('unhandledrejection',function(e){log('REJ '+(e.reason&&e.reason.message||e.reason))});
  setInterval(function(){try{var C=window.WBW_HORDE_COOP&&WBW_HORDE_COOP._C;var m=window.__LOB_MAPS&&__LOB_MAPS.crusade;log('t '+Math.round(performance.now()/1000)+' map '+(m?m.territories.length+' polys '+m.territories.every(function(t){return t.polys&&t.polys.length}):'none')+' art '+(window.__WBW_ART&&__WBW_ART.has('crusade'))+' st '+(C&&C.state)+' role '+(C&&C.role)+' peer '+(C&&C.peer?1:0)+' inGame '+(C&&C.inGame)+(C&&C.room?' open '+C.room.isOpen():''))}catch(e){log('x '+e.message)}},2000);
  window.addEventListener('load',function(){(async function(){
    try{
      await sleep(2500); hide(); setName(); setInterval(hide,300);
      var H=await until(function(){return window.WBW_HORDE});
      H.open(); await sleep(1200); hide(); var mm=$('#horde-root .hz-bd[data-b="mm"]'); if(mm&&mm.getAttribute('aria-pressed')!=='true')mm.click(); await sleep(600);
      if(S==='start'){document.title='READY start';return}
      if(S==='solo'){var b=$('#horde-root .hz-bd[data-b="c"]');if(b)b.click();await sleep(1500);$('#horde-root .hz-practice').click();await sleep(5000);document.title='READY solo';return}
      (await until(function(){return $('#horde-root .hz-coopbtn')})).click(); await sleep(800);
      if(S==='lobby'){document.title='READY lobby';return}
      if(S==='host'){
        $('#horde-root .hz-cmk').click();
        var code=await until(function(){var b=$('#horde-root .hz-ccodeb');return b&&b.textContent.trim()});
        localStorage.setItem('cs_code_'+T,code);
        document.title='CODE '+code;
        var go=await until(function(){return $('#horde-root .hz-cgo')},40000);
        document.title='JOINED';
        if(q.get('hold')==='1')return;
        await sleep(1500); go.click(); await sleep(6000); document.title='READY game';
      } else if(S==='guest'){
        var c=await until(function(){return localStorage.getItem('cs_code_'+T)},40000);
        var inp=$('#horde-root .hz-ccode'); inp.value=c; $('#horde-root .hz-cjn').click();
        await until(function(){return window.WBW_HORDE_COOP._C.inGame},60000);
        await sleep(6000); document.title='READY game';
        var drop=+(q.get('drop')||0);
        if(drop){await sleep(drop*1000); window.WBW_HORDE_COOP._C.room.close(); document.title='DROPPED';}
      }
    }catch(e){document.title='ERR '+e.message;log('HARN '+e.message)}
  })()});
})();
