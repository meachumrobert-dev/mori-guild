/* Longer seeded dungeons and the SRD monster list.
   Run: node tests_dungeons.js */
'use strict';
const assert=require('assert');
let n=0; function ok(cond, msg){ assert.ok(cond, msg); n++; }
const D=require('./js/dungeons.js');
global.window=global;
require('./js/srd.js');
const SRD=global.SRD;

const one=D.plan('mori|The Undercroft');
const two=D.plan('mori|The Undercroft');
ok(one.rooms.length===8&&one.Ht>=80, 'the crawl is about twice as long ('+one.rooms.length+' rooms, '+one.Ht+' tiles)');
ok(one.theme.id===two.theme.id&&one.rooms[3].name===two.rooms[3].name, 'the same seed repeats the theme and the rooms');
ok(D.walkable(one), 'every room and both campfires can be walked to');
ok(one.camps.length===2, 'rests stay on the same pacing, one in each half');
ok(one.chests.filter(c=>!c.big).length===4&&one.chests.filter(c=>c.big).length===1&&one.chests[one.chests.length-1].room===7, 'chests keep the old spacing along the longer path');
ok(one.encounters.length===8&&one.encounters[7][1][0]===one.theme.boss, 'the last room is that theme\'s boss');
const seen={};
for(let i=0;i<36;i++){ const p=D.plan('seed-'+i); seen[p.theme.id]=1; ok(D.walkable(p), 'seed '+i+' connects'); }
ok(Object.keys(seen).length>=4, 'different seeds roll different themes ('+Object.keys(seen).join(', ')+')');
D.THEMES.forEach(t=>{
  t.bands.forEach(band=>band.forEach(id=>ok(!!SRD.MONSTERS[id], t.id+' uses a real monster '+id)));
  ok(!!SRD.MONSTERS[t.boss], t.id+' has a boss');
});
const deep=SRD.scaleMonster(SRD.makeMonster('goblin'), 1);
const deeper=SRD.scaleMonster(SRD.makeMonster('goblin'), 4);
ok(deeper.ac>deep.ac&&deeper.hp>=deep.hp, 'later depth still scales the SRD line');
const kinds=Object.keys(SRD.MONSTERS);
ok(kinds.length>=24, 'the bestiary is much larger than the old four ('+kinds.length+')');
ok(one.encounters.reduce((n,e)=>n+e[1].length,0)>=14, 'a run fields more monsters than the old eight');

console.log('tests_dungeons: '+n+' checks passed');
