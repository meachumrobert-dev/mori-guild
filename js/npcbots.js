/* Independent lightweight townsfolk bots. Each NPC keeps a local loop:
   pick a town task, walk a collision-aware waypoint path, finish the task
   unless the carried item is dropped. Walking is speed * dt. Positions never jump. */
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
function doorOf(plot){
  const yaw=plot.yaw||0;
  const dist=Math.max(plot.d||3.4, plot.w||4)*0.5+1.35;
  return {x:plot.x+Math.sin(yaw)*dist, z:plot.z+Math.cos(yaw)*dist};
}
function blockedAt(x, z, colliders, r){
  r=r||0.38;
  const C=root.COLLIDE;
  if(!C||!colliders) return false;
  const p={x:x, z:z};
  C.resolve(p, r, colliders);
  return Math.hypot(p.x-x, p.z-z)>0.04;
}
function reachable(x, z, colliders){
  if(!blockedAt(x, z, colliders, 0.38)) return {x:x, z:z};
  for(let k=0;k<12;k++){
    const a=k/12*Math.PI*2;
    const nx=x+Math.cos(a)*1.8, nz=z+Math.sin(a)*1.8;
    if(!blockedAt(nx, nz, colliders, 0.38)) return {x:nx, z:nz};
  }
  return {x:x+2.2, z:z};
}
function stationsFrom(frame){
  const out=[];
  const A=(frame&&frame.A)||{x:0,z:0};
  const colliders=(frame&&frame.colliders)||{};
  const civic=(frame&&frame.settlement&&frame.settlement.civic)||A;
  const well=reachable(civic.x+1.8, civic.z+1.8, colliders);
  out.push({kind:'well', x:well.x, z:well.z});
  ((frame&&frame.housePlots)||[]).forEach((p,i)=>{
    const d=doorOf(p);
    const spot=reachable(d.x, d.z, colliders);
    out.push({kind:p.role==='work'?'work':'house', x:spot.x, z:spot.z, i, door:true});
  });
  ((frame&&frame.settlement&&frame.settlement.farms)||[]).forEach((f,i)=>{
    const door=f.door||{x:f.x, z:f.z+(f.d||4)*0.5+1.4};
    const spot=reachable(door.x, door.z, colliders);
    out.push({kind:'farm', x:spot.x, z:spot.z, i, crop:f.crop});
  });
  (frame&&frame.targets||[]).forEach(t=>{
    if(t.kind==='farm'||t.kind==='dock'||t.kind==='yard'||t.kind==='camp'||t.kind==='city'){
      const spot=reachable(t.x, t.z, colliders);
      out.push({kind:t.kind, x:spot.x, z:spot.z});
    }
  });
  if(frame&&frame.keep){
    const spot=reachable(A.x, A.z-2.2, colliders);
    out.push({kind:'keep', x:spot.x, z:spot.z});
  }
  if(frame&&frame.A){
    const mkt=reachable(A.x+4, A.z+3, colliders);
    out.push({kind:'market', x:mkt.x, z:mkt.z});
  }
  return out;
}
function canWalk(x, z, colliders){
  return !blockedAt(x, z, colliders, 0.34);
}
function planPath(x, z, tx, tz, colliders, lanes){
  const tile=2;
  const cell=(px,pz)=>[Math.floor(px/tile), Math.floor(pz/tile)];
  const key=(a,b)=>a+','+b;
  const [sx,sz]=cell(x,z), [gx,gz]=cell(tx,tz);
  const q=[[sx,sz]], prev=new Map();
  prev.set(key(sx,sz), null);
  const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  let found=null, guard=0;
  while(q.length&&guard++<900){
    const cur=q.shift();
    if(cur[0]===gx&&cur[1]===gz){ found=cur; break; }
    for(let i=0;i<dirs.length;i++){
      const nx=cur[0]+dirs[i][0], nz=cur[1]+dirs[i][1], k=key(nx,nz);
      if(prev.has(k)) continue;
      const wx=(nx+0.5)*tile, wz=(nz+0.5)*tile;
      if(!canWalk(wx, wz, colliders) && !(nx===gx&&nz===gz)) continue;
      prev.set(k, cur);
      q.push([nx,nz]);
    }
  }
  const pts=[];
  if(found){
    let step=found;
    const chain=[];
    while(step){ chain.push(step); step=prev.get(key(step[0],step[1])); }
    chain.reverse();
    chain.forEach(c=>pts.push({x:(c[0]+0.5)*tile, z:(c[1]+0.5)*tile}));
  } else if(lanes&&lanes.length){
    pts.push({x:x, z:z});
    pts.push({x:(x+tx)/2, z:(z+tz)/2});
  } else {
    pts.push({x:x, z:z});
  }
  pts.push({x:tx, z:tz});
  return pts;
}
function pickTask(bot, stations, rand, town){
  const stock=(town&&town.stock)||{};
  const needTimber=(stock.timber||0)<6;
  const needFood=(stock.food||0)<8;
  let kind='visit';
  if(bot.carry) kind='deliver';
  else if(needFood||rand()<0.34) kind='haul-crop';
  else if(needTimber||rand()<0.5) kind='haul-timber';
  else if(rand()<0.7) kind='visit';
  else kind='wander';
  const pool=(stations||[]).filter(s=>{
    if(kind==='haul-crop') return s.kind==='farm';
    if(kind==='haul-timber') return s.kind==='work'||s.kind==='dock'||s.kind==='yard';
    if(kind==='deliver') return s.kind==='market'||s.kind==='keep'||s.kind==='work';
    if(kind==='visit') return s.kind==='house'||s.kind==='work'||s.kind==='keep'||s.kind==='dock'||s.kind==='well';
    return true;
  });
  const spot=pool.length?pool[Math.floor(rand()*pool.length)]:null;
  if(spot) return {kind:kind, x:spot.x, z:spot.z, wait:1.1+rand()*1.8, crop:spot.crop, station:spot.kind};
  const a=rand()*Math.PI*2, r=6+rand()*14;
  return {kind:'wander', x:bot.home.x+Math.cos(a)*r, z:bot.home.z+Math.sin(a)*r, wait:0.6+rand()*1.2};
}
function pickGoal(bot, stations, rand){
  return pickTask(bot, stations, rand, null);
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
function followPath(bot, dt, colliders){
  if(!bot.path||!bot.path.length) return walkToward(bot, dt, colliders);
  const wp=bot.path[0];
  bot.goal=bot.goal||{x:wp.x,z:wp.z};
  bot.goal.x=wp.x; bot.goal.z=wp.z;
  const moved=walkToward(bot, dt, colliders);
  if(Math.hypot(wp.x-bot.x, wp.z-bot.z)<0.28) bot.path.shift();
  return moved;
}
function noteAnomaly(bot, kind, extra){
  bot.anomalies=bot.anomalies||[];
  const row={kind:kind, x:bot.x, z:bot.z, t:bot.t||0, extra:extra||''};
  bot.anomalies.push(row);
  if(root.BUGBOX&&live&&live.host&&live.host.save){
    try{ root.BUGBOX.logAnomaly(live.host.save, {text:'Town bot '+bot.id+' '+kind+(extra?': '+extra:''), region:live.host.region, x:bot.x, z:bot.z, source:'bot'}); }catch(e){}
  }
  return row;
}
function reserveKey(task){
  return (task&&task.kind||'')+':'+(task&&task.x||0).toFixed(1)+':'+(task&&task.z||0).toFixed(1);
}
function tickBot(bot, dt, stations, colliders, town){
  bot.t=(bot.t||0)+dt;
  if(bot.wait>0){
    bot.wait-=dt;
    bot.walking=false;
    if(bot.wait<=0 && !bot.carry){
      bot.task=null;
      bot.goal=null;
      bot.path=null;
    }
    return bot;
  }
  if(bot.carry && (!bot.task || bot.task.kind!=='deliver')){
    const market=(stations||[]).find(s=>s.kind==='market')||(stations||[])[0];
    bot.task={kind:'deliver', x:market.x, z:market.z, wait:1.2, station:'market'};
    bot.path=planPath(bot.x, bot.z, bot.task.x, bot.task.z, colliders);
    bot.goal={x:bot.task.x, z:bot.task.z, wait:bot.task.wait, kind:bot.task.kind};
  }
  if(!bot.task){
    bot.task=pickTask(bot, stations, bot.rand, town);
    const key=reserveKey(bot.task);
    if(live&&live.reserved&&live.reserved[key]&&live.reserved[key]!==bot.id){
      bot.task=pickTask(bot, stations, bot.rand, town);
    }
    if(live&&live.reserved) live.reserved[reserveKey(bot.task)]=bot.id;
    bot.path=planPath(bot.x, bot.z, bot.task.x, bot.task.z, colliders, live&&live.lanes);
    bot.goal={x:bot.task.x, z:bot.task.z, wait:bot.task.wait, kind:bot.task.kind};
    bot.stuck=0;
    bot.lastX=bot.x; bot.lastZ=bot.z;
  }
  const before={x:bot.x, z:bot.z};
  const moved=followPath(bot, dt, colliders);
  const progress=Math.hypot(bot.x-before.x, bot.z-before.z);
  if(progress<0.01 && bot.walking){
    bot.stuck=(bot.stuck||0)+dt;
    if(bot.stuck>1.4){
      noteAnomaly(bot, 'stuck walking', bot.task&&bot.task.kind);
      const alt=reachable(bot.task.x+(bot.rand()-0.5)*3, bot.task.z+(bot.rand()-0.5)*3, colliders);
      bot.task.x=alt.x; bot.task.z=alt.z;
      bot.path=planPath(bot.x, bot.z, alt.x, alt.z, colliders);
      bot.stuck=0;
    }
  } else bot.stuck=0;
  const dest=bot.task;
  const dist=Math.hypot(dest.x-bot.x, dest.z-bot.z);
  if(dist<0.45 && (!bot.path||!bot.path.length)){
    bot.walking=false;
    bot.wait=dest.wait||1.2;
    bot.act=dest.kind;
    bot.visits=(bot.visits||0)+1;
    if(dest.kind==='haul-crop'||dest.kind==='haul-timber'||dest.kind==='gather'){
      bot.gathered=(bot.gathered||0)+1;
      if(!bot.carry){
        const name=dest.kind==='haul-timber'?'Timber bundle':'Crop basket';
        bot.carry={id:'carry-'+bot.id+'-'+(bot.gathered), name:name, kind:'quest', value:1, owner:null};
      }
    }
    if(dest.kind==='deliver'&&bot.carry){
      bot.delivered=(bot.delivered||0)+1;
      bot.carry=null;
    }
    if(live&&live.reserved) delete live.reserved[reserveKey(dest)];
    bot.task=null;
    bot.goal=null;
    bot.path=null;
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
      rand:rngOf(seed+'|'+i), visits:0, gathered:0, t:0, lastStep:0,
      carry:null, path:null, task:null, stuck:0, memory:[]
    });
  }
  return bots;
}
function simulate(bots, dt, stations, colliders, steps, town){
  steps=steps||1;
  for(let s=0;s<steps;s++) (bots||[]).forEach(b=>tickBot(b, dt, stations, colliders, town));
  return bots;
}

let live=null;
function clearLive(){
  if(!live) return;
  if(live.root&&live.root.parent) live.root.parent.remove(live.root);
  if(live.carryRoot&&live.carryRoot.parent) live.carryRoot.parent.remove(live.carryRoot);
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
function carryMesh(T, bot){
  const m=new T.Mesh(new T.BoxGeometry(0.28,0.22,0.28), new T.MeshLambertMaterial({color:bot.carry&&/Timber/.test(bot.carry.name)?'#8a5a2a':'#c2a15a'}));
  m.name='carry_'+bot.id;
  m.userData.carry=true;
  return m;
}
function persistable(bot){
  return {
    id:bot.id, i:bot.i, job:bot.job, look:bot.look, home:bot.home,
    x:bot.x, z:bot.z, yaw:bot.yaw, speed:bot.speed, radius:bot.radius,
    walking:!!bot.walking, wait:bot.wait||0, act:bot.act, visits:bot.visits||0,
    gathered:bot.gathered||0, delivered:bot.delivered||0, t:bot.t||0,
    carry:bot.carry||null, path:bot.path||null, task:bot.task||null,
    stuck:bot.stuck||0, memory:bot.memory||[]
  };
}
function restoreBot(row, i, seed){
  const bot=Object.assign({}, row);
  bot.rand=rngOf(String(seed)+'|'+i);
  bot.look=bot.look||lookFor(bot.id, i);
  bot.home=bot.home||{x:0,z:0};
  bot.radius=bot.radius||0.38;
  bot.speed=bot.speed||2;
  return bot;
}
function enter(host){
  const saved=host&&host.saved;
  clearLive();
  if(!host||!host.THREE||!host.scene) return null;
  const T=host.THREE;
  const frame=host.frame||{};
  const home=frame.A||{x:0,z:0};
  let bots;
  if(saved&&saved.length) bots=saved.map((row,i)=>restoreBot(row, i, String(host.seed)+'|'+host.region));
  else bots=spawnList({seed:host.seed, region:host.region, home, count:host.count||8});
  const group=new T.Group(); group.name='npcbots'; host.scene.add(group);
  const carryRoot=new T.Group(); carryRoot.name='npcbotCarry'; host.scene.add(carryRoot);
  bots.forEach(b=>{
    b.mesh=bodyFor(T, b);
    group.add(b.mesh);
  });
  live={T, host, bots, root:group, carryRoot, stations:stationsFrom(frame), t:0, reserved:{}, lanes:(frame.curve||[])};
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
    if(b.carry){
      if(!b.carryMesh){ b.carryMesh=carryMesh(live.T, b); live.carryRoot.add(b.carryMesh); }
      b.carryMesh.visible=true;
      b.carryMesh.position.set(b.x+Math.sin(b.yaw||0)*0.35, y+0.85, b.z+Math.cos(b.yaw||0)*0.35);
    } else if(b.carryMesh) b.carryMesh.visible=false;
  });
}
function update(dt){
  if(!live) return;
  live.t+=dt||0.016;
  const frame=live.host.frame;
  if(frame) live.stations=stationsFrom(frame);
  const colliders=(frame&&frame.colliders)||live.host.colliders||{};
  const town=live.host.town||null;
  live.bots.forEach(b=>{
    tickBot(b, dt||0.016, live.stations, colliders, town);
    if(live.host.save&&root.THEFT){
      root.THEFT.remember(live.host.save, b.id, b.x, b.z, live.host.day||0, live.host.region);
    }
  });
  placeAll();
}
function leave(){ clearLive(); }
function current(){ return live; }
function snapshot(){
  if(!live) return [];
  return live.bots.map(persistable);
}
function dropCarry(botId, save, region){
  if(!live) return null;
  const bot=live.bots.find(b=>b.id===botId);
  if(!bot||!bot.carry) return null;
  const item=bot.carry;
  bot.carry=null;
  bot.task=null;
  if(save&&root.TRACK) root.TRACK.dropToGround(save, item, region, bot.x, bot.z);
  return item;
}

root.NPCBOTS={RACES, JOBS, lookFor, stationsFrom, pickGoal, pickTask, walkToward, tickBot, spawnList, simulate, enter, update, leave, current, snapshot, planPath, persistable, dropCarry, reachable, doorOf};
if(typeof module!=='undefined'&&module.exports) module.exports=root.NPCBOTS;
})(typeof window!=='undefined'?window:globalThis);
