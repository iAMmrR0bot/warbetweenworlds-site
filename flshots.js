/* TEST-ONLY screenshot harness for FIRSTLOAD1. Never ships.
   ?shot=home : first screen as a new visitor sees it (intro skipped).
   ?shot=pick : local quick war, general picker (portraits). */
(function(){
  var q=location.search,M=(/[?&]shot=(\w+)/.exec(q)||[])[1];if(!M)return;
  try{localStorage.setItem('wbw_intro_seen_v1','1')}catch(e){}
  var of=window.fetch.bind(window);
  window.fetch=function(u,o){var s=String(u&&u.url||u);if(/supabase\.co|posthog|sentry\.io/.test(s))return Promise.resolve(new Response('[]',{status:200,headers:{'Content-Type':'application/json'}}));return of(u,o)};
  var sleep=function(t){return new Promise(function(r){setTimeout(r,t)})};
  var t0=performance.now();
  window.addEventListener('load',function(){(async function(){
    try{
      var loadMs=Math.round(performance.now()-t0);
      await sleep(2000);
      if(M==='pick'){
        document.querySelectorAll('.overlay,#auth-gate').forEach(function(e){e.classList.add('hidden')});
        setMode('quick'); renderSelect(); await sleep(1500);
      }
      var imgs=[].slice.call(document.images).filter(function(i){return i.offsetParent&&i.complete&&i.naturalWidth});
      document.title='READY '+M+' load '+loadMs+'ms imgs '+imgs.length;
    }catch(e){document.title='ERR '+e.message}
  })()});
})();
