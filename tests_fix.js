/* Playtest fixes: bridge span, slots, crits, bless, clock, quests.
   Run: node tests_fix.js */
'use strict';
const fs=require('fs');
const assert=require('assert');
let n=0; function ok(cond, msg){ assert.ok(cond, msg); n++; }
const ROADS=require('./js/roads.js');
const GEAR=require('./js/gear.js');
const ASK=require('./js/ask.js');
const CREW=require('./js/crew.js');
const LOOK=require('./js/look.js');
global.THREE={};
global.window=global;
require('./js/craft.js');
require('./js/quests.js');
require('./js/npcs.js');

const wet=ROADS.build([[0,0,90,0]], x=>x<40?-1:3, {seaY:0, step:30, gap:100, cap:4, sway:0});
const deck=wet.bridges[0];
ok(deck&&deck.mesh&&deck.snap&&deck.x0<=0.01&&deck.x1>=59&&deck.span<=80&&deck.span>40, 'a bridge reaches both banks and is the length of the gap');
ok(deck.bays>=2&&Math.abs(deck.bays*deck.piece-deck.span)<0.05, 'bridge modules tile the gap and snap to its length');
const curveA=ROADS.samples([0,0,240,0], {sway:24, step:12, cap:24, roadSeed:'alpha', heightAt:()=>0});
const curveB=ROADS.samples([0,0,240,0], {sway:24, step:12, cap:24, roadSeed:'beta', heightAt:()=>0});
ok(Math.abs(curveA[0].z)<0.01&&Math.abs(curveA[curveA.length-1].x-240)<0.2, 'a meander still starts and ends on the anchors');
let bends=0, prev=0;
for(let i=1;i<curveA.length-1;i++){ const z=curveA[i].z; if(prev&&z*prev<0) bends++; prev=z||prev; }
ok(bends>=1&&curveA.some(p=>Math.abs(p.z)>4), 'the road meanders, it does not stay a straight line');
ok(curveA.some((p,i)=>Math.abs(p.z-curveB[i].z)>1), 'a different road seed lays a different curve');
const valley=ROADS.meander(0,0,180,0,{sway:12, roadSeed:'vale', heightAt:(x,z)=>z>0?0:30});
const mean=valley.slice(1,-1).reduce((s,p)=>s+p.z,0)/(valley.length-2);
ok(mean>2, 'the road follows the lower ground');
let stylesDiffer=false;
for(let i=0;i<8;i++) if(ROADS.styleFor('oak',i,0)!==ROADS.styleFor('ash',i,0)) stylesDiffer=true;
ok(stylesDiffer&&ROADS.styleFor('oak',3,0)===ROADS.styleFor('oak',3,0), 'bridge seeds pick the piece, and the same seed repeats');
const NW=require('./js/newworld.js');
const one=NW.roll(()=>0.2), two=NW.roll(()=>0.8);
ok(one.seed!==two.seed&&one.roadSeed!==two.roadSeed&&one.bridgeSeed!==two.bridgeSeed&&one.roadSeed!==one.seed, 'a fresh world rolls a new world seed and separate road and bridge seeds');
const again=NW.replay(one);
ok(again.seed===one.seed&&again.roadSeed===one.roadSeed&&again.bridgeSeed===one.bridgeSeed, 'a remembered seed replays the same roads and bridges');
const typed=NW.replay({seed:'bramble'});
ok(typed.roadSeed==='bramble:road'&&typed.bridgeSeed==='bramble:bridge', 'a typed seed without a saved road seed still replays the same way');
const made=NW.apply({gold:9, seed:'mori', roadSeed:'old-road'}, 'kept', {confirm:true, roadSeed:'kept:road', bridgeSeed:'kept:bridge'});
ok(made.save.seed==='kept'&&made.save.roadSeed==='kept:road'&&made.save.player.z===8&&made.save.worldBackup.roadSeed==='old-road', 'a new world keeps the pack and the old road seed in the backup');
const ocean=ROADS.build([[0,0,900,0]], ()=>-2, {seaY:0, step:30, sway:0, cap:8});
ok(ocean.bridges.length===0, 'a road that never finds the far bank does not lay a kilometer deck');
ok(deck.style==='trestle', 'an ordinary crossing is a trestle, not a plaza');
const crossings=ROADS.build([[0,0,90,0],[100,0,190,0],[0,100,90,100],[100,100,190,100]], x=>{ const u=x%100; return u<40?-1:3; }, {seaY:0, step:30, gap:100, cap:4, sway:0});
ok(crossings.bridges.length>=4&&crossings.bridges[3].style==='plank'&&crossings.bridges[3].troll, 'some crossings are small troll bridges');
const plank=ROADS.bridgeGeom({span:8, width:3, style:'plank'});
ok(plank.style==='plank'&&plank.idx.length>24, 'a troll bridge has a plank deck');

ok(GEAR.weaponOf('Shortbow').ranged&&GEAR.slotOf({name:'Shortbow', kind:'weapon'})==='ranged', 'a shortbow does not take the melee slot');
ok(!GEAR.weaponOf('Scimitar').ranged&&GEAR.slotOf({name:'Scimitar', kind:'weapon'})==='main', 'a scimitar stays in the melee slot');
const cheap={name:'Silver Ring', kind:'ring', equipped:true, value:5};
const rich={name:'Gold Ring', kind:'ring', equipped:true, value:40};
const third=GEAR.canWear([cheap, rich], {name:'Copper Ring', kind:'ring', value:1});
ok(third.replaces===cheap&&third.replaces!==rich, 'a third ring replaces one worn ring');
ok(GEAR.slotOf({name:'Glimmercloak', kind:'wondrous'})==='shoulders', 'a cloak takes the shoulders and only the shoulders');
ok(GEAR.canWear([{name:'Cloak', kind:'wondrous', equipped:true}], {name:'Second Cloak', kind:'wondrous'}).ok===false, 'a second cloak does not stack');
ok(GEAR.confirmCrit(19, 18, 14, 6, 18)&&!GEAR.confirmCrit(19, 18, 3, 6, 18), 'a scimitar threat confirms before it crits');
ok(!GEAR.confirmCrit(20, 20, 1, 8, 10)&&GEAR.confirmCrit(18, 18, 20, 0, 30), 'a natural 1 on the confirmation is a normal hit, and a natural 20 confirms');

const shieldQ=ASK.answer('is a heavy shield too big for a gnome?');
const ringQ=ASK.answer('what is a silver ring?');
ok(shieldQ&&ringQ&&shieldQ!==ringQ&&/gnome/.test(shieldQ)&&/two rings/.test(ringQ), 'different gear gets different answers');
ok(ASK.question('is a heavy shield too big for a gnome?'), 'that sentence is a question, so it must not craft');

const noon=LOOK.clockFace(60, 240), dawn=LOOK.clockFace(0, 240), dusk=LOOK.clockFace(120, 240), night=LOOK.clockFace(180, 240);
ok(noon.hour===12&&noon.name==='Day', 'noon is Day 12:00');
ok(dawn.hour===6&&dawn.name==='Dawn'&&dusk.hour===18&&dusk.name==='Dusk'&&night.hour===0&&night.name==='Night', 'sunrise, sunset, and midnight match the sky');

const ally={id:'you', x:2, z:0, hp:10, max:20, bless:1, blessT:0.15};
const lyra={name:'Lyra', role:'support', x:0, z:0, hp:20, max:20, cd:9, healCd:9, spellCd:9, buffCd:5};
CREW.tick([lyra], {dt:0.2, stance:'passive', player:ally, foes:[], allies:[ally], blockers:[]});
ok(!ally.bless, 'bless wears off on its own');
ally.bless=1; ally.blessT=6; ally.x=40;
CREW.tick([lyra], {dt:0.2, stance:'passive', player:{x:0,z:0,hp:20,max:20}, foes:[], allies:[ally], blockers:[]});
ok(!ally.bless, 'bless ends when the crew walks out of range');

const mate={name:'Juno', role:'tank', x:0, z:0, hp:20, max:20, cd:9};
let regrouped=false;
for(let i=0;i<20;i++){
  const sim=CREW.tick([mate], {dt:0.2, stance:'passive', player:{x:8,z:0,hp:20,max:20}, foes:[], allies:[], blockers:[], walk:()=>false});
  if((sim.events||[]).some(e=>e.type==='regroup')) regrouped=true;
}
ok(regrouped, 'crew stuck at an alcove mouth regroup');

const save={quests:{}, inv:[{name:'Heavy Steel Shield (Grizzik)'}], reag:{}};
QUESTS.init({S:()=>save, log(){}, save(){}, addItem(){}, rep(){}});
save.quests.dagna_shield={st:'active', n:0, step:0};
ok(QUESTS.ready('dagna_shield'), 'a shield already in the bag can be turned in');
ok(NPCS.turnPhrase('here is your heavy steel shield!')&&!NPCS.turnPhrase('what is a shield made of?'), 'handing over an item is a turn-in');

const locked=CRAFT.price({name:'Chain Shirt of Light', base:'ring', use:'use', spells:['light'], meta:[], charges:1, enh:0, clBonus:0}, CRAFT.HOUSE_DEFAULT, 6);
ok(locked.featLocked&&!locked.ok&&locked.base.name==='Silver Ring', 'a locked base stays locked and does not become a chain shirt');
ok(CRAFT.staleBenchName('Chain Shirt of Light', 'cloak')&&CRAFT.staleBenchName('Cloak', 'boots')&&!CRAFT.staleBenchName(CRAFT.titledName('cloak', 'Light'), 'cloak'), 'the bench name follows the base');
ok(CRAFT.titledName('cloak', 'Light')==='Cloak of Light', 'a new base gets a new name');

const tf=fs.readFileSync('js/terraform.js','utf8');
ok(/150/.test(tf)&&/115/.test(tf)&&/city-state/.test(tf)&&/village/.test(tf), 'a missed terraform spot says how far to walk');
const html=fs.readFileSync('index.html','utf8');
ok(/rel="icon"/.test(html), 'the page has a favicon');
ok(/top:168px/.test(html), 'stance buttons sit below the buff chip');

console.log('tests_fix: '+n+' checks passed');
