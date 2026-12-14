(function(){var p=new URLSearchParams(location.search),d='abshots=1&abgo=connect4';
var a=p.get('a')||d,b=p.get('b')||a,za=parseFloat(p.get('za')||'0'),zo=p.get('zo')||'50% 40%';
var A=document.getElementById('a');A.src='index.html?'+a;document.getElementById('b').src='index.html?'+b;
if(za){var box=A.parentNode.querySelector('.clip');box.style.cssText='width:390px;height:664px;overflow:hidden;position:relative';A.height=664;A.style.transform='scale('+za+')';A.style.transformOrigin=zo;}
document.getElementById('ca').textContent=(p.get('la')||'390 x 664')+'  '+a;document.getElementById('cb').textContent=(p.get('lb')||'360 x 640')+'  '+b;})();
