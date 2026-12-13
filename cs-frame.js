(function(){var q=new URLSearchParams(location.search),k=q.get('k')||'after',a=q.get('a')||'start',b=q.get('b')||a,t=Date.now(),x=q.get('x')||'';
var p='cs-'+k+'.html?shot=1&t='+t+'&'+x+'&s=';
document.getElementById('f390').src=p+a+'&n=Tom';document.getElementById('f360').src=p+b+'&n=Sam';
document.getElementById('l1').textContent='390 wide · '+k+' · '+a;document.getElementById('l2').textContent='360 wide · '+k+' · '+b;})();
