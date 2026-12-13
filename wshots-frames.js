(function(){var p=new URLSearchParams(location.search),d='abshots=1&abgo=words';
var a=p.get('a')||d,b=p.get('b')||a;
document.getElementById('a').src='index.html?'+a;document.getElementById('b').src='index.html?'+b;
document.getElementById('ca').textContent='390 x 844  '+a;document.getElementById('cb').textContent='360 x 800  '+b;})();
