/* Potion, ring swap, cloak migration, dungeon difficulty, roofs and doors.
   Run: node tests_smooth.js */
'use strict';
const assert=require('assert');
let n=0; function ok(cond, msg){ assert.ok(cond, msg); n++; }
global.window=global;
require('./js/srd.js');
const SRD=global.SRD;
require('./js/craft.js');
const CRAFT=global.CRAFT;
const GEAR=require('./js/gear.js');
const SAVE=require('./js/save.js');
const ASSEMBLE=require('./js/assemble.js');

const pot=SRD.potion('clw');
ok(pot&&pot.value===50&&pot.fx.heal==='1d8+1'&&pot.name==='Potion of Cure Light Wounds', 'one SRD cure light potion');
ok(CRAFT.SPELLS.curelight.fx.heal==='1d8+1'&&!CRAFT.SPELLS.curelight.fx.regen, 'the bench spell heals, it does not store regen');
const priced=CRAFT.price({base:'potion', use:'potion', spells:['curelight'], meta:[], charges:1, enh:0, clBonus:0}, {}, 6);
ok(priced.fx.heal==='1d8+1', 'bench pricing copies the heal dice');

const worn=[
  {name:'Cloak of Resistance', kind:'wondrous', equipped:true, value:1000},
  {name:'Second Cloak', kind:'wondrous', equipped:true, value:40},
  {name:'Mantle', kind:'wondrous', equipped:true, value:400}
];
const save=SAVE.migrate({v:1, seed:'mori', inv:worn, gold:9});
ok(worn.filter(i=>i.equipped).length===1&&worn.find(i=>i.equipped).value===1000, 'an old save keeps one cloak and bags the rest');
ok(save.saveV===SAVE.VERSION, 'the migration stamps the save');

const rings=[
  {name:'Ring of Protection +1', kind:'ring', equipped:true, value:2000},
  {name:'Silver Ring', kind:'ring', equipped:true, value:5}
];
const third=GEAR.canWear(rings, {name:'Copper Ring', kind:'ring', value:1});
ok(third.ok===false&&third.choices.length===2&&third.choices.indexOf(rings[0])>=0&&third.choices.indexOf(rings[1])>=0, 'a third ring offers both worn rings, it does not drop one');

const wolf=SRD.makeMonster('wolf');
const base=wolf.ac;
const mild=SRD.scaleToParty(SRD.makeMonster('wolf'), 3, 3);
const later=SRD.scaleToParty(SRD.makeMonster('wolf'), 6, 3);
ok(mild.ac===base&&later.ac<=base+3&&later.atk<=(SRD.makeMonster('wolf').atk)+3, 'dungeon foes stay within a few points of the party');

const house=ASSEMBLE.compose(ASSEMBLE.vary('house','roof-seed'));
const roof=house.parts.filter(p=>p.kind==='roof');
ok(roof.length>=1&&house.roof.rise>0.4, 'a house has a roof with rise');
ok(roof.every(p=>p.y>=house.plate-0.05&&p.y<=house.plate+house.roof.rise+0.2), 'roof pieces sit between the plate and the ridge');
const segs=ASSEMBLE.walls(house);
ok(segs.length>=5, 'house walls leave a door gap');
const front=segs.filter(s=>Math.abs(s[1]-house.d/2)<0.01&&Math.abs(s[3]-house.d/2)<0.01);
ok(front.length===2&&front[0][2]<0&&front[1][0]>0, 'the door wall is two segments with a gap');

console.log('tests_smooth: '+n+' checks passed');
