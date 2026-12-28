/* Batch 9: exact gravity/galaxy math, flagship polish, independent NPC bots,
   and town visual seams. Run: node tests_batch9.js */
'use strict';
const fs=require('fs'), vm=require('vm'), assert=require('assert');
let n=0; function ok(cond, msg){ assert.ok(cond, msg); n++; }

const GRAVITY=require('./js/gravity.js');
const FLAGSHIP=require('./js/flagship.js');
const NPCBOTS=require('./js/npcbots.js');
const ROADS=require('./js/roads.js');
const TOWNBASE=require('./js/townbase.js');
const COLLIDE=require('./js/collide.js');
const GROUNDED=require('./js/grounded.js');
global.COLLIDE=COLLIDE;
global.TOWNBASE=TOWNBASE;

ok(GRAVITY.TILT_DEG===23.436&&GRAVITY.TILT_DEG_SHORT===23.44, 'axial tilt is 23.436° (23.44°)');
ok(Math.abs(GRAVITY.TILT-23.436*Math.PI/180)<1e-12, 'tilt radians match 23.436°');
ok(GRAVITY.EARTH_RADIUS_KM===6371&&GRAVITY.MORI_RADIUS_KM===3185, 'Earth is 6,371 km and Mori is 3,185 km');
ok(Math.abs(GRAVITY.MORI_RADIUS_KM/GRAVITY.EARTH_RADIUS_KM-0.5)<0.001&&GRAVITY.MORI_REGIONS===1536, 'Mori is half Earth radius, 1/4 area, 1,536 regions');
ok(GRAVITY.MOON.lock==='1:1'&&GRAVITY.MOON.siderealDays===27.322&&GRAVITY.MOON.synodicDays===29.531, 'the Moon is tidally locked with real periods');
ok(GRAVITY.MOON.distanceKm===384400&&GRAVITY.MOON.inclinationDeg===5.145, 'mean lunar distance and inclination are exact');
ok(GRAVITY.MOON.libLonDeg===7.9&&GRAVITY.MOON.libLatDeg===6.7, 'optical libration is ±7.9° / ±6.7°');
ok(GRAVITY.SOLAR_PULL===3, 'Robert\'s Earth-to-Sun pull term is 3×');
ok(GRAVITY.GALAXY.tiltDeg===60.2&&GRAVITY.GALAXY.distLy===26670&&GRAVITY.GALAXY.distKpc===8.178, 'galactic tilt and Sgr A* distance are exact');
ok(GRAVITY.GALAXY.spur==='Orion-Cygnus Spur', 'the Solar System sits in the Orion-Cygnus Spur');
ok(GRAVITY.GALAXY.speedKmS[0]===220&&GRAVITY.GALAXY.speedKmS[1]===230, 'galactic orbital speed is 220–230 km/s');
ok(GRAVITY.GALAXY.yearMyr[0]===225&&GRAVITY.GALAXY.bobLy[1]===250&&GRAVITY.GALAXY.bobMyr[0]===32, 'galactic year and disk bobbing ranges are stored');
ok(GRAVITY.MILKY.diameterLy[1]===105700&&GRAVITY.MILKY.thinDiskLy===1000&&GRAVITY.MILKY.thickDiskLy===3000, 'Milky Way disk sizes are exact');
ok(GRAVITY.MILKY.barLy===27000&&GRAVITY.MILKY.bulgeHaloAspect[0]===2&&GRAVITY.MILKY.arms.indexOf('Perseus')>=0&&GRAVITY.MILKY.arms.indexOf('Orion Spur')>=0, 'bar, 2:5 bulge/halo, and named arms are present');
const starLy=GRAVITY.STARS.map(s=>s.ly);
ok(starLy.indexOf(4.2465)>=0&&starLy.indexOf(4.344)>=0&&starLy.indexOf(5.963)>=0&&starLy.indexOf(7.856)>=0, 'Proxima, Alpha Cen, Barnard, and Wolf 359 distances are exact');
ok(starLy.indexOf(8.60)>=0&&starLy.indexOf(10.475)>=0&&starLy.indexOf(11.912)>=0, 'Sirius, Epsilon Eridani, and Tau Ceti distances are exact');

const moon0=GRAVITY.moonState(0), moon1=GRAVITY.moonState(24*7);
ok(moon0.faceLocked&&moon0.lock==='1:1', 'the Moon keeps one face toward the planet');
ok(moon0.lon!==moon1.lon, 'the locked Moon still advances on its sidereal clock');
ok(Math.abs(moon0.libLonDeg)<=7.9+1e-6&&Math.abs(moon0.libLatDeg)<=6.7+1e-6, 'libration stays inside the optical limits');
const tidesA=GRAVITY.tideField(10), tidesB=GRAVITY.tideField(10+24*7.4);
ok(tidesA.moon&&tidesA.sun&&tidesA.solarPull===3, 'Sun and Moon tide vectors stay separate');
ok(tidesA.tide!==tidesB.tide, 'spring/neap alignment moves the combined tide');
const galState=GRAVITY.galaxyState(40);
ok(galState.tiltDeg===60.2&&galState.distLy===26670, 'galaxy state carries tilt and centre distance');
const pull=GRAVITY.galacticPull([0,0,1]);
ok(pull.tiltDeg===60.2&&pull.mag>0, 'galactic pull uses the 60.2° frame');
const w=GRAVITY.wobble(40, 'mori');
ok(w.moon&&w.sun&&w.tides&&w.galaxy, 'wobble now carries Moon, Sun, tide, and galaxy records');
ok(Math.abs(w.tilt-GRAVITY.TILT)<0.05, 'axial tilt stays near the living value');
const nav=GRAVITY.navGrid({x:12,z:-8,yaw:Math.PI/2}, 40, 'star-seed');
ok(nav.stars.length>=9&&nav.galaxy.tiltDeg===60.2, 'nav grid exposes nearby stars and galactic tilt');

ok(FLAGSHIP.TRUE.acrossMi===2&&FLAGSHIP.TRUE.lengthMi===2.5, 'the egg stays 2 miles across and 2.5 miles long');
ok(FLAGSHIP.torque()===0, '1-2-2-1 barrels still cancel torque');
const ship={clock:40};
FLAGSHIP.fresh(ship);
FLAGSHIP.deployCollector(ship, true);
FLAGSHIP.deployElevator(ship, true);
FLAGSHIP.setFlames(ship, true);
const hud=FLAGSHIP.viewHud(ship, 40);
ok(hud.galaxy&&hud.galaxy.tiltDeg===60.2, 'the viewscreen carries 60.2° galactic tilt');
ok(hud.moon&&hud.moon.lock==='1:1'&&hud.tides&&hud.tides.solarPull===3, 'the viewscreen carries locked-Moon and 3× solar tide telemetry');
ok(hud.stars.length>=7&&hud.barrels==='1-2-2-1', 'the viewscreen lists nearby stars and barrel spin');
ok(hud.collector&&FLAGSHIP.deployCollector(ship, true).weapon===false, 'hex collectors stay harvest-only and fail-closed');
const flagSrc=fs.readFileSync('./js/flagship.js','utf8');
ok(/delrothCrest/.test(flagSrc)&&/paintCrest/.test(flagSrc), 'the bow shield paints a Delroth crest');
ok(/energyConduit/.test(flagSrc)&&/mainEngine/.test(flagSrc)&&/spaceFin/.test(flagSrc), 'engines, spiraling conduits, and black fins are named');
ok(/hexCollectorArray/.test(flagSrc)&&/gravityRingElevator/.test(flagSrc)&&/flameLivery/.test(flagSrc), 'hex array, gravity ring, and flame livery are present');
ok(/topSaucer/.test(flagSrc)&&/magneticGrapple/.test(flagSrc)&&/commsArray/.test(flagSrc), 'saucers, stern grapple, and comms array are present');
ok(/STAR SEED  3D BRIDGE/.test(flagSrc)&&/100×100 zone grid/.test(flagSrc), 'the bridge HUD is a 3D chart, not a flat text slab');

const bots=NPCBOTS.spawnList({seed:'mori', region:26, home:{x:0,z:0}, count:8});
ok(bots.length===8&&bots.every(b=>b.look&&b.look.race), 'town bots wear HeroLock race skins');
const stations=[{kind:'farm',x:10,z:4},{kind:'house',x:-6,z:3},{kind:'well',x:0,z:0}];
const before=bots.map(b=>({x:b.x,z:b.z}));
NPCBOTS.simulate(bots, 0.05, stations, {circles:[], segs:[], boxes:[{x:0,z:0,hw:1.2,hd:1.2,yaw:0}]}, 40);
let jumped=false, moved=false;
bots.forEach((b,i)=>{
  const d=Math.hypot(b.x-before[i].x, b.z-before[i].z);
  if(d>0.05) moved=true;
  if(d>8) jumped=true;
});
ok(moved, 'bots walk during a local tick');
ok(!jumped, 'a 2-second walk never teleports a bot across town');
const boxBot={x:0,z:0,goal:{x:4,z:0,wait:1}, speed:2, radius:0.4, walking:false};
NPCBOTS.walkToward(boxBot, 0.2, {circles:[], segs:[], boxes:[{x:0.6,z:0,hw:0.5,hd:0.8,yaw:0}]});
ok(Math.hypot(boxBot.x-0.6, boxBot.z)>0.45, 'collision resolve pushes a walker out of a building box');
ok(!/teleport/.test(fs.readFileSync('./js/npcbots.js','utf8')), 'the bot module never names a teleport path');
ok(/speed/.test(fs.readFileSync('./js/npcbots.js','utf8'))&&/\(bot\.speed\|\|2\.1\)\*dt/.test(fs.readFileSync('./js/npcbots.js','utf8')), 'walking is speed times dt');

const poly=ROADS.buildPoly([[{x:0,z:0},{x:8,z:1},{x:16,z:0},{x:24,z:2}]], ()=>1, {step:3, half:1.15});
ok(poly.meshes.length===1&&poly.meshes[0].points.length>6, 'a town lane is one continuous ribbon, not chopped meanders');
const lanePts=poly.meshes[0].points;
let maxTurn=0;
for(let i=1;i<lanePts.length-1;i++){
  const a=Math.atan2(lanePts[i].z-lanePts[i-1].z, lanePts[i].x-lanePts[i-1].x);
  const b=Math.atan2(lanePts[i+1].z-lanePts[i].z, lanePts[i+1].x-lanePts[i].x);
  maxTurn=Math.max(maxTurn, Math.abs(Math.atan2(Math.sin(b-a), Math.cos(b-a))));
}
ok(maxTurn<0.7, 'the continuous lane stays smooth instead of jagged patches');

const gSrc=fs.readFileSync('./js/grounded.js','utf8');
ok(/door\.x,door\.z,civic/.test(gSrc), 'farm haul paths start at the plot edge, not the crop centre');
const seedSrc=fs.readFileSync('./js/seedworld.js','utf8');
ok(/buildPoly/.test(seedSrc)&&/settlement\.farms/.test(seedSrc), 'lanes use the continuous builder and avoid farm plots');
ok(/snow\?/.test(seedSrc)||/snow\?\[/.test(seedSrc), 'snow towns use lighter roof colours');

const banned=/\b(Federation|Starfleet|warp core|Jefferies tubes|phaser|structural integrity field|inertial dampers|warp points|turbolift|astromech|droid)\b/i;
const scan=['js/flagship.js','js/gravity.js','js/npcbots.js','js/game.js','index.html'].map(p=>fs.readFileSync(p,'utf8')).join('\n');
ok(!banned.test(scan), 'batch 9 text stays clear of restricted franchise terms');
ok(/js\/npcbots\.js/.test(fs.readFileSync('./index.html','utf8')), 'the game loads the independent bot module');
ok(/deckLift/.test(flagSrc)&&/coreServiceShaft/.test(flagSrc), 'interior lifts and shafts keep original names');

const ctx={console};
ctx.window=ctx; ctx.globalThis=ctx;
ctx.document={
  createElement(){ return {style:{}, width:8, height:8, classList:{add(){},remove(){}}, appendChild(){}, setAttribute(){}, getContext(){ return {fillStyle:'', font:'', fillRect(){}, fillText(){}, strokeRect(){}, beginPath(){}, arc(){}, fill(){}, stroke(){}, ellipse(){}, moveTo(){}, lineTo(){}, closePath(){}, save(){}, restore(){}, translate(){}, rotate(){}, textAlign:''}; }}; },
  body:{appendChild(){}, classList:{add(){},remove(){},contains(){return false}}}
};
vm.createContext(ctx);
function load(p){ vm.runInContext(fs.readFileSync(p,'utf8'), ctx, {filename:p}); }
['vendor/three-r170.min.js','js/hero.js','js/planet.js','js/lumber.js','js/ores.js','js/gravity.js','js/townbase.js','js/roads.js','js/curves.js','js/portals.js','js/grounded.js','js/houses.js','js/recipes.js','js/threat.js','js/seedworld.js','js/npcbots.js'].forEach(load);
const scene=new ctx.THREE.Scene();
const reg={};
ctx.PLANET.setSeed('mori');
ctx.SEEDWORLD.init({scene, mobile:true, v2height:()=>0, stage:id=>reg[id]||0, explored:()=>true, guildId:()=>ctx.PLANET.startRegion(), tf:null, clock:()=>40, siteHook:()=>{}, houseCell:()=>4});
for(let i=0;i<ctx.PLANET.COUNT;i++) reg[i]=4;
function frame(id){ ctx.SEEDWORLD.setFrame(id, false); return ctx.SEEDWORLD.F; }

const tora=frame(26);
ok(!tora.siteError, 'Toraestead / region 26 builds: '+(tora.siteError||'ok'));
ok(tora.city&&tora.city.name==='Toraestead', 'region 26 is Toraestead');
ok((tora.gradeLines||[]).length>=1, 'region 26 lanes grade into the terrain');
const karu=frame(818);
ok(!karu.siteError&&karu.keep, 'Karuholm / region 818 renders a keep');
ok(karu.city&&karu.city.name==='Karuholm', 'region 818 is Karuholm');
const farms=(karu.settlement&&karu.settlement.farms)||[];
ok(farms.length>=1, 'Karuholm has farm plots');
if(farms[0]&&farms[0].door){
  const d=Math.hypot(farms[0].door.x-farms[0].x, farms[0].door.z-farms[0].z);
  ok(d>2.2, 'the Karuholm farm door sits outside the reed-cane plot');
}
if(farms[0]){
  let hit=0;
  (karu.curve||[]).forEach(s=>{
    const mx=(s[0]+s[2])/2, mz=(s[1]+s[3])/2;
    if(Math.hypot(mx-farms[0].x, mz-farms[0].z)<2.2) hit++;
  });
  ok(hit<3, 'lane ribbons stay out of the Karuholm farm centre');
}
const gal=frame(617);
ok(!gal.siteError&&gal.keep, 'Galreach / region 617 renders a keep');
ok(gal.city&&gal.city.name==='Galreach', 'region 617 is Galreach');
ok(gal.keep.userData&&gal.keep.userData.noCull, 'the Galreach keep is marked so a dark slab cannot cull the view');

console.log('tests_batch9: '+n+' checks passed');
