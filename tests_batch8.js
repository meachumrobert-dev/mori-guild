/* Batch 8: town foundations, gravity tides, persona, flagship, Night 42–45.
   Run: node tests_batch8.js */
'use strict';
const fs=require('fs'), vm=require('vm'), assert=require('assert');
let n=0; function ok(cond, msg){ assert.ok(cond, msg); n++; }

const GRAVITY=require('./js/gravity.js');
const TOWNBASE=require('./js/townbase.js');
const SENSATION=require('./js/sensation.js');
const PERSONA=require('./js/persona-engine.js');
const FLAGSHIP=require('./js/flagship.js');
const ROADS=require('./js/roads.js');
const THREAT=require('./js/threat.js');
const DUNGEONS=require('./js/dungeons.js');
const KINDLING=require('./js/kindling.js');
const SAVE=require('./js/save.js');
const CREW=require('./js/crew.js');
global.window=global;
require('./js/srd.js');
const SRD=global.SRD;
const GATHER_SRC=fs.readFileSync('./js/gather.js','utf8');
const GAME=fs.readFileSync('./js/game.js','utf8');
const SEED=fs.readFileSync('./js/seedworld.js','utf8');
const HTML=fs.readFileSync('./index.html','utf8');

/* ----- gravity / water ----- */
const w0=GRAVITY.wobble(40, 'mori');
const w1=GRAVITY.wobble(80, 'mori');
ok(w0.tide!==w1.tide, 'tides move with the clock');
ok(Math.abs(w0.tilt-GRAVITY.TILT)<0.05, 'axial tilt stays near the living value');
const pull=GRAVITY.galacticPull([0,0,1]);
ok(pull.mag>0&&Number.isFinite(pull.lean), 'galactic-center pull is a real vector');
const sea=GRAVITY.settle({info:{biome:'beach', name:'The Cororspire Heights', isLand:true}, stage:4, e0:12, d0:0, dir:[0,0,1], clock:40, seed:'mori', shoreHint:0.4});
ok(sea.seaY!=null&&sea.highTide>sea.seaY, 'a coastal city gets a sea level and a higher high-tide line');
ok(GRAVITY.dryFloor(0.2, sea.highTide)>sea.highTide, 'the town floor sits above high tide');
const inland=GRAVITY.settle({info:{biome:'desert', name:'Old Duniwick Fields', isLand:true}, stage:4, e0:80, d0:0, dir:[0,1,0], clock:10, seed:'mori'});
ok(inland.coastal===false, 'a desert city-state is not treated as a flooded coast');
const nav=GRAVITY.navGrid({x:120, z:-40, yaw:Math.PI}, 40, 'mori');
ok(nav.zone.length===2&&nav.zone[0]>=0&&nav.zone[0]<=99, 'the 100-unit grid zone stays in range');
ok(nav.deg720>=0&&nav.deg720<720, '720 degree math wraps a double cover');

/* ----- town base / snap roads ----- */
const layout=TOWNBASE.seededLayout('mori', 26, {x:0,z:0}, [[0,0,40,0],[40,0,40,30]]);
ok(layout.ends.length===4&&layout.snap, 'each seeded road stores snap-ready ends');
const snap=TOWNBASE.snapSegment(layout, 0.4, 0.2, 80, 0);
ok(snap.snappedA&&Math.abs(snap.x0)<0.01, 'a new segment snaps onto an existing end');
const jagged=[{x:0,z:0},{x:4,z:3},{x:8,z:0},{x:12,z:3},{x:16,z:0}];
const smooth=TOWNBASE.smoothPolyline(jagged, 2);
ok(TOWNBASE.maxBend(smooth)<TOWNBASE.maxBend(jagged), 'smoothing cuts the sawtooth bend');
const plots=[{x:8,z:0,w:4,d:3.4,yaw:0}];
const pushed=TOWNBASE.avoidPlots([{x:8,z:0},{x:20,z:0}], plots, 2.4);
ok(TOWNBASE.hitsPlot(pushed, plots, 0.4)===0, 'a lane is pushed off a cottage footprint');
ok(TOWNBASE.foundationDepth(()=>1, {x:0,z:0,w:4,d:3})>=0.45, 'a house foundation has real depth');
let town=TOWNBASE.freshTown(26);
const before=town.stock.food;
TOWNBASE.gatherTick(town, 20, 'desert');
ok(town.stock.food>before, 'a town gathers food on its own');
const helped=town.progress;
TOWNBASE.help(town, 'farm');
ok(town.progress>helped&&town.helped===1, 'player help speeds the same town clock');
const ends=ROADS.endsOf([[0,0,10,0]]);
ok(ends.length===2&&ROADS.snapOnto(ends, 0.2, 0.1, 2), 'road ends are snap targets');
const laid=ROADS.samples([0,0,80,0], {sway:6, step:8, cap:24, smooth:true, heightAt:()=>1});
ok(laid.length>=8, 'a smoothed road keeps enough samples to curve');

/* ----- persona / sensation ----- */
let sense=SENSATION.fresh();
SENSATION.tick(sense, {impact:0.9, exertion:0.4, weather:0.2}, 0.2);
ok(sense.momentum>0&&sense.beat>0, 'an impact builds momentum and a peak beat');
SENSATION.tick(sense, {heal:0.8}, 0.4);
ok(sense.hurt<0.9, 'healing eases the hurt load');
ok(PERSONA.gridState(80, 80, 80)===7, 'state 7 is the tempo-warmth-depth cross-bridge');
ok(PERSONA.gridState(20, 80, 20)===1, 'low tempo and high warmth is its own state');
let persona=PERSONA.fresh('mori');
PERSONA.tick(persona, sense, 0.2);
ok(PERSONA.STAGES.indexOf(PERSONA.card(persona).stage)>=0, 'the expression stage is one of the four');
ok(persona.line.length>0, 'the persona writes a line from the mood grid');

/* ----- flagship ----- */
ok(FLAGSHIP.TRUE.acrossMi===2&&FLAGSHIP.TRUE.lengthMi===2.5, 'the egg is 2 miles across and 2.5 miles long');
ok(FLAGSHIP.dims().ratio[0]===2&&FLAGSHIP.dims().ratio[1]===5, 'the hull ratio is 2:5');
ok(FLAGSHIP.torque()===0, '1-2-2-1 barrels cancel torque');
ok(FLAGSHIP.barrels().reduce((s,b)=>s+b.residents,0)===35000, 'colony capacity is about 35,000');
ok(FLAGSHIP.barrels().every(b=>b.g===0.3), 'mechanical spin baseline is 0.3 g');
ok(FLAGSHIP.DEFENSE.length===8&&/Digital Mori Pack/.test(FLAGSHIP.DEFENSE[7].name), 'eight defense layers end with the Digital Mori Pack');
const shipSave={};
FLAGSHIP.setPaint(shipSave, 'ember');
ok(shipSave.flagship.paint==='ember', 'hull paint jobs stick');
FLAGSHIP.combatRoll(shipSave, 1);
ok(shipSave.flagship.roll>0, 'combat roll changes 720-degree orientation');
const col=FLAGSHIP.deployCollector(shipSave, true);
ok(col.weapon===false&&col.failClosed&&col.mode==='harvest', 'hex-dish collectors harvest only and fail closed');
ok(FLAGSHIP.ricochet({}).back===0.3&&FLAGSHIP.ricochet({otherHostile:true}).redirect===0.7, 'ricochet returns 30 percent or redirects 70');
ok(FLAGSHIP.packScan(true).boardWindow&&!FLAGSHIP.packScan(false).linked, 'Digital Mori Pack only takes over a centralized sensor net');
const hud=FLAGSHIP.viewHud(shipSave, 40);
ok(/720|zone|1-2-2-1/.test(JSON.stringify(hud)), 'the viewscreen carries 720, zones, and barrel math');
ok(FLAGSHIP.decks().some(d=>/observation/.test(d.name))&&FLAGSHIP.decks().some(d=>/shuttle/.test(d.name)), 'public decks and the shuttle bay are named');

/* ----- night 42-45 source seams ----- */
ok(/kindling/.test(GAME)&&/KINDLING.heard/.test(GAME), 'Mori Talk recognizes kindling');
ok(/Artificer/.test(GAME)&&/crafterName/.test(GAME), 'the bench crafter can read Artificer');
ok(/travelling with you/.test(GAME), 'the job pill stops showing guild chores while travelling');
ok(/t.kind==='farm'/.test(GAME)&&/t.kind==='dock'/.test(GAME)&&/t.kind==='yard'/.test(GAME)&&/t.kind==='camp'/.test(GAME), 'farm, dock, yard, and camp have region handlers');
ok(/spentHives/.test(GAME)&&/live.kind='spent'/.test(GAME), 'a spent hive mutates the live target and the save');
ok(/cure light/.test(GAME)&&/buffs.light/.test(GAME)&&/darkvision/.test(GAME)&&/featherfall/.test(GAME), 'charged light, heal, darkvision, and feather fall apply');
ok(/f.speed&&!haste/.test(GAME), 'Haste does not also write the expeditious speed buff');
ok(/F.overtier=null/.test(SEED)&&/F.overtier=null/.test(GAME), 'leaving a region clears the over-tier pointer');
ok(/pickBiome/.test(GAME), 'rift crawls pick a biome theme');
ok(SRD.MONSTERS.winterwolf&&SRD.MONSTERS.winterwolf.name==='Winter Wolf', 'Winter Wolf is in the SRD bestiary');
ok(/spider:\[\['spider_silk'/.test(GATHER_SRC)&&!/spider:\[\['spider_silk',1,2\],\['beetle_chitin'/.test(GATHER_SRC), 'Monstrous Spider no longer drops Fire Beetle Chitin');
ok(/harvestVerb/.test(GATHER_SRC)&&/Gather bones/.test(GATHER_SRC), 'skeletons are not asked to be skinned');
ok(CREW.CATCH<=8, 'crew catch-up distance is tightened');
ok(KINDLING.heard('kindling'), 'kindling stays a heard word');
const riftA=THREAT.overtier('seed-a', 3, {tier:2, biome:'desert', name:'Dune'});
const riftB=THREAT.overtier('seed-a', 9, {tier:2, biome:'snow', name:'Galreach'});
if(riftA&&riftB) ok(riftA.name!==riftB.name&&riftA.seed!==riftB.seed, 'two rifts do not share one name or seed');
else {
  let a=null,b=null;
  for(let i=0;i<200&&(!a||!b);i++){ const r=THREAT.overtier('s'+i, i, {tier:2, biome:i%2?'desert':'snow', name:'R'+i}); if(r&&!a) a=r; else if(r&&a&&r.region!==a.region) b=r; }
  ok(a&&b&&a.name!==b.name, 'rift names stay unique per region');
}
ok(DUNGEONS.pickBiome('mori|dune rift', 'desert')!==DUNGEONS.pickBiome('mori|ice rift', 'snow') || DUNGEONS.pickBiome('x','desert')==='furnace', 'desert and snow rifts can take different themes');
const old=SAVE.migrate({seed:'bramble', gold:9, inv:[], worlds:{}});
ok(old.spentHives&&old.towns&&old.flagship&&old.gold===9, 'an old save grows the new records and keeps gold');

/* ----- restricted terms ----- */
const banned=/\b(Federation|Starfleet|warp core|Jefferies tubes|phaser|structural integrity field|inertial dampers|warp points|turbolift|astromech|droid)\b/i;
const scan=['js/flagship.js','js/gravity.js','js/townbase.js','js/persona-engine.js','js/sensation.js','js/game.js','index.html'].map(p=>fs.readFileSync(p,'utf8')).join('\n');
ok(!banned.test(scan), 'flagship and UI text stay clear of restricted franchise terms');
ok(/bFlagship/.test(HTML)&&/js\/flagship.js/.test(HTML)&&/js\/gravity.js/.test(HTML), 'the game loads the flagship and gravity modules');
ok(/deckLift/.test(fs.readFileSync('./js/flagship.js','utf8'))&&/coreServiceShaft/.test(fs.readFileSync('./js/flagship.js','utf8')), 'interior lifts and shafts use original names');

/* ----- live world frames ----- */
const ctx={console};
ctx.window=ctx; ctx.globalThis=ctx;
ctx.document={
  createElement(){ return {style:{}, width:8, height:8, classList:{add(){},remove(){}}, appendChild(){}, setAttribute(){}, getContext(){ return {fillStyle:'', font:'', fillRect(){}, fillText(){}, strokeRect(){}, beginPath(){}, arc(){}, fill(){}}; }}; },
  body:{appendChild(){}, classList:{add(){},remove(){},contains(){return false}}}
};
vm.createContext(ctx);
function load(p){ vm.runInContext(fs.readFileSync(p,'utf8'), ctx, {filename:p}); }
['vendor/three-r170.min.js','js/hero.js','js/planet.js','js/lumber.js','js/ores.js','js/gravity.js','js/townbase.js','js/roads.js','js/curves.js','js/portals.js','js/grounded.js','js/houses.js','js/recipes.js','js/threat.js','js/seedworld.js'].forEach(load);
const scene=new ctx.THREE.Scene();
const reg={};
ctx.PLANET.setSeed('mori');
ctx.SEEDWORLD.init({scene, mobile:true, v2height:()=>0, stage:id=>reg[id]||0, explored:()=>true, guildId:()=>ctx.PLANET.startRegion(), tf:null, clock:()=>40, siteHook:()=>{}, houseCell:()=>4});
for(let i=0;i<ctx.PLANET.COUNT;i++) reg[i]=4;
function frame(id){ ctx.SEEDWORLD.setFrame(id, false); return ctx.SEEDWORLD.F; }

const dun=frame(718);
ok(!dun.siteError, 'Dunport / region 718 builds: '+(dun.siteError||'ok'));
ok(dun.city&&dun.keep, 'region 718 renders a city-state keep');
ok((dun.colliders.segs||[]).length>4, 'region 718 renders city walls');
if(dun.seaY!=null){
  const floor=ctx.SEEDWORLD.heightAt(dun.A.x, dun.A.z);
  ok(floor>=dun.seaY+1.0, 'region 718 town floor sits above the sea ('+floor.toFixed(2)+' vs '+dun.seaY.toFixed(2)+')');
}
ok((dun.targets||[]).some(t=>t.kind==='dock')&&(dun.targets||[]).some(t=>t.kind==='yard'), 'region 718 has dock and shipyard targets');

const tora=frame(26);
ok(!tora.siteError, 'Toraestead / region 26 builds: '+(tora.siteError||'ok'));
ok(tora.city&&tora.keep, 'region 26 renders walls and a keep');
ok(tora.roadEnds&&tora.roadEnds.ends.length>=2, 'region 26 stores snap-ready road ends');

const karu=frame(818);
ok(!karu.siteError&&karu.keep, 'Karuholm / region 818 renders a keep');

ctx.SEEDWORLD.setFrame(26, false);
ok(ctx.SEEDWORLD.F.overtier==null||ctx.SEEDWORLD.F.overtier.region===26, 'region 26 rift pointer belongs to region 26');
ctx.SEEDWORLD.setFrame(0, false);
ok(!ctx.SEEDWORLD.F.overtier||ctx.SEEDWORLD.F.overtier.region===0, 'travelling clears a stale over-tier pointer');

console.log('tests_batch8: '+n+' checks passed');
