/* TEST-ONLY repro harness. Never ships. */
(function(){
  var q=new URLSearchParams(location.search); if(q.get('t')!=='1')return;
  var sleep=function(t){return new Promise(function(r){setTimeout(r,t)})};
  function $(s){return document.querySelector(s)}
  var LG=[];function log(m){LG.push(m);var d=document.getElementById('csdbg');if(!d){d=document.createElement('div');d.id='csdbg';d.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:99999;background:rgba(0,0,0,.85);color:#7f7;font:11px monospace;padding:4px;max-height:45%;overflow:auto;pointer-events:none;white-space:pre-wrap';document.body.appendChild(d)}d.textContent=LG.slice(-18).join('\n')}
  window.addEventListener('error',function(e){log('ERR '+e.message+' '+(e.filename||'').split('/').pop()+':'+e.lineno)});
  window.addEventListener('unhandledrejection',function(e){log('REJ '+(e.reason&&e.reason.message||e.reason))});
  function hide(){document.querySelectorAll('.overlay,#auth-gate,#turn-card').forEach(function(e){e.classList.add('hidden')})}
  window.addEventListener('load',function(){(async function(){
    await sleep(2500); hide();
    var H=window.WBW_HORDE, P=window.WBW_HORDE_COOP;
    log('H '+!!H+' coop '+!!(H&&H.coop)+' P '+!!P+' maps.crusade '+!!(window.__LOB_MAPS&&__LOB_MAPS.crusade)+' artfile '+!!(window.__WBW_ART&&__WBW_ART.files&&__WBW_ART.files.crusade)+' home-horde '+!!$('#home-horde'));
    var st=q.get('s')||'start';
    H.open(); await sleep(1500);
    log('start visible '+!!$('#horde-root .hz-start:not(.hz-hidden)')+' coopbtn '+!!$('#horde-root .hz-coopbtn')+' board '+(($('#horde-root .hz-bd[aria-pressed="true"]')||{}).textContent));
    if(st==='start'){document.title='READY';return}
    $('#horde-root .hz-coopbtn').click(); await sleep(1200);
    log('lobby '+!!$('#horde-root .hz-coopl:not(.hz-hidden)'));
    if(st==='lobby'){document.title='READY';return}
    if(st==='back'){$('#horde-root .hz-cbk').click();await sleep(2500);log('after back: start '+!!$('#horde-root .hz-start:not(.hz-hidden)')+' map '+(WBW_HORDE.sim()&&WBW_HORDE.sim().G.n)+' terr');document.title='READY';return}
    if(st==='guest'){var c=await (async function(){for(var i=0;i<200;i++){var v=localStorage.getItem('cc_code');if(v)return v;await sleep(200)}})();$('#horde-root .hz-ccode').value=c;$('#horde-root .hz-cjn').click();for(var j=0;j<300&&!P._C.inGame;j++)await sleep(200);await sleep(5000);log('guest inGame '+P._C.inGame+' terr '+(WBW_HORDE.sim()&&WBW_HORDE.sim().G.n)+' wave '+WBW_HORDE.sim().state().wave);document.title='READY';return}
    localStorage.removeItem('cc_code');
    $('#horde-root .hz-cmk').click(); await sleep(6000);
    if(st==='hostgo'){localStorage.setItem('cc_code',(($('#horde-root .hz-ccodeb')||{}).textContent||'').trim());var go;for(var k=0;k<300&&!(go=$('#horde-root .hz-cgo'));k++)await sleep(200);await sleep(1000);go.click();for(var j2=0;j2<300&&!P._C.inGame;j2++)await sleep(200);await sleep(5000);log('host inGame '+P._C.inGame+' terr '+(WBW_HORDE.sim()&&WBW_HORDE.sim().G.n)+' hash '+WBW_HORDE.sim().hash());document.title='READY';return}
    log('status '+(($('#horde-root .hz-cst')||{}).textContent)+' code '+(($('#horde-root .hz-ccodeb')||{}).textContent)+' state '+(P._C.state)+' role '+P._C.role);
    document.title='READY';
  })().catch(function(e){log('HARN '+e.message);document.title='ERR'})});
})();
