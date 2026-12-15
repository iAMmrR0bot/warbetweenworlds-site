/* SHOTS ONLY. Never merge. NOGALAXY2 timing probe: ?perf=1. Times one tap on #btn-confirm (CONTINUE) or a .back-link
   to the next visible screen's first paint, plus long-task ms in the 3 s after the tap. Shows result in a corner tag. */
(function(){
  if(new URLSearchParams(location.search).get('perf')!=='1')return;
  var lt=[],t0=0,arm=false,out=[];
  try{new PerformanceObserver(function(l){l.getEntries().forEach(function(e){lt.push([e.startTime,e.duration])})}).observe({type:'longtask',buffered:false})}catch(e){}
  function vis(){return [].slice.call(document.querySelectorAll('section.screen')).filter(function(s){return !s.classList.contains('hidden')}).map(function(s){return s.id}).join(',')}
  function show(){var d=document.getElementById('ngperf');if(!d){d=document.createElement('pre');d.id='ngperf';d.style.cssText='position:fixed;left:4px;top:4px;z-index:2147483003;font:11px monospace;background:rgba(0,0,0,.85);color:#9f9;padding:4px;margin:0;pointer-events:none;white-space:pre-wrap;max-width:96vw';document.body.appendChild(d)}d.textContent=out.join('\n')}
  document.addEventListener('click',function(ev){
    var t=ev.target&&ev.target.closest&&ev.target.closest('#btn-confirm,#btn-world-enter,.back-link');if(!t||arm)return;
    var before=vis();t0=performance.now();arm=true;var lab=(t.id||t.getAttribute('data-nav')||'btn');
    var mo=new MutationObserver(function(){var v=vis();if(v!==before){mo.disconnect();var tc=performance.now();
      requestAnimationFrame(function(){setTimeout(function(){var tp=performance.now();
        setTimeout(function(){var sum=0,n=0;lt.forEach(function(x){if(x[0]>=t0-5&&x[0]<t0+3000){sum+=x[1];n++}});
          out.push(lab+': '+before+' -> '+v+' | switch '+(tc-t0).toFixed(1)+'ms, paint '+(tp-t0).toFixed(1)+'ms, longtasks '+n+' / '+sum.toFixed(0)+'ms (3s)');show();arm=false;},3000);
      },0)})}});
    mo.observe(document.body,{subtree:true,attributes:true,attributeFilter:['class']});
    setTimeout(function(){if(arm){mo.disconnect();out.push(lab+': no screen change in 5s');show();arm=false}},5000);
  },true);
})();
