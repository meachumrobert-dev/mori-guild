/* Independent lightweight townsfolk bots. Each NPC keeps a local loop:
   wander, gather, visit a building or workstation, then interact.
   Walking is speed * dt with collision resolve. Positions never jump. */
(function(root){
'use strict';
const RACES=['human','elf','dwarf','gnome','halfling','halfelf','catfolk'];
const JOBS=['farmer','smith','miner','woodcutter','merchant','guard','crafter','herbalist'];
const SKINS=[
  {skin:'#e0b48c', hair:'#3a2418', top:'#3a5a8a', armor:'#6b4a2b', boots:'#3a2a1a'},
  {skin:'#c98d6a', hair:'#8a3b1c', top:'#5a8a3a', armor:'#4a3a28', boots:'#2a2018'},
  {skin:'#f0cfb0', hair:'#e8dcb0', top:'#6a3a8a', armor:'#3a3048', boots:'#2a2430'},
  {skin:'#e2b48f', hair:'#d94f8a', top:'#c45a28', armor:'#5a3b22', boots:'#3a2418'},
  {skin:'#8a9a6a', hair:'#151515', top:'#2f4a7a', armor:'#26262c', boots:'#111114'},
  {skin:'#c88a4a', hair:'#7a4a22', top:'#7a2a3a', armor:'#3a2a1a', boots:'#1a1410'}
];
function hash(str){ let h=2166136261; const s=String(str||'bot'); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rngOf(seed){ let n=hash(seed); return function(){ n=n+0x6D2B79F5|0; let t=Math.imul(n^n>>>15,1|n); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function lookFor(id, i){
  const race=RACES[i%RACES.length];
  const skin=SKINS[i%SKINS.length];
  const H=root.HERO;
  const base=H&&H.params?H.params(race, skin):Object.assign({race, name:'Townsfolk'}, skin);
  base.name=id;
  base.hairStyle=race==='elf'||race==='halfelf'?'long':'short';
  return base;
}
function stationsFrom(frame){
  const out=[];
  const A=(frame&&frame.A)||{x:0,z:0};
  out.push({kind:'well', x:(frame&&frame.settlement&&frame.settlement.civic&&frame.settlement.civic.x)||A.x, z:(frame&&frame.settlement&&frame.settlement.civic&&frame.settlement.civic.z)||A.z});
  ((frame&&frame.housePlots)||[]).forEach((p,i)=>out.push({kind:p.role==='work'?'work':'house', x:p.x, z:p.z, i}));
  ((frame&&frame.settlement&&frame.settlement.farms)||[]).forEach((f,i)=>out.push({kind:'farm', x:f.x, z:f.z, i}));
  (frame&&frame.targets||[]).forEach(t=>{
    if(t.kind==='farm'||t.kind==='dock'||t.kind==='yard'||t.kind==='camp'||t.kind==='city') out.push({kind:t.kind, x:t.x, z:t.z});
  });
  if(frame&&frame.keep) out.push({kind:'keep', x:A.x, z:A.z-10});
  return out;
}
function pickGoal(bot, stations, rand){
  const roll=rand();
  let kind='wander';
  if(roll<0.28) kind='gather';
  else if(roll<0.58) kind='visit';
  else if(roll<0.78) kind='interact';
  const pool=(stations||[]).filter(s=>{
    if(kind==='gather') return s.kind==='farm'||s.kind==='well';
    if(kind==='visit'||kind==='interact') return s.kind==='house'||s.kind==='work'||s.kind==='keep'||s.kind==='dock'||s.kind==='yard';
    return true;
  });
  const spot=pool.length?pool[Math.floor(rand()*pool.length)]:null;
  if(spot) return {kind, x:spot.x+(rand()-0.5)*2.2, z:spot.z+(rand()-0.5)*2.2, wait:1.2+rand()*2.4};
  const a=rand()*Math.PI*2, r=6+rand()*16;
  return {kind:'wander', x:bot.home.x+Math.cos(a)*r, z:bot.home.z+Math.sin(a)*r, wait:0.6+rand()*1.4};
}
function walkToward(bot, dt, colliders){
  const g=bot.goal; if(!g) return 0;
  const dx=g.x-bot.x, dz=g.z-bot.z, dist=Math.hypot(dx,dz);
  if(dist<0.18){ bot.walking=false; return 0; }
  const step=Math.min(dist, (bot.speed||2.1)*dt);
  bot.x+=dx/dist*step;
  bot.z+=dz/dist*step;
  bot.yaw=Math.atan2(dx, dz);
  bot.walking=true;
  if(root.COLLIDE&&colliders) root.COLLIDE.resolve(bot, bot.radius||0.38, colliders);
  return step;
}
function tickBot(bot, dt, stations, colliders){
  bot.t=(bot.t||0)+dt;
  if(bot.wait>0){
    bot.wait-=dt;
    bot.walking=false;
    if(bot.wait<=0) bot.goal=pickGoal(bot, stations, bot.rand);
    return bot;
  }
  if(!bot.goal) bot.goal=pickGoal(bot, stations, bot.rand);
  const moved=walkToward(bot, dt, colliders);
  const dist=Math.hypot((bot.goal.x-bot.x), (bot.goal.z-bot.z));
  if(dist<0.22){
    bot.walking=false;
    bot.wait=bot.goal.wait||1.2;
    bot.act=bot.goal.kind;
    bot.visits=(bot.visits||0)+1;
    if(bot.goal.kind==='gather') bot.gathered=(bot.gathered||0)+1;
    bot.goal=null;
  }
  bot.lastStep=moved;
  return bot;
}
function spawnList(opt){
  opt=opt||{};
  const seed=String(opt.seed||'mori')+'|'+String(opt.region||0);
  const rand=rngOf(seed);
  const n=Math.max(4, Math.min(opt.count||8, 12));
  const home=opt.home||{x:0,z:0};
  const bots=[];
  for(let i=0;i<n;i++){
    const id='folk-'+opt.region+'-'+i;
    const a=rand()*Math.PI*2, r=4+rand()*10;
    bots.push({
      id, i, job:JOBS[i%JOBS.length],
      look:lookFor(id, i),
      home:{x:home.x, z:home.z},
      x:home.x+Math.cos(a)*r,
      z:home.z+Math.sin(a)*r,
      yaw:a, speed:1.7+rand()*0.7, radius:0.38,
      walking:false, wait:rand()*1.5, act:'wander',
      rand:rngOf(seed+'|'+i), visits:0, gathered:0, t:0, lastStep:0
    });
  }
  return bots;
}
function simulate(bots, dt, stations, colliders, steps){
  steps=steps||1;
  for(let s=0;s<steps;s++) (bots||[]).forEach(b=>tickBot(b, dt, stations, colliders));
  return bots;
}

let live=null;
function clearLive(){
  if(!live) return;
  if(live.root&&live.root.parent) live.root.parent.remove(live.root);
  live=null;
}
function bodyFor(T, bot){
  const H=root.HERO;
  if(H&&H.build){
    const g=H.build(bot.look);
    g.name='npcbot_'+bot.id;
    g.userData.npcbot=true;
    g.userData.noCull=true;
    return g;
  }
  const g=new T.Group(); g.name='npcbot_'+bot.id;
  const m=new T.Mesh(new T.CapsuleGeometry(0.22, 0.7, 4, 8), new T.MeshLambertMaterial({color:bot.look.top||'#5a8a3a'}));
  m.position.y=0.7; g.add(m); g.userData.npcbot=true; return g;
}
function enter(host){
  clearLive();
  if(!host||!host.THREE||!host.scene) return null;
  const T=host.THREE;
  const frame=host.frame||{};
  const home=frame.A||{x:0,z:0};
  const bots=spawnList({seed:host.seed, region:host.region, home, count:host.count||8});
  const group=new T.Group(); group.name='npcbots'; host.scene.add(group);
  bots.forEach(b=>{
    b.mesh=bodyFor(T, b);
    group.add(b.mesh);
  });
  live={T, host, bots, root:group, stations:stationsFrom(frame), t:0};
  placeAll();
  return live;
}
function placeAll(){
  if(!live) return;
  const hAt=live.host.heightAt||function(){ return 0; };
  live.bots.forEach(b=>{
    if(!b.mesh) return;
    const y=hAt(b.x, b.z);
    b.mesh.position.set(b.x, y, b.z);
    b.mesh.rotation.y=b.yaw||0;
    if(root.HERO&&root.HERO.animate) root.HERO.animate(b.mesh, live.t, b.walking?1:0);
  });
}
function update(dt){
  if(!live) return;
  live.t+=dt||0.016;
  const frame=live.host.frame;
  if(frame) live.stations=stationsFrom(frame);
  const colliders=(frame&&frame.colliders)||live.host.colliders||{};
  live.bots.forEach(b=>tickBot(b, dt||0.016, live.stations, colliders));
  placeAll();
}
function leave(){ clearLive(); }
function current(){ return live; }
function snapshot(){
  if(!live) return [];
  return live.bots.map(b=>({id:b.id, x:b.x, z:b.z, walking:!!b.walking, act:b.act, job:b.job, visits:b.visits, lastStep:b.lastStep}));
}

root.NPCBOTS={RACES, JOBS, lookFor, stationsFrom, pickGoal, walkToward, tickBot, spawnList, simulate, enter, update, leave, current, snapshot};
if(typeof module!=='undefined'&&module.exports) module.exports=root.NPCBOTS;
})(typeof window!=='undefined'?window:globalThis);
