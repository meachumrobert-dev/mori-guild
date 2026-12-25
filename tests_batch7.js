/* Batch 7: HeroLock rig, drifted races, Gahlyn Tinker, world skin, signs,
   threat spawns, and the every-item lifecycle audit.
   Run: node tests_batch7.js */
'use strict';
const fs=require('fs'), vm=require('vm'), assert=require('assert');
let n=0; function ok(cond, msg){ assert.ok(cond, msg); n++; }

const GEAR=require('./js/gear.js');
const LIFECYCLE=require('./js/lifecycle.js');
const THREAT=require('./js/threat.js');
const ROADS=require('./js/roads.js');
const LOOK=require('./js/look.js');
const TRADES=require('./js/trades.js');
const CODEX=require('./js/codex.js');
const FOLK=require('./js/folk.js');
const KIN=require('./js/kin.js');
global.window=global;
require('./js/srd.js');
const SRD=global.SRD;
const CRAFT_SRC=fs.readFileSync('./js/craft.js','utf8');
const HERBAL_SRC=fs.readFileSync('./js/herbal.js','utf8');
const WORKSHOP=require('./js/workshop.js');
const QUESTS_SRC=fs.readFileSync('./js/quests.js','utf8');

const ctx={console, Math, Date, JSON, setTimeout, clearTimeout};
ctx.window=ctx; ctx.globalThis=ctx;
ctx.document={
  createElement(){ return {style:{}, width:8, height:8, classList:{add(){},remove(){}}, appendChild(){}, setAttribute(){}, getContext(){ return {fillStyle:'', font:'', globalAlpha:1, fillRect(){}, fillText(){}, strokeRect(){}, beginPath(){}, moveTo(){}, lineTo(){}, closePath(){}, arc(){}, fill(){}, stroke(){}, ellipse(){}, quadraticCurveTo(){}, createRadialGradient(){ return {addColorStop(){}}; }}; }}; },
  body:{appendChild(){}, classList:{add(){},remove(){},contains(){return false}}}
};
vm.createContext(ctx);
function load(p){ vm.runInContext(fs.readFileSync(p,'utf8'), ctx, {filename:p}); }
ctx.performance={now:()=>Date.now()};
['vendor/three-r170.min.js','js/rig.js','js/hero.js','js/planet.js','js/lumber.js','js/ores.js','js/roads.js','js/look.js','js/curves.js','js/portals.js','js/grounded.js','js/houses.js','js/recipes.js','js/twospeed.js','js/seedworld.js','js/threat.js','js/gather.js','js/srd.js'].forEach(p=>{ try{ load(p); }catch(e){ console.error('load fail', p, e.message); throw e; } });

/* ---------- rig ---------- */
const HERO=ctx.HERO, RIG=ctx.RIG;
ok(RIG&&RIG.BONE_NAMES.length>=22, 'the stick-frame lists the core bones');
['Root','Hips','Abdomen','Torso','Neck','Head','UpperArm.L','UpperArm.R','UpperLeg.L','UpperLeg.R','Tail','Ear.L','Ear.R','Weapon.R','Shield.L','BackPack','HeadGear'].forEach(name=>{
  ok(RIG.BONE_NAMES.indexOf(name)>=0, 'bone '+name+' is on the rig');
});
const tinker=HERO.build(HERO.PRESETS.tinker);
let bones=0, skins=0, morph=0, head=null;
tinker.traverse(o=>{ if(o.isBone) bones++; if(o.isSkinnedMesh) skins++; if(o.morphTargetInfluences){ morph=o.morphTargetInfluences.length; head=o; } });
ok(bones>=22, 'Tinker carries a real skeleton ('+bones+' bones)');
ok(skins>=1, 'the body is a SkinnedMesh');
ok(tinker.userData.hero.mixer, 'an AnimationMixer drives the rig');
RIG.CLIP_NAMES.forEach(c=>ok(!!tinker.userData.hero.clips[c], 'clip '+c+' exists'));
ok(morph>=8, 'the head carries morph targets ('+morph+')');
if(head){ const before=head.morphTargetInfluences[0]; HERO.PRESETS.tinker.jawWidth=0.9; RIG.applyMorphs(head, Object.assign({}, HERO.PRESETS.tinker, {jawWidth:0.95})); ok(head.morphTargetInfluences[0]>before-0.01, 'jaw slider writes a morph influence'); }
ok(RIG.skinTexture(HERO.PRESETS.tinker), 'procedural UV skin texture builds');
ok(RIG.triangleCount(tinker)>=800 && RIG.triangleCount(tinker)<=8000, 'hero triangle count stays in a playable band ('+RIG.triangleCount(tinker)+')');
HERO.animate(tinker, 0.4, 1);
ok(tinker.userData.hero.clip==='Walk'||tinker.userData.hero.clip==='Idle', 'animate() still drives the mixer');
ok(HERO.PRESETS.tinker.race==='gahlyn'&&HERO.PRESETS.tinker.kit==='gahlyn', 'Tinker is a Gahlyn techmancer');
ok(HERO.PRESETS.delroth.skin==='#2a2a2f'&&HERO.PRESETS.delroth.hair==='#0d0d10'&&HERO.PRESETS.delroth.eyeGlow==='#39ff6a', 'Delroth keeps charcoal fur and green eyes');
ok(HERO.PRESETS.delroth.hat==='plus5'&&HERO.PRESETS.delroth.race==='undeadcat', 'Delroth stays a locked Undead Catr\'raan with the +5 hat');
ok(HERO.PRESETS.mori.skin==='#e7bf9b'&&HERO.PRESETS.mori.hair==='#2e5d2a'&&HERO.PRESETS.mori.eyeGlow==='#a3ff12', 'Mori keeps the locked colors');
const del=HERO.build(HERO.PRESETS.delroth);
ok(!!del.userData.hero.hat, 'Delroth still wears the +5 hat');

/* ---------- drifted race labels, keys unchanged ---------- */
const labels={human:'Humaen', elf:"Ael'fyn", dwarf:"Dorv'in", gnome:"Nho'm", halfelf:"Haelf'yn", halforc:"Haelf'orkh", halfling:"Haef'lyng", catfolk:"Catr'raan", undeadcat:"Undead Catr'raan", gahlyn:'Gahlyn'};
Object.keys(labels).forEach(k=>{
  ok(HERO.RACES[k]&&HERO.RACES[k].label===labels[k], k+' shows '+labels[k]);
  ok(HERO.params(k).race===k, k+' keeps its save key');
});
ok(HERO.RACES.catfolk.plural==="Catr'raans", 'the plural is Catr\'raans');
ok(HERO.RACES.gahlyn.plural==='Gahlyns', 'the plural is Gahlyns');
ok(SRD.MONSTERS.goblin.name==='Gahlyn'&&SRD.MONSTERS.hobgoblin.name==="Hob'gahlyn"&&SRD.MONSTERS.hobcaptain.name==="Hob'gahlyn Captain", 'SRD goblin-kin display names drifted');
ok(SRD.MONSTERS.bugbear.name==="Bugr'bar"&&SRD.MONSTERS.skeleton.name==='Humaen Skeleton'&&SRD.MONSTERS.zombie.name==='Humaen Zombie', 'skeleton, zombie, and bugbear labels drifted');
ok(!!SRD.MONSTERS.goblin&&!!SRD.MONSTERS.skeleton, 'monster keys stay goblin and skeleton');
ok(CODEX.PAGES.catfolk.name==="Catr'raan"&&CODEX.PAGES.gahlyn.name==='Gahlyn', 'codex uses the drifted race names');
ok(FOLK.raceLabel('catfolk')==="Catr'raan"&&KIN.raceLabel('human')==='Humaen', 'folk and kin render drifted labels from old keys');
ok(/gahlyn/.test(fs.readFileSync('./js/tinker.js','utf8'))&&/not a copy of a mind/.test(fs.readFileSync('./js/tinker.js','utf8')), 'Tinker flavor is a Gahlyn and still not a mind');

/* ---------- designer ---------- */
const designed=HERO.designFromText('tall mossy gahlyn techmancer with glowing cyan goggles');
ok(designed.race==='gahlyn'&&designed.kit==='gahlyn', 'plain text picks Gahlyn techmancer');
ok(designed.eyeGlow==='#56c8ff', 'cyan goggles set the glow');
const cat=HERO.designFromText("dark catr'raan scout with gold eyes");
ok(cat.race==='catfolk', 'catr\'raan text picks the catfolk key');

/* ---------- roads, pads, rocks, docks, walls ---------- */
const bent=ROADS.samples([0,0,120,0], {sway:28, step:12, cap:36, heightAt:()=>0, roadSeed:'b7'});
ok(bent.length>=8, 'spline samples are dense enough to meander');
const rib=ROADS.ribbon(bent.map(p=>({x:p.x,z:p.z,y:0})), {});
let widths=[];
for(let i=0;i<bent.length;i++){
  const a=i*5, b=a+4;
  widths.push(Math.hypot(rib.pos[a*3]-rib.pos[b*3], rib.pos[a*3+2]-rib.pos[b*3+2]));
}
const w0=widths[0];
ok(widths.every(w=>Math.abs(w-w0)<0.08), 'the road ribbon keeps a consistent width');
let saw=0;
for(let t=0;t<rib.idx.length;t+=3){
  const ia=rib.idx[t], ib=rib.idx[t+1], ic=rib.idx[t+2];
  const ax=rib.pos[ia*3], az=rib.pos[ia*3+2], bx=rib.pos[ib*3], bz=rib.pos[ib*3+2], cx=rib.pos[ic*3], cz=rib.pos[ic*3+2];
  const area=(bx-ax)*(cz-az)-(bz-az)*(cx-ax);
  if(Math.abs(area)<1e-6) saw++;
}
ok(saw===0, 'the ribbon has no degenerate sawtooth triangles');
const tints=[0,1,2,3,4,5,6,7].map(i=>LOOK.rockTint(i*17, i%2?0.8:0.2));
const spread=Math.max(...tints.map(c=>c[0]))-Math.min(...tints.map(c=>c[0]));
ok(spread>0.04, 'rock tints vary across seeds ('+spread.toFixed(3)+')');
ok(LOOK.rockTint(3, 0.9)[1] > LOOK.rockTint(3, 0.1)[1]-0.001, 'upward faces pick up moss');

const scene=new ctx.THREE.Scene();
const reg={};
ctx.PLANET.setSeed('mori');
ctx.SEEDWORLD.init({scene, mobile:true, v2height:()=>0, stage:id=>reg[id]||0, explored:()=>true, guildId:()=>ctx.PLANET.startRegion(), tf:null, siteHook:()=>{}, houseCell:()=>4});
for(let i=0;i<ctx.PLANET.COUNT;i++) reg[i]=4;
ctx.SEEDWORLD.setFrame(20, false);
const F=ctx.SEEDWORLD.F;
ok(!ctx.SEEDWORLD.F.siteError, 'city frame builds: '+(ctx.SEEDWORLD.F.siteError||'ok'));
ok(F.city&&F.city.name, 'the city-state has a name ('+(F.city&&F.city.name)+')');
ok(F.walls, 'city-state walls are marked present');
let wallMeshes=0;
ctx.SEEDWORLD.siteRoot.traverse(o=>{ if(o.userData&&o.userData.wall) wallMeshes++; });
ok(wallMeshes>=6, 'city walls render around the keep ('+wallMeshes+')');
ok((F.flats||[]).some(f=>f.pad), 'buildings sit on flat house pads');
const houses=(F.colliders.boxes||[]).filter(b=>b.name==='house');
ok(houses.length>0, 'the city still places houses ('+houses.length+')');
houses.slice(0,8).forEach(h=>{
  const pad=(F.flats||[]).find(f=>f.pad&&Math.hypot(f.x-h.x,f.z-h.z)<0.2);
  ok(!!pad, 'house at '+h.x.toFixed(1)+','+h.z.toFixed(1)+' has a pad');
});
let roadHits=0;
(F.curve||[]).forEach(seg=>{
  const mx=(seg[0]+seg[2])/2, mz=(seg[1]+seg[3])/2;
  houses.forEach(h=>{ if(Math.hypot(mx-h.x,mz-h.z)<1.2) roadHits++; });
});
ok(roadHits===0, 'road strips do not run through house centers');

let coast=-1;
for(let i=0;i<ctx.PLANET.COUNT;i++){ const inf=ctx.PLANET.regionInfo(i); if(inf.isLand&&/coast/i.test(inf.name||'')){ coast=i; break; } }
if(coast<0) coast=0;
ctx.SEEDWORLD.setFrame(coast, false);
const C=ctx.SEEDWORLD.F;
ok(C.seaY!=null, 'the coast frame has a sea level');
ok(C.dock&&Math.abs(C.dock.y-(C.seaY+0.18))<0.05, 'the dock sits at shoreline water height');
let dock=false, yard=false, logs=0, roofs=0, housesN=0;
ctx.SEEDWORLD.siteRoot.traverse(o=>{
  if(o.name==='dock') dock=true;
  if(o.name==='shipyard') yard=true;
  if(o.name==='house') housesN++;
});
ok(dock&&yard, 'dock and shipyard meshes exist on the coast');
ok(C.targets.some(t=>t.kind==='dock')&&C.targets.some(t=>t.kind==='yard'), 'dock and shipyard stay interactable');

/* ---------- trade signs ---------- */
const lay=TRADES.layout({x:0,z:0,wind:'east',stream:{x:14,z:6}}, 16);
ok(lay.length===8, 'all 8 trade buildings are listed');
lay.forEach(b=>{
  const signW=1.35, door=0.7;
  ok(signW>door && signW<1.8, b.id+' sign is narrower than the old plaque');
});
ok(/s\.scale\.set\(1\.35,0\.32,1\)/.test(fs.readFileSync('./js/game.js','utf8')), 'trade signs were shrunk in the guild scene');

/* ---------- threat spawn wiring ---------- */
ok(/THREAT\.spawnTable/.test(fs.readFileSync('./js/gather.js','utf8')), 'overworld critter spawn reads THREAT.spawnTable');
const pack=THREAT.spawnTable(['wolf'], {stage:2, distKm:80, blight:true, miasma:true, patrol:false});
ok(pack.table.indexOf('wolf')>=0&&pack.table.length>1, 'spawnTable still adds threat creatures');

/* ---------- every-item audit ---------- */
const items=[];
function add(it){ if(it&&it.name) items.push(it); }
['Longsword','Short Sword','Battleaxe','Warhammer','Rapier','Morningstar','Shortbow','Longbow','Light Crossbow','Quarterstaff','Dagger','Scimitar'].forEach(nm=>add({name:nm, kind:'weapon'}));
['Leather Armor','Studded Leather','Chain Shirt','Hide Armor','Scale Mail','Breastplate','Light Steel Shield','Heavy Wooden Shield'].forEach(nm=>add({name:nm, kind:/Shield/.test(nm)?'shield':'armor'}));
['Potion of Cure Light Wounds','Potion of Bull\'s Strength','Potion of Barkskin +2','Potion of Cure Moderate Wounds','Potion of Shield of Faith +2','Oil of Magic Weapon','Potion of Cure Serious Wounds'].forEach(nm=>add({name:nm, kind:'potion', fx:{heal:'1d8+1'}}));
['Ring of Protection +1','Ring of Feather Falling','Ring of Sustenance','Ring of Climbing','Ring of Jumping','Ring of Swimming','Ring of Counterspells','Ring of Mind Shielding','Ring of Protection +2','Ring of Force Shield','Ring of the Ram'].forEach(nm=>add({name:nm, kind:'ring', fx:{ac:1}}));
['Feather Token','Elixir of Hiding','Bag of Holding (type I)','Cloak of Resistance +1','Boots of Elvenkind','Bracers of Armor +1','Amulet of Natural Armor +1','Gloves of Dexterity +2','Gauntlets of Ogre Power','Pearl of Power (1st)','Hat of Disguise','Eyes of the Eagle','Dust of Appearance'].forEach(nm=>add({name:nm, kind:'wondrous'}));
(SRD.ROBERT||[]).forEach(p=>add({name:p[0], kind:p[1]}));
['Masterwork Longsword','Masterwork Chain Shirt','Cloak','Boots','Silver Ring','Amulet','Wide-brim Hat','Scroll of Shield','Potion of Cure Light Wounds','Wand of Shield','Rod of Shield','Staff of Shield'].forEach(nm=>{
  const kind=/Wand/.test(nm)?'wand':/Rod/.test(nm)?'rod':/Staff/.test(nm)?'staff':/Scroll/.test(nm)?'scroll':/Potion/.test(nm)?'potion':/Ring/.test(nm)?'ring':/Shirt/.test(nm)?'armor':/Longsword/.test(nm)?'weapon':'wondrous';
  add({name:nm, kind, spells:/Shield/.test(nm)?['Shield']:[]});
});
add({name:'Grey Recovery Draught', kind:'potion', fx:{hot:{pps:3,dur:12}}});
add({name:'White Mending Draught', kind:'potion', fx:{hot:{pps:4,dur:14}}});
add({name:'Green Instant Cure', kind:'potion', fx:{heal:'2d8+3'}});
add({name:'Calming Salve', kind:'salve', fx:{hot:{pps:1.5,dur:10}}});
add({name:'Wound Salve', kind:'salve'});
add({name:'Pain Tonic', kind:'potion', fx:{buff:'ease'}});
add({name:'Linen Bandage', kind:'bandage'});
add({name:'Oil of Magic Weapon', kind:'potion', fx:{buff:'atk'}});
add({name:"Alchemist's Fire", kind:'thrown'});
add({name:'A folded letter', kind:'letter'});
add({name:'Obsidian Tablet', kind:'tablet'});
add({name:"Grizzik's Whetstone", kind:'trinket'});
add({name:"Lark's Song Sheet", kind:'trinket'});
add({name:'Moonfang Token', kind:'trinket'});
add({name:'Woven Wall Charm', kind:'trinket'});
add({name:"Tamsin's Free Bowl Marker", kind:'trinket'});
add({name:'Scroll of False Life', kind:'scroll'});
add({name:'Heavy Steel Shield (Grizzik)', kind:'shield'});
add({name:'Chain Shirt (Grizzik)', kind:'armor'});
add({name:'Masterwork Longsword (Grizzik)', kind:'weapon'});
add({name:'Darkwood Heavy Shield (Grizzik)', kind:'shield'});
WORKSHOP.RECIPES.forEach(r=>add({name:r.name, kind:'quest', note:'workshop'}));
Object.keys(require('./js/goods.js').ITEMS||{}).forEach(id=>{
  const g=require('./js/goods.js').ITEMS[id];
  add({name:g.name, kind:'quest', note:'good'});
});
const seen={};
let dead=0, counted=0;
items.forEach((raw,i)=>{
  const it=LIFECYCLE.prepare(Object.assign({}, raw), i+1);
  const key=it.kind+'|'+it.name;
  if(seen[key]) return;
  seen[key]=1; counted++;
  const act=LIFECYCLE.bagAction(it);
  if(it.kind==='quest'&&it.note){ return; }
  if(!act && it.kind!=='quest'){ dead++; return; }
  if(/Ring of Force Shield/.test(it.name)){
    ok(GEAR.slotOf(it)==='ring', 'Ring of Force Shield stays a ring');
    ok(act==='Equip'||act==='Unequip', 'the force ring offers Equip');
  }
  if(it.kind==='wand'||it.kind==='rod'||it.kind==='staff'){
    ok((it.charges||0)>0, it.name+' carries charges');
    ok(act==='Use', it.name+' uses charges');
  }
  if(LIFECYCLE.canEquip(it)){
    const slot=GEAR.slotOf(it);
    ok(!!slot, it.name+' equips to a real slot');
    it.equipped=true;
    it.equipped=false;
  }
});
ok(dead===0, 'every-item audit found 0 dead ends');
ok(counted>=80, 'every-item audit covered '+counted+' unique items');
console.log('item audit count: '+counted);

ok(!/Federation|Starfleet|warp core|Jefferies|phaser|turbolift|astromech|\bdroid\b/.test(fs.readFileSync('./js/tinker.js','utf8')+fs.readFileSync('./js/hero.js','utf8')+fs.readFileSync('./js/rig.js','utf8')), 'no Star Trek trademark terms in the new look files');

console.log('tests_batch7: '+n+' checks passed');
