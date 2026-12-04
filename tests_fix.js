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
ok(crossings.bridges.length>=4&&crossings.bridges[3].style==='plank'&&crossings.bridges[3].troll&&crossings.bridges[3].lurk&&!crossings.bridges[3].living, 'an ordinary small plank still has a troll hiding under it');
let live=0, lurk=0, both=0, longLive=0;
for(let i=0;i<80;i++){ const c=ROADS.crossing('span-'+i, i, 0); const far=ROADS.crossing('span-'+i, i, 0, 40); if(c.living){ live++; if(c.style!=='plank'||c.troll) both++; } else if(c.troll&&c.lurk) lurk++; if(far.living) longLive++; }
ok(live>0&&live<12&&lurk>60&&both===0&&longLive===0, 'a living bridge is a rare short plank, and a long gap keeps its troll underneath ('+live+' living)');
const TR=require('./js/trolls.js');
const hidden={lurk:true, ag:false, hit:0, climbed:false, bridgeR:6};
ok(TR.mind(hidden, 10)==='hide'&&!hidden.ag, 'a troll under a normal bridge stays hidden until you are close');
ok(TR.mind(hidden, 4)==='climb'&&hidden.ag, 'it climbs out when aggroed');
hidden.climbed=true;
ok(TR.mind(hidden, 8)==='chase', 'then it uses the normal chase');
ok(TR.mind(hidden, 30)==='hide'&&!hidden.ag&&!hidden.climbed, 'the leash sends it back under the bridge');
const liveDeck={planted:true, ag:false, hit:0, bridgeR:6};
ok(TR.mind(liveDeck, 5)==='attack'&&liveDeck.ag, 'the small living bridge itself attacks when you step on it');
ok(TR.mind(liveDeck, 40)==='idle'&&!liveDeck.ag, 'the living bridge does not chase off its span');
ok(/small bridge is the troll/.test(TR.telegraph('living'))&&/hiding under/.test(TR.telegraph('lurk')), 'the warning names which one is the monster');
global.window=global;
require('./js/srd.js');
const tr=global.SRD.MONSTERS.troll;
ok(tr&&tr.ac===16&&tr.regen===5&&tr.hp==='6d8+36', 'the living bridge uses SRD troll stats');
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

const CURVES=require('./js/curves.js');
const plaza=CURVES.plaza(0,-2,6);
ok(plaza.shape==='circle'&&plaza.edge.length>8, 'a plaza is a circle');
const wall=CURVES.ringWall(0,0,20,24,[0,Math.PI/2,Math.PI,-Math.PI/2],0.2);
ok(wall.length>8&&wall.length<24, 'a ring wall leaves the gates open');
const bowed=CURVES.bow(0,0,20,0,4);
ok(bowed[0][0]===0&&bowed[0][1]===0&&Math.abs(bowed[0][3])>0.2, 'a path bows off the straight line and still starts at the door');
const edge=CURVES.fieldEdge(10,6,1.5);
ok(edge[0].z<edge[3].z&&edge[edge.length-1].z<edge[3].z, 'a field edge bows outward');
const shore=CURVES.shore(0,0,40,5,6,20);
ok(Math.max.apply(null,shore.map(p=>p.r))-Math.min.apply(null,shore.map(p=>p.r))>4, 'a shore is not a perfect circle');
const laid=CURVES.layArc({x:0,z:0}, 0, {kind:'wall', r:4, n:8, dist:8});
ok(laid.center.z>6&&laid.pieces.length===8&&laid.pieces.every(p=>p.z>2), 'a circle Mori sets down sits in front of the player');
const town=require('./js/townplan.js').guild();
ok(town.square.shape==='circle'&&town.wall.shape==='ring'&&town.wall.segments.length>4&&town.streets.length>4&&town.watches.every(w=>w.shape==='round')&&town.farms.every(f=>f.edge&&f.edge.length>3), 'the guild has a round plaza, a ring road, a ring wall, and round towers');

const ASM=require('./js/assemble.js');
const cottage=ASM.compose(ASM.vary('cottage','rose'), ASM.windrose({roadYaw:0}));
const hall=ASM.compose({id:'greathall', rooms:3, storeys:2, roof:'gable', w:9.2, d:5.8, round:false, seed:'hall'}, ASM.windrose({roadYaw:0.8, windYaw:0.2}));
const tower=ASM.compose(ASM.vary('tower','keep'), ASM.windrose({face:0.3}));
ok(ASM.audit(cottage).ok&&ASM.audit(hall).ok&&ASM.audit(tower).ok, 'a cottage, a hall, and a tower pass the assembly rules ('+[cottage,hall,tower].map(s=>ASM.audit(s).problems.join('|')).join(';')+')');
ok(hall.rooms===3&&hall.storeys===2&&hall.parts.some(p=>p.kind==='stair')&&hall.parts.filter(p=>p.kind==='arch').length>=2, 'a hall has several rooms, a stair, and arches');
ok(hall.door.face==='+z'&&hall.door.bottom>=0.2&&hall.windows.every(w=>w.sill>=1&&w.head<hall.plate), 'the door is at the ground and windows sit between the floor and the plate');
ok(hall.roof.kind==='gable'&&hall.roof.covers>=Math.min(hall.w,hall.d), 'the roof covers the footprint');
ok(tower.round&&tower.roof.kind==='cone'&&tower.roof.r>=tower.r&&tower.storeys>=2, 'a round tower gets a cone that covers it');
const hip=ASM.compose({id:'house', rooms:2, storeys:1, roof:'hip', w:6, d:4.4, round:false, seed:'hip'}, ASM.windrose({}));
ok(hip.roof.kind==='hip'&&hip.roof.slopes===4&&ASM.audit(hip).ok, 'a hip roof has four slopes');
const repeated=ASM.vary('house','same-seed');
ok(JSON.stringify(ASM.vary('house','same-seed'))===JSON.stringify(repeated), 'one seed repeats the blueprint');
ok(JSON.stringify(ASM.vary('house','same-seed'))!==JSON.stringify(ASM.vary('house','other-seed')), 'another seed varies the house');
const rose=ASM.windrose({roadYaw:1.1, face:0});
ok(Math.abs(rose.door-1.1)<1e-9, 'the door faces the road');
const noRoad=ASM.windrose({face:0.4});
ok(Math.abs(noRoad.door-(0.4+Math.PI))<1e-6, 'with no road the door faces the player');
const at=ASM.placeInFront({x:0,z:0}, 0, hall);
ok(at.z>hall.d&&Math.abs(at.yaw-Math.PI)<1e-9, 'the building sits in front of the player with the door turned toward them');

console.log('tests_fix: '+n+' checks passed');
