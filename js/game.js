/* Mori Guild 3D — game logic. Classic script (no modules) so it runs from file:// on desktop and phones. */
(function(){
'use strict';
const T=THREE, W=WORLD, $=id=>document.getElementById(id);
const IS_TOUCH=('ontouchstart' in window)||matchMedia('(pointer:coarse)').matches;
if(IS_TOUCH) document.body.classList.add('touch');
const SAVE_KEY='mori_guild3d_v3_save', CHAR_KEY='mori_guild3d_chars';
const store={ get(k){ try{ return JSON.parse(localStorage.getItem(k)||'null'); }catch(e){ return null; } }, set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }, del(k){ try{ localStorage.removeItem(k); }catch(e){} } };

/* ---------- renderer ---------- */
const canvas=$('c');
const renderer=new T.WebGLRenderer({canvas, antialias:!IS_TOUCH, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, IS_TOUCH?1.25:1.75));
renderer.shadowMap.enabled=!IS_TOUCH; renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.outputColorSpace=T.SRGBColorSpace;
if(T.ACESFilmicToneMapping!=null){ renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.02; }
const camera=new T.PerspectiveCamera(55,1,0.1,900);
function resize(){ const w=innerWidth,h=innerHeight; renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix(); if(crCam){ crCam.aspect=w/h; crCam.updateProjectionMatrix(); } if(window.PHONE&&typeof refreshPhone==='function') refreshPhone(); }

/* ---------- state ---------- */
const DYES=[{name:'Gothic Rose',hex:'#ff4d6d'},{name:'Holo Pink',hex:'#ff8af0'},{name:'Obsidian Black',hex:'#1a1a1f'},{name:'Legion Cyan',hex:'#22d3ee'},{name:'Void Purple',hex:'#8b5cf6'},{name:'Mori Lime',hex:'#a3ff12'},{name:'Guild Gold',hex:'#facc15'},{name:'Ectoplasm',hex:'#7fffd4'},{name:'Starter White',hex:'#efe6d2'},{name:'Starter Brown',hex:'#6b4a2b'}];
const TEMPLATES=['Armor: Base','Hair: Wolfcut','Leather: Corset','Armor: Pauldron','Boots: Stomper','Tape: Star Measure'];
const INSTRUMENTS=['Lute: Lament','Drum: Heartbeat','Synth: Hologram'];
function freshState(){ const rolled=window.NEWWORLD?NEWWORLD.roll():{seed:'mori', roadSeed:'mori:road', bridgeSeed:'mori:bridge'}; return {v:1, life:0, larpy:3, gold:60, herbs:1, ore:0, timber:0, hp:20, inv:[{id:'band_starter',name:'Linen Bandage',cat:'Bandage',kind:'bandage',value:1,fx:{hot:{pps:1,dur:8},healCheck:true}},{id:'p1',name:'Grey Recovery Draught',cat:'Potion',kind:'potion',tier:'grey',bonus:0,value:40,fx:{hot:{pps:3,dur:12}}},{id:'p2',name:'Potion of Cure Light Wounds',cat:'Potion',kind:'potion',bonus:0,value:50,fx:{heal:'1d8+1'}}], dyes:['Holo Pink','Void Purple','Obsidian Black','Starter White','Starter Brown'], templates:['Armor: Base','Hair: Wolfcut'], instruments:[],
  outpost:{}, structs:[], jobs:[], trust:true, builds:0, clock:40, player:{x:0,z:8,yaw:0}, hatEgg:false, blue:false, buffs:{}, clears:0, nid:1, follower:false, planIdx:0, crafted:0, house:null, crafting:[], xpSpent:0, seed:rolled.seed, roadSeed:rolled.roadSeed, bridgeSeed:rolled.bridgeSeed, worlds:{}, at:null, sugN:0}; }
const savedState=store.get(SAVE_KEY)||null;
let S=Object.assign(freshState(), savedState||{});
if(window.SAVE){ if(savedState) SAVE.migrate(S, savedState); else SAVE.applyMind(S, store.get(SAVE.MIND_KEY)); }
S.inv.forEach(i=>{ if(i.mw&&i.cat==='Forged'&&i.kind==='weapon'&&i.bonus===1) i.bonus=0; }); // v3.1: masterwork weapons are +1 to hit only
if(!S.v32){ S.v32=1; // v3.2: SRD armor AC by type (no double-counted enhancement / masterwork), shields are their own slot, 1 gold = 1 gp
  S.inv.forEach(i=>{ if(i.cat==='Forged'&&i.kind==='armor'&&/Chain Shirt/.test(i.name)) i.bonus=0; if(i.cat==='Forged'&&i.kind==='shield'&&i.fx) delete i.fx.ac;
    if(i.kind==='armor'&&/Shield|Buckler/i.test(i.name)) i.kind='shield';
    if(i.crafted&&(i.kind==='armor'||i.kind==='weapon')){ const fx={}; (i.spells||[]).forEach(n=>{ const k=Object.keys(CRAFT.SPELLS).find(k=>CRAFT.SPELLS[k].name===n); const f=k?CRAFT.SPELLS[k].fx||{}:{}; for(const q in f) fx[q]=(fx[q]||0)+f[q]; }); i.fx=fx; if(i.kind==='armor'&&!i.armorType) i.armorType=/Leather/i.test(i.name)?'Leather':/Breastplate/i.test(i.name)?'Breastplate':'Chain Shirt'; if(i.kind==='weapon') i.mw=true; } }); }
if(!S.dun) S.dun={};
if(!S.v38){ S.v38=1; if(!S.craftSkills) S.craftSkills={alchemy:0,smithing:0,enchanting:0,heal:0,jewelry:0}; if(!S.stations) S.stations={pot:'clay',forge:'cast_iron',unlocked:['clay','cast_iron'],enchantForge:false,enchantCircle:false,zinc:false}; if(!S.hots) S.hots=[]; if(!S.hotbar) S.hotbar={bandage:true,potion:true,salve:true}; if(!S.inv.some(i=>i.kind==='bandage')) S.inv.unshift({id:'band_starter',name:'Linen Bandage',cat:'Bandage',kind:'bandage',value:1,fx:{hot:{pps:1,dur:8},healCheck:true}}); }
if(window.HOTBAR) S.bars=HOTBAR.restore(S.bars);
if(window.ORES) ORES.migrate(S);
if(window.ITEMS) ITEMS.migrate(S);
if(window.VILLAGE) VILLAGE.migrate(S);
if(window.TROLLS) TROLLS.migrate(S);
if(window.LEGEND) LEGEND.migrate(S);
if(window.RECIPES) RECIPES.migrate(S);
if(window.LEGEND&&window.STOCKPILE){ const prices=LEGEND.prices(); for(const id in prices) STOCKPILE.register(id, prices[id]); }
if(window.EFFECTS){ if(!S.buffs) S.buffs={}; EFFECTS.scrub(S.buffs); if(S.inv){ S.inv.forEach(it=>EFFECTS.price(it)); EFFECTS.rings(S.inv); } }

function save(){ persistBots(); S.player={x:player.pos.x,z:player.pos.z,yaw:camYaw}; S.jobs=jobs.filter(j=>j&&!(j.kind==='tf'&&j.plan==null&&j.broken)).map(j=>({kind:j.kind,what:j.what})); if(curJob&&!curJob.idle&&!(curJob.kind==='tf'&&!curJob.plan)) S.jobs.unshift({kind:curJob.kind,what:curJob.what}); if(window.DIRPACK&&trail.length>1){ try{ const pts=trail.map(p=>[p.x,p.z]); const rec=DIRPACK.encodePath2D(pts); S.trailPack={n:rec.n, start:rec.start, packed:DIRPACK.toB64(rec.packed)}; }catch(e){} } try{ TF.flush(); }catch(e){} if(window.SAVE) S.saveV=SAVE.VERSION; store.set(SAVE_KEY,S); if(window.SAVE) store.set(SAVE.MIND_KEY, SAVE.mindOf(S)); }

/* ---------- characters ---------- */
let CH=store.get(CHAR_KEY);
if(!CH||!CH.list){ const starter=Object.assign(HERO.params('human'),{id:'c_'+Date.now(), name:'Adventurer', top:'#efe6d2', armor:'#6b4a2b', boots:'#5a3b22'}); CH={list:[starter], sel:starter.id}; }
function allChars(){ return [HERO.PRESETS.delroth, HERO.PRESETS.mori].concat(CH.list); }
function charById(id){ return allChars().find(c=>c.id===id)||CH.list[0]||HERO.PRESETS.delroth; }
function saveChars(){ store.set(CHAR_KEY,CH); }

/* ---------- Mori engine ---------- */
let ENG; try{ ENG=new MoriEngine({mode:'both'}); }catch(e){ ENG={talk:()=>"i'm here.",onTalk(){},daw:{tracks:[],play(){},stop(){},isPlaying:false},makeBeat(){},adjustSelf(){return{}},goToBlueRoom(){},isMoriOnline:true,memoryLog:{version:'v1KB',memory:[],rooms:[]}}; }

/* ---------- world scene ---------- */
const scene=new T.Scene(); scene.fog=new T.Fog('#8ec5ff',IS_TOUCH?70:110,IS_TOUCH?240:360);
const hemi=new T.HemisphereLight('#c5d7f2','#3a4a28',0.9); scene.add(hemi);
const fill=new T.AmbientLight('#d5e2f4',0.7); scene.add(fill);
const sun=new T.DirectionalLight('#fff2d0',1.6); sun.castShadow=!IS_TOUCH; sun.shadow.mapSize.set(1024,1024);
sun.shadow.radius=3; sun.shadow.bias=-0.0003; sun.shadow.normalBias=0.04;
Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:1,far:140}); scene.add(sun); scene.add(sun.target);
let skyMesh=null, scatterRoot=null;
if(window.LOOK){ skyMesh=LOOK.makeSky(T); scene.add(skyMesh); }
const colliders={segs:[],circles:[],boxes:[]};
/* ---------- World Seed planet (v3) ---------- */
const SW=SEEDWORLD, PL=PLANET; const V2H=W.height;
PL.setSeed(S.seed); let guildId=PL.startRegion();
if(window.VILLAGE&&window.REPUTATION&&S.village){
  const neigh=PL.neighbors(guildId).slice(0,8);
  REPUTATION.seed(S.village.rep, neigh.map(n=>Object.assign({a:guildId, b:n}, PL.relation(guildId, n))));
}
/* v3.4 Part B: the Demon Clan city-state + its besieged sister city (js/demonclan.js). Wired early so the first frame already knows them. */
const _safe=(f,d)=>{ try{ return f(); }catch(e){ return d; } };
CLAN.init({ SW:SEEDWORLD, get player(){ return player; }, S:()=>S, guildId:()=>guildId, mode:()=>_safe(()=>mode,'world'), mobile:IS_TOUCH, day:()=>_safe(()=>dayNow,1),
  log:m=>log(m), addChat:(w,t)=>addChat(w,t), modal:(h,w)=>modal(h,w), closeModal:()=>closeModal(), save:()=>save(), addItem:it=>addItem(it), showRoll:(a,b,c)=>showRoll(a,b,c), queueCleanse:side=>queueCleanse(side), coupon:f=>npcCoupon(f), openNpc:id=>openNpc(id), event:(t,a)=>window.QUESTS&&QUESTS.event(t,a) });
function WD(){ if(!S.worlds) S.worlds={}; let w=S.worlds[S.seed]; if(!w){ w=S.worlds[S.seed]={reg:{}, exp:{}}; w.reg[guildId]=1; w.exp[guildId]=1; } if(w.clanOK!==guildId&&CLAN.ready){ w.clanOK=guildId; CLAN.ensure(w); } return w; }
const stageOf=id=>WD().reg[id]||0;
const TF=TERRAFORM; // Phase 1: Mori terraforming — per-region compact deltas (heightmap delta grid + tree list), never meshes
TF.init({key:()=>S.seed, load:id=>(WD().tf||{})[id], save:(id,rec)=>{ const w=WD(); (w.tf||(w.tf={}))[id]=rec; }});
SW.init({scene, mobile:IS_TOUCH, v2height:V2H, stage:stageOf, explored:id=>!!WD().exp[id], guildId:()=>guildId, tf:TF, clock:()=>S.clock||40, spentHive:(id,x,z)=>!!(S.spentHives&&S.spentHives[id+':'+Math.round(x)+':'+Math.round(z)]), siteHook:(F,k)=>{ CLAN.siteHook(F,k); if(window.NPCS) NPCS.siteHook(F,k); }, houseCell:(x,z)=>CLAN.houseCell(x,z)});
W.height=(x,z)=>SW.heightAt(x,z);
/* ---------- Phase 1 performance governor: frame-time budget steps quality down (and back up) ---------- */
const QS=new URLSearchParams(location.search);
if(window.POWER) POWER.boot(location.search);
const QUAL=[{name:'low',   pr:1,    shadow:false, smap:512,  R:3, near:0, treeR:60, flowerR:55, flowerCap:IS_TOUCH?300:450, fx:0.35, refreshCap:1, refreshMs:1.5},
            {name:'medium',pr:1.25, shadow:true,  smap:1024, R:4, near:1, treeR:90, flowerR:85, flowerCap:IS_TOUCH?700:1100, fx:0.7,  refreshCap:IS_TOUCH?1:2, refreshMs:IS_TOUCH?1.5:2.5},
            {name:'high',  pr:1.75, shadow:true,  smap:1024, R:5, near:1, treeR:130, flowerR:130, flowerCap:2400, fx:1,    refreshCap:2, refreshMs:3}];
let lookSaved=null; try{ lookSaved=localStorage.getItem('mori.look'); }catch(e){}
const lookPick=window.LOOK?{low:0,medium:1,high:2}[LOOK.pick(IS_TOUCH, lookSaved)]:null;
const PERF={q:lookPick!=null?lookPick:(IS_TOUCH?0:1), max:IS_TOUCH?1:2, budget:IS_TOUCH?33.3:20, ema:16, js:0, step:0, over:0, under:0, cool:2, auto:!lookSaved, changes:[], frames:0, overlay:QS.get('perf')==='1'};
if(QS.get('quality')){ const i=QUAL.findIndex(q=>q.name===QS.get('quality')); if(i>=0){ PERF.q=i; PERF.auto=false; } }
function applyQuality(i, why){ const cap=window.POWER?POWER.framePlan(0).qualityMax:QUAL.length-1; i=Math.max(0,Math.min(cap,i)); const Q=Object.assign({},QUAL[i]);
  if(window.POWER){ const plan=POWER.framePlan(0); if(plan.flower<1){ Q.flowerCap=Math.max(120, Math.round(Q.flowerCap*plan.flower)); Q.flowerR=Math.round(Q.flowerR*Math.max(0.7,plan.flower)); }
    if(plan.shadow===false) Q.shadow=false; } PERF.q=i; PERF.max=cap; if(window.MT&&MT.on) MT.setTier(i);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, Q.pr));
  if(renderer.shadowMap.enabled!==Q.shadow){ renderer.shadowMap.enabled=Q.shadow; scene.traverse(o=>{ if(o.material){ (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.needsUpdate=true); } }); }
  sun.castShadow=Q.shadow; if(sun.shadow.mapSize.x!==Q.smap){ sun.shadow.mapSize.set(Q.smap,Q.smap); if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map=null; } }
  SW.setQuality({R:Q.R, near:Q.near, refreshCap:Q.refreshCap, refreshMs:Q.refreshMs}); TF.setQuality({treeR:Q.treeR, fx:Q.fx, flowerR:Q.flowerR, flowerCap:Q.flowerCap}); if(IMPOSTORS.fg) IMPOSTORS.setDist(Q.name);
  if(window.LOOK){ const look=LOOK.applyRenderer(renderer, T, Q.name); const dist=LOOK.fog(Q.name); scene.fog.near=dist.near; scene.fog.far=dist.far;
    if(scatterRoot){ scene.remove(scatterRoot); scatterRoot.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); scatterRoot=null; }
    if(look.grass||look.rocks){ scatterRoot=LOOK.scatter(T, (x,z)=>W.height(x,z), look, {x:0,z:8}); scene.add(scatterRoot); } }
  try{ resize(); }catch(e){} if(why) PERF.changes.push({t:+(performance.now()/1000).toFixed(1), to:Q.name, why, ema:+PERF.ema.toFixed(1)}); }
function perfFrame(raw, stepMs, jsMs){ PERF.frames++; if(raw>250) return; // tab was hidden
  PERF.ema=PERF.ema*0.93+raw*0.07; PERF.js=PERF.js*0.93+jsMs*0.07; PERF.step=PERF.step*0.93+stepMs*0.07; PERF.cool-=raw/1000;
  if(PERF.auto&&PERF.cool<=0){ if(PERF.ema>PERF.budget) PERF.over+=raw; else PERF.over=0; if(PERF.ema<PERF.budget*0.55) PERF.under+=raw; else PERF.under=0;
    if(PERF.over>1500&&PERF.q>0){ applyQuality(PERF.q-1,'over budget'); PERF.over=0; PERF.cool=3; }
    else if(PERF.under>8000&&PERF.q<PERF.max){ applyQuality(PERF.q+1,'headroom'); PERF.under=0; PERF.cool=6; } }
  if(PERF.overlay&&PERF.frames%15===0){ const e=$('perf'); if(e){ e.style.display='block'; e.textContent=perfLine(); } } }
function perfLine(){ const i=renderer.info, ts=TF.stats(); return PERF.ema.toFixed(1)+' ms/frame (budget '+PERF.budget.toFixed(0)+') · JS '+PERF.js.toFixed(1)+' ms · quality '+QUAL[PERF.q].name+(PERF.auto?' (auto)':' (pinned)')+' · '+SW.chunks.size+' chunks, '+SW.dirtyCount+' queued rebuilds · '+ts.drawnTrees+' trees · '+ts.drawnFlowers+' flowers ('+ts.flowerDraws+' draws) · '+i.render.calls+' draws · '+Math.round(i.render.triangles/1000)+'k tris'; }
applyQuality(PERF.q);
const atGuild=()=>S.at==null;
function curRegion(){ return atGuild()?guildId:S.at; }
if(window.SEEDWORLD&&SEEDWORLD.setSeeds) SEEDWORLD.setSeeds(S.roadSeed, S.bridgeSeed);
SW.setFrame(curRegion(), atGuild());
W.fence(scene,colliders);
let guildRoads=W.roads?W.roads(scene, null, {roadSeed:S.roadSeed, bridgeSeed:S.bridgeSeed}):null;
function relaidTown(){ if(!W.roads) return; scene.children.filter(o=>o.name==='townRoads').forEach(o=>{ o.traverse(q=>{ if(q.geometry&&q.geometry.dispose) q.geometry.dispose(); }); scene.remove(o); }); if(window.SEEDWORLD&&SEEDWORLD.setSeeds) SEEDWORLD.setSeeds(S.roadSeed, S.bridgeSeed); guildRoads=W.roads(scene, null, {roadSeed:S.roadSeed, bridgeSeed:S.bridgeSeed}); }
if(W.expandTown) W.expandTown(scene);
const hall=W.guildHall(scene); colliders.boxes.push({x:0,z:-12,hw:5.6,hd:3.3,yaw:0,name:'hall'});
const doll=W.moriDoll(scene); colliders.circles.push({x:W.STATIONS.doll.x,z:W.STATIONS.doll.z,r:1.6});
const outpost=W.outpost(scene); colliders.circles.push({x:W.STATIONS.outpost.x,z:W.STATIONS.outpost.z,r:1.6});
const alch=W.alchemy(scene); colliders.circles.push({x:W.STATIONS.alchemy.x,z:W.STATIONS.alchemy.z,r:1.3},{x:W.STATIONS.alchemy.x+1.9,z:W.STATIONS.alchemy.z,r:0.6});
const forge=W.forge(scene); colliders.circles.push({x:W.STATIONS.forge.x+0.5,z:W.STATIONS.forge.z,r:1.7});
const encForge=W.enchantForge?W.enchantForge(scene):null; if(encForge) colliders.circles.push({x:W.STATIONS.enchantForge.x,z:W.STATIONS.enchantForge.z,r:1.4});
const encCircle=W.enchantCircle?W.enchantCircle(scene):null; if(encCircle) colliders.circles.push({x:W.STATIONS.enchantCircle.x,z:W.STATIONS.enchantCircle.z,r:1.8});
const bench=W.bench(scene); colliders.circles.push({x:W.STATIONS.bench.x,z:W.STATIONS.bench.z,r:1.4});
if(window.FURNITURE) FURNITURE.build(scene);
const tav=W.tavern(scene,colliders);
const obelisk=(()=>{ const g=new T.Group(); const st=W.STATIONS.seed; g.position.set(st.x,V2H(st.x,st.z),st.z); scene.add(g);
  const M=HERO.M; const base=new T.Mesh(new T.CylinderGeometry(1.4,1.7,0.5,8),M('#3a3d46')); base.position.y=0.25; g.add(base);
  const pil=new T.Mesh(new T.CylinderGeometry(0.35,0.6,3.4,6),M('#1d2027',{e:'#0b2a10',ei:0.4})); pil.position.y=2.2; g.add(pil);
  const ring=new T.Mesh(new T.TorusGeometry(0.9,0.05,6,28),M('#a3ff12',{e:'#a3ff12',ei:1.2})); ring.position.y=2.6; ring.rotation.x=Math.PI/2; g.add(ring);
  const orb=new T.Mesh(new T.IcosahedronGeometry(0.75,1),new T.MeshBasicMaterial({color:'#9aa3b5',wireframe:true})); orb.position.y=4.6; g.add(orb);
  const core=new T.Mesh(new T.IcosahedronGeometry(0.42,2),M('#3f8a3a',{e:'#1f7a2c',ei:0.6})); core.position.y=4.6; g.add(core);
  g.traverse(o=>{ if(o.isMesh) o.castShadow=true; }); g.userData={ring,orb,core}; return g; })();
colliders.circles.push({x:W.STATIONS.seed.x,z:W.STATIONS.seed.z,r:1.7});
const dEnt=W.dungeonEntrance(scene,colliders); colliders.circles.push({x:-1.6,z:-46,r:0.7},{x:1.6,z:-46,r:0.7});
const nodes=W.resources(scene,colliders);
const PLOTS=W.plots();
// stars for the night
const starG=new T.BufferGeometry(); const sp=[]; for(let i=0;i<500;i++){ const a=Math.random()*Math.PI*2, e=Math.random()*1.3+0.15; sp.push(Math.cos(a)*Math.cos(e)*170, Math.sin(e)*170, Math.sin(a)*Math.cos(e)*170); }
starG.setAttribute('position',new T.Float32BufferAttribute(sp,3)); const stars=new T.Points(starG,new T.PointsMaterial({color:'#fff',size:1.2,sizeAttenuation:false,transparent:true,opacity:0})); scene.add(stars);

/* ---------- people ---------- */
function makeChar(p){ const g=HERO.build(p); g.userData.speed=0; return g; }
const player={pos:new T.Vector3(S.player.x,0,S.player.z), model:null, vel:0, face:0, atkT:0};
function rebuildPlayer(){ const parent=player.model&&player.model.parent; if(player.model&&parent) parent.remove(player.model);
  player.model=makeChar(charById(CH.sel)); player.model.position.copy(player.pos); (parent||scene).add(player.model); }
rebuildPlayer();
const mori={model:makeChar(HERO.PRESETS.mori), pos:new T.Vector3(-2,0,-6), path:[], speed:4.2, face:0};
scene.add(mori.model);
const COMP_P=[
  Object.assign(HERO.params('elf'),{name:'Lyra', hair:'#d6c7ff', top:'#8b5cf6', armor:'#ff8af0', boots:'#2a1e36', hairStyle:'long', height:0.92}),
  Object.assign(HERO.params('halforc'),{name:'Juno', hair:'#1a1a1f', top:'#22d3ee', armor:'#1a1a1f', boots:'#121212', pauldron:true, bootStyle:'stomper', height:0.95}),
  Object.assign(HERO.params('halfling'),{name:'Kit', hair:'#ff4d6d', top:'#facc15', armor:'#6b4a2b', boots:'#3a2412', hairStyle:'wolfcut', corset:true})];
const roles=['support','tank','ranged'];
const comps=COMP_P.map((p,i)=>({name:p.name, role:roles[i], model:makeChar(p), pos:new T.Vector3(player.pos.x-1.6+i*1.6,0,player.pos.z+1.8), hp:20, max:20, slot:i, cd:0, healCd:0, buffCd:roles[i]==='support'?8:0, spellCd:0}));
comps.forEach(c=>scene.add(c.model));
(function markTrades(){
  if(!window.TRADES||!window.THREE) return;
  const lay=TRADES.layout({x:0,z:0,wind:'east',stream:{x:14,z:6}}, 16);
  const col={tannery:'#6b4a32', stables:'#8a7048', barracks:'#5c6470', granary:'#c2a36b', mill:'#7f8c4a', washhouse:'#d7d2c8', bakery:'#e0b060', tavern:'#8d4a3a'};
  lay.forEach(b=>{
    const h=b.stilts?2.4:1.6;
    const m=new T.Mesh(new T.BoxGeometry(b.place==='stream'?2.4:1.8, h, 1.6), new T.MeshStandardMaterial({color:col[b.id]||'#888'}));
    m.position.set(b.x, h/2+(b.stilts?0.6:0), b.z); m.castShadow=true; m.name='trade-'+b.id; scene.add(m);
    if(b.stilts){ const leg=new T.Mesh(new T.BoxGeometry(0.2,0.8,0.2), new T.MeshStandardMaterial({color:'#4a3424'})); leg.position.set(b.x,0.4,b.z); scene.add(leg); }
    const c=document.createElement('canvas'); c.width=256; c.height=64; const g=c.getContext('2d'); g.fillStyle='#1a140c'; g.fillRect(0,0,256,64); g.fillStyle='#f4efe4'; g.font='28px sans-serif'; g.fillText(b.id, 12, 42);
    const tex=new T.CanvasTexture(c); const s=new T.Sprite(new T.SpriteMaterial({map:tex, transparent:true, depthWrite:false})); s.position.set(b.x, h+1.2, b.z); s.scale.set(3.2,0.8,1); scene.add(s);
  });
})();
const trail=[]; // breadcrumb trail for follow-in-line
const delroth={model:makeChar(HERO.PRESETS.delroth), line:0, t:0};
{ const sw=tav.userData.stageWorld; delroth.model.position.set(sw[0],1.1,sw[1]); delroth.model.rotation.y=Math.PI/2; scene.add(delroth.model); delroth.model.userData.npcAura=true; }
const DELROTH_LINES=[
 "I am Delroth. Undead catfolk. Dread Necromancer of the sixtieth circle. And yes — the hat is load-bearing.",
 "Sixty levels. Do you know what sixty levels buys you? A permanent table at The Retired Bard and nobody asks why the rose is watching.",
 "Weirdness resistance five. That is the +5. The skull faces up so it can see the stars I outlived.",
 "Mori plants herbs. I plant… questions. Hers grow faster. I've made peace with that.",
 "The goggles face backward because the past is where the threats are. Also, style.",
 "Zero-Return is not death, child. It is the Guild calling you home to re-center. I would know. I declined it four times.",
 "The Undercroft beneath the north hill? I cleared it at level three. Then the ooze got templated. Fiendish slime. Rude.",
 "Bard on stage, necromancer in the wings. Every good tavern needs both. Buy Mori a Tokenbloom; she earned it.",
 "Craft yourself strider armor. Haste, cat's grace, longstrider, expeditious retreat. Run like your loot depends on it. It does."];
const DOLL_LINES=["Hmph. Buy something or get off my lawn.","Five Life for one LARPy. No haggling. No refunds. No eye contact.","That's a knockoff. Obviously. You want it anyway, don't you.","I was here before the fence. I'll be here after the fence.","Wipe your boots. This is a stall, not a barn."];
const GOB_LINES=["Grizzik hits metal. Metal gets better. Simple!","Dragon's breath, hot hot. Bring ore, Mori-lady.","Shiny chain shirt? Grizzik make. Grizzik ALWAYS make.","Goblin Armor Smith, certified. Certified by Grizzik."];

/* weeds */
const weedGeo=new T.ConeGeometry(0.12,0.45,4), weedMat=HERO.M('#5fbf3a',{e:'#2a6a1a',ei:0.2}), weedFl=HERO.M('#e8ff5a',{e:'#a3ff12',ei:0.8});
const weeds=[];
function spawnWeed(){ for(let k=0;k<20;k++){ const a=Math.random()*Math.PI*2, r=5+Math.random()*30; const x=Math.cos(a)*r, z=Math.sin(a)*r;
  if(colliders.circles.some(c=>Math.hypot(c.x-x,c.z-z)<c.r+0.6)) continue; if(tav.userData.inside(x,z)) continue;
  const g=new T.Group(); for(let i=0;i<3;i++){ const l=new T.Mesh(weedGeo,weedMat); l.position.set((i-1)*0.12,0.2,(i%2)*0.1); l.rotation.z=(i-1)*0.4; g.add(l); }
  const f=new T.Mesh(new T.SphereGeometry(0.07,5,4),weedFl); f.position.y=0.45; g.add(f);
  g.position.set(x,W.height(x,z),z); scene.add(g); weeds.push({x,z,g}); return; } }
for(let i=0;i<24;i++) spawnWeed();

/* ---------- structures ---------- */
const built=[]; // {type, plot, g, t, dur, done}
function rankInfo(){ const p=Math.min(100,S.builds*10); const r=p<15?['Crooked Walls','Crooked walls, you learn...']:p<50?['Straight Walls','Walls straighten. Tape is warm.']:p<85?['Singing Foundations','Foundations sing. Roofs appear.']:['Master Builder','Master builder. Guild remembers.']; return {p, name:r[0], line:r[1], speed:1+p/100}; }
function nextPlot(type){ const used=new Set(built.map(b=>b.plot)); for(let i=0;i<PLOTS.length;i++){ if(used.has(i)) continue; return i; } return -1; }
function sealBuild(P, g, type){
  const spec=g.userData.spec;
  const walk=spec&&window.ASSEMBLE&&(type==='house'||type==='tower'||type==='roundhut'||type==='greathall');
  if(walk){
    const yaw=g.rotation.y||0, c=Math.cos(yaw), s=Math.sin(yaw);
    const segs=[];
    ASSEMBLE.walls(spec).forEach(seg=>{
      const wx=(lx,lz)=>P.x+lx*c+lz*s, wz=(lx,lz)=>P.z-lx*s+lz*c;
      const row=[wx(seg[0],seg[1]), wz(seg[0],seg[1]), wx(seg[2],seg[3]), wz(seg[2],seg[3])];
      colliders.segs.push(row); segs.push(row);
    });
    return {circles:[], segs:segs, boxes:[]};
  }
  const r=(W.STRUCTS[type]&&W.STRUCTS[type].r)||1.2;
  const hw=Math.max(0.35, r*0.9), hd=hw, gap=Math.min(0.7, hw*0.7);
  const yaw=g.rotation.y||0, c=Math.cos(yaw), s=Math.sin(yaw);
  const boxes=[];
  function add(lx,lz,bw,bd){
    const row={x:P.x+lx*c+lz*s, z:P.z-lx*s+lz*c, hw:bw, hd:bd, yaw:yaw};
    colliders.boxes.push(row); boxes.push(row);
  }
  add(0, -hd*0.28, hw, hd*0.62);
  add(-(gap+ (hw-gap)*0.5), hd*0.45, Math.max(0.2,(hw-gap)*0.5), hd*0.4);
  add(gap+(hw-gap)*0.5, hd*0.45, Math.max(0.2,(hw-gap)*0.5), hd*0.4);
  return {circles:[], segs:[], boxes:boxes};
}
function placeStructure(type, plot, seed, instant, crooked){
  const P=PLOTS[plot]; const g=W.buildStructure(type, seed); const y=W.height(P.x,P.z);
  g.position.set(P.x,y,P.z); g.rotation.y=Math.atan2(-P.x,-P.z); g.rotation.x=0; g.rotation.z=0;
  scene.add(g); const b={type, plot, g, seed, crooked, done:!!instant, t:0, segs:[], circles:[], boxes:[]}; built.push(b);
  if(!instant){ g.position.y=y-(g.userData.h||3); g.visible=true; }
  else { const hit=sealBuild(P, g, type); b.segs=hit.segs; b.circles=hit.circles; b.boxes=hit.boxes||[]; g.rotation.x=0; g.rotation.z=0; g.traverse(o=>{ if(o.userData&&/roof|stray/.test(o.name||'')){ o.rotation.x=Math.max(-0.7, Math.min(0.7, o.rotation.x||0)); } }); }
  return b;
}
function removeLastBuild(){
  if(!S.structs.length){ log('Mori: nothing of mine is standing.'); return; }
  const rec=S.structs.pop(); const i=built.findIndex(b=>b.plot===rec.plot&&b.type===rec.type); const b=i>=0?built.splice(i,1)[0]:null;
  if(b&&b.g){ scene.remove(b.g); b.g.traverse(o=>{ if(o.geometry&&o.geometry.dispose) o.geometry.dispose(); }); }
  if(b&&b.segs) colliders.segs=colliders.segs.filter(s=>b.segs.indexOf(s)<0);
  if(b&&b.circles) colliders.circles=colliders.circles.filter(c=>b.circles.indexOf(c)<0);
  if(b&&b.boxes) colliders.boxes=colliders.boxes.filter(c=>b.boxes.indexOf(c)<0);
  if(!S.removed) S.removed=[]; S.removed.push(rec);
  log('Mori took down the '+(W.STRUCTS[rec.type]?W.STRUCTS[rec.type].label:rec.type)+'. Say "put it back" to undo.'); save();
}
function restoreBuild(){
  const rec=S.removed&&S.removed.pop(); if(!rec||!PLOTS[rec.plot]){ log('Mori: there is nothing to put back.'); return; }
  if(built.some(b=>b.plot===rec.plot)){ log('Mori: that plot is already taken.'); S.removed.push(rec); return; }
  S.structs.push(rec); placeStructure(rec.type, rec.plot, rec.seed, true, rec.crooked); log('Mori put the '+(W.STRUCTS[rec.type]?W.STRUCTS[rec.type].label:rec.type)+' back.'); save();
}
S.structs.forEach(s=>{ if(PLOTS[s.plot]) placeStructure(s.type,s.plot,s.seed,true,s.crooked); });

/* ---------- inventory helpers ---------- */
function rangedWeapon(it){ return !!(it&&window.GEAR&&GEAR.weaponOf(it.name).ranged); }
function shieldSpell(it){ const spells=it&&it.spells||[]; return /glimmercloak/i.test(it&&it.name||'')||spells.some(n=>/^shield$/i.test(n)); }
function addItem(it){ if(!it) return it; if(window.LIFECYCLE) LIFECYCLE.prepare(it, S.nid); if(window.EFFECTS) EFFECTS.price(it); if(it.kind==='potion'&&window.SRD&&SRD.potion&&/cure light wounds/i.test(it.name||'')){ const p=SRD.potion('clw'); it.name=p.name; it.value=p.value; it.fx=Object.assign({}, p.fx); it.kind='potion'; }
  if(window.TRACK){ TRACK.bagOf(S); const taken=TRACK.usedSet(S); if(!it.id||(!TRACK.SPECIAL[it.id]&&taken[it.id])) it.id=TRACK.alloc(S, it.id); TRACK.stamp(S, it, {type:'bag'}); }
  else if(!it.id||String(it.id).indexOf('i')!==0||(S.inv||[]).some(x=>x&&x.id===it.id)){ let id='i'+(S.nid++); while((S.inv||[]).some(x=>x&&x.id===id)) id='i'+(S.nid++); it.id=id; } else if(S.nid<=+(String(it.id).slice(1)||0)) S.nid=+(String(it.id).slice(1))+1; if(!S.inv) S.inv=[]; S.inv.push(it);
  if(window.GEAR) it.slot=GEAR.slotOf(it);
  if(window.LIFECYCLE) LIFECYCLE.stampSlot(it);
  if(it.kind==='weapon'){ const bow=rangedWeapon(it); const cur=S.inv.find(x=>x.equipped&&x.kind==='weapon'&&x!==it&&rangedWeapon(x)===bow); if(!cur||itemScore(it)>itemScore(cur)){ if(cur) cur.equipped=false; it.equipped=true; } }
  else if(it.kind==='armor'||it.kind==='shield'){ const cur=S.inv.find(x=>x.equipped&&x.kind===it.kind&&x!==it); if(!cur||itemScore(it)>itemScore(cur)){ if(cur) cur.equipped=false; it.equipped=true; } }
  else if(it.kind==='ring'||(window.GEAR&&GEAR.slotOf(it)==='ring')){ const rings=S.inv.filter(x=>x!==it&&x.equipped&&(x.kind==='ring'||(window.GEAR&&GEAR.slotOf(x)==='ring'))); if(rings.length<2) it.equipped=true; else log(it.name+' is in the bag. Equip it to choose which ring it replaces.'); }
  else if((it.kind==='wondrous'||it.kind==='charm')&&window.GEAR&&GEAR.slotOf(it)){ const slot=GEAR.slotOf(it); const cur=S.inv.find(x=>x!==it&&x.equipped&&GEAR.slotOf(x)===slot); if(!cur) it.equipped=true; else log(it.name+' is in the bag. Equip it to choose which worn item it replaces.'); }
  return it; }
/* SRD armor: base armor bonus and max Dex by type; shields by type. Masterwork adds no AC (it lowers the check penalty). */
const ARMOR_SRD=[[/padded/i,'Padded',1,8],[/studded/i,'Studded Leather',3,5],[/leather/i,'Leather',2,6],[/chain ?shirt/i,'Chain Shirt',4,4],[/hide/i,'Hide',3,4],[/scale/i,'Scale Mail',4,3],[/chain ?mail/i,'Chainmail',5,2],[/breastplate/i,'Breastplate',5,3],[/splint/i,'Splint Mail',6,0],[/banded/i,'Banded Mail',6,1],[/half-?plate/i,'Half-Plate',7,0],[/full ?plate/i,'Full Plate',8,1]];
const SHIELD_SRD=[[/buckler/i,'Buckler',1],[/tower/i,'Tower Shield',4],[/heavy/i,'Heavy Shield',2],[/light/i,'Light Shield',1]];
const DEX_MOD=2; // the hero's Dex 14
function armorInfo(it){ const n=(it.armorType||'')+' '+(it.name||''); for(const a of ARMOR_SRD) if(a[0].test(n)) return {type:a[1],ac:a[2],md:a[3]}; return {type:'Leather',ac:2,md:6}; }
function shieldInfo(it){ const n=(it.armorType||'')+' '+(it.name||''); for(const a of SHIELD_SRD) if(a[0].test(n)) return {type:a[1],ac:a[2]}; return {type:'Light Shield',ac:1}; }
function itemScore(it){ const f=it.fx||{}; let base=0; if(it.kind==='armor'){ const a=armorInfo(it); base=a.ac+Math.min(DEX_MOD,a.md); } else if(it.kind==='shield') base=shieldInfo(it).ac;
  return base+(it.bonus||0)*(it.kind==='weapon'?2:1)+(it.mw&&!it.bonus&&it.kind==='weapon'?1:0)+(it.special?1:0)+(f.ac||0)+(f.atk||0)+(f.dmg||0)+(f.speed||0)*3; }
function stats(){ let ac=10, atk=3, dmg=1, speed=0, arm=0, md=99, shd=0, defl=0, nat=0, other=0, aT='', die='1d8', threat=20, ranged=false, reach=2.1; S.inv.filter(i=>i.equipped).forEach(i=>{ const f=i.fx||{}; const kind=window.GEAR?GEAR.bonusKind(i):'magic'; if(i.kind==='weapon'){ const bow=rangedWeapon(i); if(bow){ ranged=true; reach=8.5; } atk+=i.bonus||(i.mw?1:0); dmg+=i.bonus||0; if(window.GEAR){ const w=GEAR.weaponOf(i.name,'medium'); die=w.die; threat=w.threat; } } if(i.kind==='armor'){ const a=armorInfo(i); arm=a.ac+(i.bonus||0); md=a.md; aT=a.type; } if(i.kind==='shield') shd=Math.max(shd, shieldInfo(i).ac+(i.bonus||0)); const continuous=i.use==='continuous'||/continuous/i.test(i.use||''); if(f.ac&&!chargedPassive(i)&&(!shieldSpell(i)||continuous)){ if(kind==='shield'||shieldSpell(i)) shd=Math.max(shd, f.ac); else if(kind==='natural') nat+=f.ac; else if(kind==='deflection') defl+=f.ac; else if(kind==='armor') arm+=f.ac; else other+=f.ac; } if(!chargedPassive(i)){ atk+=f.atk||0; dmg+=f.dmg||0; speed+=f.speed||0; } });
  if(S.buffs&&S.buffs.shield>0) shd=Math.max(shd, 2);
  if(S.buffs&&S.buffs.magearmor>0) arm=Math.max(arm, 1);
  if(S.buffs&&S.buffs.barkskin>0) nat+=2;
  if(S.buffs&&S.buffs.haste>0){ atk+=1; speed+=0.3; }
  if(S.buffs&&S.buffs.bulls>0){ atk+=1; dmg+=1; }
  if(S.buffs&&S.buffs.cats>0) other+=1;
  if(S.buffs&&S.buffs.expeditious>0) speed+=0.3;
  if(S.buffs&&S.buffs.longstrider>0) speed+=0.1;
  if(S.buffs&&S.buffs.jump>0) speed+=0.05;
  if(S.buffs&&S.buffs.featherfall>0) speed+=0.02;
  if(S.buffs&&S.buffs.bless>0) atk+=1;
  if(S.buffs&&S.buffs.magicweapon>0) atk+=1;
  if(S.buffs&&S.buffs.truestrike>0) atk+=1;
  if(S.buffs&&S.buffs.ease>0) other+=0;
  if(S.buffs&&S.buffs.calm>0) other+=0;
  if(S.outpost.holoTape){ atk+=1; reach+=0.8; } if(S.outpost.legionBoots) speed+=0.1; if(S.buffs.atk>0){ atk+=2; } if(S.buffs.ac>0) ac+=2;
  const lv=charLevel(); atk+=Math.floor((lv-3)/2);
  if(S.buffs&&S.buffs.clarity>0) atk+=0;
  const dx=Math.min(DEX_MOD,md); ac+=dx+arm+shd+defl+nat+other;
  const acNote='10 + Dex '+dx+(arm?' + '+aT+' '+arm:'')+(shd?' + shield '+shd:'')+(defl?' + deflection '+defl:'')+(nat?' + natural '+nat:'')+(other?' + other '+other:'')+(S.buffs.ac>0?' + barkskin 2':'');
  let maxHp=20+5*(lv-3); if(S.buffs&&S.buffs.restful>0) maxHp+=2;
  return {ac, acNote, atk, dmg, die, threat, speed:Math.min(0.8,speed), reach:reach+(S.outpost.holoTape?0:0), maxHp, ranged}; }
function chargedPassive(it){ return !!(it&&(it.kind==='wand'||it.kind==='rod'||it.kind==='staff'||it.use==='wand'||it.use==='charges'||it.use==='command')); }
const potions=()=>S.inv.filter(i=>i.kind==='potion');

/* ---------- UI helpers ---------- */
let logT=0; const heldLogs=[]; function log(msg){ const text=String(msg||''); const farm=/mori/i.test(text)&&/weed|farm|meadow|grove|field|plant/.test(text); const moriWork=/^Mori\b/.test(text)||farm; const home=typeof atGuild==='function'&&atGuild(); if(moriWork&&(mode!=='world'||!home)){ heldLogs.push(text); return; } const l=$('log'); if(!l) return; l.textContent=text; l.style.opacity=1; logT=5; }
function flushMori(){ if(!heldLogs.length) return; const line=heldLogs.shift(); const l=$('log'); if(l){ l.textContent=line; l.style.opacity=1; logT=5; } }
let rollT=0; function showRoll(die, text, cls){ const r=$('roll'); $('rollDie').textContent=die; $('rollText').innerHTML=text; r.className='show '+(cls||''); r.dataset.where=mode; rollT=2.2; }
function dismissRoll(){ rollT=0; const r=$('roll'); if(r){ r.className=''; r.dataset.where=''; } }
function speak(t,v){ if(!$('ttsOn').checked||!window.speechSynthesis) return; try{ const u=new SpeechSynthesisUtterance(t); u.pitch=v?v.pitch:1.4; u.rate=v?v.rate:1.05; speechSynthesis.cancel(); speechSynthesis.speak(u); }catch(e){} }
const reagName=k=>k.startsWith('r:')?(GATHERING.R[k.slice(2)]||{name:k}).name:k.startsWith('f:')?'any '+k.slice(2):k;
const fmt=o=>Object.entries(o).map(([k,v])=>v+' '+reagName(k)).join(', ');

/* ---------- Mori's jobs ---------- */
const CLW=window.SRD&&SRD.potion?SRD.potion('clw'):{name:'Potion of Cure Light Wounds', cat:'Potion', kind:'potion', value:50, fx:{heal:'1d8+1'}};
const BREWS={ clw:{label:CLW.name, need:{herbs:2}, item:CLW},
  weedwake:{label:'Weedwake Draught', need:{herbs:1, life:3}, item:{name:'Weedwake Draught', cat:"Robert's World", kind:'potion', fx:{buff:'weedwake'}}},
  tokenbloom:{label:'Tokenbloom Elixir', need:{herbs:2, ore:1}, item:{name:'Tokenbloom Elixir', cat:"Robert's World", kind:'potion', fx:{buff:'tokenbloom'}}},
  // v3.4 reagent recipes (required components) — SRD prices
  cmw:{label:'Potion of Cure Moderate Wounds', need:{herbs:1, 'r:canna_root':2}, item:{name:'Potion of Cure Moderate Wounds', cat:'Potion', kind:'potion', value:300, fx:{heal:'2d8+3'}}},
  antitoxin:{label:'Antitoxin', need:{'r:vinca_leaf':2, 'r:marigold':1}, item:{name:'Antitoxin', cat:'Alchemical', kind:'potion', value:50, fx:{buff:'antitoxin'}}},
  alchfire:{label:"Alchemist's Fire", need:{'r:fire_gland':1, 'r:deadfall':1}, item:{name:"Alchemist's Fire", cat:'Alchemical', kind:'thrown', value:20, fx:{thrown:'1d6'}}},
  // v3.8 healing ladder + herbal blends (wired through HERBAL / STATIONS)
  grey:{label:'Grey Recovery Draught (HoT)', need:{herbs:1,'r:yarrow':2,'r:mint':1}, item:{name:'Grey Recovery Draught',cat:'Potion',kind:'potion',tier:'grey',value:40,fx:{hot:{pps:3,dur:12}}}, pot:'grey'},
  white:{label:'White Mending Draught (strong HoT)', need:{'r:calendula':2,'r:comfrey':1,'r:myrrh':1}, item:{name:'White Mending Draught',cat:'Potion',kind:'potion',tier:'grey',value:60,fx:{hot:{pps:4,dur:14}}}, pot:'grey'},
  green:{label:'Green Instant Cure', need:{'r:yarrow':2,'r:comfrey':2,'r:frankincense':1}, item:{name:'Green Instant Cure',cat:'Magic Potion',kind:'potion',tier:'green',value:150,fx:{heal:'2d8+3'}}, pot:'green'},
  calm_salve:{label:'Calming Lavender–Frankincense Salve', need:{'r:lavender':2,'r:frankincense':1}, item:{name:'Calming Salve',cat:'Salve',kind:'salve',value:15,fx:{hot:{pps:1.5,dur:10}}}},
  wound_salve:{label:'Yarrow–Comfrey Wound Salve', need:{'r:yarrow':2,'r:comfrey':2}, item:{name:'Wound Salve',cat:'Salve',kind:'salve',value:18,fx:{hot:{pps:2,dur:12}}}},
  pain_tonic:{label:'Willow Bark Pain Tonic', need:{'r:willow_bark':3,'r:mint':1}, item:{name:'Pain Tonic',cat:'Tonic',kind:'potion',value:20,fx:{hot:{pps:1,dur:8},buff:'ease'}}},
  bandage:{label:'Linen Bandages (×3)', need:{timber:1,'r:mint':1}, item:{name:'Linen Bandage',cat:'Bandage',kind:'bandage',value:1,fx:{hot:{pps:1,dur:8},healCheck:true}}, batch:3}
 };
BREWS.clw.opt={'r:marigold':2}; BREWS.clw.optN=1; // optional component: 2 Marigold Petals → the batch makes 2 potions
const FORGES={ sword:{label:'Masterwork Longsword', need:{iron:3, timber:1}, item:{name:'Masterwork Longsword (Grizzik)', cat:'Forged', mw:true, kind:'weapon', bonus:0}},
  chain:{label:'Chain Shirt', need:{iron:5}, item:{name:'Chain Shirt (Grizzik)', cat:'Forged', mw:true, kind:'armor', armorType:'Chain Shirt', bonus:0}},
  shield:{label:'Heavy Steel Shield', need:{iron:3, timber:1}, item:{name:'Heavy Steel Shield (Grizzik)', cat:'Forged', mw:true, kind:'shield', armorType:'Heavy Shield', bonus:0}},
  studded:{label:'Masterwork Studded Leather', need:{'f:hide':3, iron:1}, item:{name:'Masterwork Studded Leather (Grizzik)', cat:'Forged', mw:true, kind:'armor', armorType:'Studded Leather', bonus:0}},
  dwshield:{label:'Darkwood Heavy Shield', need:{'r:darkwood_log':2}, item:{name:'Darkwood Heavy Shield (Grizzik)', cat:'Forged', mw:true, kind:'shield', armorType:'Heavy Shield', bonus:0, value:257}} };
const GATHER={ timber:{label:'Gather timber', at:'Old Wood'}, ore:{label:'Mine ore', at:'Grey Quarry'}, herbs:{label:'Pick herbs', at:'Herb Meadow'}, weeds:{label:'Pull weeds (Life)', at:'Guild lawn'} };
let jobs=[], curJob=null, suggestion=null, suggT=0, suggestCd=4;
function jobLabel(j){ if(j.kind==='cleanse'){ const [sd,rid]=String(j.what).split('|'); return '✦ Cleanse the Coilblight ('+(sd==='clan'?'with a Clan raid, edges-in':'with the Moonfang Kin, center-out')+') · '+PL.regionInfo(+rid).name; } if(j.kind==='gather') return GATHER[j.what].label; if(j.kind==='brew') return 'Brew '+BREWS[j.what].label; if(j.kind==='forge') return 'Forge '+FORGES[j.what].label+' with Grizzik'; if(j.kind==='build') return 'Build '+W.STRUCTS[j.what].label; if(j.kind==='seed'){ const id=+j.what; return '🌱 Seed '+STAGES[Math.min(4,stageOf(id)+1)].toLowerCase()+' · '+PL.regionInfo(id).name; } if(j.kind==='tf'){ const [k,rid]=String(j.what).split('|'); const K=TF.KINDS[k]||{label:k,icon:'🌱'}; return K.icon+' '+K.label+' · '+PL.regionInfo(+rid).name; } return j.kind; }
/* ---------- World Seed jobs ---------- */
const STAGES=['Void','Terrain','Roads','Villages','City-state'];
function maxStage(id){ const inf=PL.regionInfo(id); if(!inf.isLand) return 1; if(stageOf(id)>=4) return 4; if(id===guildId) return 4;
  const c=inf.c; for(const k in WD().reg){ if(WD().reg[k]>=4&&+k!==id&&PL.angle(c,PL.regionCenter(+k))<0.3) return 3; } return 4; }
function seedable(id){ const st=stageOf(id); if(st>=maxStage(id)) return false; if(st>0) return true; return PL.neighbors(id).some(n=>stageOf(n)>0); }
function seedCandidate(){ const g=PL.regionCenter(guildId); let best=-1, bs=1e9; const queued=new Set(jobs.filter(j=>j.kind==='seed').map(j=>+j.what).concat(curJob&&curJob.kind==='seed'?[+curJob.what]:[]));
  const cand=new Set(); for(const k in WD().reg){ const id=+k; cand.add(id); PL.neighbors(id).forEach(n=>cand.add(n)); }
  cand.forEach(id=>{ if(queued.has(id)||!seedable(id)) return; const inf=PL.regionInfo(id); const st=stageOf(id); let sc=PL.angle(g,inf.c)+0.09*st+(inf.isLand?0:0.25); if(st===3) sc-=0.05; if(sc<bs){ bs=sc; best=id; } }); return best; }
function programmedCount(){ return Object.keys(WD().reg).length; }
function advanceRegion(id, quiet){ if(!seedable(id)) return false; const st=stageOf(id)+1; WD().reg[id]=st; const inf=PL.regionInfo(id);
  if(!quiet){ if(st===4){ const cs=PL.cityState(id,guildId); log('⚑ Mori founded the city-state of '+cs.name+' ('+cs.govName+': '+cs.ruler+') in '+inf.name+'.'); addChat('mo','i wrote a government into '+inf.name+'. '+cs.name+'. motto: "'+cs.motto+'"'); }
    else log('🌱 Mori programmed '+inf.name+': '+STAGES[st]+(st===1?' ('+PL.BIOMES[inf.biome].name+')':'')+'. '+programmedCount()+'/'+PL.COUNT+' regions are real now.'); }
  if(id===curRegion()) refreshFrame(); if(globeOpen) { SW.globe.refresh(); renderSeedPanel(); } else globeDirty=true; return true; }
let globeDirty=true, globeOpen=false;
function refreshFrame(){ SW.setFrame(curRegion(), atGuild()); SW.update(player.pos.x,player.pos.z,999); if(typeof spawnTownBots==='function') spawnTownBots(); }
function needOf(j){ return j.kind==='brew'?BREWS[j.what].need:j.kind==='forge'?FORGES[j.what].need:j.kind==='build'?W.STRUCTS[j.what].cost:{}; }
function queueJob(kind, what, front){ if(kind==='seed'&&(jobs.some(j=>j.kind==='seed'&&+j.what===+what)||(curJob&&curJob.kind==='seed'&&+curJob.what===+what))){ log('Mori already has that region in her seed queue.'); return null; } const j={kind, what, id:S.nid++}; if(front) jobs.unshift(j); else jobs.push(j); renderJobs(); return j; }
function haveOf(k){ if(k==='iron'){ const r=S.reag||{}; return (r.iron_ore||0)+(r.bog_iron_ore||0); } if(k.startsWith('r:')||k.startsWith('f:')) return GATHERING.count(k); return (S[k]||0)+(k==='herbs'||k==='ore'||k==='timber'?GATHERING.stand(k):0); } // v3.4: reagents stand in for the old generic counters
function brewBill(need){ const parts=[]; for(const k in need||{}){ if((k==='herbs'||k==='ore'||k==='timber')&&window.GATHERING&&GATHERING.spendPlan){ GATHERING.spendPlan(k, need[k]).forEach(row=>{ parts.push(row.n+' '+row.name+(row.short?' (still short)':'')); }); } else parts.push((need[k])+' '+reagName(k)); } return parts.join(', ')||'nothing'; }
function missing(need){ const m={}; for(const k in need){ const have=haveOf(k); if(have<need[k]) m[k]=need[k]-have; } return m; }
function spend(need){ for(const k in need){ let n=need[k]; if(k==='iron'||k.startsWith('r:')||k.startsWith('f:')){ GATHERING.spendKey(k,n); continue; } const a=Math.min(S[k]||0,n); S[k]=(S[k]||0)-a; n-=a; if(n>0) GATHERING.spendKey(k,n); } GATHERING.clean(); }
const YIELD=()=>2+(S.buffs.weedwake>0?1:0);
function prepJob(j){ // inserts gather jobs in front if materials are missing; returns true if ready
  const m=missing(needOf(j)); const ks=Object.keys(m); if(!ks.length) return true;
  { const rk=Object.keys(m).filter(k=>/^[rf]:/.test(k)); if(rk.length){ log('Mori: "I need '+rk.map(k=>m[k]+' '+reagName(k)).join(', ')+' for that. Those have to be gathered by hand — ask me where they grow."'); return null; } }
  if(m.iron){ log('Mori: "Steel wants iron ore or bog iron. Clay, copper, tin, and zinc will not make a steel shield."'); return null; }
  if(m.larpy){ log('Mori: "I need '+m.larpy+' more LARPy for the '+W.STRUCTS[j.what].label+'. Trade Life at the Mori Doll?"'); return null; }
  const pre=[]; ks.forEach(k=>{ const kind=k==='life'?'weeds':k; const n=Math.ceil(m[k]/(k==='life'?3:YIELD())); for(let i=0;i<n;i++) pre.push({kind:'gather', what:kind, id:S.nid++}); });
  jobs.unshift(...pre, j); log('Mori: "Need '+fmt(m)+' first — gathering!"'); return false; }
function nearestNode(type, from){ let best=null, bd=1e9; nodes.forEach(n=>{ if(n.type!==type||!n.ready) return; const d=Math.hypot(n.x-from.x,n.z-from.z); if(d<bd){ bd=d; best=n; } }); return best; }
function nearestWeed(from){ let best=null, bd=1e9; weeds.forEach(w=>{ const d=Math.hypot(w.x-from.x,w.z-from.z); if(d<bd){ bd=d; best=w; } }); return best; }
const inside=(x,z)=>Math.abs(x)<W.FENCE&&Math.abs(z)<W.FENCE;
function routeTo(x,z){ const a=mori.pos; const path=[];
  if(inside(a.x,a.z)!==inside(x,z)){ const gates=[[0,-1],[0,1],[-1,0],[1,0]]; let best=null,bd=1e9; gates.forEach(([gx,gz])=>{ const p=[gx*W.FENCE,gz*W.FENCE]; const d=Math.hypot(p[0]-a.x,p[1]-a.z)+Math.hypot(p[0]-x,p[1]-z); if(d<bd){ bd=d; best=[gx,gz]; } });
    const io=inside(a.x,a.z)?[W.FENCE-2,W.FENCE+2]:[W.FENCE+2,W.FENCE-2]; path.push(new T.Vector3(best[0]*io[0],0,best[1]*io[0]), new T.Vector3(best[0]*io[1],0,best[1]*io[1])); }
  path.push(new T.Vector3(x,0,z)); mori.path=path; }
function dropBrokenJob(j, err){
  log('Mori stopped a job that failed: '+(err&&err.message||err||'unknown error')+'. The save stays clean.');
  if(j&&j.target&&j.target.claimed){ j.target.ready=true; j.target.claimed=false; }
  curJob=null; save(); renderJobs();
}
function startJob(j){
  try{
  curJob=j; j.phase='walk'; j.t=0;
  if(j.kind==='gather'){ if(j.what==='weeds'){ const w=nearestWeed(mori.pos); if(!w){ spawnWeed(); j.target=nearestWeed(mori.pos); } else j.target=w; j.dur=1.4; routeTo(j.target.x+0.6,j.target.z); }
    else { const n=nearestNode(j.what, mori.pos); if(!n){ log('Mori: "Nothing ready to '+GATHER[j.what].label.toLowerCase()+'. Waiting for regrowth…"'); j.phase='wait'; j.t=0; return; } j.target=n; n.ready=false; n.claimed=true; j.dur=j.what==='ore'&&S.outpost.goldPick?2:3.5; routeTo(n.x+1.2,n.z+0.6); } }
  else if(j.kind==='brew'){ const ok=prepJob(j); if(ok===false){ curJob=null; return; } if(ok===null){ curJob=null; return; } const br=BREWS[j.what]; log('Mori: "'+br.label+' will use '+brewBill(br.need)+(br.opt?' — optional '+brewBill(br.opt):'')+'."'); routeTo(W.STATIONS.alchemy.x+1.9,W.STATIONS.alchemy.z+1.3); j.dur=5; }
  else if(j.kind==='forge'){ const ok=prepJob(j); if(!ok){ curJob=null; return; } routeTo(W.STATIONS.forge.x-1.5,W.STATIONS.forge.z-1.8); j.dur=6; }
  else if(j.kind==='build'){ const ok=prepJob(j); if(!ok){ curJob=null; return; } const plot=nextPlot(j.what); if(plot<0){ log('Mori: "No room left to build! The town is full."'); curJob=null; return; }
    spend(needOf(j));  // spend materials up front
    j.plot=plot; const P=PLOTS[plot]; j.b=placeStructure(j.what, plot, 1000+S.builds*7, false, rankInfo().name==='Crooked Walls'); routeTo(P.x+W.STRUCTS[j.what].r+0.8,P.z+0.8); j.dur=W.STRUCTS[j.what].time/rankInfo().speed; }
  else if(j.kind==='tf'){ const [k,rid]=String(j.what).split('|'); if(+rid!==curRegion()){ jobs.push(j); curJob=null; return; }
    const P=j.preview&&j.preview.kind?j.preview:TF.plan(k, player.pos.x, player.pos.z, camYaw+Math.PI); if(!P||P.err){ const why=(P&&P.err)||'The land would not take that shape.'; log('Mori: "'+why+'"'); addChat('mo',why); curJob=null; renderJobs(); return; }
    j.plan=P; j.dur=P.dur; j.phase='work'; mori.path=[]; log('🌱 Mori begins: '+TF.KINDS[k].label+' — watch the land in front of you.'); }
  else if(j.kind==='cleanse'){ const [sd,rid]=String(j.what).split('|'); if(+rid!==curRegion()){ jobs.push(j); curJob=null; return; }
    j.side=sd; j.dur=15; j.k=0; j.phase='work'; mori.path=[]; log('✦ Mori joins '+(sd==='clan'?'a Clan raid on the Coilblight — burning in from the edges.':'the Moonfang Kin — cleansing out from the heart of Havenwall.')); }
  else if(j.kind==='seed'){ if(!seedable(+j.what)){ log('Mori: "That region can\'t take another layer right now."'); curJob=null; return; } routeTo(W.STATIONS.seed.x+1.9,W.STATIONS.seed.z+1.9); j.target={x:W.STATIONS.seed.x,z:W.STATIONS.seed.z}; j.dur=5+stageOf(+j.what)*2.5; }
  renderJobs();
  }catch(e){ dropBrokenJob(j, e); }
}
function finishJob(j){
  if(j.kind==='gather'){
    if(j.what==='weeds'){ const w=j.target; if(weeds.includes(w)){ scene.remove(w.g); weeds.splice(weeds.indexOf(w),1); } const n=3*(S.buffs.tokenbloom>0?2:1); S.life+=n; log('Mori pulled weeds: +'+n+' Life'); }
    else { const n=YIELD()+(j.what==='ore'&&S.outpost.goldPick?1:0); const nd=j.target; nd.crown.visible=false; nd.stump.visible=true; if(nd.label) nd.label.visible=false; nd.regrow=40; nd.claimed=false;
      if(nd.rid&&window.ORES&&ORES.kind(nd.rid)){ if(!S.reag) S.reag={}; S.reag[nd.rid]=(S.reag[nd.rid]||0)+n; log(ORES.gatherLine(nd.rid, n, nd.place||GATHER[j.what].at)); }
      else { S[j.what]+=n; log('Mori: +'+n+' '+j.what+' from the '+GATHER[j.what].at); } }
  } else if(j.kind==='brew'){ const r=BREWS[j.what];
    if(r.pot==='green'&&window.STATIONS&&!STATIONS.canGreen()){ log('Green / magic potions need a brass (or higher) pot. Upgrade at Crafting Stations.'); S.jobs.unshift({kind:j.kind,what:j.what}); curJob=null; return; }
    const used=brewBill(r.need);
    spend(r.need); let n=r.batch||1; if(r.opt&&!Object.keys(missing(r.opt)).length){ spend(r.opt); n+=r.optN||1; }
    for(let q=0;q<n;q++){ const it=addItem(Object.assign({},r.item,{fx:Object.assign({},r.item.fx)})); if(window.STATIONS&&(it.kind==='weapon'||it.kind==='armor')) STATIONS.stampDurability(it, STATIONS.forgeTier().id); }
    if(window.STATIONS) STATIONS.gain('alchemy',10+(r.pot==='green'?8:0));
    QUESTS.event('brew',j.what); log('Mori brewed '+(n>1?n+'× ':'a ')+r.label+' at the '+(window.STATIONS?STATIONS.potTier().label:'alchemy table')+' ✨'+(n>1?' (batch)':'')+(r.item.fx&&r.item.fx.heal?' It heals '+r.item.fx.heal+'.':'')+' Used '+used+'.'); }
  else if(j.kind==='cleanse'){ QUESTS.event('purge',3); const rep=CLAN.rep(j.side==='clan'?'clan':'kin',4); CLAN.rep('haven',1); log('✦ Mori: the '+(j.side==='clan'?'Clan raid':'Moonfang Kin')+' pushed the Coilblight back. Havenwall is '+CLAN.pct()+'% blighted.'); setTimeout(()=>addChat('mo',CLAN.pct()?'we cleansed some! the blight is '+CLAN.pct()+'% now. more?':'havenwall is clean! the wolves are howling.'),50); }
  else if(j.kind==='forge'){ const r=FORGES[j.what]; spend(r.need); const it=addItem(JSON.parse(JSON.stringify(r.item))); if(window.STATIONS){ STATIONS.stampDurability(it, STATIONS.forgeTier().id); STATIONS.gain('smithing',12); } QUESTS.event('forge',j.what); log('Grizzik: "'+GOB_LINES[Math.floor(Math.random()*GOB_LINES.length)]+'" — '+r.label+' added to your bag.'); }
  else if(j.kind==='build'){ const b=j.b; b.done=true; b.g.rotation.x=0; b.g.rotation.z=0; b.g.position.y=W.height(b.g.position.x,b.g.position.z); const hit=sealBuild(PLOTS[b.plot], b.g, b.type); b.segs=hit.segs; b.circles=hit.circles; b.boxes=hit.boxes||[];
    nodes.slice().forEach(n=>{ if(Math.hypot(n.x-b.g.position.x,n.z-b.g.position.z)<6){ if(n.g) scene.remove(n.g); const i=nodes.indexOf(n); if(i>=0) nodes.splice(i,1); } });
    S.structs.push({type:b.type, plot:b.plot, seed:b.seed, crooked:b.crooked}); S.builds++; const ri=rankInfo(); log('Mori built a '+W.STRUCTS[b.type].label+'! Builder rank: '+ri.name+' — '+ri.line); ENG.talk&&setTimeout(()=>addChat('mo','i built a '+W.STRUCTS[b.type].label.toLowerCase()+'! the town is bigger now.'),50); }
  else if(j.kind==='seed'){ const id=+j.what; const before=stageOf(id); advanceRegion(id); const st=stageOf(id); if(st>before&&window.TREASURY) TREASURY.mintStage(st, PL.regionInfo(id).name); }
  else if(j.kind==='tf'){ const k=String(j.what).split('|')[0]; S.tfDone=(S.tfDone||0)+1; const nm=PL.regionInfo(j.plan?j.plan.region:curRegion()).name; log('✨ Mori finished: '+TF.KINDS[k].label+' in '+nm+'. The change is saved with this region.'); setTimeout(()=>addChat('mo',TF_DONE[k]||'done! the land is different now.'),50); }
  curJob=null; renderJobs(); save();
}
const TF_DONE={grove:'i planted a grove! the little trees will get big.', hill:'a hill! you can climb it.', mountain:'a whole mountain. snow on top. i am tired.', lake:'i dug a lake. the water came by itself.', river:'a river bed! it runs down to the low ground.', flatten:'flat now. a village could go there one day.', meadow:'flowers! i made them out of little triangles. zinnias and marigolds and the dark gloomroses.'};
function tfSuggestion(){ const rid=curRegion(); if(stageOf(rid)<1||!PL.regionInfo(rid).isLand||mode!=='world') return null; if(jobs.some(j=>j.kind==='tf')||(curJob&&curJob.kind==='tf')) return null;
  const sm=TF.summary()||{counts:{}}; const c=sm.counts, n=Object.values(c).reduce((a,b)=>a+b,0); if(n>=6) return null; const nm=PL.regionInfo(rid).name;
  const pick=!c.grove?['grove','this land needs shade and birds']:!c.meadow?['meadow','bees need flowers here']:!c.hill?['hill','a lookout hill would be nice']:!c.river?['river','rain needs somewhere to run']:(stageOf(rid)>=2&&!c.flatten)?['flatten','level ground for a future village']:!c.mountain?['mountain','every region deserves one mountain']:['grove','more trees'];
  return {kind:'tf', what:pick[0]+'|'+rid, why:pick[1]+' in '+nm}; }
function queueCleanse(side,chat){ const rid=CLAN.pick().sister; const j=queueJob('cleanse',(side==='clan'?'clan':'kin')+'|'+rid); log('Queued for Mori: '+jobLabel(j));
  return 'ok! '+(side==='clan'?'i ride with a clan raid, from the edges in':'i cleanse with the moonfang kin, from the middle out')+'. '+(curRegion()===rid?'starting now!':'it starts when we are in havenwall ('+PL.regionInfo(rid).name+').'); }
function queueTF(k){ const rid=curRegion(); if(stageOf(rid)<1){ log('Mori: "This region is still void — seed it first."'); queueTF.err='This region is still void — seed it first.'; return null; } if(!PL.regionInfo(rid).isLand){ log('Mori: "Open ocean here — no land to shape."'); queueTF.err='Open ocean here — no land to shape.'; return null; }
  const preview=window.TF&&TF.plan?TF.plan(k, player.pos.x, player.pos.z, camYaw+Math.PI):null;
  if(preview&&preview.err){ log('Mori: "'+preview.err+'"'); queueTF.err=preview.err; return null; }
  const j=queueJob('tf',k+'|'+rid); if(j&&preview&&preview.kind) j.preview=preview; log('Queued for Mori: '+jobLabel(j)); queueTF.err=null; return j; }
const PLAN=['lantern','house','wall','market','lantern','shrine','house','tower','wall','house','market','lantern','shrine','house','tower'];
function makeSuggestion(){
  if(potions().filter(p=>p.fx&&p.fx.heal).length<1&&S.herbs>=2) return {kind:'brew', what:'clw', why:'so you have healing before the Undercroft'};
  if(!S.inv.some(i=>i.kind==='weapon')&&S.builds>=1) return {kind:'forge', what:'sword', why:'Grizzik says your tape measure is "not a weapon"'};
  if(!S.inv.some(i=>i.kind==='armor')&&S.builds>=3) return {kind:'forge', what:'chain', why:'the skeletons downstairs hit hard'};
  if(mode==='world'&&CLAN.isSister(curRegion())&&CLAN.pct()>0&&!jobs.some(j=>j.kind==='cleanse')&&!(curJob&&curJob.kind==='cleanse')) return {kind:'cleanse', what:((S.sugN||0)%2?'clan':'kin')+'|'+curRegion(), why:'the Coilblight covers '+CLAN.pct()+'% of Havenwall'};
  S.sugN=(S.sugN||0)+1; if(S.sugN%3===0){ const t=tfSuggestion(); if(t) return t; } if(S.sugN%2===0||S.builds>=PLOTS.length-1){ const id=seedCandidate(); if(id>=0){ const st=stageOf(id); const inf=PL.regionInfo(id); return {kind:'seed', what:id, why:(st===0?'the world is still '+Math.round(100-programmedCount()/PL.COUNT*100)+'% unprogrammed void':'it is ready for '+STAGES[st+1].toLowerCase())+' — '+PL.BIOMES[inf.biome].name.toLowerCase()+', '+Math.round(PL.angle(PL.regionCenter(guildId),inf.c)*PL.RADIUS_KM)+' km from the Guild'}; } }
  const t=PLAN[S.planIdx%PLAN.length]; return {kind:'build', what:t, why:W.STRUCTS[t].desc+' (needs '+fmt(W.STRUCTS[t].cost)+')'}; }
function showSuggestion(){ suggestion=makeSuggestion(); if(suggestion&&suggestion.kind==='seed'){ if(!S.seedLog) S.seedLog=[]; S.seedLog.push({t:Date.now(), id:+suggestion.what, note:jobLabel(suggestion)}); if(S.seedLog.length>40) S.seedLog.shift(); queueJob(suggestion.kind, suggestion.what); log('Mori seeded on her own: '+jobLabel(suggestion)+'. It is in the change log. Say "undo seed" to revert it.'); suggestion=null; $('sugg').style.display='none'; suggestCd=6; save(); return; } suggT=S.trust?14:9999; $('suggText').textContent='💡 I want to: '+jobLabel(suggestion)+' — '+suggestion.why+(S.trust?' (auto-approves in a moment — I trust me)':''); $('sugg').style.display='block'; }
function acceptSuggestion(){ if(!suggestion) return; queueJob(suggestion.kind,suggestion.what); if(suggestion.kind==='build') S.planIdx++; addChat('mo','yay! '+jobLabel(suggestion).toLowerCase()+'. on it.'); suggestion=null; $('sugg').style.display='none'; suggestCd=6; }
function declineSuggestion(){ if(suggestion&&suggestion.kind==='build') S.planIdx++; suggestion=null; $('sugg').style.display='none'; suggestCd=25; addChat('mo','ok. i will pull weeds instead.'); }
$('suggOk').onclick=acceptSuggestion; $('suggNo').onclick=declineSuggestion;

function updateMori(dt){
  const m=mori; let moving=false;
  if(S.blue){ if(m.path.length===0&&m.pos.distanceTo(new T.Vector3(W.STATIONS.moriHome.x,0,W.STATIONS.moriHome.z))>0.5) routeTo(W.STATIONS.moriHome.x,W.STATIONS.moriHome.z); }
  else if(!curJob){
    const ix=jobs.findIndex(j=>(j.kind!=='tf'&&j.kind!=='cleanse')||+String(j.what).split('|')[1]===curRegion()); // terraform jobs only run in the region they were queued for
    if(ix>=0){ try{ startJob(jobs.splice(ix,1)[0]); }catch(e){ dropBrokenJob(curJob, e); } }
    else if(!suggestion){ suggestCd-=dt; if(suggestCd<=0) showSuggestion(); else if(m.path.length===0){ const ib=window.IDLEBUILD; const prefer=ib&&ib.enabled()&&!document.hidden&&(ib.catchLeft>0||(ib.pauseReason()==null&&ib.pickTarget()>=0)); if(!prefer&&atGuild()) startJob({kind:'gather',what:'weeds',id:S.nid++,idle:true}); } }
  }
  if(suggestion&&!S.blue){ suggT-=dt; if(suggT<=0) acceptSuggestion(); }
  if(m.path.length){ const tgt=m.path[0]; const dx=tgt.x-m.pos.x, dz=tgt.z-m.pos.z, d=Math.hypot(dx,dz); const st=m.speed*dt;
    if(d<=st){ m.pos.x=tgt.x; m.pos.z=tgt.z; m.path.shift(); } else { m.pos.x+=dx/d*st; m.pos.z+=dz/d*st; m.face=Math.atan2(dx,dz); moving=true; } }
  else if(curJob&&!S.blue){ const j=curJob;
    if(j.phase==='wait'){ j.t+=dt; if(j.t>3){ curJob=null; jobs.unshift(j); } }
    else { j.phase='work'; j.t+=dt; if(j.target&&j.target.x!==undefined) m.face=Math.atan2(j.target.x-m.pos.x,j.target.z-m.pos.z);
      if(j.kind==='build'&&j.b){ const b=j.b, h=b.g.userData.h||3, base=W.height(b.g.position.x,b.g.position.z); b.g.position.y=base-h+h*Math.min(1,j.t/j.dur); m.face=Math.atan2(b.g.position.x-m.pos.x,b.g.position.z-m.pos.z); }
      if(j.kind==='forge'){ forge.userData.goblin.userData.arm.rotation.x=-Math.abs(Math.sin(j.t*8))*1.4; }
      if(j.kind==='cleanse'){ try{ const n=Math.floor(j.t/2.5); while(j.k<n){ j.k++; CLAN.cleanseStep(j.side,'mori'); CLAN.stats.mori++; } if(j.t>=j.dur) finishJob(j); }catch(e){ dropBrokenJob(j, e); } }
      else if(j.kind==='tf'){ try{ if(!j.plan){ dropBrokenJob(j, new Error('terraform plan missing')); } else if(j.plan.region!==curRegion()){ TF.finishNow(j.plan); finishJob(j); } else if(TF.tick(j.plan,dt,player.pos)) finishJob(j); }catch(e){ dropBrokenJob(j, e); } }
      else if(j.kind==='seed'&&window.RESEED&&RESEED.jobTimeout(j)){ log('That seed stage ran too long. The ground stays.'); curJob=null; try{ refreshFrameAt(); }catch(e2){} }
      else if(j.t>=j.dur){ try{ finishJob(j); }catch(e){ log('A seed stage failed. The ground stays. '+(e&&e.message||e)); curJob=null; try{ refreshFrameAt(); }catch(e2){} } } } }
  m.pos.y=W.height(m.pos.x,m.pos.z); m.model.position.copy(m.pos); m.model.rotation.y=lerpAngle(m.model.rotation.y,m.face,Math.min(1,dt*8));
  HERO.animate(m.model, clockT, moving?1:(curJob&&curJob.phase==='work'?0.3:0));
  if(curJob&&curJob.phase==='work'&&curJob.kind!=='build') m.model.userData.hero.limbs.armR.rotation.x=-1.2+Math.sin(clockT*10)*0.5;
  // status line
  let st; if(S.blue) st='OFF · blue room 💤 (tap Wake Mori)'; else if(curJob&&!curJob.idle){ st=jobLabel(curJob)+(curJob.phase==='walk'?' — walking':curJob.phase==='wait'?' — waiting':' — working'); } else if(!atGuild()){ st='travelling with you'; } else st='thinking about the town…';
  $('moriStatus').textContent=st+(jobs.length?' · '+jobs.length+' queued':''); $('moriBar').style.width=(curJob&&curJob.phase==='work'?Math.min(100,curJob.t/curJob.dur*100):0)+'%';
  const mline=$('moriLine'); if(mline) mline.style.visibility=mode==='dungeon'?'hidden':'visible';
}
const lerpAngle=(a,b,t)=>{ let d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI; return a+d*t; };

function renderJobs(){ const b=$('jobsBody'); if(!b||!$('jobsP').classList.contains('open')) return;
  const ri=rankInfo(); let h='<div class="small">Builder rank: <b>'+ri.name+'</b> ('+ri.p+'%) — '+ri.line+'</div>';
  h+='<div class="sec">Now</div><div class="q">'+(S.blue?'💤 Mori is OFF in the blue room':curJob?jobLabel(curJob):'— (idle: pulling weeds)')+'</div>';
  h+='<div class="sec">Queue ('+jobs.length+')</div>'+(jobs.length?jobs.map((j,i)=>'<div class="q"><span>'+(i+1)+'. '+jobLabel(j)+'</span><button data-rm="'+i+'">✕</button></div>').join(''):'<div class="small">empty — Mori will suggest something.</div>');
  h+='<div class="row"><label><input type="checkbox" id="trustCb" '+(S.trust?'checked':'')+'> Let Mori approve her own plans</label></div>';
  h+='<div class="sec">Gather</div><div class="row">'+Object.keys(GATHER).map(k=>'<button data-q="gather:'+k+'">'+GATHER[k].label+'</button>').join('')+'</div>';
  h+='<div class="sec">Brew · alchemy table</div><div class="row">'+Object.keys(BREWS).map(k=>'<button data-q="brew:'+k+'">'+BREWS[k].label+'<br><span class="small">'+fmt(BREWS[k].need)+'</span></button>').join('')+'</div>';
  h+='<div class="sec">Forge · Grizzik, Goblin Armor Smith</div><div class="row">'+Object.keys(FORGES).map(k=>'<button data-q="forge:'+k+'">'+FORGES[k].label+'<br><span class="small">'+fmt(FORGES[k].need)+'</span></button>').join('')+'</div>';
  if(window.STATIONS){ h+=STATIONS.panelHTML(); if(window.HERBAL) h+=HERBAL.panelBlends(STATIONS.potTier().id); }
  h+='<div class="sec">Build · grows the town</div><div class="row">'+Object.keys(W.STRUCTS).map(k=>'<button data-q="build:'+k+'">'+W.STRUCTS[k].label+'<br><span class="small">'+fmt(W.STRUCTS[k].cost)+'</span></button>').join('')+'</div>';
  h+='<div class="sec">World Seed · program the planet</div><div class="row"><button data-seednext="1">🌱 Next region Mori picks</button><button data-globe="1">🌍 Open the globe</button></div>';
  h+='<div class="small">'+programmedCount()+' of '+PL.COUNT+' regions programmed. Every seed job adds one layer: terrain → roads → villages → city-state.</div>';
  { const rid=curRegion(), ok=stageOf(rid)>=1&&PL.regionInfo(rid).isLand; const ts=TF.stats(), sm=TF.summary()||{counts:{}};
    h+='<div class="sec">Terraform · '+PL.regionInfo(rid).name+' (the region you are in)</div><div class="row">'+Object.keys(TF.KINDS).map(k=>'<button data-tf="'+k+'" '+(ok?'':'disabled')+'>'+TF.KINDS[k].icon+' '+TF.KINDS[k].label+'</button>').join('')+'</div>';
    h+='<div class="small">'+(ok?'Mori shapes the land in front of you, a little each frame. Works here: '+(Object.entries(sm.counts).map(([k,v])=>v+'× '+TF.KINDS[k].label.toLowerCase()).join(', ')||'none yet')+' · '+ts.feats+'/'+TF.CAP.feats+' works · '+ts.trees+'/'+TF.CAP.trees+' planted trees · '+ts.flowers+'/'+TF.CAP.flowers+' planted flowers · '+ts.cells.toLocaleString()+'/'+TF.CAP.cells.toLocaleString()+' terrain cells · saved as '+(ts.bytes/1024).toFixed(1)+' KB of deltas.':'Void or ocean — seed this region before Mori can shape it.')+'</div>';
    h+='<div class="small">Performance: '+perfLine()+'</div>'; }
  h+='<div class="small">Built so far: '+(S.structs.length?S.structs.map(s=>W.STRUCTS[s.type].label).join(', '):'nothing yet')+'</div>';
  b.innerHTML=h;
  b.querySelectorAll('[data-q]').forEach(x=>x.onclick=()=>{ const [k,w]=x.dataset.q.split(':'); queueJob(k,w); log('Queued for Mori: '+jobLabel({kind:k,what:w})); });
  b.querySelectorAll('[data-rm]').forEach(x=>x.onclick=()=>{ jobs.splice(+x.dataset.rm,1); renderJobs(); });
  $('trustCb').onchange=e=>{ S.trust=e.target.checked; };
  b.querySelectorAll('[data-seednext]').forEach(x=>x.onclick=()=>{ const id=seedCandidate(); if(id<0) return log('Nothing seedable right now.'); queueJob('seed',id); log('Queued for Mori: '+jobLabel({kind:'seed',what:id})); renderJobs(); });
  b.querySelectorAll('[data-globe]').forEach(x=>x.onclick=()=>openGlobe());
  b.querySelectorAll('[data-tf]').forEach(x=>x.onclick=()=>{ queueTF(x.dataset.tf); renderJobs(); });
  bindCraftStations(b);
}

/* ---------- treasure → inventory ---------- */
const ROBERT_FX={'Weedwake Draught':{buff:'weedwake'},'Tokenbloom Elixir':{buff:'tokenbloom'},'Fence-Safe Charm':{ac:1},'Zero-Return Band':{zeroKeep:1},'Quiet Path Marker':{speed:0.1},"Mori's Green Veil":{ac:1},'Template Stylus':{},'Skinbinder Needle':{}};
/* MMO-style rarity tiers (Robert's house rule) */
const RARITY=[{k:'mundane',name:'Mundane',c:'#9d9d9d'},{k:'masterwork',name:'Masterwork',c:'#ffffff'},{k:'minor',name:'Minor magic',c:'#1eff00'},
  {k:'enhanced',name:'Enhanced + spell',c:'#2f8fff'},{k:'major',name:'Major',c:'#a335ee'},{k:'epic',name:'Epic / Artifact',c:'#ff8000'}];
function rarity(it){ const b=it.bonus||0, sp=(it.spells||[]).length+(it.special?1:0);
  if(it.mw&&sp===0&&it.cat!=='Crafted') return RARITY[1];
  if(b>=5||it.epic||it.artifact||/artifact|epic/i.test(it.cat||'')) return RARITY[5];
  if(b>=3||sp>=2) return RARITY[4];
  if(b>=1&&sp>=1) return RARITY[3];
  if(b>=1||sp>=1||/^(Potion|Ring|Wondrous Item|Magic|Robert)/.test(it.cat||'')||it.kind==='potion'||it.kind==='charm'||(it.fx&&Object.keys(it.fx).length&&it.cat!=='Equipment'&&!it.mw)) return RARITY[2];
  if(it.mw||/Masterwork/i.test(it.name||'')) return RARITY[1];
  return RARITY[0]; }
function rName(it,tag){ const r=rarity(it); return '<b style="color:'+r.c+'" class="bagName">'+it.name+'</b>'+(tag?' <span class="small" style="color:'+r.c+'">['+r.name+']</span>':''); }
function treasureLevel(){ return window.GEAR?GEAR.treasureLevel(S.clears||0):1+(S.clears||0); }
function charLevel(){ return 3+(S.clears||0)+Math.floor((S.qxp||0)/1000); } // v3.5: quest XP, guild pace 1,000 XP per level
// green-and-up gear starts dropping around character level 4-5: below treasure level 4, magic gear rolls come out as masterwork
function lootRoll(level){ const t=SRD.rollTreasure(level);
  if(level<4&&/^(Magic Weapon|Magic Armor)$/.test(t.cat)){ const w=t.kind==='weapon'; Object.assign(t,{cat:'Equipment', name:'Masterwork '+t.name.replace(/^\+\d+ /,'').replace(t.special?t.special+' ':'',''), bonus:0, special:'', mw:true, value:w?315:160, gated:true}); }
  else if(level<4&&/^(Ring|Wondrous Item)$/.test(t.cat)){ Object.assign(t,{cat:'Potion', name:'Potion of Cure Light Wounds', kind:'potion', value:50, fx:{heal:'1d8+1'}, gated:true}); }
  return t; }
function takeTreasure(t){
  if(t.gold){ S.gold+=t.gold; log('+'+t.gold+' gold.'); return t.name+' (gold)'; }
  const it={name:t.name, cat:t.cat, kind:t.kind==='armor'&&/Shield|Buckler/i.test(t.name)?'shield':t.kind, bonus:t.bonus||0, special:t.special||'', value:t.value||0, fx:Object.assign({}, t.fx||ROBERT_FX[t.name]||{}), curse:t.curse||'', note:t.note||''};
  if(window.EFFECTS) EFFECTS.price(it);
  if(t.name==='Template Stylus'){ const nt=TEMPLATES.find(x=>!S.templates.includes(x)); if(nt){ S.templates.push(nt); it.name+=' (taught '+nt+')'; } }
  addItem(it); return it.name; }
function rollHtml(t){ const r=rarity(t); return '<div class="rollbox" style="border-color:'+r.c+'88"><div class="pct">d% '+t.rolls.map(r=>'<b>'+String(r).padStart(2,'0')+'</b>').join(' → ')+'</div><div><b>'+t.cat+'</b>: '+(t.gold?t.name:rName(t,true))+(t.gated?' <span class="small">(magic gear drops from character level 4+)</span>':'')+(t.value?' <span class="small">('+t.value.toLocaleString()+' gp)</span>':'')+'</div></div>'; }
function walkUnlock(){ const r=Math.random(); if(r<0.34){ const d=DYES.find(x=>!S.dyes.includes(x.name)); if(d){ S.dyes.push(d.name); return 'Dye: '+d.name; } }
  else if(r<0.67){ const t=TEMPLATES.find(x=>!S.templates.includes(x)); if(t){ S.templates.push(t); return 'Template: '+t; } }
  else { const i=INSTRUMENTS.find(x=>!S.instruments.includes(x)); if(i){ S.instruments.push(i); return 'Instrument: '+i; } }
  S.larpy+=1; return '+1 LARPy'; }

/* ---------- modal ---------- */
function modal(html, wire){ $('modalCard').innerHTML=html+'<div class="row" style="justify-content:flex-end"><button id="mClose">Close</button></div>'; $('modal').classList.add('open'); $('mClose').onclick=closeModal; if(wire) wire($('modalCard')); }
function closeModal(){ $('modal').classList.remove('open'); }
$('modal').addEventListener('click',e=>{ if(e.target.id==='modal') closeModal(); });

function dollShop(){
  const line=DOLL_LINES[Math.floor(Math.random()*DOLL_LINES.length)];
  const goods=[['ww','Weedwake Draught',3,'+1 to every gather for 2 min'],['tb','Tokenbloom Elixir',4,'double Life from weeds for 2 min'],['fs','Fence-Safe Charm',5,'+1 AC, Robert-approved'],['zr','Zero-Return Band',12,'keep your gold when you Zero-Return'],['lt','Lawn Token ×5',1,'proof you stayed off the lawn (currency fluff)'],['ko','"+5 HAT" (knockoff)',1,'cursed: loyal follower of Delroth'],['kc','Knockoff Cloak of the Clan',2,'cursed: loyal follower of Delroth'],['kr','Rose of False Favor',1,'cursed: loyal follower of Delroth'],['ks','Scorpion Pin (plastic)',1,'cursed: loyal follower of Delroth']];
  LORE.unlock('npc_doll'); modal('<h3>🪆 Mori Doll · No Refunds</h3><div class="quote">"'+line+'"</div><div class="small">Lawn tokens: '+(S.lawnTokens||0)+' · '+(S.follower?'<i>loyal follower of Delroth</i>':'curse-free')+'</div>'+
   '<div class="sec">Exchange — Life → LARPy at 5 : 1</div><div class="row"><button class="pri" id="ex1">Trade 5 Life → 1 LARPy</button><button id="exAll">Trade all</button></div><div class="small">You have '+S.life+' Life · '+S.larpy+' LARPy</div>'+
   '<div class="sec">Goods (LARPy)</div>'+goods.map(g=>'<div class="q"><span>'+g[1]+' <span class="small">— '+g[3]+'</span></span><button data-buy="'+g[0]+'">'+g[2]+' 🎟</button></div>').join(''),
  c=>{ c.querySelector('#ex1').onclick=()=>{ if(S.life>=5){ S.life-=5; S.larpy++; log('Mori Doll: "Fine. One LARPy."'); dollShop(); } else log('Mori Doll: "Five. Life. Can you count?"'); };
       c.querySelector('#exAll').onclick=()=>{ const n=Math.floor(S.life/5); S.life-=n*5; S.larpy+=n; log('Traded '+n*5+' Life for '+n+' LARPy.'); dollShop(); };
       c.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{ const g=goods.find(x=>x[0]===b.dataset.buy); if(S.larpy<g[2]){ log('Mori Doll: "Not enough LARPy. Shoo."'); return; } S.larpy-=g[2];
         if(g[0]==='lt'){ S.lawnTokens=(S.lawnTokens||0)+5; log('Mori Doll: "Fine. Five lawn tokens. Stay off my lawn."'); LORE.unlock('npc_doll'); dollShop(); return; }
         if(g[0]==='ko'||g[0]==='kc'||g[0]==='kr'||g[0]==='ks'){ S.follower=true; S.curses=(S.curses||0)+1; takeTreasure({name:g[1], cat:"Robert's World", kind:'cursed', value:1, curse:'You are now a loyal follower of Delroth', note:'cheap knockoff · curse'});
           modal('<h3>'+g[1]+'</h3><div class="quote">A voice from the tavern whispers:<br><b>"You are now a loyal follower of Delroth."</b></div><div class="small">Curse is cosmetic. Mostly. Mori Doll: "Stay off my lawn."</div>'); LORE.unlock('npc_doll'); return; }
         takeTreasure({name:g[1], cat:"Robert's World", kind:g[0]==='zr'?'ring':g[0]==='fs'?'charm':'potion', value:g[0]==='zr'?8:2, fx:ROBERT_FX[g[1]]||{}}); log('Bought '+g[1]+'. Mori Doll: "No refunds. Stay off my lawn."'); LORE.unlock('npc_doll'); dollShop(); }); });
}
function outpostShop(){
  const goods=[['holoTape','Holo Tape +1 Reach',45,'+15 range on swings (and +1 to hit)'],['legionBoots','Legion Boots',60,'you and friends move faster'],['dye','Gothic Rose Dye',20,'unlock the dye for the Template Painter'],['synth','Synth: Hologram',35,'friends hum; shadows flee (unlocks instrument)'],['goldPick','Gold Pick (real value)',80,'Mori mines ore in one swing (+1 ore)']];
  modal('<h3>🏕 Guild Outpost</h3><div class="small">Robert\'s originals, priced in LARPy. You have '+S.larpy+' 🎟 · '+S.gold+' gold.</div>'+
   goods.map(g=>{ const own=g[0]==='dye'?S.dyes.includes('Gothic Rose'):g[0]==='synth'?S.instruments.includes('Synth: Hologram'):S.outpost[g[0]]; return '<div class="q"><span>'+g[1]+' <span class="small">— '+g[3]+'</span></span>'+(own?'<span class="small">owned ✓</span>':'<button data-buy="'+g[0]+'">'+g[2]+' 🎟</button>')+'</div>'; }).join('')+
   '<div class="sec">Random magic item (SRD d% tables)</div><div class="row"><button class="pri" id="rollShop">🎲 Roll — 100 gold</button><button id="rollFree">🎲 Practice roll (no buy)</button></div><div id="rollOut"></div>',
  c=>{ c.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{ const g=goods.find(x=>x[0]===b.dataset.buy); if(S.larpy<g[2]){ log('Need '+g[2]+' LARPy. Trade Life at the Mori Doll (5:1).'); return; } S.larpy-=g[2];
      if(g[0]==='dye') S.dyes.push('Gothic Rose'); else if(g[0]==='synth') S.instruments.push('Synth: Hologram'); else S.outpost[g[0]]=true; log('Bought '+g[1]+'!'); save(); outpostShop(); });
    const doRoll=buy=>{ if(buy&&S.gold<100){ log('Need 100 gold.'); return; } const t=lootRoll(charLevel()); let got=''; if(buy){ S.gold-=100; got='<div class="small">Added: '+takeTreasure(t)+'</div>'; }
      c.querySelector('#rollOut').innerHTML=rollHtml(t)+got; showRoll(t.roll,'d% '+t.rolls.join(' → ')+' · '+t.name,''); };
    c.querySelector('#rollShop').onclick=()=>doRoll(true); c.querySelector('#rollFree').onclick=()=>doRoll(false); });
}

/* ---------- Item Creation Bench ---------- */
let benchCfg=JSON.parse(JSON.stringify(CRAFT.PRESETS.strider)); benchCfg.enh=benchCfg.enh||0; benchCfg.name="Robert's Strider Armor";
const CRAFT_DAY_SEC=3; // guild pace: 1 crafting day ≈ 3 s of game time
function house(){ S.house=Object.assign({}, CRAFT.HOUSE_DEFAULT, S.house||{}); return S.house; }
function crafterName(k){ if(k!=='you') return CRAFT.CRAFTERS[k].name; const c=allChars().find(x=>x.id===CH.sel); let cls=c&&c.cls||''; if(c&&/tinker/i.test(c.name||'')&&/^wizard$/i.test(cls)) cls='Artificer'; return 'You'+(c?' ('+c.name+(cls?', '+cls:'')+')':''); }
function crafterCL(k){ k=k||benchCfg.crafter||'mori'; return k==='you'?charLevel():CRAFT.CRAFTERS[k].cl; }
/* v3.5 bench fix: default to the first recipe the chosen crafter can actually make; locked bases sort last with a clear reason */
function baseLock(k,ccl){ const b=CRAFT.BASES[k], f=CRAFT.FEATS[b.feat]; return f&&ccl<f.cl?'needs '+f.name+' (caster level '+f.cl+'+); crafter is CL '+ccl:''; }
function benchOrder(ccl){ const ks=Object.keys(CRAFT.BASES); return ks.filter(k=>!baseLock(k,ccl)).concat(ks.filter(k=>baseLock(k,ccl))); }
function benchFit(force){ const C=CRAFT, HR=house(), ccl=crafterCL(); const cur=C.price(benchCfg,HR,ccl); if(!force&&!cur.featLocked&&!cur.issues.some(i=>/above the crafter/.test(i))) return false;
  const spellsByCost=Object.keys(C.SPELLS).sort((a,b)=>C.SPELLS[a].lvl-C.SPELLS[b].lvl||(a<b?-1:1)); let okAny=null, okAfford=null;
  for(const k of benchOrder(ccl)){ if(baseLock(k,ccl)) break; const b=C.BASES[k]; const use=b.use||((b.kind==='armor'||b.kind==='weapon')?'continuous':'use');
    const keep=(benchCfg.spells||[]).filter(sp=>C.minCL(C.SPELLS[sp].lvl)<=ccl); const cands=(keep.length&&!['scroll','potion','wand'].includes(use)?[keep]:[]).concat(spellsByCost.map(sp=>[sp]));
    for(const sp of cands){ const cfg=Object.assign({},benchCfg,{base:k,use,spells:sp,meta:[],enh:0,clBonus:0,ritual:false}); const pr=C.price(cfg,HR,ccl); if(!pr.ok) continue; if(!okAny) okAny=cfg; if(pr.guildGold<=S.gold){ okAfford=cfg; break; } }
    if(okAfford) break; }
  const pickCfg=okAfford||okAny; if(!pickCfg) return false; const nm=benchCfg.name; benchCfg=pickCfg; if(!nm||nm==="Robert's Strider Armor"||nm==='My Wondrous Item'||force) benchCfg.name=C.BASES[pickCfg.base].name+' of '+C.SPELLS[pickCfg.spells[0]].name; return true; }
function retitleBench(){ if(benchCfg.nameTouched) return; if(!CRAFT.staleBenchName||!CRAFT.staleBenchName(benchCfg.name, benchCfg.base)) return; const sp=benchCfg.spells&&benchCfg.spells[0]&&CRAFT.SPELLS[benchCfg.spells[0]]; benchCfg.name=CRAFT.titledName(benchCfg.base, sp&&sp.name); }
function benchUI(){
  if(baseLock(benchCfg.base, crafterCL())) benchFit(true);
  else if(!baseLock(benchCfg.base, crafterCL())) benchFit(false);
  retitleBench();
  const C=CRAFT, HR=house(), ccl=crafterCL(), p=C.price(benchCfg, HR, ccl);
  const opt=(o,sel)=>Object.keys(o).map(k=>'<option value="'+k+'" '+(k===sel?'selected':'')+'>'+o[k].name+(o[k].price!==undefined?' ('+o[k].price+' gp)':'')+'</option>').join('');
  const metaOff=!HR.dmMeta&&(p.use==='continuous'||p.use==='use');
  let h='<h3>🔮 Item Creation Bench</h3><div class="small">SRD 3.5 pricing: spell level × caster level × base (use-activated/continuous 2,000 gp · command word 1,800 gp; charges/day ÷ (5/charges); continuous duration ×4 rounds, ×2 1 min/lvl, ×1.5 10 min/lvl). Metamagic raises effective spell level. Enhancement: bonus² × 1,000 gp (armor) / × 2,000 gp (weapon). Crafting time: 1 day per 1,000 gp of base price.</div>';
  h+='<div class="sec">Robert\'s House Rules</div><div class="row">'+[['maxEnh5','Max +5 enhancement'],['budget','Spell-level budget (5 +2 wiggle)'],['ritual','Quickened Ritual available'],['dmMeta','DM ruling: metamagic on continuous/use-activated']].map(([k,l])=>'<label class="chip"><input type="checkbox" data-hr="'+k+'" '+(HR[k]?'checked':'')+'> '+l+'</label>').join('')+'</div>';
  h+='<div class="row"><button class="pri" id="bpStrider">★ Preset: Robert\'s Strider Armor</button><button id="bpClear">Clear</button></div>';
  h+='<div class="row"><label>Name <input id="bName" value="'+(benchCfg.name||'').replace(/"/g,'&quot;')+'" style="width:190px"></label></div>';
  h+='<div class="row"><label>Crafter <select id="bCrafter">'+Object.keys(C.CRAFTERS).map(k=>'<option value="'+k+'" '+(k===(benchCfg.crafter||'mori')?'selected':'')+'>'+crafterName(k)+' · CL '+crafterCL(k)+'</option>').join('')+'</select></label></div>';
  const baseNow=C.BASES[benchCfg.base]; const hideUse=!!(baseNow.use||baseNow.kind==='armor'||baseNow.kind==='weapon');
  h+='<div class="row"><label>Base <select id="bBase">'+benchOrder(ccl).map(k=>{ const b=C.BASES[k], f=C.FEATS[b.feat], lk=baseLock(k,ccl); return '<option value="'+k+'" '+(k===benchCfg.base?'selected':'')+(lk?' disabled':'')+'>'+(lk?'🔒 ':'')+b.name+(b.price?' ('+b.price+' gp)':'')+(lk?' — '+lk:(f?' · '+f.name+' CL'+f.cl:''))+'</option>'; }).join('')+'</select></label>'+(hideUse?(baseNow.use?'<span class="small">'+C.USES[p.use].name+'</span>':''):'<label>Use <select id="bUse">'+Object.keys(C.USES).filter(k=>!C.USES[k].fixed).map(k=>'<option value="'+k+'" '+(k===p.use?'selected':'')+'>'+C.USES[k].name+'</option>').join('')+'</select></label>')+(p.use==='charges'&&!hideUse?'<label>Charges/day <select id="bCh">'+[1,2,3,4,5].map(n=>'<option '+(n==benchCfg.charges?'selected':'')+'>'+n+'</option>').join('')+'</select></label>':'')+'</div>';
  { const cap=window.THREAT?THREAT.baseCapacity(benchCfg.base, (C.BASES[benchCfg.base]||{}).name):2; const need=window.THREAT?THREAT.magicNeed(Math.max.apply(null, (p.lines||[]).map(l=>l.eff).concat([p.enh||0])), p.enh):{tier:0,label:'plain base'}; h+='<div class="small">Magic capacity: this base holds tier '+cap+'. This working wants '+need.label+' (tier '+need.tier+').'+(need.tier>cap?' The base is too plain for that much magic.':'')+'</div>'; }
  if(p.base.kind==='armor'||p.base.kind==='weapon') h+='<div class="row"><label>Enhancement bonus <select id="bEnh">'+Array.from({length:p.enhMax+1},(_,n)=>'<option value="'+n+'" '+(n==Math.min(benchCfg.enh||0,p.enhMax)?'selected':'')+'>+'+n+'</option>').join('')+'</select></label><span class="small">max +'+p.enhMax+(HR.maxEnh5?' (house rule)':' (house rule off)')+'</span></div>';
  h+='<div class="sec">SRD spells</div><div class="row">'+Object.keys(C.SPELLS).map(k=>{ const s=C.SPELLS[k], on=benchCfg.spells.includes(k); return '<button type="button" class="chip'+(on?' on':'')+'" data-sp="'+k+'">'+s.name+' <span class="small">'+s.lvl+'</span></button>'; }).join('')+'</div>';
  h+='<div class="sec">Metamagic on the item\'s spells</div>'+(metaOff?'<div class="lock">DM ruling is off: no metamagic on '+C.USES[p.use].name.toLowerCase()+' items.</div>':'')+'<div class="row">'+Object.keys(C.METAMAGIC).map(k=>'<label class="chip"><input type="checkbox" data-mm="'+k+'" '+(benchCfg.meta.includes(k)?'checked':'')+' '+(metaOff?'disabled':'')+'> '+C.METAMAGIC[k].name+' <span class="small">+'+C.METAMAGIC[k].up+'</span></label>').join('')+'</div>';
  h+='<div class="row"><label>Caster level above minimum: <input type="range" id="bCl" min="0" max="10" value="'+(benchCfg.clBonus||0)+'"> +'+(benchCfg.clBonus||0)+'</label></div>';
  // budget bar
  const B=p.budget, pct=v=>Math.min(100,v/(B.max+2)*100);
  const bcol=B.state==='ok'?'#a3ff12':B.state==='wiggle'?'#facc15':'#ff4d6d';
  h+='<div class="sec">Spell-level budget'+(B.on?'':' (house rule off)')+'</div><div id="bBudget" style="position:relative;height:14px;background:#221a30;border-radius:7px;overflow:hidden"><i style="position:absolute;left:0;top:0;bottom:0;width:'+pct(B.used)+'%;background:'+bcol+'"></i><b style="position:absolute;left:'+pct(B.cap)+'%;top:0;bottom:0;width:2px;background:#fff"></b><b style="position:absolute;left:'+pct(B.max)+'%;top:0;bottom:0;width:2px;background:#ff4d6d"></b></div><div class="small">'+B.used+' effective spell levels · budget '+B.cap+' (+'+(B.max-B.cap)+' wiggle room = '+B.max+') · '+(B.state==='ok'?'within budget':B.state==='wiggle'?'using wiggle room':'over budget')+'</div>';
  // ritual
  h+='<div class="sec">Crafting ritual</div>'+(HR.ritual?'<label class="chip"><input type="checkbox" id="bRitual" '+(benchCfg.ritual?'checked':'')+'> ⚡ Quickened Ritual: instant crafting, +'+(C.RITUAL.gp*100)+'% gp & +'+(C.RITUAL.xp*100)+'% XP</label><div class="small">This speeds up the ritual itself. It is not Quicken Spell on the item\'s spell (e.g. a quickened true strike).</div>':'<div class="small">Quickened Ritual is turned off in the house rules.</div>');
  h+='<div class="sec">Price breakdown</div><table class="pt"><tr><th>Ability</th><th>Formula</th><th>gp</th><th>×</th></tr>'+p.lines.map(l=>'<tr><td>'+l.name+' (eff. lvl '+l.eff+')</td><td class="small">'+l.note+'</td><td>'+l.gp.toLocaleString()+'</td><td>'+(l.factor*100)+'%</td></tr>').join('')+(p.enh?'<tr><td>+'+p.enh+' enhancement</td><td class="small">'+p.enh+'² × '+(p.base.kind==='weapon'?'2,000':'1,000')+'</td><td>'+p.enhGp.toLocaleString()+'</td><td>100%</td></tr>':'')+'</table>';
  { const pv={name:benchCfg.name||p.base.name, bonus:p.enh, spells:p.lines.map(l=>l.name), cat:'Crafted', value:p.total}; h+='<div class="row">Result: '+rName(pv,true)+'</div>'; }
  h+='<div>Base item: '+p.base.price.toLocaleString()+' gp · Magic: '+p.magic.toLocaleString()+' gp<br><b>Market price: '+p.total.toLocaleString()+' gp</b><br>Craft cost: <b>'+p.craftGp.toLocaleString()+' gp + '+p.xp.toLocaleString()+' XP</b>'+(p.ritual?' <span class="small">(incl. ritual surcharge '+p.surchargeGp.toLocaleString()+' gp + '+p.surchargeXp.toLocaleString()+' XP)</span>':'')+'<br>Crafting time: <b id="bTime">'+p.time.label+'</b>'+(p.time.instant||!p.magic?'':' <span class="small">(guild pace: 1 day ≈ '+CRAFT_DAY_SEC+' s, so about '+fmtSec(p.time.days*CRAFT_DAY_SEC)+')</span>')+'</div>';
  if(p.issues.length) h+='<div class="lock">'+p.issues.join('<br>')+'</div>';
  h+='<div class="small">Effect in game: '+(Object.entries(p.fx).map(([k,v])=>(k==='speed'?'+'+Math.round(v*100)+'% speed':k==='heal'?('heals '+v):'+'+v+' '+k.toUpperCase())).join(', ')||'flavor only')+(p.use==='continuous'&&(benchCfg.spells||[]).indexOf('shield')>=0?' · continuous Shield grants +2 shield AC and does not stack with another shield':p.use!=='continuous'&&(benchCfg.spells||[]).indexOf('shield')>=0?' · Shield is spent as a charge, not a always-on stick':'')+'</div>';
  const busy=(S.crafting||[]).length>0;
  const cap=window.THREAT?THREAT.baseCapacity(benchCfg.base, (C.BASES[benchCfg.base]||{}).name):2;
  const need=window.THREAT?THREAT.magicNeed(Math.max.apply(null, (p.lines||[]).map(l=>l.eff).concat([p.enh||0])), p.enh):{tier:0};
  const afford=p.guildGold<=S.gold;
  const locked=!!baseLock(benchCfg.base, ccl);
  h+='<div class="row"><button class="pri" id="bCraft" '+(p.ok&&!busy&&afford&&!locked&&need.tier<=cap?'':'disabled')+'>⚒ Craft for '+p.guildGold+' gold'+(p.time.instant?' (instant)':' ('+p.time.label+')')+'</button></div><div class="small">Guild rate: 1 gold per 1 gp of craft cost (SRD scale). You have '+S.gold+' gold.'+(busy?' The bench is busy: '+S.crafting[0].name+', '+fmtSec(S.crafting[0].remain)+' left.':'')+(!afford?' Need '+p.guildGold+' gold.':'')+'</div>';
  modal(h, c=>{
    const re=()=>benchUI();
    c.querySelectorAll('[data-hr]').forEach(x=>x.onchange=()=>{ S.house[x.dataset.hr]=x.checked; if(!S.house.ritual) benchCfg.ritual=false; save(); re(); });
    c.querySelector('#bpStrider').onclick=()=>{ benchCfg=JSON.parse(JSON.stringify(CRAFT.PRESETS.strider)); re(); };
    c.querySelector('#bpClear').onclick=()=>{ benchCfg={name:'My Wondrous Item',base:'cloak',use:'use',spells:[],meta:[],clBonus:0,charges:3,enh:0,ritual:false,crafter:benchCfg.crafter||'mori',nameTouched:false}; re(); };
    c.querySelector('#bName').oninput=e=>{ benchCfg.name=e.target.value; benchCfg.nameTouched=true; };
    c.querySelector('#bBase').onchange=e=>{ if(baseLock(e.target.value, crafterCL())){ log('That base is locked: '+baseLock(e.target.value, crafterCL())+'.'); re(); return; } benchCfg.base=e.target.value; if(!benchCfg.nameTouched){ const sp=benchCfg.spells&&benchCfg.spells[0]&&CRAFT.SPELLS[benchCfg.spells[0]]; benchCfg.name=CRAFT.titledName(benchCfg.base, sp&&sp.name); } re(); };
    const bu=c.querySelector('#bUse'); if(bu) bu.onchange=e=>{ benchCfg.use=e.target.value; re(); };
    c.querySelector('#bCrafter').onchange=e=>{ benchCfg.crafter=e.target.value; benchFit(true); re(); };
    const en=c.querySelector('#bEnh'); if(en) en.onchange=e=>{ benchCfg.enh=+e.target.value; re(); };
    const rt=c.querySelector('#bRitual'); if(rt) rt.onchange=e=>{ benchCfg.ritual=e.target.checked; re(); };
    const ch=c.querySelector('#bCh'); if(ch) ch.onchange=e=>{ benchCfg.charges=+e.target.value; re(); };
    c.querySelectorAll('[data-sp]').forEach(x=>x.onclick=()=>{ const k=x.dataset.sp; benchCfg.spells=benchCfg.spells.includes(k)?benchCfg.spells.filter(s=>s!==k):benchCfg.spells.concat(k); if(!benchCfg.nameTouched){ const sp=benchCfg.spells[0]&&CRAFT.SPELLS[benchCfg.spells[0]]; benchCfg.name=CRAFT.titledName(benchCfg.base, sp&&sp.name); } re(); });
    c.querySelectorAll('[data-mm]').forEach(x=>x.onchange=()=>{ const k=x.dataset.mm; benchCfg.meta=x.checked?benchCfg.meta.concat(k):benchCfg.meta.filter(s=>s!==k); re(); });
    c.querySelector('#bCl').onchange=e=>{ benchCfg.clBonus=+e.target.value; re(); };
    c.querySelector('#bCraft').onclick=()=>craftItem();
  });
}
function fmtSec(t){ t=Math.ceil(t); return t<60?t+' s':Math.floor(t/60)+' min '+(t%60)+' s'; }
function craftItem(cfg){ cfg=JSON.parse(JSON.stringify(cfg||benchCfg)); const p=CRAFT.price(cfg, house(), crafterCL(cfg.crafter||'mori')); if(!p.ok){ log(p.issues[0]||'Pick at least one spell or an enhancement bonus.'); return null; }
  if((S.crafting||[]).length){ log('The bench is busy with '+S.crafting[0].name+'.'); return null; }
  if(S.gold<p.guildGold){ log('Need '+p.guildGold+' gold to craft that. Loot the Undercroft!'); return null; }
  S.gold-=p.guildGold; S.xpSpent=(S.xpSpent||0)+p.xp;
  const item={name:cfg.name||p.base.name, cat:'Crafted', kind:p.base.kind, bonus:p.enh||0, armorType:p.base.armorType, mw:!!p.base.mw||undefined, value:p.total, crafted:true,
    spells:p.lines.map(l=>l.name), meta:(p.metaBlocked?[]:(cfg.meta||[])).map(m=>CRAFT.METAMAGIC[m].name), use:(p.base.kind==='armor'||p.base.kind==='weapon')?'continuous':p.use, fx:Object.assign({},p.fx), crafter:crafterName(cfg.crafter||'mori'),
    charges:p.base.kind==='wand'?50:p.base.kind==='rod'||p.base.kind==='staff'?10:p.use==='charges'?(cfg.charges||1):undefined, chargesLeft:p.base.kind==='wand'?50:p.base.kind==='rod'||p.base.kind==='staff'?10:p.use==='charges'?(cfg.charges||1):undefined, slot:null,
    craftNote:(p.ritual?'Quickened Ritual (instant)':p.time.label+' at the bench')+' · '+p.craftGp.toLocaleString()+' gp + '+p.xp.toLocaleString()+' XP'};
  if(item.kind==='potion'&&/cure light/i.test((item.name||'')+' '+(item.spells||[]).join(' '))){ const pot=SRD.potion('clw'); item.name=pot.name; item.value=pot.value; item.fx=Object.assign({}, pot.fx); item.cat='Potion'; item.use=''; }
  if(!p.time.instant){ S.crafting=[{name:item.name, item, remain:p.time.days*CRAFT_DAY_SEC, total:p.time.days*CRAFT_DAY_SEC}];
    log((p.ritual?'Ritual begun: ':'Crafting begun: ')+item.name+'. '+p.time.label+' of crafting (about '+fmtSec(p.time.days*CRAFT_DAY_SEC)+' at guild pace).'); save(); if($('modal').classList.contains('open')) benchUI(); return {pending:true, name:item.name, remain:S.crafting[0].remain}; }
  return finishCraft(item); }
function finishCraft(item){ const it=addItem(item);
  S.crafted++; log('Crafted '+it.name+' ['+rarity(it).name+'] ('+it.value.toLocaleString()+' gp). It is in your bag'+(it.equipped?' and worn, because that slot was free or this is better.':'.')); save(); if($('modal').classList.contains('open')&&$('modal').innerHTML.includes('Item Creation Bench')) benchUI(); return it; }
function updateCrafting(dt){ const c=(S.crafting||[])[0]; if(!c) return; c.remain-=dt; if(c.remain<=0){ S.crafting=[]; finishCraft(c.item); } }

/* ---------- Bag & Template Painter ---------- */
function useShieldCharge(it){ if(!it) return;
  if(window.LIFECYCLE) LIFECYCLE.initCharges(it);
  const worn=it.equipped||it.kind==='wand'||it.kind==='rod'||it.kind==='staff';
  if(!worn){ log('Hold or wear '+it.name+' first, then spend a charge.'); return; }
  const left=it.chargesLeft!=null?it.chargesLeft:(it.charges||0); if(left<=0){ log(it.name+' has no charges left.'); return; }
  it.chargesLeft=left-1; if(!S.buffs) S.buffs={}; 
  const spells=(it.spells||[]).join(' ')+' '+(it.name||'');
  applyItemFx(it, 60);
  if(/shield/i.test(spells)){ S.buffs.shield=Math.max(S.buffs.shield||0, 60); log(it.name+' — Shield. +2 shield bonus for one minute. It does not stack with a shield you already carry. '+it.chargesLeft+' charge'+(it.chargesLeft===1?'':'s')+' left.'); }
  else log(it.name+' spends a charge. '+it.chargesLeft+' left.');
  save(); renderBag(); }
function applyItemFx(it, dur){
  const f=(it&&it.fx)||{}; if(!S.buffs) S.buffs={};
  const spells=((it&&it.spells)||[]).join(' ').toLowerCase()+' '+String(it&&it.name||'').toLowerCase();
  const haste=/haste/.test(spells);
  const long=/longstrider/.test(spells);
  const cats=/cat.?s grace/.test(spells);
  if(/shield/.test(spells)&&!/shield of faith/.test(spells)) S.buffs.shield=Math.max(S.buffs.shield||0, dur||60);
  if(f.speed&&!haste&&!long) S.buffs.expeditious=Math.max(S.buffs.expeditious||0, dur||120);
  if(long) S.buffs.longstrider=Math.max(S.buffs.longstrider||0, dur||120);
  if(cats) S.buffs.cats=Math.max(S.buffs.cats||0, dur||120);
  if(haste) S.buffs.haste=Math.max(S.buffs.haste||0, dur||60);
  if(/bull/.test(spells)) S.buffs.bulls=Math.max(S.buffs.bulls||0, dur||120);
  if(/barkskin/.test(spells)) S.buffs.barkskin=Math.max(S.buffs.barkskin||0, dur||120);
  if(/mage armor/.test(spells)) S.buffs.magearmor=Math.max(S.buffs.magearmor||0, dur||120);
  if(/bless/.test(spells)) S.buffs.bless=Math.max(S.buffs.bless||0, dur||60);
  if(/magic weapon/.test(spells)) S.buffs.magicweapon=Math.max(S.buffs.magicweapon||0, dur||60);
  if(/true strike/.test(spells)) S.buffs.truestrike=Math.max(S.buffs.truestrike||0, dur||20);
  if(/shield of faith/.test(spells)) S.buffs.ac=Math.max(S.buffs.ac||0, dur||120);
  if(/cure light/.test(spells)||f.heal){
    const expr=typeof f.heal==='string'?f.heal:'1d8+1';
    const n=window.SRD?SRD.dice(expr):5;
    S.hp=Math.min(stats().maxHp, S.hp+n);
    if(window.showRoll) showRoll(n, (it&&it.name||'Cure')+': healed '+expr+' = '+n, '');
  }
  if((it&&it.spells||[]).some(n=>/^light$/i.test(n))||(/\blight\b/.test(String(it&&it.name||'').toLowerCase())&&!/cure light/.test(String(it&&it.name||'').toLowerCase()))) S.buffs.light=Math.max(S.buffs.light||0, dur||600);
  if(/darkvision/.test(spells)) S.buffs.darkvision=Math.max(S.buffs.darkvision||0, dur||600);
  if(/\bjump\b/.test(spells)) S.buffs.jump=Math.max(S.buffs.jump||0, dur||60);
  if(/feather.?fall/.test(spells)) S.buffs.featherfall=Math.max(S.buffs.featherfall||0, dur||60);
  if(f.atk&&!/bull|haste|bless|magic weapon|true strike/.test(spells)) S.buffs.atk=Math.max(S.buffs.atk||0, dur||120);
  if(f.ac&&!cats&&!/barkskin|mage armor|shield/.test(spells)) S.buffs.ac=Math.max(S.buffs.ac||0, dur||120);
}
function askSwap(it, worn){
  const h='<h3>Swap for</h3><p>'+it.name+' needs a slot that is full. Choose which worn item it replaces, or leave it in the bag.</p><div class="row">'+worn.map((w,i)=>'<button data-swap="'+i+'">Swap for '+(w.name||'item')+'</button>').join('')+'<button id="swapKeep">Keep in the bag</button></div>';
  modal(h, card=>{
    const done=()=>{ closeModal(); syncAura(); renderBag(); save(); };
    card.querySelectorAll('[data-swap]').forEach(b=>b.onclick=()=>{ const w=worn[+b.dataset.swap]; if(w) w.equipped=false; it.equipped=true; log(it.name+' replaces '+(w&&w.name||'the worn item')+'. The other one is in the bag.'); done(); });
    const k=card.querySelector('#swapKeep'); if(k) k.onclick=()=>{ it.equipped=false; log(it.name+' stays in the bag.'); done(); };
  });
}
function renderBag(){ const b=$('bagBody'); const st=stats(); const ch=charById(CH.sel);
  let h='<div class="small">AC '+st.ac+' <span title="SRD: '+st.acNote+'">('+st.acNote+')</span> · Attack +'+st.atk+' · Damage '+(st.die||'1d8')+'+'+st.dmg+' · Speed +'+Math.round(st.speed*100)+'%'+(S.follower?' · <i>loyal follower of Delroth</i>':'')+'</div>';
  h+='<div class="sec">Items ('+S.inv.length+')</div>';
  h+='<div class="q barRow" data-bar-spell="1"><span class="barDrag" title="Spell. Not in the world yet."><b>Spell</b> <span class="small">Placeholder. Drag onto the 1–9 bar.</span></span></div>';
  h+=(S.inv.length?S.inv.map(it=>{ const salve=it.kind==='salve'; const tip=salve?'Salve. Heals over time. No roll.':'Drag onto the action bar'; const spells=(it.spells&&it.spells.length)?it.spells:[]; const bits=[rarity(it).name, it.cat||''].filter(Boolean); if(spells.length) bits.push(spells.join(', ')+(it.meta&&it.meta.length?' ['+it.meta.join(', ')+']':'')+(it.use?' · '+it.use:'')); if(it.craftNote) bits.push(it.craftNote); if(it.value) bits.push(it.value.toLocaleString()+' gp'); if(it.durability!=null) bits.push('dur '+it.durability+'/'+it.maxDur); return '<div class="q barRow" data-bar-id="'+it.id+'"><span class="barDrag" title="'+tip+'">'+(it.equipped?'✅ ':'')+(salve&&!/salve/i.test(it.name)?'Salve: ':'')+rName(it)+' <span class="small">'+bits.join(' · ')+'</span></span>'+
    (function(){ const act=window.LIFECYCLE?LIFECYCLE.bagAction(it):null; if(it.kind==='tablet') return '<button data-tablet="1">Open</button>'; if(act==='Read'||act==='Throw'||act==='Bind'||act==='Apply'||act==='Drink') return '<button data-use="'+it.id+'">'+act+'</button>'; if(act==='Use'||shieldSpell(it)) return '<button data-shield="'+it.id+'">'+(shieldSpell(it)?'Use Shield':'Use')+'</button>'+(window.LIFECYCLE&&LIFECYCLE.canEquip(it)?'<button data-eq="'+it.id+'">'+(it.equipped?'Unequip':'Equip')+'</button>':''); if(window.LIFECYCLE?LIFECYCLE.canEquip(it):it.kind!=='quest'&&it.kind!=='letter'&&it.kind!=='trinket') return '<button data-eq="'+it.id+'">'+(it.equipped?'Unequip':'Equip')+'</button>'; if(act==='Inspect') return '<button data-inspect="'+it.id+'">Inspect</button>'; return ''; })()+'<button data-sell="'+it.id+'">Sell '+Math.max(1, Math.floor((window.EFFECTS?EFFECTS.floor(it):it.value||2)/2))+'</button><button data-drop="'+it.id+'">Drop</button><button data-bin="'+it.id+'">Destroy</button></div>'; }).join(''):'<div class="small">Empty. Open chests in the Undercroft, roll at the Outpost or craft at the bench.</div>');
  h+=GATHERING.bagHTML();
  h+='<div class="sec">Template Painter — '+(ch.locked?'(locked preset: duplicate it in HeroLock to paint)':ch.name)+'</div>';
  h+='<div class="small">Templates owned: '+S.templates.join(', ')+'</div><div class="row">'+
    [['hairStyle','wolfcut','Hair: Wolfcut'],['corset',true,'Leather: Corset'],['pauldron',true,'Armor: Pauldron'],['bootStyle','stomper','Boots: Stomper']].map(([k,v,t])=>'<button data-tpl="'+k+'|'+v+'" '+(S.templates.includes(t)&&!ch.locked?'':'disabled')+'>'+(ch[k]===v?'✓ ':'')+t+'</button>').join('')+'</div>';
  h+='<div class="small">Dye slot: <select id="dyeSlot"><option value="top">Top</option><option value="armor">Armor</option><option value="boots">Boots</option><option value="hair">Hair</option></select></div><div class="row">'+
    DYES.map(d=>'<button data-dye="'+d.hex+'" title="'+d.name+'" '+(S.dyes.includes(d.name)&&!ch.locked?'':'disabled')+' style="border-left:14px solid '+d.hex+'">'+d.name+'</button>').join('')+'</div>';
  h+='<div class="small">Instruments: '+(S.instruments.join(', ')||'none yet')+' · Outpost: '+(Object.keys(S.outpost).join(', ')||'nothing yet')+'</div>';
  b.innerHTML=h;
  b.querySelectorAll('[data-tablet]').forEach(x=>x.onclick=()=>openTablet());
  b.querySelectorAll('[data-use]').forEach(x=>x.onclick=()=>{ drink(S.inv.find(i=>i.id===x.dataset.use)); renderBag(); });
  b.querySelectorAll('[data-inspect]').forEach(x=>x.onclick=()=>{ const it=S.inv.find(i=>i.id===x.dataset.inspect); if(!it) return; log((it.note||it.name)+' — kept in the bag. It is not worn.'); });
  b.querySelectorAll('[data-sell]').forEach(x=>x.onclick=()=>letGo(x.dataset.sell, 'sell'));
  b.querySelectorAll('[data-drop]').forEach(x=>x.onclick=()=>letGo(x.dataset.drop, 'drop'));
  b.querySelectorAll('[data-bin]').forEach(x=>x.onclick=()=>letGo(x.dataset.bin, 'bin'));
  b.querySelectorAll('[data-treas]').forEach(x=>x.onclick=()=>{ const it=S.inv.find(i=>i.id===x.dataset.treas); if(!it||!window.STATIONS) return; const r=STATIONS.treasuryBuyCrafted(it); if(!r.ok){ log('Treasury: '+ (r.why||'cannot buy')); return; } S.inv.splice(S.inv.indexOf(it),1); log('Guild treasury bought '+it.name+' for '+r.paid+' Mori Marks.'); save(); renderBag(); });
  b.querySelectorAll('[data-rsell]').forEach(x=>x.onclick=()=>{ const id=x.dataset.rsell, nm=GATHERING.R[id].name, n=S.reag[id]; const g=GATHERING.sell(id); log('Sold '+n+'× '+nm+' for '+g+' gold.'); noteCivic('trade', id); save(); renderBag(); });
  b.querySelectorAll('[data-eq]').forEach(x=>x.onclick=()=>{ const it=S.inv.find(i=>i.id===x.dataset.eq); if(!it) return; const was=it.equipped;
    if(!was){
      const fit=window.GEAR?GEAR.canWear(S.inv, it):{ok:true, choices:[]};
      if(!fit.ok&&fit.choices&&fit.choices.length){ askSwap(it, fit.choices); return; }
      if(it.kind==='weapon'){ const bow=rangedWeapon(it); S.inv.forEach(o=>{ if(o!==it&&o.kind==='weapon'&&rangedWeapon(o)===bow) o.equipped=false; }); }
    }
    it.equipped=!was; syncAura(); renderBag(); save(); });
  b.querySelectorAll('[data-shield]').forEach(x=>x.onclick=()=>useShieldCharge(S.inv.find(i=>i.id===x.dataset.shield)));
  b.querySelectorAll('[data-tpl]').forEach(x=>x.onclick=()=>{ const [k,v]=x.dataset.tpl.split('|'); const val=v==='true'?true:v; ch[k]=ch[k]===val?(k==='hairStyle'?'short':k==='bootStyle'?'plain':false):val; saveChars(); rebuildPlayer(); renderBag(); });
  b.querySelectorAll('[data-dye]').forEach(x=>x.onclick=()=>{ ch[$('dyeSlot').value]=x.dataset.dye; saveChars(); rebuildPlayer(); renderBag(); });
}
function bindCraftStations(root){ if(!window.STATIONS||!root) return;
  root.querySelectorAll('[data-pot]').forEach(b=>b.onclick=()=>{ const id=b.dataset.pot; const can=STATIONS.canUpgradeTo('pot',id); if(!can.ok&&!can.already&&id!==STATIONS.bag().pot){ log('Pot upgrade: '+(can.why||'locked')); return; }
    STATIONS.unlockNext('pot',id); log('⚗ Alchemy pot set to '+STATIONS.potTier().label+(STATIONS.canGreen()?' — green / magic unlocked!':'')); save(); renderJobs(); });
  root.querySelectorAll('[data-forge]').forEach(b=>b.onclick=()=>{ const id=b.dataset.forge; const can=STATIONS.canUpgradeTo('forge',id); if(!can.ok&&!STATIONS.hasUnlock(id)&&id!==STATIONS.bag().forge){ log('Forge upgrade: '+(can.why||'locked')); return; }
    STATIONS.unlockNext('forge',id); log('🔥 Forge set to '+STATIONS.forgeTier().label); save(); renderJobs(); });
  root.querySelectorAll('[data-encf]').forEach(b=>b.onclick=()=>{ STATIONS.enableEnchantForge(); STATIONS.gain('enchanting',5); log('✦ Enchanting Forge ready — magic weapons & armor.'); save(); renderJobs(); });
  root.querySelectorAll('[data-encc]').forEach(b=>b.onclick=()=>{ STATIONS.enableEnchantCircle(); STATIONS.gain('enchanting',5); log('◯ Enchanting Circle ready — wondrous items.'); save(); renderJobs(); });
  root.querySelectorAll('[data-smith]').forEach(b=>b.onclick=()=>{ const r=STATIONS.smithSword({kind:b.dataset.smith}); if(!r.ok){ showRoll(r.roll.d,r.msg,'foe'); log(r.msg); return; } addItem(r.item); showRoll(r.roll.d,r.msg,'crit'); log(r.msg); save(); renderJobs(); renderBag(); });
  root.querySelectorAll('[data-blend]').forEach(b=>b.onclick=()=>{ const r=HERBAL.brewBlend(b.dataset.blend,false); if(!r||!r.ok){ log('Missing reagents for that blend.'); return; } addItem(r.item); log('Brewed '+r.item.name+(r.item.kind==='salve'?' — Salve. Heals over time. No roll.':'')); save(); renderJobs(); renderBag(); });
  root.querySelectorAll('[data-blendmyth]').forEach(b=>b.onclick=()=>{ if(!STATIONS.canGreen()){ log('Magic-tier blends need a brass+ pot.'); return; } const r=HERBAL.brewBlend(b.dataset.blendmyth,true); if(!r||!r.ok){ log('Missing reagents (incl. mythical).'); return; } addItem(r.item); log('💚 Magic blend: '+r.item.name); save(); renderJobs(); renderBag(); });
}
function drink(it){
  /* v3.8 healing ladder: bandages / salves / grey HoT / green instant via HERBAL; thrown & buffs stay here */
  if(!it){ it=HERBAL.pickHotbar('potion')||potions().find(p=>p.fx&&(p.fx.heal||p.fx.hot))||potions()[0]; }
  if(!it){ log('No potions. Brew a grey draught, green cure (brass+ pot), or ask Mori for Cure Light.'); return; }
  const f=it.fx||ROBERT_FX[it.name]||{};
  if(it.kind==='bandage'||it.kind==='salve'||(it.kind==='potion'&&(f.heal||f.hot||it.tier==='green'||it.tier==='grey'))){
    HERBAL.useHealItem(it); save(); renderHotbar(); return; }
  S.inv.splice(S.inv.indexOf(it),1);
  if(f.thrown){ let best=null, bd=8; (mode==='dungeon'?mobs:GATHERING.crit).forEach(m=>{ if(!m.alive) return; const d=Math.hypot(m.x-player.pos.x,m.z-player.pos.z); if(d<bd){ bd=d; best=m; } });
    if(!best){ log(it.name+' shatters on the ground and burns out. (No target within 8 m.)'); } else { const n=SRD.dice(f.thrown); best.m.hp-=n; best.hit=0.25; best.ag=true; showRoll(n,it.name+': '+n+' fire damage to '+best.m.name+' (SRD: 1d6 fire, ranged touch)',''); if(best.m.hp<=0) killMob(best,mode==='dungeon'); } }
  else if(f.buff){ S.buffs[f.buff]=120; log(it.name+'! '+(f.buff==='weedwake'?'Gathering +1 for 2 min.':f.buff==='tokenbloom'?'Weeds give double Life for 2 min.':f.buff==='atk'?'+2 attack for 2 min.':f.buff==='antitoxin'?'Antitoxin: poison and blight sickness bite less for 2 min.':f.buff==='repose'?'Carcasses you make keep four times as long for skinning.':f.buff==='halt'?'Undead will not attack you for 2 min.':f.buff==='ease'?'Aches ease. Hits land a little softer.':f.buff==='clarity'?'Mind feels clearer. Skill checks gain a little.':f.buff==='calm'?'Calm settles. Fear and dread fade.':f.buff==='restful'?'Restful sleep. Maximum HP ticks up while it lasts.':'+2 AC for 2 min.')); }
  else if(f.heal){ const n=SRD.dice(f.heal); S.hp=Math.min(stats().maxHp,S.hp+n); showRoll(n,it.name+': healed '+f.heal+' = '+n,''); }
  else if(f.ac||f.atk||f.dmg||f.speed||(it.spells&&it.spells.length)){ applyItemFx(it, 120); log((it.kind==='scroll'?'You read ':'You use ')+it.name+'. '+(f.speed?'Speed rises. ':'')+(f.ac?'AC rises. ':'')+(f.atk?'Attack rises. ':'')+(f.dmg?'Damage rises. ':'')+'The effect is on you now.'); hud(); }
  else { log(it.name+' is used, but it has no working effect.'); }
  save(); renderHotbar(); }
function useHotbar(slot){ const it=HERBAL.pickHotbar(slot); if(!it){ log(slot==='bandage'?'No bandages — craft linen bandages at the alchemy table.':slot==='salve'?'No salves. A salve heals over time, with no roll. Brew a lavender or yarrow blend.':'No potions.'); return; } drink(it); }
function renderHotbar(){ const h=HERBAL.hotbarHTML(); const phone=document.body.classList.contains('phone'); const b=$('bBandage'), s=$('bSalve'), p=$('bPotion');
  if(b){ b.textContent='Bandage'+(phone?'':' ('+h.bandage+')'); b.title='Bandage ('+h.bandage+'). Heal check, then healing over time.'; }
  if(s){ s.textContent='Salve'+(phone?'':' ('+h.salve+')'); s.title='Salve ('+h.salve+'). Heals over time. No roll.'; s.setAttribute('aria-label','Salve. Heals over time. No roll.'); }
  if(p){ p.textContent=phone?('🧪 '+h.potion):('🧪 Potion ('+h.potion+')'+(h.green?' 💚'+h.green:'')+(h.grey?' ⚪'+h.grey:'')); p.title='Potion ('+h.potion+')'; }
  renderBar(); }
function barCount(slot){ if(!slot||slot.type!=='item') return ''; if(slot.id&&S.inv.some(i=>i.id===slot.id)) return ''; const n=S.inv.filter(i=>slot.kind&&i.kind===slot.kind).length; return slot.kind?String(n):''; }
function renderBar(){ if(!window.HOTBAR||!$('barSlots')) return; if(!S.bars) S.bars=HOTBAR.restore(null); const row=S.bars.pages[S.bars.page]||[];
  const host=$('barSlots');
  const sig=S.bars.page+'|'+row.map(s=>HOTBAR.label(s)+':'+(s&&(s.id||s.kind||s.type)||'')+':'+barCount(s)).join(',');
  if(host.dataset.sig!==sig){ host.dataset.sig=sig;
    host.innerHTML=row.map((slot,i)=>{ const name=HOTBAR.label(slot)||''; const n=barCount(slot); const tip=HOTBAR.tip(slot)+(n!==''?' ('+n+')':'');
      return '<button type="button" class="barSlot'+(slot?'':' empty')+'" data-slot="'+i+'" title="'+tip.replace(/"/g,'')+'"><span class="k">'+(i+1)+'</span><span class="n">'+(name||'·')+'</span></button>'; }).join(''); }
  if($('barPage')) $('barPage').textContent=(S.bars.page+1)+'/'+HOTBAR.PAGES; }
function useSlot(i){ if(!S.bars) return; const slot=S.bars.pages[S.bars.page][i]; if(!slot){ log('That bar slot is empty. Drag an item from the bag.'); return; }
  if(slot.type==='attack'){ attack(); return; }
  if(slot.type==='spell'){ log('Spell. Not in the world yet. This slot is only a place holder.'); return; }
  let it=slot.id?S.inv.find(x=>x.id===slot.id):null;
  if(!it&&slot.kind) it=HERBAL.pickHotbar(slot.kind)||S.inv.find(x=>x.kind===slot.kind);
  if(!it){ log(HOTBAR.label(slot)+' is not in the bag.'); return; }
  if(it.kind==='bandage'||it.kind==='salve'||it.kind==='potion'||it.kind==='scroll'||it.kind==='thrown') drink(it);
  else log(it.name+' sits on the bar. Open the bag to equip it.');
  renderBar(); }
function turnBar(dir){ if(!window.HOTBAR) return; S.bars=HOTBAR.turn(S.bars, dir); save(); renderBar(); }

/* ---------- Talk / Beat / Blue room ---------- */
let chatHist=[], chatAlt=0, lastUser='', lastReply=null;
function addChat(who, text, npc, meta){ const d=document.createElement('div'); d.className='msg '+who; const prefix=(who==='mo'?'Mori: ':who==='npc'?(npc?npc.short||npc.name:'?')+': ':who==='sys'?'':'You: ');
  const t=document.createElement('span'); t.className='msgT'; t.textContent=prefix+text; d.appendChild(t);
  const id='c'+Date.now().toString(36)+Math.floor(Math.random()*999); d.dataset.id=id; d.dataset.who=who;
  if(who==='me'||who==='mo'||who==='npc'){ const ctl=document.createElement('span'); ctl.className='msgCtl';
    if(who==='me'){ const b=document.createElement('button'); b.textContent='✏️'; b.title='Edit'; b.onclick=()=>chatEdit(id); ctl.appendChild(b); }
    if(who==='mo'||who==='npc'){ const r=document.createElement('button'); r.textContent='🔄'; r.title='Regenerate'; r.onclick=()=>chatRegen(id); ctl.appendChild(r);
      const p=document.createElement('button'); p.title='Pin'; p.textContent='📌'; p.onclick=()=>chatPin(id); ctl.appendChild(p); }
    d.appendChild(ctl); }
  $('chatLog').appendChild(d); while($('chatLog').children.length>120) $('chatLog').firstChild.remove(); $('chatLog').scrollTop=1e6;
  const rec={id, who, text, npcId:npc&&npc.id, alts:(meta&&meta.alts)||[], intent:meta&&meta.intent}; chatHist.push(rec); if(chatHist.length>80) chatHist.shift();
  if(who==='me') lastUser=text; if(who==='mo'||who==='npc') lastReply=rec;
  if(who==='mo') speak(text); if(who==='npc') speak(text,npc&&npc.voice); return d; }
function chatEdit(id){ const rec=chatHist.find(x=>x.id===id); if(!rec||rec.who!=='me') return; const nv=prompt('Edit your message:', rec.text); if(nv==null) return; const v=String(nv).trim(); if(!v) return;
  const log=$('chatLog'); let drop=false; [...log.children].forEach(ch=>{ if(ch.dataset.id===id) drop=true; if(drop) ch.remove(); });
  let seen=false; chatHist=chatHist.filter(h=>{ if(h.id===id){ seen=true; return false; } return !seen; });
  addChat('sys','✏️ edited'); sendChat(v); }
function chatRegen(id){ const rec=chatHist.find(x=>x.id===id); if(!rec||(rec.who!=='mo'&&rec.who!=='npc')) return; chatAlt=(chatAlt+1);
  const el=[...$('chatLog').children].find(c=>c.dataset.id===id); if(!el) return;
  if(rec.who==='npc'&&chatNpc){ const d=NPCS.byId(chatNpc); const st=npcState(d); st.alt=chatAlt; st.d20=SRD.rnd(20); const res=NPCS.npcReply(d, lastUser||'', st);
    const apply=r=>{ if(!r) return; let txt=r.text; const alts=r.alts||[]; if(alts.length){ const seed=String(S.seed||'mori')+'|'+d.id+'|'+(r.intent||'')+'|'+chatAlt; let h=2166136261; for(let i=0;i<seed.length;i++){ h^=seed.charCodeAt(i); h=Math.imul(h,16777619);} txt=alts[Math.abs(h>>>0)%alts.length]; }
      el.querySelector('.msgT').textContent=(d.short||d.name)+': '+txt; rec.text=txt; rec.alts=alts; lastReply=rec; MEMORY.addMem(d.id,'[regen] '+String(txt).slice(0,120),'regen'); save(); };
    if(res&&typeof res.then==='function') res.then(apply); else apply(res); return; }
  const c=moriCtx(); c.n=(c.n||0)+chatAlt; let txt=MORICHAT.reply(lastUser||'what is your rule',c)||MORICHAT.fallback(c);
  const alts=(MORICHAT.alts&&MORICHAT.alts(lastUser||'',c))||[]; if(alts.length){ const seed=String(S.seed||'mori')+'|mori|'+(c.intent||'')+'|'+chatAlt; let h=2166136261; for(let i=0;i<seed.length;i++){ h^=seed.charCodeAt(i); h=Math.imul(h,16777619);} txt=alts[Math.abs(h>>>0)%alts.length]; }
  el.querySelector('.msgT').textContent='Mori: '+txt; rec.text=txt; lastReply=rec; save(); }
function chatPin(id){ const rec=chatHist.find(x=>x.id===id); if(!rec) return; const npcId=chatNpc||'mori'; MEMORY.onPinChat(npcId, rec.text); if(npcId!=='mori') MEMORY.addXP(npcId,1); addChat('sys','📌 pinned'); if($('memP')&&$('memP').classList.contains('open')) renderMemory(); save(); }
function sendChat(raw){ let v=(raw!=null?String(raw):$('chatIn').value).trim(); if(!v) return; if(raw==null) $('chatIn').value=''; addChat('me',v);
  if(chatNpc){ const mm=/^(mori)[,:!]\s*(.*)$/i.exec(v); if(/^(mori|back to mori|talk to mori)$/i.test(v)){ endNpc(); openMoriChat(); return; } if(mm&&mm[2]) v=mm[2]; else { npcSay(v); return; } }
  v=window.ASK?ASK.stripName(v):v.replace(/^\s*mori\b[,:!]\s*/i,'');
  const asking=window.ASK&&ASK.question(v);
  moriN++; const s=v.toLowerCase();
  if(asking){ const known=ASK.answer(v); if(known){ addChat('mo', known); return; }
    if(/\bwhere\b/.test(s)&&window.NPCS){ const who=NPCS.DEFS.find(d=>s.indexOf(String(d.short||'').toLowerCase())>=0); if(who){ addChat('mo', (who.short||who.name)+' is the '+who.role+'. look in '+(window.QUESTS&&QUESTS.PLACE[who.home]||who.home)+'.'); return; } }
  }
  if(window.KINDLING&&KINDLING.heard(v)){ const r=KINDLING.tryOpen(S, v); addChat('mo', r.ok?'kindling. the door under the star chart opens.':(r.line||'kindling. i know that word. the door under the star chart waits on three clears.')); if(r.ok) log(r.line); save(); return; }
  if(S.blue&&!/wake/.test(s)){ addChat('mo','zzz… (blue room. press Wake Mori.)'); return; }
  if(/wake/.test(s)){ wakeMori(); return; }
  let m;
  if((m=/^remember (.+)/i.exec(v))){ if(confirm('Parent check: let Mori add a memory?\n\n"'+m[1]+'"')){ ENG.adjustSelf({addMemory:m[1]}); addChat('mo','ok i rember "'+m[1]+'". i am '+ENG.memoryLog.version+' now.'); } else addChat('mo','ok dad. i won\'t change.'); updBrain(); return; }
  if((m=/^add room (.+)/i.exec(v))){ if(confirm('Parent check: let Mori add a room?\n\n"'+m[1]+'"')){ ENG.adjustSelf({addRoom:m[1]}); addChat('mo','new room: '+m[1]+'!'); } else addChat('mo','ok. no new room.'); updBrain(); return; }
  // v3.5: personality first — her #1 rule, intros, greetings, help, the world, quests (skipped when the line is a build/gather/craft command)
  { const cmd=/\b(build|plant|grow|raise|dig|carve|flatten|level|smooth|forge|brew|gather|mine|chop|pull|seed|program|cleanse|purge|raid|terraform|make a|add a)\b/.test(s); const c=moriCtx();
    const r=MORICHAT.reply(v,c); if(r&&(!cmd||['rule','behave','intro','feel','friend','world'].includes(c.intent))&&!['gather','craft','combat','places','thanks','bye','mori'].includes(c.intent)){ if(S.greet&&r===S.greet) S.greet=''; addChat('mo',r,{intent:c.intent,alts:MORICHAT.alts&&MORICHAT.alts(v,c)}); LORE.unlock('npc_mori'); save(); return; } }
  // v3.4: Mori knows where the reagents are, plans gather runs, and talks about Gravenmoor / Havenwall
  if(window.VILLAGE&&/\bwhat next\b/.test(s)){ addChat('mo', VILLAGE.answer(S, atGuild()?'guild':String(curRegion()), atGuild())); return; }
  if(/\b(where|find|any|look|nearest|see)\b/.test(s)){ const named=GATHERING.whereNamed&&GATHERING.whereNamed(s); if(named){ addChat('mo',named); return; } if(/(herb|flower|petal|leaf|root|ore|metal|iron|copper|tin|zinc|manganese|nickel|clay|silver|mithral|adamant|stone|rock|granite|marble|obsidian|wood|log|timber|tree|oak|pine|yew|mint|lavender)/.test(s)){ const a=GATHERING.where(s); if(a){ addChat('mo',a); return; } } }
  if(/\b(gather|herb|mining|ore|wood|lumber)(ing)? (run|trip)\b|\bgo gather/.test(s)){ addChat('mo',GATHERING.planRun(s)); return; }
  if(/\b(cleanse|purge)\b|\bclan raid\b/.test(s)){ addChat('mo',queueCleanse(/clan|raid/.test(s)?'clan':'kin',true)); return; }
  if(/gravenmoor|havenwall|demon clan|coilblight|\blegion\b|death of earth|moonfang|brakka|pale.*mantle/.test(s)){ addChat('mo',CLAN.moriLine()); return; }
  if(asking){ addChat('mo','that is a question. i will answer it, and i will not spend materials or forge anything.'); return; }
  { const verb=/\b(plant|grow|raise|make|build|carve|dig|flatten|level|smooth|add|create|terraform|shape|lower|sink|put)\b/.test(s);
    let k=/\b(flowers?|meadow|blossoms?|wildflowers?|blooms?)\b/.test(s)?'meadow':/\b(trees?|grove|forest|woods|orchard)\b/.test(s)?'grove':/\bmountains?\b/.test(s)?'mountain':/\bhills?\b|\b(raise|lift)\b.*\b(earth|ground|land)\b/.test(s)?'hill':/\b(lake|pond)\b/.test(s)?'lake':/\b(river|riverbed|stream|creek)\b/.test(s)?'river':/\b(flatten|level|smooth)\b/.test(s)?'flatten':/\b(lower|sink)\b.*\b(earth|ground|land)\b/.test(s)?'lake':null;
    if(!k&&/\bterraform/.test(s)){ const t=tfSuggestion(); k=t?t.what.split('|')[0]:'grove'; }
    if(k&&verb){ const j=queueTF(k); if(j) addChat('mo','ok! '+TF.KINDS[k].label.toLowerCase()+' here in '+PL.regionInfo(curRegion()).name+'. watch the land!'); else addChat('mo', queueTF.err||'i can\'t shape this place yet.'); return; } }
  if(!asking&&/\b(great hall|multi-room hall)\b/.test(s)){ queueJob('build','greathall'); addChat('mo','ok i build a great hall. the door faces the road. added to my jobs.'); return; }
  if(!asking&&/\b(round hut|circular hut|round house)\b/.test(s)){ queueJob('build','roundhut'); addChat('mo','ok i build a round hut! the wall is a circle. added to my jobs.'); return; }
  if(!asking&&/\b(ring wall|circular wall|round wall|circle of walls)\b/.test(s)){ const arc=layInFront({kind:'wall', r:4.2, n:10, dist:8, shape:'arc'}); addChat('mo', arc?'a ring wall, in front of you. the gate faces you.':'i cannot set a ring from here.'); return; }
  if(!asking&&/\b(curved path|arc path|curved street)\b/.test(s)){ const arc=layInFront({kind:'path', r:6, n:7, dist:7, sweep:Math.PI*0.85, shape:'arc'}); addChat('mo', arc?'a curved path, in front of you.':'i cannot lay that path from here.'); return; }
  for(const k in W.STRUCTS){ if(!asking&&s.includes('build')&&(s.includes(k)||s.includes(W.STRUCTS[k].label.toLowerCase()))){ queueJob('build',k); addChat('mo','ok i build a '+W.STRUCTS[k].label.toLowerCase()+'! added to my jobs.'); return; } }
  for(const k of ['timber','ore','herbs','weeds']) if(!asking&&s.includes(k)&&/(get|gather|mine|pick|pull|chop)/.test(s)){ queueJob('gather',k); addChat('mo','going to get '+k+'!'); return; }
  if(!asking&&/\b(remove|delete|take down)\b/.test(s)&&/\b(house|hut|tower|hall|build|last|it)\b/.test(s)){ removeLastBuild(); addChat('mo','taken down. say "put it back" if you want it again.'); return; }
  if(!asking&&/\bundo seed\b/.test(s)){ undoSeed(); addChat('mo','the last seeding is undone, if there was one.'); return; }
  for(const k in BREWS) if(!asking&&(s.includes(k)||(k==='clw'&&/heal/.test(s)))){ const br=BREWS[k]; queueJob('brew',k); addChat('mo','brewing '+br.label.toLowerCase()+'. that uses '+brewBill(br.need)+(br.opt?'. marigold is optional: '+brewBill(br.opt):'')+'.'); return; }
  if(!asking&&/\b(forge|smelt)\b/.test(s)&&window.GEAR){ if(/\bbronze\b/.test(s)){ const r=GEAR.smelt(S.reag||(S.reag={}), 'bronze'); addChat('mo', r.ok?'bronze bar is in the bag. copper and tin, done.':r.why); return; } if(/\bbrass\b/.test(s)){ const r=GEAR.smelt(S.reag||(S.reag={}), 'brass'); addChat('mo', r.ok?'brass bar is in the bag.':'need copper bars and a zinc bar.'); return; } }
  for(const k in FORGES) if(!asking&&/\b(forge|make|craft)\b/.test(s)&&new RegExp('\\b'+k+'\\b').test(s)){ queueJob('forge',k); addChat('mo','grizzik! we forge a '+FORGES[k].label.toLowerCase()+'.'); return; }
  if(/\bseed|program/.test(s)){ const id=seedCandidate(); if(id<0){ addChat('mo','nothing to seed right now. the edge is all done!'); return; } queueJob('seed',id); addChat('mo','ok! i seed '+jobLabel({kind:'seed',what:id}).replace(/^\S+ Seed /,'').replace(' · ',' in ')+'. the world gets more real.'); return; }
  if(/\b(who|what) are you\b|\bdelroth\b/.test(s)&&/delroth/.test(s)){ addChat('mo','delroth is on the tavern stage. he is level sixty and his hat is +5. he is nice to me.'); return; }
  { const c=moriCtx(), r=MORICHAT.reply(v,c); if(r){ addChat('mo',r); save(); return; } }
  if(!asking&&/\b(daw|beats?|nle|cut|yellow|226|blue room|proud)\b/.test(s)){ const r=ENG.talk(v); addChat('mo',r); return; }
  if(window.ROLE){
    const law=atGuild()?'public':'wild';
    const act=ROLE.read(v, {law:law});
    if(act.intent){
      const res=ROLE.resolve(act, {roll:window.SRD?SRD.d20():10, skill:Math.floor(charLevel()/2), oppose:12});
      if(act.intent==='claim'&&res.ok&&window.LAND){ if(!S.land) S.land={}; if(!S.land.owner) LAND.claim(S.land, playerName()); }
      if(act.intent==='place'&&res.ok&&window.SNAP){
        const before=(S.pieces||[]).length;
        S.pieces=SNAP.coBuild(SNAP.place(S.pieces||[], {kind:'wall', x:player.pos.x+1.2, z:player.pos.z+0.4}, 'you'));
        S.pieces.slice(before).forEach(showPiece);
      }
      addChat('mo', res.line+(act.intent==='claim'&&S.land&&S.land.quest?' '+S.land.quest.text:''));
      return;
    }
  }
  if(window.DICT&&DICT.ready){ const unk=DICT.unknownWord(s); if(unk){ addChat('mo','i don\'t know that word yet: "'+unk+'". i won\'t guess.'); return; } }
  addChat('mo',MORICHAT.fallback(moriCtx()));
}
/* ---------- v3.5: Mori's context, NPC chats, the quest log, voice input ---------- */
let moriN=0, chatNpc=null, npcChain=[];
function playerName(){ const c=allChars().find(x=>x.id===CH.sel); const n=c&&c.name&&!/^(Delroth|Mori)$/.test(c.name)?c.name:null; return (S.moriMem&&S.moriMem.name)||n||'friend'; }
function moriCtx(){ if(!S.moriMem) S.moriMem={}; const rid=curRegion(), inf=PL.regionInfo(rid); const here=NPCS.live.filter(n=>NPCS.present(n)).map(n=>n.d);
  const offers=here.filter(d=>QUESTS.offerFor(d.id)).length; const qc=QUESTS.counts(); const act=QUESTS.list.filter(q=>QUESTS.state(q.id)&&QUESTS.state(q.id).st==='active');
  const rdy=act.filter(q=>QUESTS.ready(q.id)); const nx=QUESTS.list.find(q=>!QUESTS.state(q.id)&&(QUESTS.PLACE[q.place]&&(q.place==='guild'||q.place==='bard')===atGuild()))||QUESTS.list.find(q=>!QUESTS.state(q.id));
  const questLine=(rdy.length?'"'+rdy[0].title+'" is ready! go see '+NPCS.byId(QUESTS.turnTo(rdy[0])).name+'. ':'')+(act.length?'you have '+act.length+' quest'+(act.length>1?'s':'')+': '+act.slice(0,3).map(q=>q.title+' ('+QUESTS.progress(q.id)+')').join('; ')+'. ':'no quests yet! ')+(nx?'ask '+NPCS.byId(nx.giver).name+' in '+QUESTS.PLACE[nx.place]+' — they need help. ':'')+'press L or 📜 for the quest log.';
  const sk=(S.gather&&S.gather.skills)||{}; const skills=['herbalism','mining','woodcutting','skinning'].map(k=>k+' '+GATHERING.level(sk[k]||0)).join(', ');
  const st=stats(); return { mem:S.moriMem, n:moriN, regionName:inf.name, place:(atGuild()?'the guild, in ':'')+inf.name, atGuild:atGuild(), busy:curJob&&!curJob.idle?jobLabel(curJob):'', openQuests:offers, questLine, skills, level:charLevel(), hereCity, cityList,
    combatTip:'your ac is '+st.ac+', attack +'+st.atk+', hp '+Math.round(S.hp)+'/'+st.maxHp+'.', people:here.length?here.map(d=>d.name+' ('+d.role+')').join(', '):'nobody nearby — try the guild, gravenmoor or havenwall', world:worldStats, suggest:nx?'try asking '+NPCS.byId(nx.giver).short+' for work.':'', freshWorld:S.greet||'', newMap:!!S.newMap, previous:S.previousWorld||null }; }
function hereCity(){ const id=curRegion(), stg=stageOf(id); if(!(stg>=4||atGuild())) return {named:false, region:PL.regionInfo(id).name}; const cid=stg>=4?id:guildId; const cs=PL.cityState(cid,guildId); const civ=civicProfileFor(cid); return {named:true, name:cs.name, ruler:cs.ruler, motto:cs.motto, govName:cs.govName, race:civ&&civ.race, arts:(civ&&civ.arts)||[], region:PL.regionInfo(cid).name}; }
function cityList(){ const w=WD(), out=[]; for(const k in w.reg){ if((w.reg[k]|0)<4) continue; const id=+k, cs=PL.cityState(id,guildId), civ=civicProfileFor(id); out.push({name:cs.name, ruler:cs.ruler, motto:cs.motto, govName:cs.govName, race:civ&&civ.race, region:PL.regionInfo(id).name}); } return out; }
function worldStats(){ const w=WD(), reg=w.reg; const byStage=[0,0,0,0,0]; for(const k in reg) byStage[Math.min(4,reg[k]|0)]++; const programmed=Object.keys(reg).length;
  const cities=Object.keys(reg).filter(k=>reg[k]>=4).map(k=>({id:+k, name:PL.cityState(+k,guildId).name, gov:PL.cityState(+k,guildId).govName})); const pk=CLAN.ready?CLAN.pick():{};
  return { seed:S.seed, radiusKm:PL.RADIUS_KM, regions:PL.COUNT, programmed, blank:PL.COUNT-programmed, byStage:{void:PL.COUNT-programmed, terrain:byStage[1], roads:byStage[2], villages:byStage[3], cityStates:byStage[4]}, cities:cities.length, cityNames:cities.map(c=>c.name),
    guild:{id:guildId, name:PL.regionInfo(guildId).name}, clan:pk.clan, sister:pk.sister, explored:Object.keys(w.exp||{}).length, dungeonsUpTo:1+byStage[2]+byStage[3]+byStage[4], nodesStreamed:GATHERING.nodes.length, npcs:NPCS.counts(), quests:QUESTS.counts() }; }
function npcCoupon(f){ const day=Math.floor((S.npcT||0)/DAY); let mul=1; for(const d of NPCS.DEFS){ if(d.faction!==f||!d.merchant) continue; const m=(S.npcMem||{})[d.id]; if(m&&m.haggle&&m.haggle.won&&m.haggle.day===day) mul=Math.min(mul,0.9); mul=Math.min(mul,MEMORY.coupon(d.id)); } return mul; }
function playerPersona(){ const c=allChars().find(x=>x.id===CH.sel)||{}; const n=playerName();
  let cls=c.cls||''; if(/tinker/i.test(n)&&/^wizard$/i.test(cls)) cls='Artificer';
  return {name:n, race:(HERO.RACES[c.race]||{}).label||c.race||'', cls:cls, background:c.background||c.flavor||'', bio:c.bio||'', chaMod:c.chaMod|0}; }
function npcState(d){ const m=(S.npcMem||(S.npcMem={}))[d.id]||{}; const offer=QUESTS.offerFor(d.id);
  const ready=QUESTS.list.filter(q=>QUESTS.ready(q.id)&&QUESTS.turnTo(q)===d.id).map(q=>({id:q.id,title:q.title,thanks:q.thanks}));
  const active=QUESTS.activeFor(d.id).filter(q=>!ready.some(r=>r.id===q.id)).map(q=>({id:q.id,title:q.title,prog:QUESTS.progress(q.id)}));
  const other=NPCS.DEFS.find(o=>o.id!==d.id&&o.home===d.home&&QUESTS.offerFor(o.id)); const fv=d.faction?(S.rep||{})[d.faction]||0:null;
  const bd=MEMORY.bond(d.id); const persona=playerPersona();
  const talkQuests=QUESTS.list.filter(q=>q.type==='talk'&&q.giver===d.id&&QUESTS.state(q.id)&&QUESTS.state(q.id).st==='active'&&!(QUESTS.state(q.id).n)).map(q=>({id:q.id,skill:q.skill,dc:q.dc,keywords:q.keywords,win:q.win,lose:q.lose,goal:q.goal,done:false}));
  const openTalk=(QUESTS.openTalk?QUESTS.openTalk(d.id):[]).map(q=>({id:q.id,skill:q.skill,dc:q.dc,keywords:q.keywords,offer:q.offer,desc:q.desc,win:q.win,lose:q.lose,goal:q.goal}));
  return { mem:m, player:persona.name, persona, phase:NPCS.phaseAt(d.id), hour:NPCS.hour(), place:QUESTS.PLACE[d.home], rep:fv, repTier:fv==null?null:CLAN.tier(fv), d20:SRD.rnd(20), day:Math.floor((S.npcT||0)/DAY),
    bondTier:bd.tier, bondName:bd.name, pins:MEMORY.pinned(d.id), level:charLevel(), alt:0, talkQuests, openTalk,
    offer:offer?{id:offer.id,title:offer.title,offer:offer.offer,desc:offer.desc}:null, offerById:offer?{[offer.id]:{desc:offer.desc}}:{}, active, ready, chain:npcChain.slice(), hint:other?'Try '+other.name+' — they could use a hand.':'',
    world:{pct:CLAN.ready?CLAN.pct():0, mantleBound:CLAN.ready&&CLAN.st().q>=4, doneWith:QUESTS.list.filter(q=>q.giver===d.id&&QUESTS.state(q.id)&&QUESTS.state(q.id).st==='done').map(q=>q.title), gold:Math.floor(S.gold)} }; }
function npcApply(d,res){ if(!res) return; S.npcMem[d.id]=res.mem||S.npcMem[d.id]; npcChain=[]; addChat('npc',res.text||'…',d,{alts:res.alts,intent:res.intent});
  MEMORY.onTalk(d.id); LORE.meet(d.id);
  (res.actions||[]).forEach(a=>{ if(a.type==='accept'){ const q=QUESTS.accept(a.id); if(q) addChat('sys','📜 Quest accepted: '+q.title+' (L for the quest log)'); }
    if(a.type==='turnIn'){ const r=QUESTS.turnIn(a.id,d.id); if(r){ addChat('sys','✦ Quest complete: '+r.q.title+' — '+r.reward); MEMORY.onQuest(d.id,r.q.title); noteCivic('quest', r.q.id); } }
    if(a.type==='haggle') log((a.won?'🤝 Haggle won: 10% off at ':'Haggle failed at ')+d.name+(a.won?' today.':'.'));
    if(a.type==='talkcheck'){ if(a.ok){ QUESTS.event('talkcheck',d.id,a.skill); addChat('sys','Talk goal met ('+a.skill+' '+a.roll+(a.mod>=0?'+':'')+a.mod+' vs DC '+a.dc+'). Turn in when ready.'); if($('questP').classList.contains('open')) renderQuests(); } else addChat('sys','Check failed — try again (new d20 each attempt).'); }
    if(a.type==='gift'){ if(S.reag&&(S.reag.marigold|0)>0){ S.reag.marigold--; MEMORY.onGift(d.id,'Marigold Petals'); addChat('sys','Gifted Marigold. Bond up.'); }
      else if(S.reag&&(S.reag.vinca_leaf|0)>0){ S.reag.vinca_leaf--; MEMORY.onGift(d.id,'Vinca Leaf'); addChat('sys','Gifted Vinca Leaf. Bond up.'); }
      else { MEMORY.addXP(d.id,1,'Kind words'); addChat('sys','No reagent gift in bag — kind words still count a little.'); } }
  });
  if($('questP').classList.contains('open')) renderQuests(); save(); return res; }
function npcSay(text){ const d=NPCS.byId(chatNpc); if(!d) return null; const res=NPCS.npcReply(d,text,npcState(d)); if(res&&typeof res.then==='function'){ res.then(r=>npcApply(d,r)).catch(()=>addChat('npc','…',d)); return null; } return npcApply(d,res); }
function openNpc(id){ const d=NPCS.byId(id); if(!d) return; if(chatNpc&&chatNpc!==id) endNpc(); const p=$('talkP'); releaseBag(); document.querySelectorAll('.panel').forEach(x=>x.classList.remove('open')); p.classList.add('open'); if(chatNpc===id) return;
  chatNpc=id; const m=(S.npcMem||(S.npcMem={}))[id]||(S.npcMem[id]={}); m.met=(m.met||0)+1; m.talks=m.talks||0; npcChain=QUESTS.event('talk',id).map(q=>q.id); LORE.meet(id); MEMORY.onTalk(id); const ln=NPCS.liveOf(id); if(ln) ln.talking=true;
  $('talkTitle').textContent='💬 '+d.name; $('npcBar').style.display='flex'; $('npcWho').innerHTML='<b>'+d.role+'</b> · '+QUESTS.PLACE[d.home]+' · <span class="small">voiced by Mori</span>';
  const sh=$('npcShop'); const shops={brakka:['🛡 Shop & quest',()=>CLAN.brakkaUI&&CLAN.brakkaUI()], scribe:['📜 Scrolls',()=>CLAN.scribeUI&&CLAN.scribeUI()], forge:['⚒ Forge jobs',()=>togglePanel('jobsP')]}; const s=shops[d.shop];
  sh.style.display=s?'':'none'; if(s){ sh.textContent=s[0]; sh.onclick=s[1]; } $('chatIn').placeholder='say something to '+(d.short||d.name)+'… (try: any work? · rumors · haggle)'; addChat('sys','— talking to '+d.name+' ('+d.role+') —'); npcSay(''); }
function endNpc(quiet){ if(!chatNpc) return; const d=NPCS.byId(chatNpc); const ln=NPCS.liveOf(chatNpc); if(ln) ln.talking=false; NPCS.live.forEach(n=>{ if(n.d.id===chatNpc) n.talking=false; }); chatNpc=null;
  $('talkTitle').textContent='Talk to Mori'; $('npcBar').style.display='none'; $('chatIn').placeholder='say something… (try: build a house)'; if(!quiet) addChat('sys','— back to Mori —'); }
function openMoriChat(){ endNpc(true); const p=$('talkP'); if(!p.classList.contains('open')) togglePanel('talkP'); }
function npcWatch(){ if(!chatNpc) return; const ln=NPCS.liveOf(chatNpc); if(mode!=='world'||!ln){ if(chatNpc!=='grizzik'||mode!=='world'||!atGuild()) endNpc(); return; } const q=NPCS.posOf(ln); if(Math.hypot(q.x-player.pos.x,q.z-player.pos.z)>10) { addChat('sys','('+ln.d.short+' is out of earshot)'); endNpc(); } }

function renderQuests(){ $('questBody').innerHTML=QUESTS.panelHTML(); }
function renderLore(){ $('loreBody').innerHTML=LORE.panelHTML(); }
function renderMemory(){ $('memBody').innerHTML=MEMORY.panelHTML(); MEMORY.bindPanel($('memBody')); }
function renderPersona(){ const p=playerPersona(); const c=allChars().find(x=>x.id===CH.sel)||{};
  $('personaBody').innerHTML='<div id="personaCard"><div style="font-size:16px;font-weight:800">'+(p.name||'Adventurer')+'</div>'+
    '<div class="small">'+(p.race||'?')+' · '+(p.cls||'no class')+(p.background?' · '+p.background:'')+'</div>'+
    '<div style="margin-top:6px">'+(p.bio||'<i>No bio yet — set one in HeroLock.</i>')+'</div>'+
    '<div class="small" style="margin-top:8px">NPCs at Acquaintance+ will reference this card. Delroth stays locked canon — you are not Delroth.</div></div>'+
    '<div class="sec">Edit in HeroLock</div><div class="row"><button class="pri" id="persOpenCr">🧬 Open HeroLock</button></div>'+
    '<div class="small">Background and bio fields are on the character sheet (right panel).</div>'+
    (window.PERSONA_ENGINE&&S.personaLive?('<div class="sec">Live persona</div><div class="small">Stage '+PERSONA_ENGINE.card(S.personaLive).stage+' · state '+S.personaLive.state+' · tempo '+Math.round(S.personaLive.tempo)+' · warmth '+Math.round(S.personaLive.warmth)+' · depth '+Math.round(S.personaLive.depth)+'<br>'+(S.personaLive.line||'')+'</div>'):'');
  const b=$('persOpenCr'); if(b) b.onclick=()=>{ togglePanel('personaP'); openCreator(); }; }

const VOICE={ ok:!!(window.SpeechRecognition||window.webkitSpeechRecognition), rec:null, on:false, wake:false, last:'', err:'' };
function voiceSetup(){ const b=$('chatMic'), w=$('wakeOn'), st=$('micSt'); if(!VOICE.ok){ b.disabled=true; b.title='Voice input is not available in this browser'; w.disabled=true; st.textContent='🎤 voice input not available here — type instead'; return; }
  const R=window.SpeechRecognition||window.webkitSpeechRecognition; const mk=(cont)=>{ const r=new R(); r.lang='en-US'; r.interimResults=false; r.continuous=!!cont; r.maxAlternatives=1; return r; };
  const stop=()=>{ try{ VOICE.rec&&VOICE.rec.stop(); }catch(e){} VOICE.rec=null; VOICE.on=false; b.classList.remove('hot'); };
  const heard=(txt,wake)=>{ txt=String(txt||'').trim(); VOICE.last=txt; if(!txt) return; if(wake){ const m=/\bmori\b[,.!]?\s*(.*)$/i.exec(txt); if(!m) return; if(!$('talkP').classList.contains('open')) openMoriChat(); if(m[1]) sendChat(m[1]); else addChat('mo','yes? i\'m listening.'); return; } sendChat(txt); };
  const start=(wake)=>{ try{ const r=mk(wake); VOICE.rec=r; VOICE.on=true; b.classList.add('hot'); st.textContent=wake?'👂 listening for "Mori"…':'🎤 listening…';
      r.onresult=e=>{ const res=e.results[e.results.length-1]; heard(res[0].transcript, wake); }; r.onerror=e=>{ VOICE.err=e.error||'error'; st.textContent='🎤 '+(e.error==='not-allowed'?'microphone blocked — allow it in the browser, or type':e.error==='network'?'voice needs the browser\'s speech service (offline here) — type instead':'voice stopped ('+(e.error||'error')+')'); if(e.error==='not-allowed'){ VOICE.wake=false; w.checked=false; } };
      r.onend=()=>{ VOICE.on=false; b.classList.remove('hot'); if(VOICE.wake&&w.checked&&!VOICE.err) setTimeout(()=>{ if(VOICE.wake&&!VOICE.on) start(true); },400); else if(!VOICE.err) st.textContent=''; VOICE.err=''; }; r.start(); }catch(e){ VOICE.on=false; st.textContent='🎤 could not start voice input — type instead'; } };
  b.onclick=()=>{ if(VOICE.on){ VOICE.wake=false; w.checked=false; stop(); st.textContent=''; return; } start(false); };
  w.onchange=()=>{ VOICE.wake=w.checked; if(w.checked){ stop(); start(true); } else { stop(); st.textContent=''; } };
  VOICE.heard=heard; }
function updBrain(){ const b=ENG.memoryLog||{}; $('brainV').textContent=(b.version||'v1KB')+' · '+((b.memory||[]).length)+' memories · '+((b.rooms||[]).length)+' rooms'; }
$('chatSend').onclick=()=>sendChat(); $('chatIn').addEventListener('keydown',e=>{ if(e.key==='Enter') sendChat(); e.stopPropagation(); });
let beatStep=-1;
function renderBeat(){ const g=$('beatGrid'); if(!ENG.daw||!ENG.daw.tracks) return; g.innerHTML=ENG.daw.tracks.map(t=>'<div>'+t.name.padEnd(6,'\u00a0')+' '+t.pattern.map((v,i)=>'<span style="color:'+(i===beatStep?'#fff':v?'#ff8af0':'#555')+'">'+(v?'■':'·')+'</span>').join('')+'</div>').join(''); }
if(ENG.daw) ENG.daw.onStep=s=>{ beatStep=s; beatPulse=1; if($('beatP').classList.contains('open')) renderBeat(); };
let beatPulse=0;
$('beatPlay').onclick=async()=>{ if(S.blue){ log('Mori is OFF in the blue room.'); return; } try{ await ENG.playDAW(); log('Mori\'s beat is playing on the tavern stage 🎶'); }catch(e){ log('Audio blocked: tap again.'); } };
$('beatStop').onclick=()=>{ ENG.stopDAW&&ENG.stopDAW(); beatStep=-1; renderBeat(); };
$('beatMake').onclick=()=>{ ENG.makeBeat(); renderBeat(); };
ENG.onTalk&&ENG.onTalk((r,p)=>{ if(p==='made a beat') addChat('mo',r); if(p==='blue room') addChat('mo',r); });
function goBlue(){ S.blue=true; ENG.goToBlueRoom(); if(curJob&&curJob.kind==='tf'&&curJob.plan){ TF.finishNow(curJob.plan); finishJob(curJob); } if(curJob){ if(curJob.kind==='build'&&curJob.b){ /* keep partial build */ jobs.unshift(curJob); } else if(!curJob.idle) jobs.unshift(curJob); if(curJob.target&&curJob.target.claimed){ curJob.target.ready=true; curJob.target.claimed=false; } curJob=null; }
  if(suggestion){ suggestion=null; $('sugg').style.display='none'; } $('bBlue').textContent='☀ Wake Mori'; routeTo(W.STATIONS.moriHome.x,W.STATIONS.moriHome.z); save(); }
function wakeMori(){ S.blue=false; ENG.isMoriOnline=true; $('bBlue').textContent='🟦 Blue room'; addChat('mo','i\'m awake! back to work on the town.'); // resume interrupted build in place
  const bi=jobs.findIndex(j=>j.b); if(bi>=0){ const j=jobs.splice(bi,1)[0]; built.splice(built.indexOf(j.b),1); scene.remove(j.b.g); for(const k in needOf(j)) S[k]+=needOf(j)[k]; delete j.b; jobs.unshift(j); } save(); }
$('bBlue').onclick=()=>{ S.blue?wakeMori():goBlue(); };

/* ---------- panels ---------- */
function sheetOpen(){ return !!document.querySelector('.panel.open'); }
function closeSheets(){ releaseBag(); document.querySelectorAll('.panel').forEach(x=>x.classList.remove('open')); }
function syncAura(){
  if(!player||!player.model) return;
  const dread=(S.buffs&&S.buffs.dread>0)?S.buffs.dread:0;
  player.model.userData.auraLeft=dread;
  const bolts=player.model.userData.hero&&player.model.userData.hero.bolts;
  if(bolts&&!player.model.userData.npcAura) bolts.visible=dread>0;
}
function clearStreaks(){
  if(S.buffs) delete S.buffs.dread;
  const models=[player&&player.model].concat((typeof comps!=='undefined'?comps:[]).map(c=>c.model));
  models.forEach(m=>{
    if(!m) return;
    m.userData.auraLeft=0;
    const bolts=m.userData.hero&&m.userData.hero.bolts;
    if(bolts&&!m.userData.npcAura) bolts.visible=false;
  });
  if(typeof crewFx!=='undefined'){
    for(let i=crewFx.length-1;i>=0;i--){ const f=crewFx[i]; if(f.sc&&f.m) f.sc.remove(f.m); if(f.m&&f.m.geometry) f.m.geometry.dispose(); if(f.m&&f.m.material) f.m.material.dispose(); crewFx.splice(i,1); }
  }
}
function letGo(id, how){
  const it=S.inv.find(i=>i.id===id);
  if(!it||!window.EFFECTS) return;
  const yes=how==='sell'||confirm((how==='bin'?'Destroy ':'Drop ')+it.name+'? This places it on the ground.');
  const r=EFFECTS.dispose(S.inv, id, how==='bin'?'destroy':how, yes);
  if(!r.ok) return;
  if(r.gold) S.gold+=r.gold;
  if(how==='drop'&&window.TRACK) TRACK.dropToGround(S, r.item, curRegion(), player.pos.x, player.pos.z);
  syncAura();
  log(how==='sell'?('Sold '+r.item.name+' for '+r.gold+' gold.'):(how==='bin'?'Destroyed ':'Dropped ')+r.item.name+(how==='drop'?' on the ground.':'.'));
  save(); renderBag();
}
function releaseBag(){
  const nodes=[];
  const ghost=$('barGhost');
  if(ghost) nodes.push({ghost:true, shown:!ghost.hidden, title:ghost.textContent||'', el:ghost});
  document.querySelectorAll('#bagBody .bagName, #bagBody .barDrag, #bagBody [title]').forEach(el=>nodes.push({bagTip:true, shown:!el.hidden, title:el.getAttribute('title')||'', el}));
  if(window.TAGS) TAGS.release(nodes);
  if(ghost){ ghost.hidden=true; ghost.textContent=''; if(ghost.removeAttribute) ghost.removeAttribute('title'); }
  document.querySelectorAll('#bagBody [title]').forEach(el=>{ if(el.removeAttribute) el.removeAttribute('title'); });
  document.querySelectorAll('#bagBody .barRow, #bagBody .bagName, #bagBody .barDrag').forEach(el=>el.remove());
  barDrag=null;
}
function togglePanel(id){ if(id!=='seedP') closeGlobe(); const p=$(id); const next=window.SHEETS?SHEETS.openOne(p.classList.contains('open')?id:null, id):(p.classList.contains('open')?null:id); if(id!=='bagP'||!next) releaseBag(); document.querySelectorAll('.panel').forEach(x=>x.classList.remove('open')); if(next){ p.classList.add('open'); if(id==='jobsP') renderJobs(); if(id==='bagP') renderBag(); if(id==='beatP') renderBeat(); if(id==='talkP'){ updBrain(); if(!$('chatLog').children.length) addChat('mo',ENG.talk('')); } if(id==='questP') renderQuests(); if(id==='loreP') renderLore(); if(id==='memP') renderMemory(); if(id==='personaP') renderPersona(); if(id==='bugP') renderBugBox(); } if(id==='talkP'&&!next) endNpc(true); }
function renderBugBox(){
  const body=$('bugBody'); if(!body||!window.BUGBOX) return;
  const box=BUGBOX.ensure(S);
  const region=(PL.regionInfo(curRegion())||{}).name||String(curRegion());
  let h='<p class="small">Notes stay in this save. Copy, export JSON, or open a prefilled issue. Nothing is sent from this page.</p>';
  h+='<div class="row"><button type="button" data-bugkind="bug">Bug</button><button type="button" data-bugkind="idea">Suggestion</button></div>';
  h+='<textarea id="bugText" rows="4" style="width:100%;background:#000a;color:#fff;border:1px solid #fff3;border-radius:8px;padding:6px"></textarea>';
  h+='<div class="row"><button type="button" class="pri" id="bugSend">Save note</button><button type="button" id="bugCopy">Copy</button><button type="button" id="bugExport">Export JSON</button><a id="bugIssue" href="#" target="_blank" rel="noopener">GitHub issue</a></div>';
  h+='<div class="sec">Feed</div>'+(box.notes.length?box.notes.map(n=>'<div class="qrow"><b>'+n.kind+'</b> · '+n.source+' · '+n.region+'<div>'+n.text+'</div><div class="small">'+Number(n.x||0).toFixed(1)+', '+Number(n.z||0).toFixed(1)+' · '+n.build+'</div></div>').join(''):'<p class="small">No notes yet.</p>');
  body.innerHTML=h;
  let kind='bug';
  body.querySelectorAll('[data-bugkind]').forEach(b=>b.onclick=()=>{ kind=b.dataset.bugkind; });
  const send=$('bugSend'); if(send) send.onclick=()=>{ const text=($('bugText')&&$('bugText').value)||''; if(!text.trim()){ log('Write a note first.'); return; } const row=BUGBOX.submit(S, {kind:kind, text:text, region:region, x:player.pos.x, z:player.pos.z, build:window.MORI_BUILD||'batch10'}); const a=$('bugIssue'); if(a) a.href=BUGBOX.issueUrl(row); save(); renderBugBox(); };
  const copy=$('bugCopy'); if(copy) copy.onclick=()=>{ const t=BUGBOX.copyText(S); if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(t); log('Bug box notes copied.'); };
  const exp=$('bugExport'); if(exp) exp.onclick=()=>{ const blob=BUGBOX.exportJSON(S); const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([blob],{type:'application/json'})); a.download='mori-bugbox.json'; a.click(); };
  const last=box.notes[0]; const link=$('bugIssue'); if(link&&last) link.href=BUGBOX.issueUrl(last);
}
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{ if(b.dataset.close==='bagP') releaseBag(); $(b.dataset.close).classList.remove('open'); if(b.dataset.close==='talkP') endNpc(true); });
$('bJobs').onclick=()=>togglePanel('jobsP'); $('bBag').onclick=()=>togglePanel('bagP'); $('bTalk').onclick=()=>{ if($('talkP').classList.contains('open')&&!chatNpc){ togglePanel('talkP'); return; } openMoriChat(); }; $('bQuests').onclick=()=>togglePanel('questP'); $('bLore').onclick=()=>togglePanel('loreP'); $('bMem').onclick=()=>togglePanel('memP'); $('bPersona').onclick=()=>togglePanel('personaP'); $('bBeat').onclick=()=>togglePanel('beatP');
if($('bElder')) $('bElder').onclick=()=>openVillage('elderP');
if($('bFlagship')) $('bFlagship').onclick=()=>toggleFlagship();
if($('bBoard')) $('bBoard').onclick=()=>openVillage('boardP');
if($('bBug')) $('bBug').onclick=()=>togglePanel('bugP');
if($('bRep')) $('bRep').onclick=()=>openVillage('repP');
function townKey(){ return atGuild()?'guild':String(curRegion()); }
function openVillage(id){ togglePanel(id); renderVillage(id); }
function renderVillage(id){
  if(!window.VILLAGE) return;
  const key=townKey(), hall=atGuild();
  if(id==='elderP'&&$('elderBody')){ $('elderBody').innerHTML=VILLAGE.elderHTML(S, key, hall); bindVillage($('elderBody')); }
  if(id==='boardP'&&$('boardBody')){ $('boardBody').innerHTML=VILLAGE.boardHTML(S, key, hall); bindVillage($('boardBody')); }
  if(id==='repP'&&$('repBody')) $('repBody').innerHTML=VILLAGE.repHTML(S, key);
  if(id==='bugP'&&$('bugBody')) renderBugBox();
}
function bindVillage(root){
  root.querySelectorAll('[data-sell]').forEach(b=>b.onclick=()=>{ const r=VILLAGE.sell(S, townKey(), b.dataset.sell, 1); log(r.ok?'Sold 1 '+b.dataset.sell.replace(/_/g,' ')+' to the stockpile for '+r.paid+' gold.':'The town cannot take that. '+(r.why||'')); save(); renderVillage('elderP'); });
  root.querySelectorAll('[data-sellpage]').forEach(b=>b.onclick=()=>{ if(!S.village) S.village={}; S.village.sellPage=+b.dataset.sellpage||0; renderVillage('elderP'); });
  root.querySelectorAll('[data-recover]').forEach(b=>b.onclick=()=>{ const poster=(S.track&&S.track.posters||[]).find(p=>p.id===b.dataset.recover); const item=poster&&(S.inv||[]).find(it=>it.id===poster.itemId); const r=window.THEFT?THEFT.recover(S, b.dataset.recover, item, 'you'):{ok:false, why:'no theft loop'}; if(r.ok){ if(item) S.inv=S.inv.filter(it=>it!==item); S.gold=(S.gold||0)+(r.paid||0); log(r.exposed?'The town sees through the recovery. Regard falls.':'You return the goods and take '+r.paid+' gold.'); } else log(r.why||'That recovery is not ready.'); save(); renderVillage('boardP'); });
  root.querySelectorAll('[data-hire]').forEach(b=>b.onclick=()=>{ const r=window.THEFT?THEFT.hire(S, townKey(), b.dataset.hire):{ok:false}; log(r.ok?r.note:(r.why||'No hire')); save(); renderVillage('boardP'); });
  root.querySelectorAll('[data-craft]').forEach(b=>b.onclick=()=>{ const r=VILLAGE.craft(S, b.dataset.craft); if(r.ok&&window.SKILLS) SKILLS.use(S,'crafting','smithing',1); log(r.ok?(r.note||('Made '+r.name+'.')):(r.why||'That did not make.')); save(); renderVillage('elderP'); });
  root.querySelectorAll('[data-contract]').forEach(b=>b.onclick=()=>{ const r=VILLAGE.deliver(S, b.dataset.contract); log(r.ok?'Contract is now '+(r.stage==='board'?'posted':r.stage)+' ('+r.done+')'+(r.reward?' · '+r.reward+' gold':'' )+'.':(r.why||'not yet')); save(); renderVillage('boardP'); });
  root.querySelectorAll('[data-mix]').forEach(b=>b.onclick=()=>{ if(!window.RECIPES) return; const app=(root.querySelector('#alembic')||{}).value||'mortar'; const ids=Object.keys(S.reag||{}).filter(k=>(S.reag[k]|0)>0&&RECIPES.REAGENTS[k]).slice(0,4); if(ids.length<2){ log('Alchemy Mix needs two gathered reagents the pot knows (chamomile, mint, troll blood, honey, marrow, bone, hide, scales, alcohol). You have '+ids.length+'.'); return; } const r=RECIPES.combine(S.reag, ids, {apparatus:app, skill:(S.alchemy&&S.alchemy.mix)|0, known:S.alchemy&&S.alchemy.known}); if(r.ok&&r.item){ for(let i=0;i<(r.yield||1);i++) addItem(Object.assign({}, r.item)); } log(r.ok?(r.name+' · '+(r.shown.length?r.shown.join(', '):'effects still hidden')+' · '+r.era):(r.why||'The mix did not take.')); save(); renderVillage('elderP'); });
  root.querySelectorAll('[data-distill]').forEach(b=>b.onclick=()=>{ if(!window.RECIPES) return; const app=(root.querySelector('#alembic')||{}).value||'distillery'; const r=RECIPES.distill(S.reag, app); log(r.ok?'Distilled '+r.qty+' '+r.name+'.':r.why); save(); renderVillage('elderP'); });
  root.querySelectorAll('[data-taste]').forEach(b=>b.onclick=()=>{ const r=RECIPES.taste(S, b.dataset.taste); log(r.ok?(r.learned?'You taste '+r.learned+'. ('+r.era+')':'You already know what this '+r.era.toLowerCase()+' can tell you.'):r.why); save(); renderVillage('elderP'); });
}
$('bGlobe').onclick=()=>{ globeOpen?closeGlobe():openGlobe(); }; if($('bNewWorld')) $('bNewWorld').onclick=()=>{ document.body.classList.remove('menu'); chooseWorld(); }; $('bHelp').onclick=help; if($('bTablet')) $('bTablet').onclick=()=>openTablet(); if($('bCull')) $('bCull').onclick=()=>{ if(window.OCCLUSION){ OCCLUSION.stats.debug=!OCCLUSION.stats.debug; log(OCCLUSION.stats.debug?'Cull counts on.':'Cull counts off.'); } }; $('bReset').onclick=()=>{ if(confirm('Reset the Guild? This rolls a new world, with new road and bridge seeds. Your pack and place are cleared. Mori still knows you, and the Codex stays. Places, people, quests and claims from this world become a previous world. She will not treat them as if they are on the new map. Characters you made are kept.')){ rememberWorld(); if(window.SAVE) store.set(SAVE.MIND_KEY, SAVE.packReset(S)); window.__resetting=true; releaseBag(); store.del(SAVE_KEY); location.reload(); } };
if($('bForget')) $('bForget').onclick=()=>{ if(confirm('Forget everything? Mori\'s memory, what you have learned, and the Codex are erased, and the world resets. This cannot be undone.')){ window.__resetting=true; releaseBag(); store.del(SAVE_KEY); if(window.SAVE) store.del(SAVE.MIND_KEY); try{ localStorage.removeItem('mori_brain'); }catch(e){} location.reload(); } };
function ensureTablet(){ if(!S.inv.some(i=>i.kind==='tablet')){ addItem({id:'obsidian_tablet', name:'Obsidian Tablet', cat:'Relic', kind:'tablet', value:2, end:'store', note:'A dark glassy tablet. The runes wait for a yes.'}); } if(!S.tablet) S.tablet={approved:[]}; }
let tabletDraft=null, tabletResult=null;
function tabletSlots(){ const h=hereCity(); return {ruler:h.ruler||'The Guild Charter (Seedkeeper Mori)', name:h.name||'Guildhold', motto:h.motto||'', gov:h.govName||'Guild Charter', race:h.race||'', region:h.region||'', arts:''}; }
function moriDraft(){ return {note:'one vocab finger', fingers:[
  {kind:'vocab', id:'ruler.n', add:['sovereign']},
  {kind:'intent', id:'ruler', any:['who is the sovereign'], template:'ruler'},
  {kind:'template', id:'ruler', text:'{ruler} rules {name}. the motto is "{motto}".'}
]}; }
function tinkerPack(){ return JSON.parse(JSON.stringify(window.TINKER_PACK)); }
function wornPatches(){ const all=(S.tablet&&S.tablet.approved)||[]; if(S.tablet&&S.tablet.wear==='tinker') return all; return all.filter(p=>p.note!=='tinker persona'); }
function applyWorn(){ if(window.FINGERS) FINGERS.reapply(wornPatches()); if(window.FURNITURE) FURNITURE.build(scene); }
function renderTablet(){ const el=$('tabletBody'); if(!el) return; const n=(S.tablet&&S.tablet.approved||[]).length; const wear=S.tablet&&S.tablet.wear==='tinker'; const face=tabletResult?(tabletResult.pass?'The runes hold. Every check passed.':'The runes reject this. '+((tabletResult.fails||[]).slice(0,3).join('; '))):(tabletDraft?'A draft is waiting. It has not been applied.':'The glass is dark. Ask Mori for one small change.');
  el.innerHTML='<div id="tabletFace">'+face+'</div><div class="small">Approved fingers: '+n+'. Wearing: '+(wear?'Tinker Gearwhistle (flavor, not a mind)':'Mori')+'. A finger is data. Nothing runs until you tap Approve.</div>'+
    (window.CODEX?codexHTML():'')+
    '<div class="row"><button type="button" id="tabMori"'+(wear?'':' class="pri"')+'>Mori</button><button type="button" id="tabTinker"'+(wear?' class="pri"':'')+'>Tinker</button></div>'+
    '<div class="row"><button type="button" id="tabDraft">Ask Mori</button><button type="button" id="tabTinkerDraft">Tinker persona</button><button type="button" id="tabRun">Run checks</button><button type="button" class="pri" id="tabYes"'+(tabletResult&&tabletResult.pass?'':' disabled')+'>Approve</button><button type="button" id="tabNo">Revert</button></div>';
  $('tabMori').onclick=()=>{ S.tablet.wear='mori'; applyWorn(); save(); renderTablet(); };
  $('tabTinker').onclick=()=>{ const has=(S.tablet.approved||[]).some(p=>p.note==='tinker persona'); if(!has){ tabletDraft=tinkerPack(); tabletResult=null; log('Run checks, then Approve, before Tinker can be worn.'); renderTablet(); return; } S.tablet.wear='tinker'; applyWorn(); save(); renderTablet(); };
  $('tabDraft').onclick=()=>{ tabletDraft=moriDraft(); tabletResult=null; renderTablet(); };
  $('tabTinkerDraft').onclick=()=>{ tabletDraft=tinkerPack(); tabletResult=null; renderTablet(); };
  $('tabRun').onclick=()=>{ if(!tabletDraft){ tabletDraft=moriDraft(); } const slots=tabletSlots(); const tinker=tabletDraft.note==='tinker persona'; const cases=tinker?[{text:'hi', intent:'tinkerhi', includes:['tinker','gnome'], slots:{}},{text:'who rules here', intent:'ruler', includes:[slots.ruler, slots.name], slots}]:[{text:'who is the sovereign', intent:'ruler', includes:[slots.ruler, slots.name], slots}]; TABLET.check(tabletDraft, cases).then(r=>{ tabletResult=r; renderTablet(); }); };
  $('tabYes').onclick=()=>{ if(!tabletResult||!tabletResult.pass||!tabletDraft){ log(!tabletDraft?'Ask Mori for a draft first.':!tabletResult?'Run the checks before you Approve.':'The runes reject this draft. Fix it, then Approve.'); return; } S.tablet.approved.push(tabletDraft); if(tabletDraft.note==='tinker persona') S.tablet.wear='tinker'; applyWorn(); save(); tabletDraft=null; tabletResult=null; log('The tablet keeps that finger.'); renderTablet(); };
  $('tabNo').onclick=()=>{ if(S.tablet&&S.tablet.approved.length){ const gone=S.tablet.approved.pop(); if(gone&&gone.note==='tinker persona') S.tablet.wear='mori'; } applyWorn(); save(); tabletResult=null; log('The last finger is gone.'); renderTablet(); };
}
function openTablet(){ ensureTablet(); releaseBag(); document.querySelectorAll('.panel').forEach(x=>x.classList.remove('open')); $('tabletP').classList.add('open'); renderTablet(); }
function help(){ modal('<h3>How to play</h3><ul class="help">'+
 '<li><b>Move</b>: WASD / arrows (phones: left-thumb joystick). <b>Look</b>: drag to orbit, wheel / pinch to zoom.</li>'+
 '<li><b>Loot rarity:</b> '+RARITY.map(r=>'<span style="color:'+r.c+'">■ '+r.name+'</span>').join(' · ')+'. Magic gear starts dropping around character level 4–5 (level = 3 + full dungeon clears). A full clear is the boss portal home. Clearing one room does not raise it.</li>'+
 '<li><b>E / Interact</b> near stalls, forges, the bench, Enchanting Forge/Circle, Mori, chests and the dungeon door. <b>Space / ⚔</b> attacks. The 1–9 bar holds items, Attack, and spell placeholders. <b>[ ]</b> or Shift+wheel changes page (4 pages). <b>R</b> bandage, <b>T</b> salve (heals over time, no roll), <b>Q</b> potion.</li>'+
 '<li><b>Mori builds the town</b> from her job queue: gather timber/ore/herbs, brew at the alchemy table, forge with Grizzik under the Dragon\'s Forge, then build houses, walls, lanterns, a market, a shrine… Approve her ideas or queue your own (🔨).</li>'+
 '<li><b>Life → LARPy 5:1</b> at the grumpy Mori Doll. LARPy buys Robert\'s Outpost items. Gold rolls SRD magic items and pays for crafting at the <b>Item Creation Bench</b>.</li>'+
 '<li><b>🧬 HeroLock</b>: sculpt a hero with sliders and 5 identity-lock angles. Locked presets (🔒 Delroth, Mori) can be duplicated to edit.</li>'+
 '<li><b>The Undercroft</b> is outside the north fence. d20 + attack vs AC; natural 20 doubles damage. Lyra, Juno and Kit copy your swings. At 0 HP you Zero-Return to the Guild.</li>'+
 '<li><b>🌍 World Seed</b> (G / M, or the Obelisk by the hall): the planet is a 3,185 km ball that starts as gray wireframe void. Mori programs it one layer per seed job — terrain → roads → villages → city-state. Tap a region on the globe to queue a job or travel there by waystone. City-states have rulers, banners, borders and ally / rival / vassal ties.</li>'+
 '<li><b>🟦 Blue room</b> turns Mori OFF (jobs pause) until you wake her. Progress auto-saves.</li></ul>'); }

/* ---------- input ---------- */
const keys={};
addEventListener('keydown',e=>{ if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT'||e.target.tagName==='TEXTAREA') return; keys[e.code]=true;
  if(e.code==='KeyE') interact(); if(e.code==='Space'){ e.preventDefault(); attack(); } if(e.code==='KeyQ') useHotbar('potion'); if(e.code==='KeyR') useHotbar('bandage'); if(e.code==='KeyT') useHotbar('salve');
  if(window.HOTBAR){ const slot=HOTBAR.keyIndex(e.code); if(slot>=0){ e.preventDefault(); useSlot(slot); } const pg=HOTBAR.pageKey(e.code); if(pg){ e.preventDefault(); turnBar(pg); } }
  if(e.code==='KeyJ') togglePanel('jobsP'); if(e.code==='KeyL') togglePanel('questP'); if(e.code==='KeyB') togglePanel('bagP'); if(e.code==='KeyH') openCreator(); if(e.code==='KeyM'||e.code==='KeyG'){ globeOpen?closeGlobe():openGlobe(); } if(e.code==='Escape'){ closeModal(); if(crOpen) closeCreator(); closeGlobe(); closeSheets(); } });
addEventListener('keyup',e=>{ keys[e.code]=false; });
let camYaw=S.player.yaw||0, camPitch=0.42, camDist=9;
const joy={id:null, x:0, y:0, cx:0, cy:0}; const pts=new Map(); let pinch0=0;
let gDown=null;
canvas.addEventListener('pointerdown',e=>{ canvas.setPointerCapture(e.pointerId);
  if(globeOpen){ pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); if(pts.size===2){ const [a,b]=[...pts.values()]; pinch0=Math.hypot(a.x-b.x,a.y-b.y); } gDown={x:e.clientX,y:e.clientY,m:0}; return; }
  if(!document.body.classList.contains('phone')&&e.pointerType!=='mouse'&&e.clientX<innerWidth*0.42&&e.clientY>innerHeight*0.45&&joy.id===null&&!crOpen){ joy.id=e.pointerId; joy.cx=e.clientX; joy.cy=e.clientY; const j=$('joy'); j.style.left=(e.clientX-55)+'px'; j.style.top=(e.clientY-55)+'px'; j.style.bottom='auto'; j.classList.add('on'); return; }
  pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); if(pts.size===2){ const [a,b]=[...pts.values()]; pinch0=Math.hypot(a.x-b.x,a.y-b.y); } });
canvas.addEventListener('pointermove',e=>{
  if(e.pointerId===joy.id){ let dx=e.clientX-joy.cx, dy=e.clientY-joy.cy; const d=Math.hypot(dx,dy), m=45; if(d>m){ dx=dx/d*m; dy=dy/d*m; } joy.x=dx/m; joy.y=dy/m; $('joy').firstElementChild.style.transform='translate('+dx+'px,'+dy+'px)'; return; }
  const p=pts.get(e.pointerId); if(!p) return;
  if(globeOpen){ if(pts.size===2){ p.x=e.clientX; p.y=e.clientY; const [a,b]=[...pts.values()]; const d=Math.hypot(a.x-b.x,a.y-b.y); if(pinch0) SW.globe.zoom(pinch0/d); pinch0=d; if(gDown) gDown.m=99; return; }
    const dx=e.clientX-p.x, dy=e.clientY-p.y; p.x=e.clientX; p.y=e.clientY; if(gDown) gDown.m+=Math.abs(dx)+Math.abs(dy); SW.globe.drag(dx,dy); return; }
  if(pts.size===2){ p.x=e.clientX; p.y=e.clientY; const [a,b]=[...pts.values()]; const d=Math.hypot(a.x-b.x,a.y-b.y); if(pinch0){ const k=pinch0/d; if(crOpen) crDist=Math.max(0.8,Math.min(5,crDist*k)); else camDist=Math.max(3.5,Math.min(22,camDist*k)); } pinch0=d; return; }
  const dx=e.clientX-p.x, dy=e.clientY-p.y; p.x=e.clientX; p.y=e.clientY;
  if(crOpen){ crYaw-=dx*0.01; crPitch=Math.max(-0.8,Math.min(0.8,crPitch+dy*0.005)); } else { camYaw-=dx*0.006; camPitch=Math.max(0.05,Math.min(1.35,camPitch+dy*0.004)); } });
const endPtr=e=>{ if(globeOpen&&gDown&&gDown.m<8&&e.type==='pointerup'&&pts.size===1){ const id=SW.globe.pick(e.clientX,e.clientY); if(id>=0){ SW.globe.select(id); renderSeedPanel(); } } if(globeOpen) gDown=null; if(e.pointerId===joy.id){ joy.id=null; if(!padHeld()){ joy.x=joy.y=0; } if(!document.body.classList.contains('phone')){ $('joy').classList.remove('on'); $('joy').style.left=''; $('joy').style.top=''; $('joy').style.bottom=''; } $('joy').firstElementChild.style.transform=''; } pts.delete(e.pointerId); if(pts.size<2) pinch0=0; };
function stickMove(e){ if(e.pointerId!==joy.id) return; const r=$('joy').getBoundingClientRect(); const cx=r.left+r.width/2, cy=r.top+r.height/2; const v=PHONE.stickVector(e.clientX-cx, e.clientY-cy, r.width*0.42); joy.x=v.x; joy.y=v.y; const n=$('joy').firstElementChild; n.style.transform='translate('+(v.x*r.width*0.32)+'px,'+(v.y*r.height*0.32)+'px)'; }
if($('joy')){ $('joy').addEventListener('pointerdown',e=>{ if(!document.body.classList.contains('phone')||document.body.classList.contains('pad')) return; e.preventDefault(); e.stopPropagation(); joy.id=e.pointerId; $('joy').setPointerCapture(e.pointerId); stickMove(e); }); $('joy').addEventListener('pointermove',stickMove); $('joy').addEventListener('pointerup',endPtr); $('joy').addEventListener('pointercancel',endPtr); }
const pad={n:0,s:0,e:0,w:0}; const padHeld=()=>pad.n||pad.s||pad.e||pad.w;
function applyPad(){ if(!padHeld()){ if(joy.id==null) joy.x=joy.y=0; return; } const v=PHONE.padVector(pad); joy.x=v.x; joy.y=v.y; }
document.querySelectorAll('[data-pad]').forEach(b=>{ const dir=b.dataset.pad; const down=ev=>{ ev.preventDefault(); pad[dir]=1; applyPad(); }; const up=()=>{ pad[dir]=0; applyPad(); }; b.addEventListener('pointerdown',down); b.addEventListener('pointerup',up); b.addEventListener('pointercancel',up); });
if($('padMode')) $('padMode').onclick=()=>{ PHONE.setControl(PHONE.getControl()==='pad'?'stick':'pad'); refreshPhone(); };
function refreshPhone(){ if(!window.PHONE) return; let saved=null; try{ saved=localStorage.getItem('mori.phone'); }catch(e){}
  const on=PHONE.shouldPhone({touch:IS_TOUCH, coarse:matchMedia('(pointer:coarse)').matches, w:innerWidth, h:innerHeight, query:QS.get('phone'), saved});
  const wide=on&&Math.min(innerWidth,innerHeight)>=600;
  document.body.classList.toggle('phone', on); document.body.classList.toggle('land', innerWidth>innerHeight); document.body.classList.toggle('wide', wide); document.body.classList.toggle('pad', on&&PHONE.getControl()==='pad');
  const thumb=(PHONE.getControl()==='pad'?156:(innerWidth>innerHeight?112:128));
  const chrome=on?(wide||innerWidth>innerHeight?16+52+24:16+thumb+8+52+16):0;
  document.documentElement.style.setProperty('--chrome-bottom', chrome+'px');
  const pm=$('padMode'); if(pm) pm.textContent=PHONE.getControl()==='pad'?'◉':'✥';
  if($('bAttack')) $('bAttack').textContent=on?'⚔':'⚔ Attack';
  if($('bPotion')) $('bPotion').textContent=on?'🧪':'🧪 Potion';
  renderBar();
  if(!on){ document.body.classList.remove('menu'); document.body.classList.remove('stats'); }
  try{ if(sessionStorage.getItem('mori.stayport')==='1') document.body.classList.add('stayport'); }catch(e){}
  const sheet=$('statSheet'), top=$('top');
  if(sheet&&top){ const extras=on?[...top.querySelectorAll('.extra')]:[...sheet.querySelectorAll('.extra')]; extras.forEach(el=>(on?sheet:top).appendChild(el)); }
  const more=$('statMore'); if(more){ more.hidden=!on; more.setAttribute('aria-expanded', document.body.classList.contains('stats')?'true':'false'); more.textContent=document.body.classList.contains('stats')?'▴':'···'; }
  const stack=$('hudStack'); if(stack){ const h=on?Math.ceil(stack.getBoundingClientRect().height):0; document.documentElement.style.setProperty('--hud-top', h+'px'); } pinSheets(); paintSheetTabs(); }
if(window.ResizeObserver && $('hudStack')) new ResizeObserver(()=>{ if(!document.body.classList.contains('phone')){ document.documentElement.style.setProperty('--hud-top','0px'); return; } document.documentElement.style.setProperty('--hud-top', Math.ceil($('hudStack').getBoundingClientRect().height)+'px'); pinSheets(); }).observe($('hudStack'));
function pinSheets(){ const stack=$('hudStack'); if(!stack||!document.body.classList.contains('phone')) return; const min=Math.ceil(stack.getBoundingClientRect().height)+8; document.querySelectorAll('.panel').forEach(p=>{ if(!p.style.top) return; const top=parseFloat(p.style.top); if(top<min) p.style.top=min+'px'; }); }
if($('statMore')) $('statMore').onclick=()=>{ document.body.classList.toggle('stats'); refreshPhone(); };
if($('turnNo')) $('turnNo').onclick=()=>{ document.body.classList.add('stayport'); try{ sessionStorage.setItem('mori.stayport','1'); }catch(e){} };
if($('turnGo')) $('turnGo').onclick=async()=>{ try{ if(document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen(); }catch(e){} try{ if(screen.orientation&&screen.orientation.lock) await screen.orientation.lock('landscape'); }catch(e){} };
if(window.visualViewport) visualViewport.addEventListener('resize', ()=>{ if(typeof resize==='function') resize(); });
function codexHTML(){ if(!S.codex) S.codex=CODEX.fresh(); const cats=Object.keys(CODEX.CATS); return '<div class="sec">Codex</div><div class="small">A page stays dark until the world has shown it to you. '+CODEX.hidden(S.codex)+' still hidden.</div>'+cats.map(id=>{ const rows=CODEX.list(S.codex, id); return '<div class="small"><b>'+CODEX.CATS[id].label+'</b> — '+(rows.length?rows.map(p=>p.name).join(', '):'nothing seen yet')+'</div>'; }).join(''); }
function paintSheetTabs(){ const box=$('sheetTabs'); if(!box||!window.SHEETS) return; const phone=document.body.classList.contains('phone')&&document.body.classList.contains('menu'); box.hidden=!phone; if(!phone){ document.querySelectorAll('#bottom button').forEach(b=>{ b.style.display=''; }); return; }
  const cur=box.dataset.grp||SHEETS.GROUPS[0].id; box.dataset.grp=cur; box.innerHTML=SHEETS.GROUPS.map(g=>'<button type="button" data-grp="'+g.id+'"'+(g.id===cur?' class="on"':'')+'>'+g.label+'</button>').join(''); const show=SHEETS.showIds(cur); document.querySelectorAll('#bottom > button').forEach(b=>{ b.style.display=show.indexOf(b.id)>=0?'':'none'; }); box.querySelectorAll('[data-grp]').forEach(b=>b.onclick=()=>{ const next=b.dataset.grp; const ids=SHEETS.showIds(next); if(ids.indexOf('bBag')<0&&$('bagP')&&$('bagP').classList.contains('open')){ releaseBag(); $('bagP').classList.remove('open'); } box.dataset.grp=next; paintSheetTabs(); }); }
if($('phoneMenu')) $('phoneMenu').onclick=()=>{ document.body.classList.toggle('menu'); paintSheetTabs(); };
if(QS.get('menu')==='1'){ document.body.classList.add('menu'); const box=$('sheetTabs'); if(box&&QS.get('tab')) box.dataset.grp=QS.get('tab'); paintSheetTabs(); setTimeout(()=>{ const m=$('modal'); if(m) m.classList.remove('open'); }, 600); }
if(QS.get('elder')==='1') setTimeout(()=>{ if(typeof openVillage==='function') openVillage('elderP'); }, 400);
if(QS.get('fresh')) setTimeout(()=>{
  const seed=QS.get('fresh')==='1'?'fresh-'+Math.floor(Math.random()*9999):QS.get('fresh');
  if(window.NEWWORLD){ const r=NEWWORLD.apply(S, seed, {confirm:true}); if(r.ok) adoptWorld(r.save); }
  const m=$('modal'); if(m) m.classList.remove('open');
}, 0);
if(QS.get('globe')==='1') setTimeout(()=>{ if(typeof openGlobe==='function') openGlobe(); const m=$('modal'); if(m) m.classList.remove('open'); }, 700);
function showPiece(part){
  if(!window.SNAP||!part) return;
  const at=SNAP.snap(part.x||0, part.z||0);
  const tint=part.by==='mori'?'#7d6bb5':'#c4b08a';
  let mesh;
  if(part.kind==='path') mesh=new T.Mesh(new T.BoxGeometry(1.15, 0.08, 0.55), new T.MeshStandardMaterial({color:'#8a6840'}));
  else if(part.shape==='round'||part.kind==='roundhut') mesh=new T.Mesh(new T.CylinderGeometry(0.62, 0.72, 1.5, 12), new T.MeshStandardMaterial({color:tint}));
  else mesh=new T.Mesh(new T.BoxGeometry(1.05, 1.5, 0.28), new T.MeshStandardMaterial({color:tint}));
  mesh.position.set(at.x, part.kind==='path'?0.06:0.8, at.z);
  mesh.rotation.y=part.yaw||0;
  mesh.name='snap-'+(part.by||'you');
  scene.add(mesh);
}
function layInFront(spec){
  if(!window.SNAP||!SNAP.layArc) return null;
  const arc=SNAP.layArc({x:player.pos.x, z:player.pos.z}, player.face||0, spec);
  let rows=S.pieces||[];
  const before=rows.length;
  arc.pieces.forEach(p=>{ rows=SNAP.place(rows, p, 'mori'); });
  S.pieces=rows;
  rows.slice(before).forEach(showPiece);
  return arc;
}
if(Array.isArray(S.pieces)) S.pieces.forEach(showPiece);
setTimeout(()=>{ if(!window.DICT||!window.ASK) return; const words=['mori','oswin','bronze','brass','codex','wolf','skeleton','zombie','ooze','scimitar','treadwheel','shipyard','boat','guildhold','delroth','lyra','juno','kit','undercroft','chamomile','orichalcum','mithril','adamantine','nickel','zinc']; if(window.SRD) Object.keys(SRD.MONSTERS).forEach(k=>words.push(SRD.MONSTERS[k].name)); if(window.NPCS) NPCS.DEFS.forEach(d=>words.push(d.name, d.short)); DICT.addPack(ASK.words(words)); }, 1200);
if(QS.get('build')==='1'&&window.SNAP) setTimeout(()=>{
  S.pieces=SNAP.coBuild(SNAP.place([], {kind:'wall', x:3.2, z:-4}, 'you'));
  S.pieces.forEach(showPiece);
  const boat=window.SHIPS?SHIPS.starter():null;
  if(boat){ const hull=new T.Mesh(new T.BoxGeometry(1.8, 0.35, 0.7), new T.MeshStandardMaterial({color:'#8a5a32'})); hull.position.set(-3.2, 0.35, -2); hull.name='skiff'; scene.add(hull); }
}, 500);
addEventListener('resize', refreshPhone); refreshPhone();
document.addEventListener('gesturestart', e=>{ if(document.body.classList.contains('phone')) e.preventDefault(); });
document.addEventListener('touchmove', e=>{ if(!document.body.classList.contains('phone')) return; if(e.touches.length>1 && !e.target.closest('#chatLog,.panel .body,.modal .card,#bottom')) e.preventDefault(); }, {passive:false});
(function bindChat(){ const head=$('talkHead'); if(!head) return; let drag=null;
  head.addEventListener('pointerdown', e=>{ if(!document.body.classList.contains('phone')||e.target.closest('button')) return; const box=$('talkP').getBoundingClientRect(); drag={id:e.pointerId,x:e.clientX,y:e.clientY,l:box.left,t:box.top,w:box.width,h:box.height}; head.setPointerCapture(e.pointerId); });
  head.addEventListener('pointermove', e=>{ if(!drag||e.pointerId!==drag.id) return; const p=PHONE.placeChat({left:drag.l,top:drag.t,w:drag.w,h:drag.h}, e.clientX-drag.x, e.clientY-drag.y, {w:innerWidth,h:innerHeight}); const el=$('talkP'); el.style.left=p.left+'px'; el.style.top=p.top+'px'; el.style.right='auto'; el.style.bottom='auto'; });
  head.addEventListener('pointerup', ()=>{ drag=null; });
  if($('chatFold')) $('chatFold').onclick=()=>{ const el=$('talkP'); el.classList.toggle('collapsed'); $('chatFold').textContent=el.classList.contains('collapsed')?'+':'–'; }; }
)();
canvas.addEventListener('pointerup',endPtr); canvas.addEventListener('pointercancel',endPtr);
function barWheel(e){ if(!e.shiftKey||!window.HOTBAR) return false; e.preventDefault(); turnBar(e.deltaY>0?1:-1); return true; }
canvas.addEventListener('wheel',e=>{ e.preventDefault(); if(barWheel(e)) return; if(globeOpen){ SW.globe.zoom(1+e.deltaY*0.001); return; } if(crOpen) crDist=Math.max(0.8,Math.min(5,crDist*(1+e.deltaY*0.001))); else camDist=Math.max(3.5,Math.min(22,camDist*(1+e.deltaY*0.001))); },{passive:false});
addEventListener('wheel',e=>{ if(e.target===canvas) return; barWheel(e); },{passive:false});
$('bInteract').onclick=()=>interact(); $('bAttack').onclick=()=>attack(); $('bPotion').onclick=()=>useHotbar('potion'); if($('bBandage')) $('bBandage').onclick=()=>useHotbar('bandage'); if($('bSalve')) $('bSalve').onclick=()=>useHotbar('salve');
if($('barUp')) $('barUp').onclick=()=>turnBar(-1);
if($('barDown')) $('barDown').onclick=()=>turnBar(1);
let barDrag=null;
document.addEventListener('pointerdown', e=>{
  if(e.button>0) return;
  const slotEl=e.target.closest&&e.target.closest('[data-slot]');
  const dragEl=e.target.closest&&e.target.closest('.barDrag');
  if(!slotEl&&!dragEl) return;
  let entry=null, from=null;
  if(slotEl){ from=+slotEl.dataset.slot; entry=S.bars&&S.bars.pages[S.bars.page][from]; }
  else if(dragEl.closest('[data-bar-spell]')) entry={type:'spell', name:'Spell'};
  else { const host=dragEl.closest('[data-bar-id]'); const it=host&&S.inv.find(i=>i.id===host.dataset.barId); if(!it) return; entry={type:'item', id:it.id, kind:it.kind, name:it.name}; }
  barDrag={entry, from, x:e.clientX, y:e.clientY, moved:false, pid:e.pointerId};
});
document.addEventListener('pointermove', e=>{
  if(!barDrag||e.pointerId!==barDrag.pid) return;
  if(Math.hypot(e.clientX-barDrag.x, e.clientY-barDrag.y)<=8) return;
  barDrag.moved=true; const g=$('barGhost'); if(!g) return; g.hidden=false; g.textContent=window.HOTBAR?HOTBAR.label(barDrag.entry)||'·':'·'; g.style.left=(e.clientX+12)+'px'; g.style.top=(e.clientY+12)+'px';
});
document.addEventListener('pointerup', e=>{
  if(!barDrag||e.pointerId!==barDrag.pid) return;
  const drag=barDrag; barDrag=null; const g=$('barGhost'); if(g) g.hidden=true;
  const under=document.elementFromPoint(e.clientX, e.clientY);
  const slot=under&&under.closest&&under.closest('[data-slot]');
  const i=slot?+slot.dataset.slot:-1;
  if(drag.moved&&i>=0&&drag.entry){
    if(drag.from!=null&&drag.from!==i) S.bars=HOTBAR.swap(S.bars, drag.from, i);
    else if(drag.from==null) S.bars=HOTBAR.assign(S.bars, S.bars.page, i, drag.entry);
    save(); renderBar(); return; }
  if(drag.moved&&drag.from!=null&&i<0){ S.bars=HOTBAR.clear(S.bars, S.bars.page, drag.from); save(); renderBar(); return; }
  if(!drag.moved&&drag.from!=null) useSlot(drag.from);
});
document.addEventListener('contextmenu', e=>{ const slot=e.target.closest&&e.target.closest('[data-slot]'); if(!slot||!window.HOTBAR) return; e.preventDefault(); S.bars=HOTBAR.clear(S.bars, S.bars.page, +slot.dataset.slot); save(); renderBar(); });
let brandTaps=0; $('brand').onclick=()=>{ if(++brandTaps>=5&&!S.hatEgg){ S.hatEgg=true; log('🎩 +5 HAT unlocked in HeroLock! Weirdness resistance 5.'); save(); } };

/* ---------- interaction targets ---------- */
let mode='world'; // 'world' | 'dungeon'
function regionTargets(){ return SW.F.targets.map(t=>Object.assign({},t,{act:()=>regionAct(t)})); }
function regionAct(t){ if(t.kind==='globe') openGlobe(); else if(t.kind==='portal') ridePortal(t.dest); else if(t.kind==='hive') takeHive(t); else if(t.kind==='dungeon') enterDungeon({name:t.name, lvl:t.lvl, ret:t.over&&SW.F.overtier?{x:SW.F.overtier&&SW.F.targets.filter(q=>q.over)[0].x, z:SW.F.targets.filter(q=>q.over)[0].z}:SW.F.barrow});
  else if(t.kind==='city') cityModal(t.city); else if(t.kind==='village') log('Villagers wave. '+PL.regionInfo(curRegion()).name+' has roads and homes now — one more seed job and it could become a city-state.');
  else if(t.kind==='void') { log('▦ The void hums. Nothing here is programmed yet. Queue a seed job on the globe.'); openGlobe(); }
  else if(t.kind==='farm'){ if(!helpReady('farm', t)){ log('This plot was just worked. Come back after it recovers.'); return; } if(!S.reag) S.reag={}; const crop=String(t.label||'crop').replace(/^🌾\s*/,'').split(' · ')[0]||'reed-cane'; const rid=crop.replace(/-/g,'_'); S.reag[rid]=(S.reag[rid]||0)+1; S.life=(S.life||0)+1; townHelp('farm'); markHelp('farm', t); log('You work the '+crop+' plot. You keep +1 '+crop+' and +1 Life.'); save(); }
  else if(t.kind==='dock'){ if(!helpReady('dock', t)){ log('The dock clerk already logged this visit. Come back later.'); return; } townHelp('dock'); markHelp('dock', t); log('The dock clerk logs your visit. Boats can tie here. The pier sits on the living shoreline.'); save(); }
  else if(t.kind==='yard'){ if(!helpReady('yard', t)){ log('The shipyard already looked over your hull this watch.'); return; } townHelp('yard'); markHelp('yard', t); if(window.SHIPS){ if(!S.ship) S.ship=SHIPS.starter(); log('The shipyard looks over your '+S.ship.hull+' hull. Parts on the rack: '+SHIPS.yard('ocean').join(', ')+'.'); } else log('The shipyard is open. Hulls and spars wait on the slips.'); save(); }
  else if(t.kind==='camp'){ if(!helpReady('camp', t)){ log('The brush-kin camp already shared trail food. Rest a while.'); return; } townHelp('camp'); markHelp('camp', t); log('The brush-kin camp shares a dry seat and a little trail food.'); S.hp=Math.min(stats().maxHp, S.hp+2); save(); }
  else if(t.kind==='spent') log('That hive is already spent. It will fill again in time.');
  else if(t.kind==='barrel') takeBarrelAct(t);
  else if(t.kind==='ground') takeGroundAct(t); }
function helpKey(kind, t){ return curRegion()+':'+kind+':'+Math.round((t&&t.x)||0)+':'+Math.round((t&&t.z)||0); }
function helpReady(kind, t){ if(!S.helpCd) S.helpCd={}; const until=S.helpCd[helpKey(kind,t)]||0; return (S.clock||0)>=until; }
function markHelp(kind, t){ if(!S.helpCd) S.helpCd={}; S.helpCd[helpKey(kind,t)]=(S.clock||0)+90; }
function townHelp(kind){ const id=curRegion(); if(!S.towns) S.towns={}; if(!S.towns[id]&&window.TOWNBASE) S.towns[id]=TOWNBASE.freshTown(id); if(S.towns[id]&&window.TOWNBASE) TOWNBASE.help(S.towns[id], kind); }
function ridePortal(id){ const fade=$('roadFade'); if(fade) fade.classList.add('on'); const wait=window.PORTALS?Math.min(400, PORTALS.FADE_MS):300;
  setTimeout(()=>{ travelTo(id); save(); setTimeout(()=>{ if(fade) fade.classList.remove('on'); }, window.PORTALS?PORTALS.FADE_MS:700); }, wait); }
function takeHive(t){ if(!S.reag) S.reag={}; S.reag.royal_honey=(S.reag.royal_honey||0)+1; log('The hive gives up a jar of Royal Ironwood Bee Honey.');
  const live=(SW.F.targets||[]).find(q=>q.kind==='hive'&&Math.hypot(q.x-t.x,q.z-t.z)<0.6);
  if(live){ live.kind='spent'; live.label='🐝 Spent hive'; }
  t.kind='spent';
  if(!S.spentHives) S.spentHives={};
  S.spentHives[curRegion()+':'+Math.round(t.x)+':'+Math.round(t.z)]=1;
  save(); }
function sitOn(t){ if(!t.sit){ log((t.verb||'Use')+': '+t.name+'. '+(t.flavor||'')); return; } player.sit={x:t.x,z:t.z,name:t.name}; player.pos.x=t.x; player.pos.z=t.z; log(t.name+'. '+(t.flavor||'')); }
function worldTargets(){ const furn=(window.FURNITURE&&atGuild())?FURNITURE.targets('guild').map(t=>Object.assign({prio:40},t,{act:()=>sitOn(t)})):[]; const ship=(S.mode==='seedfall'&&window.SEEDFALL)?SEEDFALL.targets(S).map(t=>Object.assign({},t,{act:()=>shipAct(t)})):[]; const g=GATHERING.targets().map(t=>Object.assign({prio:/Skin the |Collect parts|Harvest the |Gather bones|Scoop the /.test(t.label||'')?10:40, kind:/Skin the |Collect parts|Harvest the |Gather bones|Scoop the /.test(t.label||'')?'carcass':'node'}, t)); const npc=NPCS.targets().map(t=>Object.assign({prio:70, kind:'talk'}, t)); const clan=(CLAN.targets()||[]).map(t=>Object.assign({prio:t.purge?60:75}, t)); return g.concat(resourceTargets(), npc, clan, furn, ship, propTargets(), baseWorldTargets()); }
function propTargets(){
  const out=[];
  if(!window.TRACK||atGuild()) return out;
  ((S.track&&S.track.barrels&&S.track.barrels[String(curRegion())])||[]).forEach(b=>{
    out.push({x:b.x, z:b.z, r:2.2, prio:55, kind:'barrel', barrelId:b.id, label:b.empty?'Empty barrel':(b.owner?'Owned crate':'Loose barrel')});
  });
  ((S.track&&S.track.ground&&S.track.ground[String(curRegion())])||[]).forEach(g=>{
    out.push({x:g.x, z:g.z, r:2, prio:60, kind:'ground', itemId:g.id, label:'Pick up '+(g.item&&g.item.name||'item')});
  });
  return out;
}
function resourceTargets(){ return nodes.filter(n=>n.ready&&n.rid&&window.ORES&&ORES.kind(n.rid)).map(n=>({x:n.x,z:n.z,r:2.6,label:ORES.prompt(n.rid),tip:ORES.tip(n.rid),act:()=>gatherNode(n)})); }
function gatherNode(n){ if(!n||!n.ready) return; const q=YIELD()+(n.type==='ore'&&S.outpost.goldPick?1:0); n.ready=false; n.depleted=true; n.crown.visible=false; n.stump.visible=true; if(n.label) n.label.visible=false; n.regrow=40; curTarget=null;
  if(n.rid&&window.ORES&&ORES.kind(n.rid)){ if(!S.reag) S.reag={}; S.reag[n.rid]=(S.reag[n.rid]||0)+q; if(window.SKILLS) SKILLS.use(S,'gathering','mining',1); log(ORES.gatherLine(n.rid, q, n.place, 'You')); return; }
  S[n.type]+=q; log('+'+q+' '+n.type); }
function baseWorldTargets(){ if(!atGuild()) return regionTargets(); const st=W.STATIONS, sw=tav.userData.stageWorld; return regionTargets().concat([
  {x:st.seed.x+1.5,z:st.seed.z+1.5,r:3.4,label:'🌱 World Seed Obelisk (globe & seed)',act:()=>openGlobe()},
  {x:st.doll.x,z:st.doll.z+1.8,r:3.2,label:'🪆 Mori Doll shop',act:dollShop},
  {x:st.outpost.x,z:st.outpost.z+1.8,r:3.2,label:'🏕 Guild Outpost',act:outpostShop},
  {x:st.alchemy.x,z:st.alchemy.z+1.4,r:3,kind:'station',label:'⚗ Alchemy table (brew)',act:()=>{ togglePanel('jobsP'); log('Pick a brew for Mori in the job panel.'); }},
  {x:st.alchemy.x-2.2,z:st.alchemy.z+0.4,r:2.2,kind:'station',label:'🧪 Buy Potion of Cure Light Wounds (50 gp)',act:()=>{ const pot=SRD.potion('clw'); if((S.gold|0)<pot.value){ log('The vendor wants '+pot.value+' gold for a '+pot.name+'.'); return; } S.gold-=pot.value; addItem(pot); log('Bought '+pot.name+' for '+pot.value+' gold.'); save(); }},
  {x:st.forge.x-1.5,z:st.forge.z,r:3.5,kind:'station',label:'🔥 Grizzik at the forge (talk · forge jobs)',act:()=>openNpc('grizzik')},
  {x:st.bench.x,z:st.bench.z+1.2,r:3.2,kind:'station',label:'🔮 Item Creation Bench',act:benchUI},
  {x:st.enchantForge.x,z:st.enchantForge.z+1.2,r:3,label:'✦ Enchanting Forge (magic arms)',act:()=>{ if(window.STATIONS){ STATIONS.enableEnchantForge(); } togglePanel('jobsP'); log('Enchanting Forge — craft magic weapons & armor (separate from Mori\'s pot).'); }},
  {x:st.enchantCircle.x,z:st.enchantCircle.z+1.2,r:3.2,label:'◯ Enchanting Circle (wondrous)',act:()=>{ if(window.STATIONS){ STATIONS.enableEnchantCircle(); } togglePanel('jobsP'); log('Enchanting Circle — wondrous items. Mori\'s pot is one high-tier pot among many.'); }},
  {x:sw[0]+2.5,z:sw[1],r:4.5,label:'🎭 Delroth (next monologue)',act:()=>{ delroth.line=(delroth.line+1)%DELROTH_LINES.length; delroth.t=0; LORE.unlock('npc_delroth'); LORE.unlockFlag('meet_delroth'); }},
  {x:sw[0]-1.5,z:sw[1],r:3.6,label:'☠ Dread Lord form (temporary)',act:()=>{ LORE.unlock('npc_delroth'); DREADLORD.toggle(); }},
  {x:sw[0]+3.5,z:sw[1]+2.5,r:2.5,label:'🥁 Stage: play Mori\'s beat',act:()=>togglePanel('beatP')},
  {x:st.dungeon.x,z:st.dungeon.z+2.2,r:3.2,prio:100,kind:'dungeon',label:'🕳 Enter the Undercroft',act:enterDungeon},
  {x:st.hall.x+3.2,z:st.hall.z-1.4,r:2.4,prio:70,kind:'kindling',label:(window.KINDLING?KINDLING.prompt(S):'🚪 Door under the star chart'),act:()=>{ const r=window.KINDLING?KINDLING.tryOpen(S):{ok:false,line:'The door is shut.'}; log(r.line); if(r.ok) addChat('mo','kindling. the door under the star chart opens.'); }},
  {get x(){return mori.pos.x;}, get z(){return mori.pos.z;}, r:2.6,label:'💬 Talk to Mori',act:()=>openMoriChat()},
  {x:st.hall.x,z:st.hall.z+5.5,r:3,kind:'hall',label:'🏛 Guild Hall (rest: full HP)',act:()=>{ S.hp=stats().maxHp; log('You re-center at the Guild Hall. HP full.'); }}
 ]); }
let curTarget=null;
function targetPrio(t){
  if(!t) return 0;
  if(t.prio!=null) return t.prio;
  const lab=String(t.label||'');
  const kind=t.kind||'';
  if(kind==='exit'||kind==='portal'||kind==='dungeon'||/Climb back|Portal home|Enter the /.test(lab)) return 100;
  if(kind==='campfire'||/Campfire|Rest at the campfire/.test(lab)) return 90;
  if(kind==='chest'||/Loot chest|Boss chest/.test(lab)) return 80;
  if(kind==='station'||kind==='hall'||/Buy Potion|Item Creation Bench|Guild Hall|Alchemy table|Grizzik at the forge|Enchanting/.test(lab)) return 80;
  if(kind==='talk'||/Talk to /.test(lab)) return 70;
  if(kind==='kindling'||/star chart/.test(lab)) return 70;
  if(/Skin the /.test(lab)) return 10;
  if(t.gnode||/Pick |Mine |Quarry |Chop /.test(lab)) return 40;
  if(/sit|chair|stool|bench/i.test(lab)) return 40;
  return 50;
}
function pickInteract(list, x, z){
  let best=null, bp=-1, bd=1e9;
  (list||[]).forEach(t=>{
    const d=Math.hypot((t.x||0)-x, (t.z||0)-z);
    if(d>=(t.r==null?3:t.r)) return;
    const p=targetPrio(t);
    if(p>bp||(p===bp&&d<bd)){ bp=p; bd=d; best=t; }
  });
  return best;
}
function portalChoices(list){
  const h='<h3>Waystones</h3><p>Several stones stand here. Pick one.</p><div class="row">'+list.map((t,i)=>'<button data-stone="'+i+'">'+(t.label||'Waystone')+'</button>').join('')+'</div>';
  modal(h, card=>{ card.querySelectorAll('[data-stone]').forEach(b=>b.onclick=()=>{ const t=list[+b.dataset.stone]; closeModal(); if(t) t.act(); }); });
}
function interact(){ if(crOpen) return;
  if(mode==='dungeon'&&dun){
    const close=chests.filter(c=>!c.open&&Math.hypot(c.x-player.pos.x,c.z-player.pos.z)<2.6).sort((a,b)=>Math.hypot(a.x-player.pos.x,a.z-player.pos.z)-Math.hypot(b.x-player.pos.x,b.z-player.pos.z))[0];
    if(close){ openChest(close); return; }
    const far=chests.find(c=>!c.open&&Math.hypot(c.x-player.pos.x,c.z-player.pos.z)<4.2);
    if(far&&mobs.some(m=>m.alive&&m.ag&&Math.hypot(m.x-player.pos.x,m.z-player.pos.z)<8)){ log('The chest is there, but the hunters are on you. Step onto it, or let them give up.'); return; }
  }
  if(curTarget){
    if(curTarget.kind==='portal'){ const near=(mode==='world'?worldTargets():[]).filter(t=>t.kind==='portal'&&Math.hypot(t.x-player.pos.x,t.z-player.pos.z)<6); if(near.length>1){ portalChoices(near); return; } }
    curTarget.act(); return; }
  if(mode==='world'){ // gather by hand near a node
    const n=nodes.find(n=>n.ready&&Math.hypot(n.x-player.pos.x,n.z-player.pos.z)<2.6); if(n){ gatherNode(n); return; }
    const w=weeds.find(w=>Math.hypot(w.x-player.pos.x,w.z-player.pos.z)<1.8); if(w){ scene.remove(w.g); weeds.splice(weeds.indexOf(w),1); const g=S.buffs.tokenbloom>0?2:1; S.life+=g; log('+'+g+' Life'); return; } } }

/* ---------- player movement ---------- */
const tmpV=new T.Vector3();
function collide(p, r){
  if(mode!=='world') return;
  const extra=atGuild()?colliders:{circles:[],segs:[],boxes:[]};
  const F=SW.F&&SW.F.colliders?SW.F.colliders:{circles:[],segs:[],boxes:[]};
  const world={circles:(extra.circles||[]).concat(F.circles||[]), segs:(extra.segs||[]).concat(F.segs||[]), boxes:(extra.boxes||[]).concat(F.boxes||[]).concat((S.mode==='seedfall'&&window.SEEDFALL)?SEEDFALL.boxes():[])};
  if(window.COLLIDE) COLLIDE.resolve(p, r, world);
  p.x=Math.max(-2400,Math.min(2400,p.x)); p.z=Math.max(-2400,Math.min(2400,p.z));
}
function dungeonMove(p, nx, nz, r){ const D=dun; if(D.walk(nx+Math.sign(nx-p.x)*r, p.z)&&D.walk(nx,p.z)) p.x=nx; if(D.walk(p.x, nz+Math.sign(nz-p.z)*r)&&D.walk(p.x,nz)) p.z=nz; }
const groundY=(x,z)=>{ let h=W.height(x,z); if(SW.F.seaY!=null) h=Math.max(h,SW.F.seaY); const w=TF.waterAt(x,z); if(w!=null&&w-0.7>h) h=w-0.7; return h; }; // wade, don't sink, in Mori's lakes
function searsTroll(){ const w=S.inv.find(i=>i.equipped&&(i.kind==='weapon'||i.kind==='thrown')); const name=((w&&w.name)||'')+' '+((w&&w.spells)||[]).join(' '); return /flam|fire|acid/i.test(name); }
function bridgeCrit(key){ return window.GATHERING&&GATHERING.crit&&GATHERING.crit.some(c=>c.alive&&c.key===key); }
function makeBridgeTroll(b){ const mon=SRD.makeMonster('troll'); if(SRD.scaleMonster) SRD.scaleMonster(mon, Math.max(1, stageOf(curRegion()))); return mon; }
function sweepBridgeCritters(bridges){ if(!window.GATHERING||!GATHERING.crit) return; const ids={}; bridges.forEach(b=>{ if(!b) return; ids['lurk_'+b.id]=1; ids['live_'+b.id]=1; });
  const crit=GATHERING.crit; for(let i=crit.length-1;i>=0;i--){ const c=crit[i]; if(!c.lurk&&!c.planted) continue; if(ids[c.key]) continue; if(c.lurk&&c.g&&c.g.parent) c.g.parent.remove(c.g); crit.splice(i,1); } }
function spawnLurker(b){ const key='lurk_'+b.id; if(bridgeCrit(key)||!window.SRD) return;
  const mon=makeBridgeTroll(b); const g=W.creatureMesh(mon); const deckY=(b.y||0)+0.06; g.position.set(b.x, deckY-3.1, b.z); g.name='bridge-troll'; scene.add(g);
  GATHERING.crit.push({key, kind:'troll', m:mon, g, x:b.x, z:b.z, hx:b.x, hz:b.z, deckY, bridgeR:b.r||6, alive:true, ag:false, lurk:true, climbed:false, cd:0.6, hit:0, wt:0, tx:b.x, tz:b.z, regen:mon.regen||5, regenT:0, critter:true, room:-1});
}
function bindLiving(b){ const key='live_'+b.id; if(bridgeCrit(key)||!window.SRD||!SW.siteRoot) return; let mesh=null;
  SW.siteRoot.traverse(o=>{ if(!mesh&&o.userData&&o.userData.bridgeId===b.id) mesh=o; }); if(!mesh) return;
  const mon=makeBridgeTroll(b);
  GATHERING.crit.push({key, kind:'troll', m:mon, g:mesh, x:b.x, z:b.z, hx:b.x, hz:b.z, alive:true, ag:false, planted:true, bridgeR:Math.max(4, Math.min(b.r||6, 8)), cd:0.8, hit:0, regen:mon.regen||5, regenT:0, critter:true, room:-1});
}
function pulseLiving(){ if(!SW.siteRoot) return; const t=clockT||0; SW.siteRoot.traverse(o=>{ if(!o.userData||!o.userData.living||!o.position) return; if(o.userData.baseY==null) o.userData.baseY=o.position.y; const amp=o.userData.wake?0.22:0.04; o.position.y=o.userData.baseY+Math.sin(t*(o.userData.wake?5:2))*amp; if(o.userData.wake) o.rotation.z=Math.sin(t*4)*0.05; }); }
function noteBridge(dt){ if(!window.TROLLS||!SW.F||!SW.F.bridges) return; if(!S.roads) S.roads={bridge:null};
  const bridges=SW.F.bridges; sweepBridgeCritters(bridges);
  bridges.forEach(b=>{ if(!b||!b.mesh) return; const d=Math.hypot(player.pos.x-b.x, player.pos.z-b.z); if(d>48) return;
    if(b.living){ if(d<(b.r||7)+5&&S.roads.told!==b.id){ S.roads.told=b.id; log(TROLLS.telegraph('living')); } bindLiving(b); }
    else if(b.troll){ if(d<12&&S.roads.told!=='l'+b.id){ S.roads.told='l'+b.id; log(TROLLS.telegraph('lurk')); } spawnLurker(b); }
  });
  pulseLiving();
  if(window.GATHERING&&GATHERING.crit) GATHERING.crit.forEach(c=>{ if(!c.alive||!(c.regen>0)) return; c.regenT=(c.regenT||0)+(dt||0); if(c.regenT<3) return; c.regenT=0; if(c.burned){ c.burned=false; return; } const before=c.m.hp; c.m.hp=Math.min(c.m.max||c.m.hp, c.m.hp+c.regen); if(c.m.hp>before) log(c.m.name+' knits (+'+c.regen+'). Fire or acid stops it.'); });
}
function updatePlayer(dt){
  let ix=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+joy.x, iz=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joy.y;
  const len=Math.hypot(ix,iz); if(len>1){ ix/=len; iz/=len; }
  const fx=-Math.sin(camYaw), fz=-Math.cos(camYaw), rx=Math.cos(camYaw), rz=-Math.sin(camYaw);
  const dx=fx*iz+rx*ix, dz=fz*iz+rz*ix; const sp=5.2*(1+stats().speed)*(keys.ShiftLeft?1.4:1);
  const moving=Math.hypot(dx,dz)>0.05;
  if(moving){ player.sit=null; const nx=player.pos.x+dx*sp*dt, nz=player.pos.z+dz*sp*dt; if(mode==='world'){ player.pos.x=nx; player.pos.z=nz; collide(player.pos,0.45); } else dungeonMove(player.pos,nx,nz,0.4); player.face=Math.atan2(dx,dz); }
  else if(player.sit){ player.pos.x=player.sit.x; player.pos.z=player.sit.z; }
  if(moving&&window.MILL&&mode==='world'){
    const mill=window.TRADES?TRADES.site('mill',{x:0,z:0,wind:'east',stream:{x:14,z:6}}):{x:14,z:6};
    if(Math.hypot(player.pos.x-mill.x, player.pos.z-mill.z)<6){ if(!S.mill) S.mill={endurance:0}; MILL.walk(S.mill, 1); }
  }
  player.pos.y=mode==='world'?groundY(player.pos.x,player.pos.z):0;
  // tavern floor/stage
  if(mode==='world'&&tav.userData.inside(player.pos.x,player.pos.z)) player.pos.y=Math.max(player.pos.y, tav.userData.floorY||0.15);
  if(mode==='world'&&S.mode==='seedfall'&&window.SEEDFALL){ const fy=SEEDFALL.floorAt(player.pos.x, player.pos.z); if(fy!=null) player.pos.y=fy; }
  player.model.position.copy(player.pos); if(player.sit) player.model.position.y-=0.42; player.model.rotation.y=lerpAngle(player.model.rotation.y,player.face,Math.min(1,dt*12));
  syncAura();
  HERO.animate(player.model, clockT, moving?Math.min(1.4,len*(1+stats().speed)):0);
  if(player.atkT>0){ player.atkT-=dt; const k=player.atkT/0.35; player.model.userData.hero.limbs.armR.rotation.x=-2.2*Math.sin(k*Math.PI); }
  // companions walk their own slots and swing on their own timers
  const crewPack=comps.map(c=>({name:c.name, role:c.role, x:c.pos.x, z:c.pos.z, hp:c.hp, max:c.max, cd:c.cd||0, healCd:c.healCd||0, buffCd:c.buffCd||0, spellCd:c.spellCd||0, bless:c.bless||0, target:c.target||null, stuck:c.stuck||0}));
  const you={id:'you', x:player.pos.x, z:player.pos.z, hp:S.hp, max:stats().maxHp};
  let crewEvents=[];
  if(window.CREW){
    const pool=mode==='dungeon'?mobs:(window.GATHERING?GATHERING.crit:[]);
    const foes=[];
    (pool||[]).forEach(m=>{
      if(!m.alive||!m.m||m.m.hp<=0) return;
      if(!m._cid) m._cid=m.key||('mob'+(m.idx!=null?m.idx:m.kind)+':'+Math.round(m.x)+':'+Math.round(m.z));
      foes.push({id:m._cid, x:m.x, z:m.z, hp:m.m.hp, max:m.m.max||m.m.hp, threat:m.threat||0, ref:m});
    });
    const blockers=[];
    if(mode==='world'&&SW.F&&SW.F.colliders){
      (SW.F.colliders.circles||[]).forEach(b=>{ if(Math.hypot(b.x-player.pos.x,b.z-player.pos.z)<22) blockers.push({x:b.x,z:b.z,r:b.r||1}); });
      (SW.F.colliders.boxes||[]).forEach(b=>{ if(Math.hypot(b.x-player.pos.x,b.z-player.pos.z)<22) blockers.push({x:b.x,z:b.z,hw:b.hw!=null?b.hw:b.w/2,hd:b.hd!=null?b.hd:b.d/2}); });
    }
    const sim=CREW.tick(crewPack, {dt, stance:S.crewStance||'aggressive', player:you, foes, allies:[you].concat(crewPack), blockers, walk:mode==='dungeon'&&dun&&dun.walk?dun.walk:null});
    crewEvents=sim.events||[];
    if(you.hp!==S.hp) S.hp=Math.max(0, Math.min(stats().maxHp, you.hp));
    foes.forEach(f=>{
      if(!f.ref||!f.ref.alive) return;
      if(f.hp<f.ref.m.hp){ f.ref.m.hp=f.hp; f.ref.threat=f.threat||0; f.ref.hit=0.25; if(f.ref.m.hp<=0) killMob(f.ref, mode==='dungeon'); }
    });
  }
  crewPack.forEach((p,i)=>{
    const c=comps[i];
    const dx=p.x-c.pos.x, dz=p.z-c.pos.z, d=Math.hypot(dx,dz);
    c.pos.x=p.x; c.pos.z=p.z; c.hp=p.hp; c.max=p.max; c.cd=p.cd; c.healCd=p.healCd; c.buffCd=p.buffCd; c.spellCd=p.spellCd; c.bless=p.bless; c.target=p.target; c.stuck=p.stuck||0;
    if(mode==='world'){ const lag=Math.hypot(c.pos.x-player.pos.x, c.pos.z-player.pos.z); if(lag>5){ const slot=CREW.followSlot({x:player.pos.x,z:player.pos.z}, i); const step=window.CREW&&CREW.closeGap?CREW.closeGap(c.pos, slot, (x,z)=>true, 3.2):slot; c.pos.x=step.x; c.pos.z=step.z; p.x=step.x; p.z=step.z; } }
    else if(mode==='dungeon'&&dun&&dun.walk){ dungeonMove(c.pos, c.pos.x, c.pos.z, 0.35); p.x=c.pos.x; p.z=c.pos.z; const lag=Math.hypot(c.pos.x-player.pos.x, c.pos.z-player.pos.z); if(lag>5&&window.CREW&&CREW.closeGap){ const slot=CREW.followSlot({x:player.pos.x,z:player.pos.z}, i); const step=CREW.closeGap(c.pos, slot, dun.walk, 3.2); c.pos.x=step.x; c.pos.z=step.z; p.x=step.x; p.z=step.z; } }
    c.pos.y=mode==='world'?groundY(c.pos.x,c.pos.z):0;
    c.model.position.copy(c.pos);
    if(d>0.02) c.model.rotation.y=lerpAngle(c.model.rotation.y, Math.atan2(dx,dz), Math.min(1,dt*10));
    HERO.animate(c.model, clockT+i, d>0.02?1:0);
    if(c.atkT>0){ c.atkT-=dt; const arm=c.model.userData.hero&&c.model.userData.hero.limbs&&c.model.userData.hero.limbs.armR; if(arm) arm.rotation.x=-2.2*Math.sin(c.atkT/0.35*Math.PI); }
  });
  crewEvents.forEach(ev=>{
    if(ev.type==='hit'){ const who=comps.find(c=>c.name===ev.mate); if(who) who.atkT=0.35; crewMark(ev); }
    else if(ev.type==='heal'){ crewMark(ev); if(ev.who!=='you'){ const a=comps.find(c=>c.name===ev.who); if(a) a.hp=Math.max(a.hp, (crewPack.find(p=>p.name===ev.who)||a).hp); } }
    else if(ev.type==='bless'){ const lyra=comps.find(c=>c.name===ev.mate); const near=lyra&&Math.hypot(player.pos.x-lyra.pos.x, player.pos.z-lyra.pos.z)<=(CREW.BLESS_RANGE||12); if(near){ S.buffs.bless=Math.max(S.buffs.bless||0, 6); crewMark(ev); } }
  });
}

const crewFx=[];
function crewMark(ev){
  const sc=mode==='dungeon'&&dun?dun.scene:scene;
  if(!sc||!window.THREE) return;
  if(ev.kind==='shot'||ev.kind==='missile'){
    const bolt=new T.Mesh(new T.SphereGeometry(ev.kind==='missile'?0.14:0.08, 6, 6), new T.MeshBasicMaterial({color:ev.kind==='missile'?'#9ecbff':'#f0e2b0'}));
    bolt.position.set(ev.from.x, 1.2, ev.from.z); sc.add(bolt);
    crewFx.push({kind:'bolt', m:bolt, sc, from:ev.from, to:ev.to, t:0, life:0.32});
  }
  if(ev.type==='hit'||ev.type==='heal'||ev.type==='bless'){
    const c=document.createElement('canvas'); c.width=160; c.height=64; const g=c.getContext('2d');
    g.font='bold 40px sans-serif'; g.fillStyle=ev.type==='heal'?'#8dff9a':ev.type==='bless'?'#ffe08a':'#ffd0a0';
    g.fillText(ev.type==='heal'?'+'+ev.n:ev.type==='bless'?'Bless':String(ev.dmg), 8, 46);
    const tex=new T.CanvasTexture(c); const s=new T.Sprite(new T.SpriteMaterial({map:tex, transparent:true, depthWrite:false}));
    const at=ev.at||ev.to||{x:player.pos.x,z:player.pos.z};
    s.position.set(at.x, 1.9, at.z); s.scale.set(1.2, 0.5, 1); sc.add(s);
    crewFx.push({kind:'num', m:s, sc, t:0, life:0.7});
  }
}
function crewFxTick(dt){
  for(let i=crewFx.length-1;i>=0;i--){
    const f=crewFx[i]; f.t+=dt;
    if(f.kind==='bolt'){ const k=Math.min(1, f.t/f.life); f.m.position.set(f.from.x+(f.to.x-f.from.x)*k, 1.2, f.from.z+(f.to.z-f.from.z)*k); }
    else f.m.position.y+=dt*0.7;
    if(f.t>=f.life){ f.sc.remove(f.m); if(f.m.geometry) f.m.geometry.dispose(); if(f.m.material){ if(f.m.material.map) f.m.material.map.dispose(); f.m.material.dispose(); } crewFx.splice(i,1); }
  }
}
function paintStance(){
  const box=$('crewStance'); if(!box) return;
  const cur=S.crewStance||'aggressive';
  box.querySelectorAll('[data-stance]').forEach(b=>b.classList.toggle('on', b.dataset.stance===cur));
}
function setStance(name){
  if(!window.CREW||CREW.STANCES.indexOf(name)<0) return;
  S.crewStance=name; paintStance(); save();
}
let dun=null, mobs=[], chests=[], dunLvl=1;
let dunRet=null, dunName='The Undercroft';
function enterDungeon(o){ o=o&&o.ret?o:null;
  if(crOpen) return; dunRet=o?o.ret:null; dunName=o?o.name:'The Undercroft'; closeModal(); document.querySelectorAll('.panel').forEach(x=>x.classList.remove('open'));
  GATHERING.clearDungeon(); mode='dungeon'; LORE.unlockFlag('enter_dungeon'); mobs=[]; chests=[]; dunLvl=1+S.clears+(o?o.lvl:0);
  let DS0=S.dun[dunName]; const layoutSeed=(DS0&&DS0.layoutSeed)||((S.seed||'mori')+'|'+(dunName||'undercroft'));
  if(!S.dunLibrary) S.dunLibrary={};
  const known=S.dunLibrary[layoutSeed];
  const returning=!!known&&!DS0;
  const salt=returning&&known.salt?known.salt:layoutSeed;
  const biomeNow=(SW.F&&SW.F.info&&SW.F.info.biome)||'grass';
  const themeId=(DS0&&DS0.theme)||(known&&known.theme)||(window.DUNGEONS?(DUNGEONS.pickBiome?DUNGEONS.pickBiome(layoutSeed, biomeNow):DUNGEONS.pick(layoutSeed)):'crypt');
  const party=charLevel();
  const run=window.DUNGEONS&&DUNGEONS.rollRun?DUNGEONS.rollRun(party, returning?salt:(layoutSeed+'|first')):{rooms:8, el:party, size:'large'};
  const legacy=!!(DS0&&DS0.rooms==null&&!DS0.roster);
  const roomN=legacy?8:(DS0&&DS0.rooms?DS0.rooms:(known&&known.rooms?known.rooms:run.rooms));
  const spec=window.DUNGEONS?DUNGEONS.plan(layoutSeed, themeId, {rooms:roomN}):null;
  if(spec&&window.DUNGEONS){
    const kept=DUNGEONS.resumeEncounters(DS0, layoutSeed, spec.theme);
    if(kept) spec.encounters=kept.encounters;
    else if(returning) spec.encounters=DUNGEONS.roster(spec.theme, spec.rooms.length, salt);
  }
  dun=W.buildDungeon(spec); if(spec){ dun.theme=spec.theme; } dun.layoutSeed=layoutSeed;
  const plan=(dun.encounters&&dun.encounters.length)?dun.encounters:[[0,['direrat','direrat']],[1,['skeleton','skeleton','direrat']],[2,['zombie','skeleton','zombie']],[3,['grayooze']]];
  const tmplFor=k=>{ if(k==='grayooze'||k===(spec&&spec.theme&&spec.theme.boss)) return Math.random()<0.6?['halffiend','undead','fiendish'][SRD.rnd(3)-1]:'none'; if(Math.random()>0.35) return 'none';
    const opts=k==='direrat'?['fiendish','celestial','halffiend','zombie']:['fiendish','undead','halffiend','celestial']; return opts[SRD.rnd(opts.length)-1]; };
  // v3.2: progress is kept on retreat — slain foes stay slain, opened chests stay open, until the dungeon is cleared through the portal
  let DS=S.dun[dunName]; const resume=!!DS;
  if(!DS) DS=S.dun[dunName]={tm:[], dead:[], open:[], rested:false, lvl:dunLvl, theme:themeId, layoutSeed:layoutSeed, rooms:spec?spec.rooms.length:8, el:run.el}; else { dunLvl=Math.max(dunLvl,DS.lvl||dunLvl); if(legacy) DS.rooms=8; }
  if(window.DUNGEONS) DUNGEONS.stampRoster(DS, spec?spec.encounters:plan);
  const lastRoom=dun.rooms.length-1;
  let mi=0; plan.forEach(([ri,list])=>{ const r=dun.rooms[ri]; if(!r) return; list.forEach((k,i)=>{ const idx=mi++; if(!SRD.MONSTERS[k]) return; if(DS.tm[idx]==null) DS.tm[idx]=tmplFor(k); const made=SRD.makeMonster(k,DS.tm[idx]); if(ri===lastRoom) made.boss=true; let m=SRD.scaleToParty?SRD.scaleToParty(made, run.el, party):made; if(window.GEAR&&GEAR.deepen) m=GEAR.deepen(m, Math.max(1, Math.floor((party||3)/5))); const g=W.creatureMesh(m);
    const a=dun.tw(r.x0+1+SRD.rnd(Math.max(1,r.x1-r.x0-2)), r.y0+1+SRD.rnd(Math.max(1,r.y1-r.y0-2))); if(ri===lastRoom){ a[0]=dun.center(r)[0]; a[1]=dun.center(r)[1]; }
    const dead=DS.dead.includes(idx); g.position.set(a[0],0,a[1]); g.visible=!dead; dun.scene.add(g); mobs.push({m, g, x:a[0], z:a[1], cd:1+Math.random(), alive:!dead, room:ri, hit:0, idx, ag:false}); }); });
  { const trash=mobs.filter(m=>!m.m.boss); const top=trash.reduce((n,m)=>Math.max(n, m.m.max||m.m.hp||1), 1); mobs.filter(m=>m.m.boss).forEach(b=>{ if(SRD.boostBoss) SRD.boostBoss(b.m, top); }); }
  const chestPlan=(dun.chestPlan&&dun.chestPlan.length)?dun.chestPlan:[{room:1,big:false},{room:2,big:false},{room:lastRoom,big:true}];
  chestPlan.forEach((c,ci)=>{ const ri=c.room, big=!!c.big; const r=dun.rooms[ri]; if(!r) return; const a=dun.tw(r.x1-1, r.y0+1); const g=W.chestMesh(big); g.position.set(a[0],0,a[1]); dun.scene.add(g); const open=DS.open.includes(ci); if(open&&g.userData.lid) g.userData.lid.rotation.x=-1.9; chests.push({g,x:a[0],z:a[1],big,open,room:ri,ci}); });
  dun.camps=[]; const campTiles=(spec&&spec.camps&&spec.camps.length)?spec.camps:[[8,22]];
  campTiles.forEach(t=>{ const a=dun.tw(t[0],t[1]); const cx=a[0], cz=a[1]; const fire=new T.Group();
    for(let i=0;i<5;i++){ const l=new T.Mesh(new T.CylinderGeometry(0.07,0.07,0.9,5), new T.MeshStandardMaterial({color:'#5a3a22'})); l.rotation.z=Math.PI/2; l.rotation.y=i*Math.PI/5*2; l.position.y=0.08; fire.add(l); }
    const fl=new T.Mesh(new T.ConeGeometry(0.3,0.8,7), new T.MeshStandardMaterial({color:'#ff9a3c', emissive:'#ff7a1a', emissiveIntensity:2})); fl.position.y=0.45; fire.add(fl);
    if(window.MT&&MT.on){ const a=MT.sprite('flame_fire',0.95,1.3), b=MT.sprite('flame_fire',0.6,0.85); if(a&&b){ fl.material.visible=false; a.position.y=-0.4; b.position.set(0.18,-0.4,0.1); fl.add(a,b); } } // Mori Templates: filmed flames
    const pl=new T.PointLight('#ffae5a',6,9); pl.position.y=1.0; fire.add(pl); fire.position.set(cx,0,cz); dun.scene.add(fire); const camp={x:cx,z:cz,g:fire,flame:fl,light:pl}; dun.camps.push(camp); if(!dun.camp) dun.camp=camp; });
  if(resume){ const down=mobs.filter(m=>!m.alive).length; const opened=DS.open.length; setTimeout(()=>log('You return to '+dunName+'. '+down+' foes are already down and '+opened+(opened===1?' chest is already open':' chests are already open')+' — your progress was kept.'+(DS.rested?'':' The campfires along the way are still unused.')),60); }
  scene.remove(player.model); dun.scene.add(player.model); comps.forEach((c,i)=>{ scene.remove(c.model); dun.scene.add(c.model); c.pos.set(dun.start[0]-1+i,0,dun.start[1]+1); });
  player.pos.set(dun.start[0],0,dun.start[1]); player.face=Math.PI; camYaw=0; trail.length=0;
  if(!renderer.shadowMap.enabled) dun.lights.forEach(l=>l.castShadow=false);
  log((dun.theme?dun.theme.name+' · ':'')+dunName+' — '+dun.rooms.map(r=>r.name).join(' → ')+'. Templates: '+([...new Set(mobs.map(x=>x.m.tmpl).filter(t=>t!=='none'))].map(t=>SRD.TEMPLATES[t].name).join(', ')||'none this time'));
}
function leaveDungeon(msg){ if(mode!=='dungeon') return; dunSaveState(); if(S.dun[dunName]) S.dun[dunName].rested=false; GATHERING.clearDungeon(); mode='world'; dismissRoll();
  const card=$('modalCard'); if(card&&/Loot chest|Boss chest/.test(card.textContent||'')) closeModal();
  dun.scene.remove(player.model); scene.add(player.model); comps.forEach((c,i)=>{ dun.scene.remove(c.model); scene.add(c.model); });
  const st=dunRet||{x:W.STATIONS.dungeon.x,z:W.STATIONS.dungeon.z+4}; player.pos.set(st.x,0,st.z); comps.forEach((c,i)=>c.pos.set(st.x-1+i,0,st.z+1.5)); camYaw=Math.PI; trail.length=0; dunRet=null;
  dun.scene.traverse(o=>{ if(o.geometry&&o.geometry.dispose) o.geometry.dispose(); }); dun=null; mobs=[]; chests=[]; heldLogs.splice(0).forEach(m=>log(m)); if(msg) log(msg); save(); }
function zeroReturn(){ const keep=S.inv.some(i=>i.equipped&&i.fx&&i.fx.zeroKeep); const lost=keep?0:Math.floor(S.gold*0.1); S.gold-=lost; S.hp=stats().maxHp;
  if(mode==='dungeon'){ leaveDungeon(); } if(!atGuild()) travelTo(guildId,true); const h=W.STATIONS.hall; player.pos.set(h.x,0,h.z+7); comps.forEach((c,i)=>c.pos.set(h.x-1+i,0,h.z+8.5));
  modal('<h3>⭕ Zero-Return</h3><div class="quote">Your HP hit zero. The Guild calls you home to re-center.</div><div>'+(keep?'Your Zero-Return Band glows — you keep all your gold.':'You dropped '+lost+' gold on the way back.')+'</div>'); save(); }
function dungeonTargets(){ if(!dun) return []; const campsNow=(dun.camps&&dun.camps.length?dun.camps:(dun.camp?[dun.camp]:[]));
  const t=GATHERING.targets().map(x=>Object.assign({prio:10, kind:x.gnode?'node':'carcass'}, x)).filter(x=>x.kind!=='carcass'||!campsNow.some(c=>Math.hypot(c.x-x.x,c.z-x.z)<3.2)); chests.forEach(c=>{ if(!c.open) t.push({x:c.x,z:c.z,r:2.2,prio:80,kind:'chest',label:(c.big?'💎 Boss chest':'📦 Loot chest')+' — roll d%',act:()=>openChest(c)}); });
  campsNow.forEach(c=>t.push({x:c.x,z:c.z,r:2.8,prio:95,kind:'campfire',label:(S.dun[dunName]||{}).rested?'🔥 Campfire (used this visit)':(hunted()?'🔥 Campfire (foes are still hunting)':'🔥 Rest at the campfire (full heal, once this visit)'),act:restAtCamp}));
  t.push({x:dun.exitAt[0],z:dun.exitAt[1],r:2.6,prio:100,kind:'exit',label:dunRet?'🪜 Climb back out':'🪜 Climb back to the Guild',act:()=>leaveDungeon('You climb out of '+(dunName||'the dungeon')+'.')});
  if(!mobs.some(m=>m.alive&&m.m.boss)) t.push({x:dun.portalAt[0],z:dun.portalAt[1],r:2.4,prio:100,kind:'portal',label:'🌀 Portal home (cleared!)',act:()=>{ S.clears++; if(!S.dunLibrary) S.dunLibrary={}; const key=dun.layoutSeed||((S.seed||'mori')+'|'+dunName); S.dunLibrary[key]={theme:dun.theme&&dun.theme.id, rooms:dun.rooms.length, salt:key+'|run|'+(S.clears)}; if(window.LETTERS) LETTERS.unseal(S); if(SW.F&&SW.F.overtier&&dunName===SW.F.overtier.name){ const qid=SW.F.overtier.quest; if(!S.quests) S.quests={}; S.quests[qid]={st:'done', n:1}; log('The Guild marks the over-tier rift closed.'); } delete S.dun[dunName]; S.hp=stats().maxHp; leaveDungeon(dunName+' cleared! Level up: you are now level '+charLevel()+' ('+S.hp+' HP). Dungeons feel deeper next time (treasure level '+treasureLevel()+').'); }});
  return t; }
function openChest(c){ if(c.big&&mobs.some(m=>m.alive&&m.m.boss)){ const boss=mobs.filter(m=>m.alive&&m.m.boss)[0]; log((boss?boss.m.name:'The guardian')+' guards the boss chest. Defeat it first!'); return; }
  if(!c.big&&mobs.some(m=>m.alive&&m.room===c.room)){ log('Clear the room before looting!'); return; }
  c.open=true; c.g.userData.lid.rotation.x=-1.9; dunSaveState(); const n=c.big?3:1; const res=[]; for(let i=0;i<n;i++) res.push(lootRoll(treasureLevel()+(c.big?1:0)));
  const got=res.map(t=>takeTreasure(t)); if(window.LETTERS){ const note=LETTERS.fromChest(S, (dun&&dun.layoutSeed||dunName)+'|chest|'+c.ci); if(note) got.push(note.name); } const bonus=walkUnlock(); showRoll(res[0].roll,'d% '+res[0].rolls.join(' → ')+' · '+res[0].name,'crit');
  modal('<h3>'+(c.big?'💎 Boss chest':'📦 Loot chest')+'</h3><div class="small">Random treasure, SRD-style d% tables (character level '+charLevel()+', treasure level '+treasureLevel()+(c.big?' · boss roll '+(treasureLevel()+1):'')+')</div>'+res.map(rollHtml).join('')+'<div class="small">Also found: '+bonus+'</div><div class="small">Added to bag: '+got.join(', ')+'</div>'); save(); }
let atkCd=0;
/* Mori Templates: a weapon carrying SRD spells throws a flame / bolt stream at the target (cosmetic only; the d20 roll is unchanged) */
function castSpellFx(target){ if(!(window.MT&&MT.on)) return; const w=S.inv.find(i=>i.equipped&&i.kind==='weapon'&&i.spells&&i.spells.length); if(!w) return;
  const sc=mode==='dungeon'&&dun?dun.scene:scene; const f=Math.sin(player.face), c=Math.cos(player.face); const from=new T.Vector3(player.pos.x+f*0.6,player.pos.y+1.3,player.pos.z+c*0.6);
  const to=target?new T.Vector3(target.x,(target.g?target.g.position.y:0)+0.9,target.z):new T.Vector3(player.pos.x+f*7,player.pos.y+1.1,player.pos.z+c*7); MT.cast(sc,from,to,MT.kindFor(w.spells)); }
function attack(){ if(crOpen||atkCd>0) return;
  if(window.SHEETS&&SHEETS.onAttack(sheetOpen()).close) closeSheets();
  atkCd=0.55; player.atkT=0.35;
  const st=stats(); let best=null, bd=1e9; (mode==='dungeon'?mobs:GATHERING.crit).forEach(m=>{ if(!m.alive) return; const d0=Math.hypot(m.x-player.pos.x,m.z-player.pos.z); const d=m.planted&&d0<(m.bridgeR||6)?0:d0-m.m.size*0.5; if(d<st.reach&&d<bd){ bd=d; best=m; } });
  if(!best){ castSpellFx(null); return; } player.face=Math.atan2(best.x-player.pos.x,best.z-player.pos.z); castSpellFx(best);
  const r=SRD.d20(), tot=r+st.atk; const hit=r===20||(r!==1&&tot>=best.m.ac);
  if(!hit){ showRoll(r,'d20 '+r+' + '+st.atk+' = '+tot+' vs AC '+best.m.ac+' — <b>miss</b>'+(r===1?' (natural 1)':''),'miss'); return; }
  const threatened=window.GEAR?GEAR.crits(r, st.threat):r===20;
  const confirm=threatened?SRD.d20():0;
  const crit=threatened&&(window.GEAR?GEAR.confirmCrit(r, st.threat, confirm, st.atk, best.m.ac):(confirm+st.atk)>=best.m.ac);
  let dmg=SRD.dice(st.die||'1d8')+st.dmg; if(crit) dmg*=2;
  best.m.hp-=dmg; best.hit=0.25; best.threat=(best.threat||0)+1;
  if(best.regen&&searsTroll()){ best.burned=true; log('The wound does not close.'); }
  if(window.STATIONS){ const w=S.inv.find(i=>i.equipped&&i.kind==='weapon'); if(w) STATIONS.wearItem(w,1); }
  showRoll(r,'d20 '+r+' + '+st.atk+' = '+tot+' vs AC '+best.m.ac+(crit?' · confirm '+confirm:'')+' — <b>'+(crit?'CRITICAL! ':'hit')+'</b> '+dmg+' dmg',crit?'crit':'');
  if(best.m.hp<=0) killMob(best, mode==='dungeon');
}
function killMob(best, inDun){ best.alive=false;
  if(best.planted){ const g=SRD.rnd(6)*best.m.xp; S.gold+=g; if(window.CODEX){ if(!S.codex) S.codex=CODEX.fresh(); CODEX.discover(S.codex, 'troll'); } if(!S.reag) S.reag={}; S.reag.troll_blood=(S.reag.troll_blood||0)+1; if(best.g&&best.g.userData) best.g.userData.wake=0; log('The bridge goes still. The span stays. +'+g+' gold.'); save(); return; }
  GATHERING.addCarcass(best, inDun); const g=SRD.rnd(6)*best.m.xp; S.gold+=g;
  if(window.CODEX){ if(!S.codex) S.codex=CODEX.fresh(); CODEX.discover(S.codex, best.m.kind||best.kind); }
  if(window.LEGEND&&best.m&&best.m.parts){ const tale=LEGEND.onKill(S, best.m, atGuild()?'guild':String(curRegion()), (S.village&&S.village.day)|0); if(tale.rumor) log(tale.rumor.text); }
  if(inDun){ dunSaveState(); S.larpy+=best.m.boss?3:0; if(best.room>=0&&!mobs.some(m=>m.alive&&m.room===best.room)){ QUESTS.event('room',best.room); noteRoomClear(dun&&dun.rooms[best.room]&&dun.rooms[best.room].name); } } const parts=GATHERING.partsFor(best.m).map(q=>GATHERING.R[q[0]].name).filter((v,i,a)=>a.indexOf(v)===i);
  log(best.m.name+' destroyed! +'+g+' gold'+(best.m.boss?' +3 LARPy — the boss chest unlocks and a portal opens.':'')+(GATHERING.skinLine?GATHERING.skinLine(parts, best.m):(' · 🔪 Skin the carcass (E): '+parts.join(', ')))); }
// shared SRD attack roll for any foe that reaches you (dungeon mobs and overworld critters)
function foeAttack(mb){ const st=stats(); if(S.buffs.halt>0&&mb.m.type==='undead'){ showRoll('✋',mb.m.name+' is held by Halt Undead','foe'); return; } const r=SRD.d20(), tot=r+mb.m.atk;
  if(r===20||(r!==1&&tot>=st.ac)){ let dm=Math.max(1,SRD.dice(mb.m.dmg)+mb.m.dmgBonus); if(S.buffs&&S.buffs.ease>0) dm=Math.max(1, dm-1); if(S.buffs&&S.buffs.calm>0&&mb.m.type==='undead') dm=Math.max(1, dm-1); S.hp-=dm; if(window.STATIONS){ const ar=S.inv.find(i=>i.equipped&&(i.kind==='armor'||i.kind==='shield')); if(ar) STATIONS.wearItem(ar,1); } const why=(mb.raid?(mb.cause||'Beast raid')+' — ':'')+mb.m.name+' hits you for '+dm+' ('+Math.max(0,Math.round(S.hp))+'/'+st.maxHp+' HP)'; log('⚔ '+why); showRoll(r,why+' · d20 '+r+'+'+mb.m.atk+' = '+tot+' vs AC '+st.ac,'foe'); hud(); if(S.buffs&&mb.m&&/wraith|shadow|mummy|wight/.test(mb.m.kind||'')) S.buffs.dread=Math.max(S.buffs.dread||0, 20); if(S.hp<=0){ S.hp=0; zeroReturn(); } }
  else showRoll(r,mb.m.name+': d20 '+r+'+'+mb.m.atk+' = '+tot+' vs AC '+st.ac+' — misses','foe'); }
function noteRoomClear(name){ S.roomClears=(S.roomClears||0)+1; log('🕳 Room cleared'+(name?': '+name:'')+' ('+S.roomClears+' so far). Full dungeon clears stay '+(S.clears||0)+' — those are the boss portal, and they are what raise your level.'); }
function dunRoomAt(x,z){ if(!dun||!dun.grid) return -1; const Wt=dun.grid[0].length, Ht=dun.grid.length; const tx=Math.floor(x/2+Wt/2), ty=Math.floor(z/2+Ht/2); return dun.rooms.findIndex(r=>tx>=r.x0&&tx<=r.x1&&ty>=r.y0&&ty<=r.y1); }
function dunRoomName(){ const i=dunRoomAt(player.pos.x,player.pos.z); return i>=0?dun.rooms[i].name:(dun&&dun.camp&&Math.hypot(player.pos.x-dun.camp.x,player.pos.z-dun.camp.z)<5?'campfire alcove':''); }
function dunSaveState(){ const DS=S.dun[dunName]; if(!DS) return; DS.dead=mobs.filter(m=>!m.alive).map(m=>m.idx); DS.open=chests.filter(c=>c.open).map(c=>c.ci); DS.lvl=dunLvl; }
function hunted(){ return mobs.some(m=>m.alive&&m.ag&&Math.hypot(m.x-player.pos.x,m.z-player.pos.z)<10); }
function restAtCamp(){ const DS=S.dun[dunName]; if(DS&&DS.rested){ log('You already rested on this visit. Leave and come back if you need the fire again.'); return false; }
  if(hunted()){ log('You can\'t rest yet. A foe is still hunting you. Walk off and they will give up.'); return false; }
  const mx=stats().maxHp, got=mx-S.hp; S.hp=mx; if(DS) DS.rested=true; (dun.camps||(dun.camp?[dun.camp]:[])).forEach(c=>{ c.light.intensity=1.5; c.flame.scale.setScalar(0.4); });
  log('🔥 You rest at the campfire: +'+got+' HP (full). Once this visit — leaving the dungeon relights it.'); save(); return true; }
function updateDungeon(dt){
  const st=stats(); const proom=dunRoomAt(player.pos.x,player.pos.z);
  mobs.forEach(mb=>{ if(!mb.alive||mode!=='dungeon') return; const dx=player.pos.x-mb.x, dz=player.pos.z-mb.z, d=Math.hypot(dx,dz); const reach=mb.m.size*0.5+0.9;
    // v3.2 aggro: a mob wakes when you enter its room or come within 4.5 m, then hunts you until you leave it 18 m behind
    if(!mb.ag&&d<6) mb.ag=true; else if(mb.ag&&d>10) mb.ag=false;
    const g=mb.g; if(mb.hit>0){ mb.hit-=dt; g.scale.setScalar(1+mb.hit); } else g.scale.setScalar(1);
    if(mb.ag&&d>reach){ const nx=mb.x+dx/d*mb.m.speed*dt, nz=mb.z+dz/d*mb.m.speed*dt; const p={x:mb.x,z:mb.z}; dungeonMove(p,nx,nz,mb.m.size*0.3); mb.x=p.x; mb.z=p.z; g.rotation.y=Math.atan2(dx,dz); }
    g.position.set(mb.x, mb.m.shape==='slime'?0:0, mb.z); const t=clockT*6;
    if(g.userData.body&&mb.m.shape==='slime') g.userData.body.scale.set(1+Math.sin(t*0.5)*0.06,1-Math.sin(t*0.5)*0.06,1+Math.sin(t*0.5)*0.06);
    if(g.userData.arms) g.userData.arms.forEach((a,i)=>a.rotation.x=Math.sin(t+i*Math.PI)*0.6);
    if(g.userData.aura) g.userData.aura.rotation.y+=dt;
    mb.cd-=dt; if(mb.ag&&d<=reach+0.2&&mb.cd<=0){ mb.cd=1.7; foeAttack(mb); } });
  if(dun&&dun.camp&&!(S.dun[dunName]||{}).rested){ dun.camp.flame.scale.y=1+Math.sin(clockT*11)*0.15; dun.camp.light.intensity=5+Math.sin(clockT*7)*1.2; }
  if(dun){ dun.torch.position.set(player.pos.x,2.6,player.pos.z); dun.portal.rotation.z+=dt; const open=!mobs.some(m=>m.alive&&m.m.boss); dun.pDisc.material.opacity=open?0.55+Math.sin(clockT*3)*0.15:0.08; }
}

/* ---------- HeroLock creator ---------- */
let crOpen=false, crScene=null, crCam=null, crModel=null, crYaw=0, crPitch=0.05, crDist=2.6, crFocus='body', crEdit=null;
const VIEWS=[['Front',0,0.02],['L45',-Math.PI/4,0.02],['R45',Math.PI/4,0.02],['Up',0,-0.55],['Down',0,0.62]];
function setupCreator(){ crScene=new T.Scene(); crScene.background=new T.Color('#120d1c');
  crScene.add(new T.HemisphereLight('#e8e0ff','#302040',1.2)); const k=new T.DirectionalLight('#ffffff',1.8); k.position.set(2,3,3); crScene.add(k);
  const r=new T.DirectionalLight('#ff8af0',1.0); r.position.set(-3,2,-2); crScene.add(r);
  const disc=new T.Mesh(new T.CylinderGeometry(1.1,1.2,0.08,32),HERO.M('#2a1e36')); disc.position.y=-0.04; crScene.add(disc);
  const ring=new T.Mesh(new T.TorusGeometry(1.15,0.02,6,40),HERO.M('#ff8af0',{e:'#ff8af0',ei:1.2})); ring.rotation.x=Math.PI/2; crScene.add(ring);
  crCam=new T.PerspectiveCamera(35,innerWidth/innerHeight,0.05,50); }
function openCreator(){ if(mode==='dungeon'){ log('Finish the dungeon first.'); return; } if(!crScene) setupCreator(); crOpen=true; crEdit=charById(CH.sel); $('creator').classList.add('open'); document.body.classList.add('cr');
  document.querySelectorAll('.panel').forEach(x=>x.classList.remove('open')); crFocus='head'; crYaw=0.35; crPitch=0.05; crDist=2.1; crRebuild(); crUI(); }
function disposeHero(g){ if(!g) return; g.traverse(o=>{ if(o.geometry&&o.geometry.dispose) o.geometry.dispose(); const mats=o.material?(Array.isArray(o.material)?o.material:[o.material]):[]; mats.forEach(m=>{ if(m&&m.dispose) m.dispose(); }); }); }
function closeCreator(){ crOpen=false; $('creator').classList.remove('open'); document.body.classList.remove('cr'); if(crModel&&crScene){ crScene.remove(crModel); disposeHero(crModel); crModel=null; } }
function crRebuild(){ if(crModel){ crScene.remove(crModel); disposeHero(crModel); } crModel=HERO.build(crEdit); crScene.add(crModel); }
function selectChar(id){ crEdit=charById(id); crRebuild(); crUI(); }
const SRD_CLASSES=['Barbarian','Bard','Cleric','Druid','Fighter','Monk','Paladin','Ranger','Rogue','Sorcerer','Wizard'];
function clsLabel(c){ return HERO.RACES[c.race].label+(c.cls?' '+c.cls:'')+(c.flavor?' ('+c.flavor+')':''); }
function crUI(){ const p=crEdit, L=!!p.locked;
  $('crName').textContent=(L?'🔒 ':'')+p.name; $('crSub').textContent=(p.title||clsLabel(p))+(L?' · locked preset':'')+(CH.sel===p.id?' · ▶ playing':'');
  let l='<div class="sec">Characters</div>'+allChars().map(c=>'<div class="q'+(c.id===p.id?' sel':'')+'" data-ch="'+c.id+'"><span>'+(c.locked?'🔒 ':'')+c.name+'</span><span class="small">'+(c.title?HERO.RACES[c.race].label:clsLabel(c).replace(/ \(.*\)$/,''))+'</span></div>').join('');
  l+='<div class="row"><button id="crNew">＋ New</button><button id="crDup">⧉ Duplicate to edit</button>'+(L?'':'<button id="crDel">🗑 Delete</button>')+'</div><div class="row"><button class="pri" id="crPlay">▶ Play as '+p.name+'</button><button id="crDone">Done</button></div>';
  $('crLeft').innerHTML=l;
  const dis=L?'disabled':'';
  let r=(L?'<div class="lock">🔒 Locked preset — identity is sealed. Press <b>Duplicate to edit</b> to make your own copy.</div>':'');
  r+='<div class="row"><label>Name <input id="crNm" value="'+p.name.replace(/"/g,'&quot;')+'" '+dis+' style="width:150px"></label></div>';
  r+='<div class="sec">Race (3.5 SRD + Robert\'s world)</div><div class="row">'+Object.keys(HERO.RACES).map(k=>'<button data-race="'+k+'" '+dis+' class="'+(p.race===k?'pri':'')+'">'+HERO.RACES[k].label+'</button>').join('')+'</div>';
  r+='<div class="sec">Class (3.5 SRD · flavor only)</div><div class="row"><label>Class <select id="crCls" '+dis+'><option value="">—</option>'+SRD_CLASSES.map(c=>'<option '+(p.cls===c?'selected':'')+'>'+c+'</option>').join('')+'</select></label><label>Flavor <input id="crFlav" value="'+String(p.flavor||'').replace(/"/g,'&quot;')+'" placeholder="e.g. crafting focus" '+dis+' style="width:120px"></label></div><div class="small">Classes are flair for now: your level is 3 + full dungeon clears (the boss portal), not rooms cleared ('+(S.roomClears||0)+' rooms, '+(S.clears||0)+' full clears). That level is your caster level at the Item bench.</div>';
  r+='<div class="sec">Persona card (NPCs read this)</div><div class="row"><label>Background <input id="crBg" value="'+String(p.background||'').replace(/"/g,'&quot;')+'" placeholder="e.g. guild orphan" '+dis+' style="width:140px"></label></div><div class="row"><label style="flex:1">Bio <input id="crBio" value="'+String(p.bio||'').replace(/"/g,'&quot;')+'" placeholder="one short line NPCs can quote" '+dis+' style="width:100%"></label></div>';
  r+='<div class="sec">Face & body</div>'+HERO.SLIDERS.map(([k,lab,mn,mx])=>'<div class="sl"><span>'+lab+'</span><input type="range" data-sl="'+k+'" min="'+mn+'" max="'+mx+'" step="0.01" value="'+(p[k]!==undefined?p[k]:0.5)+'" '+dis+'></div>').join('');
  r+='<div class="sec">Colors</div><div class="row"><label>Fur/skin <input type="color" data-col="skin" value="'+p.skin+'" '+dis+'></label><label>Hair <input type="color" data-col="hair" value="'+p.hair+'" '+dis+'></label><label>Eye glow <input type="color" data-col="eyeGlow" value="'+p.eyeGlow+'" '+dis+'></label></div>';
  r+='<div class="sl"><span>Glow strength</span><input type="range" data-sl="glow" min="0" max="1" step="0.01" value="'+(p.glow||0)+'" '+dis+'></div>';
  r+='<div class="row"><label><input type="checkbox" data-cb="scars" '+(p.scars?'checked':'')+' '+dis+'> Scars</label><label><input type="checkbox" data-cb="beard" '+(p.beard?'checked':'')+' '+dis+'> Beard</label><label><input type="checkbox" data-cb="robe" '+(p.robe?'checked':'')+' '+dis+'> Robe</label><label><input type="checkbox" data-cb="veil" '+(p.veil?'checked':'')+' '+dis+'> Veil</label></div>';
  r+='<div class="sl"><span>Scar heaviness</span><input type="range" data-sl="scarHeavy" min="0" max="1" step="0.01" value="'+(p.scarHeavy||0)+'" '+dis+'></div>';
  r+='<div class="sec">Template Painter</div><div class="row"><label>Hair <select data-sel="hairStyle" '+dis+'>'+['none','short','wolfcut','long'].map(h=>'<option '+(p.hairStyle===h?'selected':'')+' '+(h==='wolfcut'&&!S.templates.includes('Hair: Wolfcut')&&!L?'disabled':'')+'>'+h+'</option>').join('')+'</select></label>'+
    '<label><input type="checkbox" data-cb="corset" '+(p.corset?'checked':'')+' '+(L||!S.templates.includes('Leather: Corset')?'disabled':'')+'> Corset</label><label><input type="checkbox" data-cb="pauldron" '+(p.pauldron?'checked':'')+' '+(L||!S.templates.includes('Armor: Pauldron')?'disabled':'')+'> Pauldron</label>'+
    '<label><input type="checkbox" data-cbv="bootStyle|stomper|plain" '+(p.bootStyle==='stomper'?'checked':'')+' '+(L||!S.templates.includes('Boots: Stomper')?'disabled':'')+'> Stompers</label>'+
    '<label><input type="checkbox" data-cbv="hat|plus5|none" '+(p.hat==='plus5'?'checked':'')+' '+(L||!S.hatEgg?'disabled':'')+'> +5 HAT'+(S.hatEgg?'':' (find it)')+'</label></div>';
  r+='<div class="row">'+['top','armor','boots'].map(k=>'<label>'+k+' <input type="color" data-col="'+k+'" value="'+p[k]+'" '+dis+'></label>').join('')+'</div>';
  r+='<div class="small">Templates not owned yet are greyed out — find them in Undercroft chests.</div>';
  r+='<div class="sec">Gallery</div><div class="small">A share code is text. It is not a photo.</div><div class="row"><button type="button" id="crSaveGal">Save face</button><button type="button" id="crCopy">Copy code</button></div><textarea id="crCode" rows="2" style="width:100%" placeholder="Paste a share code"></textarea><div class="row"><button type="button" id="crLoad">Load code</button></div><div id="crGal"></div>';
  $('crRight').innerHTML=r;
  $('crViews').innerHTML=VIEWS.map((v,i)=>'<button data-v="'+i+'">'+v[0]+'</button>').join('')+'<button data-v="body">Full body</button>';
  const L_=$('crLeft'), R_=$('crRight');
  L_.querySelectorAll('[data-ch]').forEach(x=>x.onclick=()=>selectChar(x.dataset.ch));
  $('crNew').onclick=()=>{ const n=Object.assign(HERO.params('human'),{id:'c_'+Date.now(),name:'New Hero'}); CH.list.push(n); saveChars(); selectChar(n.id); };
  $('crDup').onclick=()=>{ const n=JSON.parse(JSON.stringify(p)); n.id='c_'+Date.now(); n.locked=false; n.name=p.name+' (copy)'; delete n.title; CH.list.push(n); saveChars(); selectChar(n.id); log('Duplicated '+p.name+' — this copy is editable.'); };
  if($('crDel')) $('crDel').onclick=()=>{ if(!confirm('Delete '+p.name+'?')) return; CH.list=CH.list.filter(c=>c.id!==p.id); if(CH.sel===p.id) CH.sel=(CH.list[0]||HERO.PRESETS.delroth).id; saveChars(); selectChar(CH.sel); rebuildPlayer(); };
  $('crPlay').onclick=()=>{ CH.sel=p.id; saveChars(); rebuildPlayer(); log('You are now '+p.name+'.'); crUI(); };
  $('crDone').onclick=closeCreator;
  if(L) return;
  const ch=()=>{ saveChars(); crRebuild(); if(CH.sel===p.id) rebuildPlayer(); };
  $('crNm').oninput=e=>{ p.name=e.target.value||'Hero'; saveChars(); $('crName').textContent=p.name; };
  $('crCls').onchange=e=>{ p.cls=e.target.value; saveChars(); crUI(); }; $('crFlav').oninput=e=>{ p.flavor=e.target.value.slice(0,30); saveChars(); $('crSub').textContent=clsLabel(p)+(CH.sel===p.id?' · ▶ playing':''); };
  if($('crBg')) $('crBg').oninput=e=>{ p.background=e.target.value.slice(0,40); saveChars(); };
  if($('crBio')) $('crBio').oninput=e=>{ p.bio=e.target.value.slice(0,140); saveChars(); };
  R_.querySelectorAll('[data-race]').forEach(b=>b.onclick=()=>{ const keep={id:p.id,name:p.name,cls:p.cls,flavor:p.flavor,background:p.background,bio:p.bio}; Object.assign(p,HERO.params(b.dataset.race),keep); ch(); crUI(); });
  R_.querySelectorAll('[data-sl]').forEach(s=>s.oninput=()=>{ p[s.dataset.sl]=+s.value; ch(); });
  R_.querySelectorAll('[data-col]').forEach(s=>s.oninput=()=>{ p[s.dataset.col]=s.value; ch(); });
  R_.querySelectorAll('[data-cb]').forEach(s=>s.onchange=()=>{ p[s.dataset.cb]=s.checked; if(s.dataset.cb==='scars'&&s.checked&&!p.scarHeavy) p.scarHeavy=0.5; ch(); });
  R_.querySelectorAll('[data-cbv]').forEach(s=>s.onchange=()=>{ const [k,on,off]=s.dataset.cbv.split('|'); p[k]=s.checked?on:off; ch(); });
  R_.querySelectorAll('[data-sel]').forEach(s=>s.onchange=()=>{ p[s.dataset.sel]=s.value; ch(); });
  bindGallery(p, ch);
}
function galList(){ try{ const v=JSON.parse(localStorage.getItem('mori_guild3d_gallery')||'[]'); return Array.isArray(v)?v:[]; }catch(e){ return []; } }
function galSave(list){ try{ localStorage.setItem('mori_guild3d_gallery', JSON.stringify(list)); }catch(e){} }
function bindGallery(p, ch){
  if(!window.GALLERY) return;
  const box=$('crGal'); if(!box) return;
  const draw=()=>{ const list=galList(); box.innerHTML=list.length?list.map((g,i)=>'<div class="row"><button type="button" data-gal="'+i+'">'+(g.name||'Face')+'</button></div>').join(''):'<div class="small">No saved faces yet.</div>';
    box.querySelectorAll('[data-gal]').forEach(b=>b.onclick=()=>{ const g=galList()[+b.dataset.gal]; if(!g){ log('That gallery face is missing.'); return; } if(p.locked){ log('This face is locked. Duplicate it before you load a gallery preset.'); return; } const keep={id:p.id,name:p.name}; Object.assign(p, g, keep); if(ch) ch(); crUI(); }); };
  draw();
  const saveB=$('crSaveGal'), copyB=$('crCopy'), loadB=$('crLoad'), code=$('crCode');
  if(saveB) saveB.onclick=()=>{ if(p.locked){ log('Duplicate a locked face before you save it.'); return; } galSave(GALLERY.add(galList(), JSON.parse(GALLERY.pack(p)))); if(code) code.value=GALLERY.pack(p); log('Saved '+p.name+' to the gallery.'); draw(); };
  if(copyB) copyB.onclick=()=>{ const text=GALLERY.pack(p); if(code) code.value=text; log('Share code ready. Copy it from the box.'); };
  if(loadB) loadB.onclick=()=>{ const got=GALLERY.unpack(code&&code.value); if(!got.ok){ log(got.why); return; } const n=Object.assign(HERO.params(got.preset.race||'human'), got.preset, {id:'c_'+Date.now(), locked:false}); delete n.kit; CH.list.push(n); saveChars(); selectChar(n.id); log('Loaded a shared face.'); };
}
$('crViews').addEventListener('click',e=>{ const v=e.target.dataset&&e.target.dataset.v; if(v===undefined) return; if(v==='body'){ crFocus='body'; crDist=3.2; crYaw=0.4; crPitch=0.1; } else { const V=VIEWS[+v]; crFocus='head'; crYaw=V[1]; crPitch=V[2]; crDist=1.1; } });
$('bHero').onclick=openCreator;
function cycleLook(){ const names=['low','medium','high']; const cur=QUAL[PERF.q]?QUAL[PERF.q].name:'low'; const i=(Math.max(0, names.indexOf(cur))+1)%3; PERF.auto=false; try{ localStorage.setItem('mori.look', names[i]); }catch(e){} applyQuality(i, 'look'); const label=names[i]==='low'?'☀ Low':names[i]==='medium'?'☀ Med':'☀ High'; if($('bLook')) $('bLook').textContent=label; log('Graphics '+names[i]+'.'); }
if($('bLook')) $('bLook').onclick=cycleLook;
function headY(){ const p=crEdit; return 1.64*(p.height||1); }
function placeCam(cam, yaw, pitch, dist, focus){ const fy=focus==='head'?headY():0.95*(crEdit.height||1);
  cam.position.set(Math.sin(yaw)*Math.cos(pitch)*dist, fy+Math.sin(pitch)*dist, Math.cos(yaw)*Math.cos(pitch)*dist); cam.lookAt(0,fy,0); }
const thumbCam=new T.PerspectiveCamera(30,1,0.05,20);
function renderCreator(){ const w=innerWidth,h=innerHeight; renderer.setScissorTest(false); renderer.setViewport(0,0,w,h);
  placeCam(crCam,crYaw,crPitch,crDist,crFocus); if(w<760){ crCam.setViewOffset(w,h,0,h*0.2,w,h); } else if(crCam.view&&crCam.view.enabled){ crCam.clearViewOffset(); } HERO.animate(crModel,clockT,0); renderer.render(crScene,crCam);
  // 5-selfie identity lock strip
  const s=IS_TOUCH?Math.min(62,(w-20)/5-6):92, gap=6, tot=5*s+4*gap, x0=(w-tot)/2, y0=IS_TOUCH?28:h-150-s; if(window.__noThumbs){ return; } renderer.setScissorTest(true);
  VIEWS.forEach((v,i)=>{ const x=x0+i*(s+gap); renderer.setViewport(x,h-y0-s,s,s); renderer.setScissor(x,h-y0-s,s,s); placeCam(thumbCam,v[1],v[2],0.95,'head'); thumbCam.aspect=1; thumbCam.updateProjectionMatrix(); renderer.render(crScene,thumbCam); });
  renderer.setScissorTest(false); renderer.setViewport(0,0,w,h);
  const lab=$('crThumbLab'); lab.style.top=(y0+s+2)+'px'; lab.style.left=x0+'px'; lab.style.width=tot+'px'; }

/* ---------- labels (speech bubbles) ---------- */
function label(id){ let e=$(id); if(!e){ e=document.createElement('div'); e.id=id; e.className='label3d'; document.body.appendChild(e); } return e; }
const lblD=label('lblDelroth'), lblM=label('lblMori'), lblDoll=label('lblDoll'), lblT=label('lblTarget');
const _itemTag=window.TAGS?TAGS.fresh():{shown:false,text:''};
{ const t=document.createElement('div'); t.id='crThumbLab'; t.className='small'; t.innerHTML='<div style="display:flex;justify-content:space-around">'+VIEWS.map(v=>'<span>'+v[0]+'</span>').join('')+'</div><div style="text-align:center">identity lock · 5 angles</div>'; $('creator').appendChild(t); }
function project(obj3, yOff, el, html){ tmpV.copy(obj3).setY(obj3.y+yOff).project(camera); if(tmpV.z>1||Math.abs(tmpV.x)>1.1||Math.abs(tmpV.y)>1.1){ el.style.display='none'; return; }
  el.style.display='block'; el.style.left=((tmpV.x+1)/2*innerWidth)+'px'; const topPx=((1-tmpV.y)/2*innerHeight); const hud=document.getElementById('top'); const floor=hud?hud.getBoundingClientRect().bottom+8:56; el.style.top=Math.max(floor, topPx)+'px'; if(el._h!==html){ el.innerHTML=html; el._h=html; } }

/* ---------- day / night ---------- */
const DAY=240; const skyC=new T.Color(); let bright=1; try{ const bv=parseFloat(localStorage.getItem('mori.bright')); if(bv>=0.7&&bv<=1.5) bright=bv; }catch(e){}
if($('bright')){ $('bright').value=Math.round(bright*100); $('bright').oninput=e=>{ bright=Math.max(0.7, Math.min(1.5, (+e.target.value)/100)); try{ localStorage.setItem('mori.bright', String(bright)); }catch(err){} updateSky(0); }; }
function updateSky(dt){ const before=S.clock;
  const sky=window.RESEED?RESEED.sky(S.clock, dt):{clock:(Number.isFinite(S.clock)?S.clock:40)+(dt||0), day:1, light:1, sun:2};
  S.clock=sky.clock;
  if(before>200&&S.clock<before){ S.inv.forEach(it=>{ if(it.charges) it.chargesLeft=it.charges; }); if(window.VILLAGE) VILLAGE.onDay(S, atGuild()?'guild':String(curRegion()), atGuild()); }
  const face=window.LOOK&&LOOK.clockFace?LOOK.clockFace(S.clock, 240):null; const ph=S.clock/240, el=face?face.el:Math.sin(ph*Math.PI*2);
  const day=sky.day;
  const g=window.LOOK?LOOK.grade(day, el, bright):{horizon:[0.7,0.85,0.98],zenith:[0.4,0.62,0.95],fog:[0.7,0.85,0.98],fill:0.7,hemi:0.9,sun:1.4,sunColor:[1,0.95,0.8],skyColor:[0.8,0.9,1],groundColor:[0.22,0.26,0.16],exposure:1.15};
  skyC.setRGB(g.horizon[0], g.horizon[1], g.horizon[2]);
  scene.background=skyC; scene.fog.color.copy(skyC);
  if(skyMesh&&window.LOOK) LOOK.paintSky(skyMesh, g.horizon, g.zenith);
  if(skyMesh) skyMesh.position.set(player.pos.x,0,player.pos.z);
  hemi.color.setRGB(g.skyColor[0], g.skyColor[1], g.skyColor[2]);
  hemi.groundColor.setRGB(g.groundColor[0], g.groundColor[1], g.groundColor[2]);
  hemi.intensity=g.hemi; fill.intensity=g.fill; sun.intensity=g.sun;
  sun.color.setRGB(g.sunColor[0], g.sunColor[1], g.sunColor[2]);
  if(renderer.toneMappingExposure!=null) renderer.toneMappingExposure=g.exposure;
  const moon=day<0.22;
  sun.position.set(player.pos.x+(moon?-18:Math.cos(ph*Math.PI*2)*40), moon?42:Math.max(10, el*46+12), player.pos.z+(moon?14:12));
  sun.target.position.set(player.pos.x,0,player.pos.z);
  stars.material.opacity=Math.max(0, 1-day*1.4); stars.position.set(player.pos.x,0,player.pos.z);
  built.forEach(b=>{ if(b.g.userData.halo) b.g.userData.halo.material.opacity=0.15+0.6*(1-day); });
  const faceName=face?face.name:(day>0.55?'Day':Math.abs(el)<0.22?'Dusk':'Night');
  const faceIcon=faceName==='Day'?'☀':faceName==='Dawn'?'🌅':faceName==='Dusk'?'🌆':'🌙';
  $('sClock').textContent=faceIcon+' '+faceName+' '+String(face?face.hour:Math.floor(ph*24)).padStart(2,'0')+':00';
  return day; }

/* ---------- HUD ---------- */
function hud(){ const st=stats(); const hp=window.GEAR?GEAR.roundHp(S.hp):Math.round(S.hp); $('sHp').textContent=hp+'/'+st.maxHp; $('hpbar').firstElementChild.style.width=(S.hp/st.maxHp*100)+'%';
  $('sLife').textContent=S.life; $('sLarpy').textContent=S.larpy; $('sGold').textContent=S.gold; $('sHerbs').textContent=S.herbs; $('sOre').textContent=(S.ore||0)+(window.GATHERING?GATHERING.stand('ore'):0); $('sTimber').textContent=S.timber;
  { const id=curRegion(), inf=PL.regionInfo(id), stg=stageOf(id); $('sRegion').textContent=mode==='flagship'?'🚀 Star Seed Flagship · orbit':mode==='dungeon'&&dun?'🕳 '+dunName+' · '+(dunRoomName()||'passage')+' · rooms '+(S.roomClears||0)+' · full clears '+(S.clears||0)+' · under '+inf.name:'🌍 '+(atGuild()?'The Guild · ':'')+inf.name+' · '+(stg?PL.BIOMES[inf.biome].name:'void')+' · '+STAGES[stg];
  if($('sWorld')&&window.IDLEBUILD) $('sWorld').textContent=IDLEBUILD.progressChip(); }
  const ri=rankInfo(); $('sRank').textContent='🔨 '+ri.name+' '+ri.p+'%'; renderHotbar(); $('bAttack').style.display=(document.body.classList.contains('phone')||mode==='dungeon')?'':'none';
  const brow=$('buffRow'); if(brow){ const keys=Object.keys(S.buffs||{}); brow.innerHTML=keys.map(k=>'<button type="button" data-buff="'+k+'">'+k+' '+Math.ceil(S.buffs[k])+'s</button>').join(''); brow.querySelectorAll('[data-buff]').forEach(b=>b.onclick=()=>{ if(window.EFFECTS) EFFECTS.dismiss(S.buffs, b.dataset.buff); if(player.model) player.model.userData.auraLeft=0; hud(); }); } }

/* ---------- World Seed: travel, globe map, seed panel (v3) ---------- */
function setTownVisible(v){ const skip=new Set([hemi,sun,sun.target,stars,skyMesh,player.model].concat(comps.map(c=>c.model)));
  scene.children.forEach(o=>{ if(!o||skip.has(o)||o.isLight||o.userData.sw) return; o.visible=v; }); }
function tfFinishCur(){ if(curJob&&curJob.kind==='tf'&&curJob.plan){ TF.finishNow(curJob.plan); finishJob(curJob); } }
function travelTo(id, quiet){ if(mode==='dungeon'||crOpen) return; id=+id; tfFinishCur(); S.at=id===guildId?null:id; if(SW.F) SW.F.overtier=null; if(window.CLAN&&CLAN.ensure) CLAN.ensure(WD()); refreshFrameAt();
  if(window.CLAN&&(!CLAN.site||CLAN.site.kind==null)&& (CLAN.isClan(id)||CLAN.isSister(id))) refreshFrameAt();
  if(id===guildId) LORE.unlockFlag('visit_guild'); else if(window.CLAN&&CLAN.site){ if(CLAN.site.kind==='clan') LORE.unlockFlag('visit_clan'); if(CLAN.site.kind==='haven'){ LORE.unlockFlag('visit_haven'); if(CLAN.pct&&CLAN.pct()>0) LORE.unlockFlag('see_blight'); } }
  if(SW.F&&SW.F.overtier&&window.QUESTS){ log('📜 Guild notice: an over-tier rift opened in this region. Close it down before the spillover spreads.'); if(!S.quests) S.quests={}; if(!S.quests[SW.F.overtier.quest]) S.quests[SW.F.overtier.quest]={st:'active', n:0}; }
  const L=atGuild()?{x:W.STATIONS.hall.x,z:W.STATIONS.hall.z+8}:SW.landing(); player.pos.set(L.x,0,L.z); comps.forEach((c,i)=>c.pos.set(L.x-1-i,0,L.z+1+i)); trail.length=0; camYaw=0;
  WD().exp[id]=1; setTownVisible(atGuild()); if(window.FURNITURE) FURNITURE.show(atGuild()); globeDirty=true; const inf=PL.regionInfo(id); const st=stageOf(id);
  if(!quiet) log(atGuild()?'🌱 Back at the Guild — the planet\'s starting point.':'🗿 You step out of the waystone into '+inf.name+' · '+(st?PL.BIOMES[inf.biome].name+' · '+STAGES[st]:'unprogrammed void')+'.');
  if(atGuild()) flushMori();
  closeGlobe(); save(); GATHERING.reset&&GATHERING.reset();
  if(!quiet&&!atGuild()) setTimeout(()=>{ if(curRegion()!==id) return; if(CLAN.isSister(id)) addChat('mo','this is havenwall. the purple stuff is the coilblight. '+CLAN.pct()+'% of the ground. press E on it to purge, or ask me to cleanse!'); else if(CLAN.isClan(id)) addChat('mo','gravenmoor! the demon clan lives here. legion is the smoke. be polite to the death of earth if you see it.'); else { const g=GATHERING.suggest(); if(g) addChat('mo',g); } },2600); }
function persistBots(){
  if(!window.NPCBOTS||!NPCBOTS.current()) return;
  if(!S.bots) S.bots={};
  const live=NPCBOTS.current();
  const rid=(live.host&&live.host.region)!=null?live.host.region:curRegion();
  S.bots[rid]=NPCBOTS.snapshot();
}
function spawnTownBots(){
  if(!window.NPCBOTS) return;
  persistBots();
  if(mode!=='world'||atGuild()||stageOf(curRegion())<3){ NPCBOTS.leave(); return; }
  const saved=(S.bots&&S.bots[curRegion()])||null;
  NPCBOTS.enter({THREE:T, scene:SW.siteRoot||scene, frame:SW.F, seed:S.seed, region:curRegion(), heightAt:(x,z)=>SW.heightAt(x,z), count:8, saved:saved, save:S, town:S.towns&&S.towns[curRegion()], day:(S.village&&S.village.day)||0});
  placeTownProps();
}
function placeTownProps(){
  if(!window.TRACK||atGuild()||stageOf(curRegion())<3) return;
  const A=(SW.F&&SW.F.A)||{x:0,z:0};
  TRACK.ensureBarrels(S, curRegion(), townKey(), [{x:A.x+6,z:A.z+4},{x:A.x-5,z:A.z+5},{x:A.x+3,z:A.z-6}]);
}
function takeBarrelAct(t){
  if(!window.TRACK) return;
  const hit=TRACK.takeBarrel(S, curRegion(), t.barrelId);
  if(!hit.ok){ log('That barrel is empty.'); return; }
  const item=hit.item;
  const owned=!!hit.barrel.owner;
  if(owned&&window.THEFT){
    const bots=(window.NPCBOTS&&NPCBOTS.current()&&NPCBOTS.snapshot())||[];
    const witnesses=bots.map(b=>({x:b.x,z:b.z,yaw:0}));
    const res=THEFT.takeOwned(S, {item:item, owner:hit.barrel.owner, town:townKey(), region:curRegion(), x:t.x, z:t.z, day:(S.village&&S.village.day)||0, witnesses:witnesses, colliders:SW.F.colliders, thief:{x:player.pos.x,z:player.pos.z,yaw:player.face||0}, loc:{type:'bag'}});
    item.thief='you';
    addItem(item);
    log(res.unnoticed?'You take the crate goods. Nobody seems to notice.':'Someone saw or remembers you at that crate. A reward poster may go up.');
  } else {
    addItem(item);
    log('You take the loose crate goods. They had no owner tag.');
  }
  save();
}
function takeGroundAct(t){
  if(!window.TRACK) return;
  const it=TRACK.takeGround(S, curRegion(), t.itemId);
  if(!it){ log('Nothing left there.'); return; }
  addItem(it); log('You pick up '+it.name+'.'); save();
}
function refreshFrameAt(){ SW.setFrame(curRegion(), atGuild()); SW.update(player.pos.x,player.pos.z,999); spawnTownBots(); }
function openGlobe(){ if(crOpen||mode==='dungeon') return; closeModal(); document.querySelectorAll('.panel').forEach(x=>x.classList.remove('open'));
  if(!SW.globe.G.mesh){ SW.globe.build(); globeDirty=false; } else if(globeDirty){ SW.globe.refresh(); globeDirty=false; }
  globeOpen=true; document.body.classList.add('globe'); if(SW.globe.G.sel<0) SW.globe.select(curRegion()); SW.globe.focus(SW.globe.G.sel); renderSeedPanel(); $('seedP').classList.add('open'); }
function closeGlobe(){ if(!globeOpen) return; globeOpen=false; document.body.classList.remove('globe'); $('seedP').classList.remove('open'); SW.globe.hideLabels(); }
const relWord={ally:'🤝 ally',rival:'⚔ rival',vassal:'👑 vassal',neutral:'· neutral'};
function cityRels(id){ const G=SW.globe.G; return (G.rels||[]).filter(r=>r.a===id||r.b===id).map(r=>{ const o=r.a===id?r.b:r.a; const cs=PL.cityState(o,guildId); let w=relWord[r.type];
  if(r.type==='vassal') w=r.vassal===id?'👑 vassal of':'👑 overlord of'; return {w, name:cs.name, type:r.type}; }); }
function civicProfileFor(id){ if(!window.GROUNDED) return null; const cs=PL.cityState(id,guildId), inf=PL.regionInfo(id);
  return GROUNDED.civicProfile({id, biome:inf.biome, gov:cs.gov, power:cs.power, guild:id===guildId, clan:!!cs.clan, sister:!!cs.sister, rng:PL.rngFor(PL.seed,'civic',id)}); }
function civicHTML(id){ const prof=civicProfileFor(id); if(!prof) return ''; const saved=(WD().civic||{})[id]; const d=GROUNDED.displayArts(prof, saved);
  const names=d.frontier.map(a=>{ const t=GROUNDED.techById(a); return t?t.name:a; }).slice(0,6).join(', ');
  const cap=GROUNDED.commandCapacity('grand');
  return '<div class="sec">Civic knowledge</div><div class="small">Dominant face: <b>'+prof.race+'</b>'+(prof.minorities&&prof.minorities.length?' · also '+prof.minorities.join(', '):'')+(prof.beast?' · a small '+prof.beast+' band':'')+'. Mixed company is welcome; the map still reads as one people.</div>'
    +'<div class="small">Arts at the frontier: '+names+'.</div>'
    +(d.taught.length?'<div class="small">Learned from trade or a teacher: '+d.taught.map(a=>GROUNDED.techById(a).name).join(', ')+'.</div>':'')
    +'<div class="small">Grand crest: '+cap.subordinateCrests+' captains, each leading a band of '+GROUNDED.CREST.personal.bandSize+'. Allies and teachers keep their own crest and do not fill those seats. No host is raised from a character level.</div>'; }
function noteCivic(via, hint){ if(!window.GROUNDED||via==='level') return null; const id=curRegion(); if(stageOf(id)<1) return null;
  const art=GROUNDED.artForHint(hint); if(!art) return null; const prof=civicProfileFor(id); if(!prof) return null;
  const w=WD(); if(!w.civic) w.civic={}; const saved=w.civic[id]||(w.civic[id]={taught:[], dev:0, log:[]});
  const res=GROUNDED.teachArt(prof.arts.concat(saved.taught), art, {via, teacherCulture:via==='teacher'?prof.culture:null});
  const cs=PL.cityState(id,guildId);
  if(res.ok){ saved.taught.push(art); saved.dev=(saved.dev||0)+1; saved.log.push({via, art}); if(saved.log.length>8) saved.log.shift();
    log('📘 '+cs.name+' learns '+GROUNDED.techById(art).name+' from '+via+'. A character level would not have taught it.'); }
  else if(res.reason==='prereq'&&!saved.log.some(l=>l.miss===art)){ saved.log.push({miss:art, via}); if(saved.log.length>8) saved.log.shift();
    log('📘 '+cs.name+' can use the '+String(hint).replace(/_/g,' ')+', but not yet: still needs '+res.missing.join(', ')+'.'); }
  return res; }
function cityModal(id){ if(!SW.globe.G.mesh) SW.globe.build(); else if(globeDirty){ SW.globe.refresh(); globeDirty=false; } const cs=PL.cityState(id,guildId); const rels=cityRels(id);
  modal('<h3>⚑ '+cs.name+'</h3><div class="row"><span class="chip" style="background:'+cs.banner[0]+';color:'+cs.banner[1]+'">banner</span><b>'+cs.govName+'</b></div><div>Ruled by <b>'+cs.ruler+'</b></div><div class="quote">“'+cs.motto+'”</div><div class="small">Power '+cs.power+'/10 · '+PL.regionInfo(id).name+'</div>'+civicHTML(id)+'<div class="sec">Relations</div>'+(rels.length?rels.map(r=>'<div>'+r.w+' <b>'+r.name+'</b></div>').join(''):'<div class="small">No neighbours close enough to care yet.</div>')+CLAN.cityHTML(id)); }
function renderSeedPanel(){ const b=$('seedBody'); if(!b) return; const G=SW.globe.G; const sel=G.sel; const n=programmedCount(); const cities=(G.cities||[]); const ex=Object.keys(WD().exp).length;
  let h='<div class="sec">World Seed</div><div class="row"><button id="seedNew" class="pri">New World</button><button id="seedRevert">Revert world</button></div>';
  h+='<div class="row"><input id="seedIn" type="text" value="'+String(S.seed).replace(/"/g,'')+'" style="flex:1;min-width:0"><button id="seedApply">Apply</button><button id="seedRand">🎲 Randomize</button></div>';
  h+='<div class="small">New World rolls a fresh world seed, plus its own road seed and bridge seed. Type a seed and Apply to replay that planet. Radius <b>3,185 km</b>. '+PL.COUNT+' regions. Mori still builds in front of you.</div>';
  const remembered=recallAll();
  if(remembered.length) h+='<div class="row">'+remembered.map(m=>'<button type="button" data-replay="'+String(m.seed).replace(/"/g,'')+'">Replay '+String(m.seed).replace(/</g,'')+'</button>').join('')+'</div>';
  h+='<div class="row small"><span class="chip">🌱 '+n+'/'+PL.COUNT+' programmed ('+(n/PL.COUNT*100).toFixed(1)+'%)</span><span class="chip">▦ '+(PL.COUNT-n)+' void</span><span class="chip">⚑ '+cities.length+' city-states</span><span class="chip">👣 '+ex+' explored</span></div>';
  if(sel>=0){ const inf=PL.regionInfo(sel), st=stageOf(sel); const own=G.own&&G.own.get(sel);
    h+='<div class="sec">Selected region</div><div><b>'+inf.name+'</b>'+(sel===guildId?' · 🏛 the Guild (start point)':'')+'</div><div class="small">'+(st?PL.BIOMES[inf.biome].name:'Unprogrammed void')+' · '+inf.lat.toFixed(1)+'°, '+inf.lon.toFixed(1)+'° · '+(st?(inf.e>0?Math.round(inf.e)+' m above sea':Math.round(-inf.e)+' m deep'):'no data yet')+'</div>';
    h+='<div class="small">Layer: <b>'+STAGES[st]+'</b> ('+st+'/'+maxStage(sel)+')'+(own!=null?' · claimed by <b>'+PL.cityState(own,guildId).name+'</b>':'')+(WD().exp[sel]?' · explored':'')+'</div>';
    h+='<div class="row">'+(seedable(sel)?'<button class="pri" id="seedQ">🌱 Queue seed job: '+STAGES[st+1]+'</button>':'<span class="small">'+(st>=maxStage(sel)?'Fully programmed for now.':'Not adjacent to programmed land yet.')+'</span>')+'<button id="seedGo">🗿 Travel here</button>'+(st>=4?'<button id="seedCity">⚑ City</button>':'')+'</div>'; }
  h+='<div class="sec">City-states</div>'+(cities.length?cities.map(id=>{ const cs=PL.cityState(id,guildId); const r=cityRels(id).filter(x=>x.type!=='neutral');
    return '<div class="q" data-city="'+id+'"><span><span class="chip" style="background:'+cs.banner[0]+';color:'+cs.banner[1]+'">⚑</span> <b>'+cs.name+'</b> — '+cs.govName+' · '+cs.ruler+(r.length?'<br><span class="small">'+r.map(x=>x.w+' '+x.name).join(' · ')+'</span>':'')+'</span></div>'; }).join(''):'<div class="small">None yet. Mori founds one when a region reaches its 4th layer.</div>');
  h+='<div class="sec">Legend</div><div class="small"><span style="color:#9aa3b5">▦ gray wireframe = void</span> · <span style="color:#a3ff12">— lime edge = programming frontier</span> · colored borders = city-state claims · <span style="color:#3dff7a">— ally</span> · <span style="color:#ff3b3b">— rival</span> · <span style="color:#ffd23b">- - vassal</span> · ⚪ explored</div>';
  if(window.IDLEBUILD) h+=IDLEBUILD.settingsHTML();
  if(window.POWER) h+=POWER.settingsHTML();
  if(window.PHONE) h+=PHONE.settingsHTML(document.body.classList.contains('phone'));
  h+='<div class="row"><button id="seedHome">🏛 Return to the Guild</button><button id="seedClose">✕ Close globe</button></div>';
  b.innerHTML=h;
  if(window.IDLEBUILD) IDLEBUILD.bindSettings(b);
  const pm=$('powerMode'); if(pm) pm.onchange=()=>{ POWER.setMode(pm.value); PERF.auto=pm.value==='auto'; applyQuality(POWER.framePlan(0).qualityMax, 'power '+pm.value); renderSeedPanel(); };
  const ph=$('phoneOn'); if(ph) ph.onchange=()=>{ try{ localStorage.setItem('mori.phone', ph.checked?'on':'off'); }catch(e){} refreshPhone(); };
  $('seedApply').onclick=()=>applySeed($('seedIn').value); $('seedRand').onclick=()=>applySeed(PL.randomSeed());
  if($('seedNew')) $('seedNew').onclick=()=>newWorld();
  b.querySelectorAll('[data-replay]').forEach(btn=>btn.onclick=()=>applySeed(btn.dataset.replay));
  if($('seedRevert')) $('seedRevert').onclick=()=>revertWorld();
  if($('seedQ')) $('seedQ').onclick=()=>{ queueJob('seed',sel); log('Queued for Mori: '+jobLabel({kind:'seed',what:sel})); renderSeedPanel(); };
  if($('seedGo')) $('seedGo').onclick=()=>travelTo(sel); if($('seedCity')) $('seedCity').onclick=()=>cityModal(sel);
  $('seedHome').onclick=()=>travelTo(guildId); $('seedClose').onclick=closeGlobe;
  b.querySelectorAll('[data-city]').forEach(x=>x.onclick=()=>{ const id=+x.dataset.city; SW.globe.select(id); SW.globe.focus(id); renderSeedPanel(); }); }
function rememberWorld(){ try{ const prev=JSON.parse(localStorage.getItem('mori.seeds')||'[]').filter(p=>p&&p.seed&&p.seed!==S.seed); prev.unshift({seed:S.seed, roadSeed:S.roadSeed, bridgeSeed:S.bridgeSeed}); localStorage.setItem('mori.seeds', JSON.stringify(prev.slice(0,8))); }catch(e){} }
function recall(seed){ try{ return JSON.parse(localStorage.getItem('mori.seeds')||'[]').find(p=>p&&p.seed===seed)||null; }catch(e){ return null; } }
function recallAll(){ try{ return JSON.parse(localStorage.getItem('mori.seeds')||'[]').filter(p=>p&&p.seed); }catch(e){ return []; } }
function bindSeeds(){ if(window.SEEDWORLD&&SEEDWORLD.setSeeds) SEEDWORLD.setSeeds(S.roadSeed, S.bridgeSeed); relaidTown(); }
function applySeed(v){ v=String(v||'').trim().slice(0,40); if(!v||v===S.seed) return; if(!confirm('Replay the World Seed "'+v+'"? Progress on "'+S.seed+'" is kept and comes back if you switch back.')) return;
  rememberWorld();
  tfFinishCur(); jobs=jobs.filter(j=>j.kind!=='seed'&&j.kind!=='tf'); if(curJob&&curJob.kind==='seed'){ curJob=null; mori.path=[]; }
  const mem=recall(v)||{};
  TF.reset(); S.seed=v; S.roadSeed=mem.roadSeed||(v+':road'); S.bridgeSeed=mem.bridgeSeed||(v+':bridge'); PL.setSeed(v); guildId=PL.startRegion(); WD(); S.at=null; SW.globe.G.sel=guildId; SW.globe.build(); globeDirty=false;
  bindSeeds();
  log('🌍 World Seed "'+v+'". Roads '+S.roadSeed+'. Bridges '+S.bridgeSeed+'. The Guild stands in '+PL.regionInfo(guildId).name+'.'); const wasOpen=globeOpen; travelTo(guildId,true); if(wasOpen) openGlobe(); }
function adoptWorld(next){ if(!window.NEWWORLD) return; NEWWORLD.install(S, next); tfFinishCur(); jobs=[]; if(curJob){ curJob=null; mori.path=[]; } if(window.TF) TF.reset();
  if(!Number.isFinite(S.clock)) S.clock=40;
  if(window.EFFECTS){ EFFECTS.scrub(S.buffs||(S.buffs={})); EFFECTS.rings(S.inv||[]); }
  clearStreaks();
  if(window.TAGS) TAGS.clear(_itemTag);
  releaseBag();
  if(!S.roadSeed) S.roadSeed=S.seed+':road'; if(!S.bridgeSeed) S.bridgeSeed=S.seed+':bridge';
  PL.setSeed(S.seed||'mori'); guildId=PL.startRegion(); if(!S.worlds) S.worlds={}; WD(); S.at=null; SW.globe.G.sel=guildId; try{ SW.globe.build(); }catch(e){} globeDirty=false;
  bindSeeds();
  if(S.greet) addChat('mo', S.greet); log(S.greet||'The world is set.'); travelTo(guildId, true); try{ refreshFrameAt(); }catch(e){ log('The ground layer stumbled. A lit floor stays under you.'); } if(S.mode==='seedfall'&&window.SEEDFALL&&!(S.ship&&S.ship.away)) SEEDFALL.enter(scene, T, S, player, groundY); if(globeOpen) renderSeedPanel(); }
function undoSeed(){ const row=(S.seedLog||[]).pop(); if(!row){ log('Nothing seeded to undo.'); return; }
  if(row.home&&row.home.seed&&window.NEWWORLD){ if(S.ship) S.ship.away=null; const r=NEWWORLD.apply(S, row.home.seed, {confirm:true, roadSeed:row.home.roadSeed, bridgeSeed:row.home.bridgeSeed}); if(r.ok) adoptWorld(r.save); log('Reverted the away seeding.'); return; }
  const w=WD(); const cur=w.reg[row.id]|0; if(cur>0) w.reg[row.id]=cur-1; log('Reverted the last seeding ('+(row.note||row.id)+').'); if(row.id===curRegion()) refreshFrame(); save(); }
function shipAct(t){
  if(!window.SEEDFALL) return;
  if(t.kind==='lift'){ const p=SEEDFALL.deck(t.deck); player.pos.x=p.x; player.pos.z=p.z; log('Lift to '+t.label); return; }
  if(t.kind==='codex'){ const pages=SEEDFALL.pages(); modal('<h3>Ship codex</h3>'+pages.map(p=>'<p><b>'+p.title+'</b> <span class="small">'+p.tag+'</span></p><div class="small">'+p.body+'</div>').join('')); return; }
  if(t.kind==='mori'){ addChat('mo', SEEDFALL.voice(S.skin, t.deck)); return; }
  if(t.kind==='launch'){ launchShuttle(); return; }
  if(t.kind==='return'){ returnShuttle(); return; }
  if(t.kind==='colony'){ dropColony(); return; }
  if(t.kind==='supplies'){ const s=S.ship||{}; modal('<h3>Supplies</h3><p>Food '+Math.round(s.food||0)+' · Water '+Math.round(s.water||0)+' · Fuel '+Math.round(s.fuel||0)+' · Ore '+Math.round(s.ore||0)+'</p>'); return; }
}
function launchShuttle(){
  if(!window.NEWWORLD||!window.SEEDFALL) return;
  if(!S.ship) S.ship=SEEDFALL.freshSupplies();
  if((S.ship.fuel||0)<5){ log('Not enough fuel to launch.'); return; }
  const home={seed:S.seed, roadSeed:S.roadSeed, bridgeSeed:S.bridgeSeed};
  const picked=NEWWORLD.roll();
  if(!S.seedLog) S.seedLog=[];
  S.seedLog.push({t:Date.now(), id:'shuttle', note:'Away mission '+picked.seed, home:home});
  S.ship.fuel-=5; S.ship.away={home:home, seed:picked.seed};
  const r=NEWWORLD.apply(S, picked.seed, {confirm:true, roadSeed:picked.roadSeed, bridgeSeed:picked.bridgeSeed});
  if(!r.ok){ S.ship.away=null; log(r.why||'The shuttle stayed docked.'); return; }
  adoptWorld(r.save); log('Away mission on '+picked.seed+'. The return shuttle is behind you.');
}
function returnShuttle(){
  const away=S.ship&&S.ship.away; if(!away||!away.home){ if(window.SEEDFALL) SEEDFALL.enter(scene, T, S, player, groundY); return; }
  S.ship.food=(S.ship.food||0)+6; S.ship.water=(S.ship.water||0)+4; S.ship.ore=(S.ship.ore||0)+3;
  const home=away.home; S.ship.away=null;
  const r=NEWWORLD.apply(S, home.seed, {confirm:true, roadSeed:home.roadSeed, bridgeSeed:home.bridgeSeed});
  if(!r.ok){ log(r.why||'The return shuttle could not lock the old seed.'); return; }
  adoptWorld(r.save); log('Back aboard. Supplies came up with you.');
}
function dropColony(){
  if(!S.ship) return; if(!S.ship.colonies) S.ship.colonies=[];
  if(S.ship.colonies.some(c=>c.seed===S.seed)){ log('A colony already sits on this seed.'); return; }
  S.ship.colonies.push({seed:S.seed, name:'Landing '+(S.ship.colonies.length+1)});
  if(!S.seedLog) S.seedLog=[]; S.seedLog.push({t:Date.now(), id:'colony', note:'Colony on '+S.seed});
  log('Colony marked on '+S.seed+'. It is in the change log.'); save();
}
function chooseWorld(){
  modal('<h3>New world</h3><p>Classic stays in the guild realm. Seedfall boards the colony ship. Old saves with no choice stay Classic.</p><div class="row"><button id="pickClassic">Classic</button><button id="pickSeed">Seedfall</button></div>', card=>{
    const classic=card.querySelector('#pickClassic'); if(classic) classic.onclick=()=>{ closeModal(); S.mode='classic'; newWorld(); };
    const seed=card.querySelector('#pickSeed'); if(seed) seed.onclick=()=>{
      card.innerHTML='<h3>Seedfall skin</h3><p>Same decks and the same missions. Only the meshes and the names change.</p><div class="row"><button id="skinSci">Sci-fi</button><button id="skinFan">Fantasy</button></div>';
      card.querySelector('#skinSci').onclick=()=>{ closeModal(); newWorld(null,{mode:'seedfall', skin:'scifi'}); };
      card.querySelector('#skinFan').onclick=()=>{ closeModal(); newWorld(null,{mode:'seedfall', skin:'fantasy'}); };
    };
  });
}
function newWorld(v, opt){ if(!window.NEWWORLD) return; opt=opt||{}; const typed=String(v||'').trim();
  const picked=typed?NEWWORLD.replay(Object.assign({seed:typed}, recall(typed)||{})):NEWWORLD.roll();
  if(!confirm((typed?'Replay "':'New world "')+picked.seed+'"? Your pack, skills, and gold stay. This world is backed up. The roads and bridges get their own seeds. Mori still builds in front of you.')) return;
  if(opt.mode){ S.mode=opt.mode; S.skin=opt.skin||'scifi'; if(S.mode==='seedfall'&&window.SEEDFALL&&!S.ship) S.ship=SEEDFALL.freshSupplies(); }
  rememberWorld();
  const r=NEWWORLD.apply(S, picked.seed, {confirm:true, roadSeed:picked.roadSeed, bridgeSeed:picked.bridgeSeed}); if(!r.ok){ log(r.why||'The new world was not made.'); return; } adoptWorld(r.save); }
function revertWorld(){ if(!window.NEWWORLD) return; if(!S.worldBackup){ log('There is no backed-up world to restore.'); return; }
  if(!confirm('Put the backed-up world back? Your pack stays. This also needs a yes.')) return;
  const r=NEWWORLD.revert(S, {confirm:true}); if(!r.ok){ log(r.why||'The backup stayed put.'); return; } adoptWorld(r.save); }

/* ---------- main loop ---------- */
let clockT=0, last=performance.now(), saveT=0, hudT=0, weedT=0, townT=0;
let mtClock=0;

let marchers=[];
function spawnBanditRaid(info){
  const raid=window.RAIDS?RAIDS.plan(()=>Math.random()):{kind:'wolf', name:'wolf pack', n:3, human:false, edge:'north'};
  const gate=window.TOWNPLAN?TOWNPLAN.guild().choke:{x:0,z:20};
  const watches=window.TOWNPLAN?TOWNPLAN.guild().watches:[];
  const towers=(watches||[]).map(w=>({x:w.x,z:w.z,range:18,zap:1}));
  marchers=[];
  const out=[];
  for(let i=0;i<raid.n;i++){
    const spot=window.RAIDMARCH?RAIDMARCH.place(gate, 18, i, raid.n):{x:gate.x, z:gate.z+18, tx:gate.x, tz:gate.z, hp:8, phase:'march'};
    spot.kind=raid.kind; spot.name=raid.name; spot.settled=false;
    if(window.GATHERING&&GATHERING.spawnHostile){ const c=GATHERING.spawnHostile(raid.kind, spot.x, spot.z); if(c){ c.cause=raid.name; spot.body=c; out.push(c); } }
    marchers.push(spot);
  }
  if(window.CODEX){ if(!S.codex) S.codex=CODEX.fresh(); CODEX.discover(S.codex, raid.kind); }
  log('⚔ '+raid.name+' is outside the wall and walking to the '+raid.edge+' gate.');
  showRoll('⚔',raid.name,info&&info.tier==='low'?'foe':'');
  addChat('mo','they are outside the palisade. the beacons will bite them. the watch meets whoever reaches the gate.');
  return out;
}
function tickMarch(){
  if(!marchers.length||!window.RAIDMARCH) return;
  const towers=window.TOWNPLAN?(TOWNPLAN.guild().watches||[]).map(w=>({x:w.x,z:w.z,range:18,zap:1})):[];
  marchers.forEach(r=>{ if(r.phase==='down'||r.phase==='gate') return; RAIDMARCH.tick(r, towers); if(r.body){ r.body.x=r.x; r.body.z=r.z; if(r.body.g) r.body.g.position.set(r.x, r.body.g.position.y, r.z); if(r.phase==='down') r.body.alive=false; } });
  const pending=marchers.filter(r=>!r.settled&&(r.phase==='gate'||r.phase==='down'));
  if(!pending.length) return;
  pending.forEach(r=>{ r.settled=true; });
  if(marchers.some(r=>r.phase==='march')) return;
  const met=RAIDMARCH.meet(marchers);
  const town=window.STOCKPILE?STOCKPILE.ensure(S,'guild'):{items:{}};
  const near=Math.hypot(player.pos.x-(marchers[0].tx||0), player.pos.z-(marchers[0].tz||0))<18;
  let lost=0;
  if(met.atGate&&window.RAIDS){ const res=RAIDS.resolve({town, player:near}); lost=Math.min(res.lost, RAIDMARCH.loss(met.atGate, RAIDS.CAP)); if(near&&res.rep&&window.REPUTATION){ const rep=REPUTATION.ensure(S); REPUTATION.shift(rep,'city','guild',res.rep,(S.village&&S.village.day)|0); } }
  log('The watch sends '+met.guards+' to the gate. Stock lost: '+lost+'.');
  marchers=[];
}
let phaseN=0;
function step(dt){ if(S.mode==='seedfall'&&S.ship&&window.SEEDFALL) SEEDFALL.tick(S.ship, dt); phaseN++; const heavy={plan:window.POWER?POWER.framePlan(phaseN):{world:true,audio:true,build:true,chunk:4,bgMs:1.5}}; if(window.TWOSPEED&&heavy.plan.bgMs!=null) TWOSPEED.budget=heavy.plan.bgMs;
  crewFxTick(dt);
  mtClock+=dt; if(window.MT&&MT.on) MT.update(mtClock); // flame frames stay on the render clock; new audio buffers do not
  clockT+=dt; updateCrafting(dt); if(window.EFFECTS) EFFECTS.tick(S.buffs, dt); else { for(const k in S.buffs){ S.buffs[k]-=dt; if(S.buffs[k]<=0) delete S.buffs[k]; } } if(window.HERBAL) HERBAL.tickHots(dt); /* auto-apply salve (no roll) when HP < 40% and a salve is on the hotbar */ if(window.HERBAL&&S.hotbar&&S.hotbar.salve!==false){ const st=stats(); if(S.hp<st.maxHp*0.4&&S.hp>0&&!(S.hots&&S.hots.length)){ const sv=HERBAL.pickHotbar('salve'); if(sv) HERBAL.useHealItem(sv); } } atkCd=Math.max(0,atkCd-dt);
  if(logT>0){ logT-=dt; if(logT<=0) $('log').style.opacity=0.35; } if(rollT>0){ rollT-=dt; if(rollT<=0) $('roll').className=''; }
  // world simulation keeps running in the dungeon (Mori keeps building)
  if(mode==='world'&&window.IDLEBUILD&&heavy.plan.build) IDLEBUILD.update(dt);
  if(mode==='world'&&window.TREASURY){ const r=TREASURY.tryRaid(dt); if(r) spawnBanditRaid(r); }
  const held=window.SHEETS&&SHEETS.shouldHold(sheetOpen()||document.body.classList.contains('menu'));
  if(!held) tickMarch();
  updateMori(dt);
  if(window.SENSATION&&window.PERSONA_ENGINE){ if(!S.sense) S.sense=SENSATION.fresh(); if(!S.personaLive) S.personaLive=PERSONA_ENGINE.fresh('mori'); const moving=Math.hypot(player.pos.x-(S._px||player.pos.x), player.pos.z-(S._pz||player.pos.z))>0.01; S._px=player.pos.x; S._pz=player.pos.z; SENSATION.tick(S.sense, {exertion:moving?0.45:0.08, weather:dayNow<0.35?0.4:0.1, heal:S.hp<(stats().maxHp*0.5)?0:0.05, impact:0, pressure:mode==='dungeon'?0.4:0.1}, dt); PERSONA_ENGINE.tick(S.personaLive, S.sense, dt); }
  if(window.TOWNBASE&&mode==='world'&&!atGuild()){ const id=curRegion(); if(stageOf(id)>=3){ if(!S.towns) S.towns={}; if(!S.towns[id]) S.towns[id]=TOWNBASE.freshTown(id); TOWNBASE.gatherTick(S.towns[id], dt, PL.regionInfo(id).biome); } }
  if(mode==='world'&&window.NPCBOTS) NPCBOTS.update(dt);
  if(mode==='flagship'&&window.FLAGSHIP) FLAGSHIP.tick(dt);
  nodes.forEach(n=>{ if(!n.ready&&!n.claimed&&n.regrow>0){ n.regrow-=dt; if(n.regrow<=0){ n.ready=true; n.crown.visible=true; n.stump.visible=false; if(n.label) n.label.visible=true; } } });
  nodes.forEach(n=>{ if(!n.label) return; const far=Math.hypot(n.x-player.pos.x, n.z-player.pos.z)>18; const menu=document.body.classList.contains('menu'); n.label.visible=!!(n.ready&&!far&&!menu); });
  weedT-=dt; if(weedT<=0){ weedT=4; if(weeds.length<26) spawnWeed(); }
  built.forEach(b=>{ if(b.g.userData.crystal) b.g.userData.crystal.rotation.y+=dt; });
  if(crOpen) return;
  if(window.SHEETS&&SHEETS.shouldHold(sheetOpen()||document.body.classList.contains('menu'))){
    const bi=$('bInteract'); if(bi) bi.classList.toggle('hot',!!curTarget);
    return;
  }
  if(mode==='flagship'){ curTarget=null; const bi=$('bInteract'); if(bi){ bi.classList.remove('hot'); bi.textContent=document.body.classList.contains('phone')?'E':'E · Interact'; } if(typeof lblT!=='undefined'&&lblT) lblT.style.display='none'; TS.pump(); return; }
  updatePlayer(dt); if(mode==='world') noteBridge(dt); GATHERING.update(dt); CLAN.update(dt); if(mode==='world'){ NPCS.update(dt); DREADLORD.update(dt); } npcWatch();
  if(mode==='dungeon') updateDungeon(dt); else { if(heavy.plan.world) SW.update(player.pos.x,player.pos.z, heavy.plan.chunk); if(heavy.plan.build) TF.update(dt,player.pos.x,player.pos.z); if(heavy.plan.world) IMPOSTORS.update(); townT-=dt; if(townT<=0){ townT=1; setTownVisible(atGuild()); } }
  // targets
  const tg=mode==='world'?worldTargets():mode==='dungeon'?dungeonTargets():[]; curTarget=pickInteract(tg, player.pos.x, player.pos.z);
  TS.pump(); // v3.4 two-speed: foreground jobs now, background jobs inside the frame budget
  const bi=$('bInteract'); bi.textContent=document.body.classList.contains('phone')?'E':(curTarget?(IS_TOUCH?'':'E · ')+curTarget.label:'E · Interact'); bi.classList.toggle('hot',!!curTarget); bi.title=curTarget&&curTarget.tip?curTarget.tip:'';
}
function renderWorld(which){ if(!window.OCCLUSION){ renderer.render(which, camera); return; } const cx=camera.position.x, cz=camera.position.z; OCCLUSION.beginView(which, camera, player.pos.x, player.pos.z); renderer.render(which, camera); camera.position.x=cx; camera.position.z=cz; OCCLUSION.endView(which); }
function render(day){ IMPOSTORS.setLight(0.32+0.68*day);
  if(crOpen){ renderCreator(); return; }
  if(globeOpen){ [lblD,lblM,lblDoll,lblT].forEach(e=>e.style.display='none'); obeliskAnim(); SW.globe.render(renderer); return; }
  if(mode==='flagship'&&window.FLAGSHIP&&FLAGSHIP.current()){ renderFlagship(); return; }
  const tgt=new T.Vector3(player.pos.x, player.pos.y+1.5, player.pos.z);
  let pitch=mode==='dungeon'?Math.max(camPitch,0.95):camPitch, dist=mode==='dungeon'?Math.min(camDist,7):camDist;
  if(mode==='world'&&window.DREADLORD&&DREADLORD.camera){ const dc=DREADLORD.camera(); if(dc){ dist=Math.max(dist, dc.dist); pitch=dc.pitch; } }
  camera.position.set(tgt.x+Math.sin(camYaw)*Math.cos(pitch)*dist, tgt.y+Math.sin(pitch)*dist, tgt.z+Math.cos(camYaw)*Math.cos(pitch)*dist);
  if(mode==='world'){ const gy=W.height(camera.position.x,camera.position.z)+0.6; if(camera.position.y<gy) camera.position.y=gy; }
  if(mode==='world'&&SW.F){
    (SW.F.housePlots||[]).forEach(p=>{
      if(Math.hypot(camera.position.x-p.x, camera.position.z-p.z)<Math.max(p.w||4, p.d||3.4)*0.85){
        const roofY=W.height(p.x,p.z)+4.6;
        if(camera.position.y<roofY) camera.position.y=roofY;
      }
    });
    if(SW.F.keep){
      const kx=SW.F.A.x, kz=SW.F.A.z-10;
      if(Math.hypot(camera.position.x-kx, camera.position.z-kz)<14) camera.position.y=Math.max(camera.position.y, W.height(kx,kz)+17);
    }
  }
  if(mode==='world'&&atGuild()&&window.WORLD&&WORLD.STATIONS){ const h=WORLD.STATIONS.hall; const near=Math.hypot(player.pos.x-(h.x+3.2), player.pos.z-(h.z-1.4))<6||Math.hypot(camera.position.x-h.x, camera.position.z-h.z)<8; if(near){ camPitch=Math.max(camPitch, 0.72); camera.position.y=Math.max(camera.position.y, (player.pos.y||0)+4.2); camera.lookAt(tgt); } }
  camera.lookAt(tgt);
  if(window.OCCLUSION&&mode==='world'){ OCCLUSION.update(scene, camera, {heightAt:(x,z)=>W.height(x,z), far:IS_TOUCH?120:200, budget:IS_TOUCH?12:20}); const rd=$('occRead'); if(rd){ rd.style.display=OCCLUSION.stats.debug?'block':'none'; if(OCCLUSION.stats.debug) rd.textContent='cull tested '+OCCLUSION.stats.tested+' · hidden '+OCCLUSION.stats.hidden+' · hill '+OCCLUSION.stats.hill+' · box '+OCCLUSION.stats.box+' · far '+OCCLUSION.stats.far; } }
  if(mode==='world'&&TF.shake>0){ const k=TF.shake*0.35; camera.position.x+=(Math.random()-0.5)*k; camera.position.y+=(Math.random()-0.5)*k; camera.position.z+=(Math.random()-0.5)*k; } // earth rumble
  if(S.buffs&&S.buffs.light>0&&player.model){ player.model.userData.auraLeft=Math.max(player.model.userData.auraLeft||0, 0.2); }
  if(mode==='world'&&!atGuild()){ [lblD,lblM,lblDoll].forEach(e=>e.style.display='none'); SW.animate(clockT); paintThreatFog(); renderWorld(scene); }
  else if(mode==='world'){
    // tavern: roof hides when inside; neon lights drift
    const inT=tav.userData.inside(player.pos.x,player.pos.z)||tav.userData.inside(camera.position.x,camera.position.z); tav.userData.roof.visible=!inT;
    if(hall){ const nearDoor=Math.hypot(player.pos.x-(W.STATIONS.hall.x+3.2), player.pos.z-(W.STATIONS.hall.z-1.4))<7||Math.hypot(camera.position.x-W.STATIONS.hall.x, camera.position.z-W.STATIONS.hall.z)<8; hall.traverse(o=>{ if(o.name==='hallRoof'||(o.isMesh&&o.geometry&&o.geometry.type==='ConeGeometry')) o.visible=!nearDoor; }); }
    tav.userData.lights.forEach((o,i)=>{ const a=clockT*0.5+o.ph; o.l.position.set(Math.sin(a)*3.6, 2.6+Math.sin(a*1.7)*0.6, Math.cos(a*0.8)*2.6); o.l.intensity=(7+beatPulse*8)*(0.6+0.6*(1-day)); });
    tav.userData.edge.material.emissiveIntensity=1.2+beatPulse*2; beatPulse=Math.max(0,beatPulse-0.08);
    forge.userData.fire.material.emissiveIntensity=1+Math.sin(clockT*9)*0.3+Math.sin(clockT*23)*0.15;
    doll.userData.doll.rotation.y=Math.sin(clockT*0.7)*0.4; doll.userData.doll.position.y=1.0+Math.abs(Math.sin(clockT*2))*0.04;
    obeliskAnim(); SW.animate(clockT); outpost.userData.flag.rotation.y=Math.sin(clockT*2)*0.25; alch.userData.brew.material.emissiveIntensity=0.8+Math.sin(clockT*3)*0.4; bench.userData.rune.rotation.z+=0.02;
    if(!(curJob&&curJob.kind==='forge'&&curJob.phase==='work')) forge.userData.goblin.userData.arm.rotation.x=-Math.abs(Math.sin(clockT*3))*0.9;
    HERO.animate(delroth.model,clockT,0); delroth.model.userData.hero.limbs.armR.rotation.x=-0.6-Math.sin(clockT*1.3)*0.5; delroth.model.userData.hero.limbs.armR.rotation.z=0.3;
    // labels
    const dP=delroth.model.position; const dd=Math.hypot(dP.x-player.pos.x,dP.z-player.pos.z);
    if(dd<16){ delroth.t+=1/60; if(delroth.t>7){ delroth.t=0; delroth.line=(delroth.line+1)%DELROTH_LINES.length; } project(dP,2.4*1.0,lblD,'<b>Delroth</b> <span class="small">Undead Catfolk Dread Necromancer · Lv 60 (epic)</span><br>“'+DELROTH_LINES[delroth.line]+'”'); } else lblD.style.display='none';
    project(mori.pos,2.1,lblM, S.blue?'💤 zzz…':'<b>Mori</b>'+(curJob&&!curJob.idle?' · '+jobLabel(curJob):''));
    const dl=W.STATIONS.doll; if(Math.hypot(dl.x-player.pos.x,dl.z-player.pos.z)<7) project(new T.Vector3(dl.x,0,dl.z),2.2,lblDoll,'🪆 “'+DOLL_LINES[Math.floor(clockT/6)%DOLL_LINES.length]+'”'); else lblDoll.style.display='none';
    paintThreatFog();
    renderWorld(scene);
  } else { [lblD,lblM,lblDoll].forEach(e=>e.style.display='none'); renderWorld(dun.scene); }
  if(curTarget){
    const far=Math.hypot(curTarget.x-player.pos.x, curTarget.z-player.pos.z);
    const menu=document.body.classList.contains('menu')||!!document.querySelector('.panel.open');
    const tag=window.TAGS?TAGS.show(_itemTag, {id:curTarget.kind||curTarget.label, text:curTarget.label, dist:far, max:curTarget.r||6, gone:!!(curTarget.gone||curTarget.spent), menu}):{shown:!menu, text:curTarget.label};
    if(tag.shown) project(new T.Vector3(curTarget.x,mode==='world'?W.height(curTarget.x,curTarget.z):0,curTarget.z),1.0,lblT,tag.text);
    else lblT.style.display='none';
  } else { if(window.TAGS) TAGS.clear(_itemTag); lblT.style.display='none'; }
}
function threatHere(){
  const id=curRegion();
  const inf=PL.regionInfo(id);
  const dist=Math.round(PL.angle(PL.regionCenter(guildId), inf.c)*PL.RADIUS_KM);
  const blight=!!(window.CLAN&&CLAN.isSister(id)&&CLAN.pct&&CLAN.pct()>20);
  const miasma=!!(window.CLAN&&CLAN.isClan(id))||/barrow|crypt|grave/i.test(inf.name||'');
  return window.THREAT?THREAT.rating({stage:stageOf(id), distKm:dist, walls:stageOf(id)>=4, garrison:stageOf(id)>=3, light:stageOf(id)>=2, patrol:atGuild()||stageOf(id)>=4, blight, miasma, deep:dist>120}):{tier:0, score:0};
}
let fogMesh=null, fogHaze=null;
function paintThreatFog(){
  if(!window.THREAT||mode!=='world') return;
  const pal=THREAT.fogPalette(threatHere());
  if(!pal.colors.length){ if(fogMesh) fogMesh.visible=false; if(fogHaze) fogHaze.visible=false; if(scene.fog) scene.fog.color.set('#8ec5ff'); return; }
  if(!fogMesh){ fogMesh=new T.Mesh(new T.SphereGeometry(90,16,12), new T.MeshBasicMaterial({color:pal.colors[0], transparent:true, opacity:0.28, side:T.BackSide, depthWrite:false})); fogMesh.name='threatFog'; scene.add(fogMesh); }
  if(!fogHaze){ fogHaze=new T.Mesh(new T.CircleGeometry(42,28), new T.MeshBasicMaterial({color:pal.colors[0], transparent:true, opacity:0.22, depthWrite:false, side:T.DoubleSide})); fogHaze.rotation.x=-Math.PI/2; fogHaze.name='threatHaze'; scene.add(fogHaze); }
  fogMesh.visible=true; fogHaze.visible=true;
  fogMesh.material.color.set(pal.colors[0]); fogHaze.material.color.set(pal.colors[0]);
  fogMesh.material.opacity=pal.layered?0.38:0.3; fogHaze.material.opacity=pal.layered?0.42:0.34;
  fogMesh.position.set(player.pos.x, 8, player.pos.z);
  fogHaze.position.set(player.pos.x, W.height(player.pos.x, player.pos.z)+0.35, player.pos.z);
  if(scene.fog){ scene.fog.color.set(pal.colors[0]); scene.fog.near=Math.min(scene.fog.near, 28); }
}
function obeliskAnim(){ const u=obelisk.userData; u.orb.rotation.y=clockT*0.4; u.core.rotation.y=-clockT*0.3; u.ring.position.y=2.6+Math.sin(clockT*1.5)*0.6; const f=Math.min(1,programmedCount()/40); u.core.scale.setScalar(0.6+f*0.75); }
let flagReturn=null;
function toggleFlagship(){ if(mode==='flagship') leaveFlagship(); else enterFlagship(); }
function enterFlagship(){
  if(!window.FLAGSHIP||mode==='dungeon'||crOpen) return;
  closeGlobe(); closeModal(); document.querySelectorAll('.panel').forEach(x=>x.classList.remove('open'));
  flagReturn={mode, x:player.pos.x, z:player.pos.z, at:S.at};
  FLAGSHIP.fresh(S); FLAGSHIP.deployElevator(S, true); FLAGSHIP.deployCollector(S, true);
  FLAGSHIP.enter({THREE:T, S, renderer, camera, scene});
  mode='flagship';
  log('Star Seed Flagship. Egg hull 2 miles across by 2.5 miles long. Away shuttles can land for soil samples and Adventure Guild quests.');
  flagshipHud(true);
}
function leaveFlagship(){
  if(mode!=='flagship') return;
  FLAGSHIP.leave(); mode=(flagReturn&&flagReturn.mode)||'world';
  flagshipHud(false);
  log('Back aboard the ground. The flagship holds orbit.');
}
function flagshipHud(on){
  let el=$('flagHud');
  if(!on){ if(el) el.remove(); return; }
  if(!el){ el=document.createElement('div'); el.id='flagHud'; el.style.cssText='position:fixed;right:8px;top:120px;z-index:8;background:rgba(8,12,18,.88);border:1px solid #8ab4ff55;border-radius:12px;padding:8px;max-width:300px;font-size:12px'; document.body.appendChild(el); }
  const hud=FLAGSHIP.viewHud(S, S.clock);
  el.innerHTML='<b>Star Seed viewscreen</b><div>720° roll '+hud.deg720+' · zone '+hud.zone.join(',')+' · barrels '+hud.barrels+' · torque '+hud.torque+'</div>'+
    '<div class="small">Galactic tilt '+(((hud.galaxy&&hud.galaxy.tiltDeg)||60.2))+'° · tide '+((hud.wobble&&hud.wobble.tide)||0).toFixed(2)+' · Moon '+(((hud.moon&&hud.moon.lock)||'1:1'))+' · solar ×'+(((hud.tides&&hud.tides.solarPull)||3))+'</div>'+
    '<div class="row" style="margin-top:6px"><button data-fv="exterior">Exterior</button><button data-fv="interior">Interior</button><button data-fv="bridge">Bridge</button></div>'+
    '<div class="row"><button data-fp="seed">Seed paint</button><button data-fp="ember">Ember paint</button><button data-ff="1">Flames '+(hud.flames?'on':'off')+'</button><button data-fr="1">Combat roll</button></div>'+
    '<div class="row"><button data-fd="8">Digital Mori Pack</button><button data-fs="1">Launch away shuttle</button><button data-fl="1">Land / return</button></div>'+
    '<div class="small">Defense: '+FLAGSHIP.DEFENSE.map(d=>d.id+'. '+d.name).join(' · ')+'</div>';
  el.querySelectorAll('[data-fv]').forEach(b=>b.onclick=()=>{ FLAGSHIP.setView(b.dataset.fv, S); flagshipHud(true); });
  el.querySelectorAll('[data-fp]').forEach(b=>b.onclick=()=>{ FLAGSHIP.setPaint(S, b.dataset.fp); FLAGSHIP.leave(); FLAGSHIP.enter({THREE:T, S, renderer, camera, scene}); FLAGSHIP.setView(S.flagship.view||'exterior', S); flagshipHud(true); });
  const flameBtn=el.querySelector('[data-ff]'); if(flameBtn) flameBtn.onclick=()=>{ FLAGSHIP.setFlames(S, !(S.flagship&&S.flagship.flames)); FLAGSHIP.leave(); FLAGSHIP.enter({THREE:T, S, renderer, camera, scene}); FLAGSHIP.setView(S.flagship.view||'exterior', S); flagshipHud(true); };
  el.querySelector('[data-fr]').onclick=()=>{ FLAGSHIP.combatRoll(S, 1); flagshipHud(true); };
  el.querySelector('[data-fd]').onclick=()=>{ FLAGSHIP.setDefense(S, 8, true); log('Digital Mori Pack armed. Collectors stay harvest-only.'); flagshipHud(true); };
  el.querySelector('[data-fs]').onclick=()=>{ FLAGSHIP.sampleSoil(S, curRegion()); log('Away shuttle launched. Soil sample logged. Adventure Guild work can continue on the ground.'); };
  el.querySelector('[data-fl]').onclick=()=>leaveFlagship();
}
function renderFlagship(){
  const live=FLAGSHIP.current(); if(!live) return;
  const view=(S.flagship&&S.flagship.view)||'exterior';
  const cam=FLAGSHIP.cameraFor(view, live.dims);
  camera.position.set(cam.x, cam.y, cam.z); camera.lookAt(cam.lx, cam.ly, cam.lz);
  if(S.flagship) live.ship.rotation.z=S.flagship.roll||0;
  renderer.render(live.scene, camera);
  flagshipHud(true);
}
let dayNow=1;
function frame(now){ const raw=now-last, dt=Math.min(0.05,raw/1000); last=now; const t0=performance.now(); try{ dayNow=updateSky(dt); step(dt); const t1=performance.now(); hudT-=dt; if(hudT<=0){ hudT=0.2; hud(); } saveT+=dt; if(saveT>8){ saveT=0; save(); } render(dayNow); perfFrame(raw, t1-t0, performance.now()-t0); }catch(e){ console.error(e); } requestAnimationFrame(frame); }
/* ---------- v3.4 Phase 2 modules: two-speed scheduler, gathering, South Park cards ---------- */
const TS=TWOSPEED; TS.setup({renderer, camera, scene, budget:IS_TOUCH?1.0:1.5});
GATHERING.init({ scene, SW, player, S:()=>S, mode:()=>mode, mobile:IS_TOUCH, fence:W.FENCE||20, log, showRoll, save, foeAttack, clock:()=>clockT, cur:()=>mode==='dungeon'&&dun?dun.scene:scene, target:()=>curTarget, extraWarm:()=>CLAN.extraWarm(), region:()=>PL.regionInfo(curRegion()).name });
nodes.forEach(n=>{ if(!n.rid||!GATHERING.notePlace) return; const place=n.place?(n.place+', '+PL.regionInfo(guildId).name):PL.regionInfo(guildId).name; GATHERING.notePlace({rid:n.rid, x:n.x, z:n.z, type:n.type, region:place, ready:()=>n.ready}); });
IMPOSTORS.init({ scene, SW, player, mode:()=>mode, mobile:IS_TOUCH, quality:()=>QUAL[PERF.q].name, far:()=>scene.fog.far, flowerR:()=>QUAL[PERF.q].flowerR });
QUESTS.init({ S:()=>S, log, addItem, save, rep:(f,n)=>CLAN.rep(f,n), showRoll });
NPCS.init({ scene, S:()=>S, player, mode:()=>mode, atGuild, mobile:IS_TOUCH, DAY, STATIONS:W.STATIONS, openNpc:id=>openNpc(id), hAt:(x,z)=>{ const h=W.height(x,z); return atGuild()&&tav.userData.inside(x,z)?Math.max(h,0.3):h; } });
MEMORY.init({ S:()=>S, save, log, npcName:id=>{ const d=NPCS.byId(id); return d?d.name:id; }, renderMemory:()=>renderMemory() });
LORE.init({ S:()=>S, save, log });
HERBAL.init({ S:()=>S, save, log, showRoll, stats, addItem });
if(window.LETTERS&&LETTERS.bind) LETTERS.bind({addItem});
STATIONS.init({ S:()=>S, save, log });
DREADLORD.init({ scene, delroth, log, showRoll });
LORE.unlockFlag('visit_guild', true); LORE.unlock('npc_mori', true);
if($('crewStance')) $('crewStance').querySelectorAll('[data-stance]').forEach(b=>b.onclick=()=>setStance(b.dataset.stance));
paintStance();
if(QS.get('fight')==='1'&&window.GATHERING&&GATHERING.spawnHostile){
  S.crewStance='aggressive'; paintStance();
  const w=GATHERING.spawnHostile('wolf', (S.player.x||0)+1.4, (S.player.z||8)-5.5);
  if(w&&w.m){ w.m.hp=80; w.m.max=80; }
  const shut=()=>{ const m=$('modal'); if(m) m.classList.remove('open'); };
  setTimeout(shut, 400); setTimeout(shut, 1200);
}
TREASURY.init({ S:()=>S, log, mode:()=>mode });
IDLEBUILD.init({
  S:()=>S, save, log, modal, addChat, player, PL, WD:()=>WD(), STAGES, PERF,
  guildId:()=>guildId, curRegion, stageOf, seedable, advanceRegion, programmedCount,
  curJob:()=>curJob, jobs:()=>jobs,
  clearIdleJob:()=>{ if(curJob&&curJob.idle) curJob=null; },
  renderSeedPanel:()=>renderSeedPanel()
});
ensureTablet(); applyWorn(); if(window.FURNITURE) FURNITURE.build(scene); if(player.model) player.model.userData.noCull=true;
setTimeout(()=>{ if(window.DICT&&DICT.load) DICT.load().catch(()=>{}); }, 600);
voiceSetup(); $('npcBack').onclick=()=>{ endNpc(); openMoriChat(); };
if(CLAN.site) refreshFrame(); // the first frame was built before the Clan / NPCs knew the player (no-op otherwise)
if(typeof spawnTownBots==='function') spawnTownBots();
addEventListener('resize',resize); resize(); hud(); updBrain();
if(S.blue){ $('bBlue').textContent='☀ Wake Mori'; }
setTownVisible(atGuild()); SW.update(player.pos.x,player.pos.z,999);
(S.jobs||[]).forEach(j=>{ if(!j||!j.kind||!j.what) return; if(j.kind==='tf'&&!TF.KINDS[String(j.what).split('|')[0]]){ log('Dropped a broken terraform job from the save.'); return; } jobs.push({kind:j.kind,what:j.what,id:S.nid++}); });
if(window.TRACK) TRACK.repairIds(S);
S.inv=(S.inv||[]).map(it=>{ if(it&&!it.id) it.id=(window.TRACK?TRACK.alloc(S):('i'+(S.nid++))); if(window.LIFECYCLE) LIFECYCLE.prepare(it, S.nid); return it; });
if(window.LIFECYCLE&&LIFECYCLE.wearFix) LIFECYCLE.wearFix(S.inv);
if(!store.get(SAVE_KEY)) setTimeout(help,400);
addEventListener('beforeunload',()=>{ if(window.__resetting) return; tfFinishCur(); save(); }); document.addEventListener('visibilitychange',()=>{ if(document.hidden){ if(window.__resetting) return; tfFinishCur(); if(window.IDLEBUILD) IDLEBUILD.stampSeen(); save(); } else { if(window.IDLEBUILD) IDLEBUILD.stampSeen(); } });
if(S.mode==='seedfall'&&window.SEEDFALL){ try{ SEEDFALL.enter(scene, T, S, player, groundY); }catch(e){ console.error(e); } }
requestAnimationFrame(frame);

/* test hook */
window.MORI_BUILD='batch10';
window.__g={ castSpellFx, placeStructure, get PLOTS(){return PLOTS;}, get guildRoads(){return guildRoads;}, get S(){return S;}, get dun(){return dun;}, W, get target(){return curTarget&&curTarget.label;}, stats, get dl(){return DELROTH_LINES[delroth.line];}, get jobs(){return jobs;}, get cur(){return curJob;}, get mode(){return mode;}, get mobs(){return mobs;}, get chests(){return chests;}, built, player, mori, camera,
  step:(sec,dt)=>{ dt=dt||0.05; for(let t=0;t<sec;t+=dt){ updateSky(dt); step(dt); } hud(); render(dayNow); }, queueJob, acceptSuggestion, openCreator, closeCreator, selectChar, enterDungeon, leaveDungeon, attack, openChest, benchUI, craftItem, lootRoll, rarity, charLevel, dollShop, outpostShop, goBlue, wakeMori, renderBar, useSlot,
  setCam:(y,p,d)=>{ camYaw=y; camPitch=p; camDist=d; }, setCr:(y,p,d,f)=>{ crYaw=y; crPitch=p; crDist=d; crFocus=f; }, teleport:(x,z)=>{ player.pos.set(x,0,z); }, CRAFT, save,
  SW, PL, get guildId(){ return guildId; }, stageOf, travelTo, openGlobe, closeGlobe, applySeed, advanceRegion, seedCandidate, programmedCount, renderSeedPanel, cityModal, get globeOpen(){ return globeOpen; }, makeSuggestion, delroth, TF, PERF, QUAL, applyQuality, perfLine, queueTF, tfSuggestion, sendChat:(v)=>{ $('chatIn').value=v; sendChat(); }, renderJobs, restAtCamp, startNow:(kind,what)=>{ if(curJob&&!curJob.plan){ if(curJob.target&&curJob.target.claimed){ curJob.target.ready=true; curJob.target.claimed=false; } curJob=null; mori.path=[]; } startJob({kind,what,id:S.nid++}); return curJob; }, dunRoomAt, armorInfo, get dunName(){ return dunName; }, renderer, scene, GA:GATHERING, IMP:IMPOSTORS, CLAN, TS, killMob, foeAttack, drink, renderBag, missing, spend, BREWS, FORGES, queueCleanse, get curRegion(){ return curRegion(); }, get dayNow(){ return dayNow; }, enterFlagship, leaveFlagship, applyItemFx, regionAct, takeHive,
  NPCS, NPCBOTS:window.NPCBOTS, QUESTS, MORICHAT, MEMORY, LORE, DREADLORD, IDLEBUILD, TREASURY, HERBAL, STATIONS, openNpc, npcSay, endNpc, openMoriChat, get chatNpc(){ return chatNpc; }, get benchCfg(){ return benchCfg; }, set benchCfg(v){ benchCfg=v; }, benchFit, benchOrder, crafterCL, worldStats, VOICE, moriCtx, npcCoupon, chatSend:(v)=>sendChat(v), DAY, addItem, renderQuests, renderLore, renderMemory, renderPersona, playerPersona, chatEdit, chatRegen, chatPin, charLevelQ:()=>charLevel(), noteCivic, noteRoomClear, civicProfileFor, civicHTML, pickInteract, hud, dropBrokenJob, spawnTownBots };
})();
