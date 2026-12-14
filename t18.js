/* TEST-ONLY i18n self test: ?t18=1 (with ls=wbw_lang_v1:es). Never ship. */
(function(){
  if(!/[?&]t18=1/.test(location.search))return;
  function build(sel){
    // returns {root, leaf}
    var toks=sel.trim().split(/\s*([>+ ])\s*/), root=null, cur=null, prevSib=null, leaf=null;
    function mkSimple(s){
      var m=s.match(/^[a-z0-9]+/i), tag=m?m[0]:'div', el;
      if(tag==='td'){var t=document.createElement('table'),tb=document.createElement('tbody'),tr=document.createElement('tr');t.appendChild(tb);tb.appendChild(tr);el=document.createElement('td');tr.appendChild(el);el._wrap=t;}
      else el=document.createElement(tag);
      (s.match(/#[\w-]+/g)||[]).forEach(function(x){el.id=x.slice(1)+'';});
      (s.match(/\.[\w-]+/g)||[]).forEach(function(x){el.classList.add(x.slice(1));});
      (s.match(/\[[^\]]+\]/g)||[]).forEach(function(x){var kv=x.slice(1,-1).split('=');el.setAttribute(kv[0],kv[1]||'');});
      return el;
    }
    var comb=null;
    for(var i=0;i<toks.length;i++){
      var t=toks[i]; if(t==='>'||t===' '||t==='+'){comb=t;continue;} if(!t)continue;
      var el=mkSimple(t);
      if(!root){root=document.createElement('div');root.appendChild(el._wrap||el);}
      else if(comb==='+'){leaf.parentNode.appendChild(el._wrap||el);}
      else {leaf.appendChild(el._wrap||el);}
      leaf=el;
    }
    return {root:root,leaf:leaf};
  }
  function run(){
    var A=window.WBW_I18N_API, out=[], ok=0, bad=0;
    if(!A||A.lang()!=='es'){out.push('API missing or not es: '+(A&&A.lang()));return show(out);}
    var box=document.createElement('div');box.id='t18box';box.style.cssText='position:absolute;left:-9999px;top:0';document.body.appendChild(box);
    var sels=A.skip.split(',').filter(function(s){return !/^(svg|canvas|script|style|textarea|code|pre|\[contenteditable\]|\[data-noi18n\]|bdi)$/.test(s)});
    var cases=[];
    sels.forEach(function(s){var b=build(s);b.leaf.appendChild(document.createTextNode('Attack'));b.leaf.setAttribute('title','Attack');box.appendChild(b.root);cases.push([s,b.leaf]);});
    var ctl=document.createElement('div');ctl.textContent='Attack';ctl.setAttribute('title','Attack');box.appendChild(ctl);
    var bd=document.createElement('bdi');bd.textContent='Attack';box.appendChild(bd);cases.push(['bdi',bd]);
    var sl=document.createElement('select');sl.innerHTML='<option>SQUIRE</option><option>KNIGHT</option>';box.appendChild(sl);
    var nd=document.createElement('span');nd.setAttribute('data-noi18n','');nd.textContent='Attack';box.appendChild(nd);cases.push(['[data-noi18n]',nd]);
    setTimeout(function(){
      cases.forEach(function(c){
        var matches=c[1].matches(c[0]), d=c[1].firstChild&&c[1].firstChild.data, ti=c[1].getAttribute('title');
        if(matches&&d==='Attack'&&ti==='Attack')ok++; else {bad++;out.push('FAIL '+c[0]+' matches='+matches+' text='+d+' title='+ti);}
      });
      out.push('player-text selectors: '+ok+' kept, '+bad+' changed');
      var cd=ctl.firstChild.data;
      out.push('bot level select: shows '+sl.options[0].text+', value '+sl.value+(sl.value==='SQUIRE'?' (ok)':' (WRONG)'));
      out.push('control UI word: '+(cd!=='Attack'?'translated to '+cd:'NOT translated')+(ctl.getAttribute('title')!=='Attack'?', title too':''));
      out.push('getter textContent reads back: '+ctl.textContent+' | innerHTML: '+ctl.innerHTML.slice(0,40)+' | box contains English? '+(box.textContent.indexOf('Atacar')<0));
      // board
      var board=document.getElementById('board'), r0=A.stats.recs;
      if(board){for(var i=0;i<500;i++){var c=document.createElementNS('http://www.w3.org/2000/svg','circle');board.appendChild(c);board.removeChild(c);var t=document.createElementNS('http://www.w3.org/2000/svg','text');t.textContent='Attack';board.appendChild(t);t.textContent='Fortify';board.removeChild(t);}}
      setTimeout(function(){
        var r1=A.stats.recs;
        var d2=document.createElement('div');box.appendChild(d2);for(var i=0;i<20;i++)d2.textContent='Attack '+i;
        setTimeout(function(){
          out.push('board: 2000 changes -> '+(r1-r0)+' records seen; page div: 20 changes -> '+(A.stats.recs-r1)+' records seen');
          // existing page
          var gt=document.getElementById('game-title'); out.push('#game-title native: '+(gt&&gt.firstChild?gt.firstChild.data:'(empty)'));
          show(out);
        },200);
      },200);
    },400);
  }
  function show(lines){var p=document.createElement('pre');p.id='t18out';p.style.cssText='position:fixed;left:0;right:0;top:0;max-height:70vh;overflow:auto;z-index:2147483003;font:11px monospace;background:rgba(0,0,0,.9);color:#9f9;margin:0;padding:6px;white-space:pre-wrap';p.setAttribute('data-noi18n','');p.textContent=lines.join('\n');document.body.appendChild(p);}
  window.addEventListener('load',function(){setTimeout(run,3500);});
})();
