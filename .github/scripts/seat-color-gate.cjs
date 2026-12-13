// seat-color-gate (FIX_SEATCOLOR1, Tom Dec 13: "This cannot happen again"): a player who joined after the war was dealt
// must load with their seat colour, never the #888888 grey placeholder. Written by the Invention lead; exit 1 on failure.
// Usage: node tools/seat-color-gate.cjs path/to/index.html
const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||'index.html','utf8');
const a=html.indexOf('/*! FIX_SEATCOLOR1:'),b=a<0?-1:html.indexOf('if(nameMap){',a);
if(a<0||b<0){console.error('FAIL: FIX_SEATCOLOR1 block missing from applyView');process.exit(1)}
const body=html.slice(html.indexOf('*/',a)+2,b);
const run=new Function('S','seats',body);
let fails=0;const eq=(a,b,msg)=>{if(a!==b){fails++;console.error('FAIL',msg,a,'!==',b)}};
// Tom's demo war ffbb7620: dealt while seats were open
const S={players:[{id:'p1',color:'#B8F8C0'},{id:'p2',color:'#888888'},{id:'p3',color:'#888888'},{id:'p4',color:'#888888'},{id:'p5',color:'#123456'},{id:'p6',color:'#888888'}]};
const seats=[{engine_player_id:'p1',color:'#00FF00'},{engine_player_id:'p2',color:'#F22626'},{engine_player_id:'p3',color:'#4FE33A'},{engine_player_id:'p4',color:'#000000'},{engine_player_id:'p5',color:'#ABCDEF'},{engine_player_id:'p6',color:null}];
run(S,seats);
eq(S.players[0].color,'#B8F8C0','dealt colour kept');
eq(S.players[1].color,'#F22626','late joiner p2');
eq(S.players[2].color,'#4FE33A','late bot p3');
eq(S.players[3].color,'#000000','late joiner p4 (black)');
eq(S.players[4].color,'#123456','real dealt colour never overwritten');
eq(S.players[5].color,'#888888','open seat stays placeholder');
// no grey survives when every seat has a colour
const S2={players:[{id:'p1',color:'#888888'},{id:'p2'}]};run(S2,[{engine_player_id:'p1',color:'#FC3470'},{engine_player_id:'p2',color:'#4FE33A'}]);
eq(S2.players.some(p=>p.color==='#888888'||!p.color),false,'no grey or missing colour left');
if(fails){process.exit(1)}console.log('t_seatcolor1 ok 7/0');
