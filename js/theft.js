/* Ownership, witnesses, fencing, and recovery posters.
   In-game coin only. Unseen theft stays unknown. Mori is not a town witness. */
(function(root){
'use strict';
function track(){ return root.TRACK; }
function bag(save){ return track().bagOf(save); }
function heatOf(save, town){
  const t=bag(save);
  const k=String(town);
  if(!t.heat[k]) t.heat[k]={heat:0, guild:0, cred:t.cred||100};
  return t.heat[k];
}
function losClear(from, to, colliders){
  colliders=colliders||{};
  const dx=to.x-from.x, dz=to.z-from.z, dist=Math.hypot(dx,dz)||1;
  const steps=Math.max(2, Math.ceil(dist/1.2));
  for(let i=1;i<steps;i++){
    const x=from.x+dx*i/steps, z=from.z+dz*i/steps;
    const boxes=colliders.boxes||[];
    for(let b=0;b<boxes.length;b++){
      const box=boxes[b];
      const yaw=box.yaw||0, c=Math.cos(yaw), s=Math.sin(yaw);
      const lx=(x-box.x)*c+(z-box.z)*s, lz=-(x-box.x)*s+(z-box.z)*c;
      const hw=(box.hw!=null?box.hw:1)+0.1, hd=(box.hd!=null?box.hd:1)+0.1;
      if(Math.abs(lx)<hw&&Math.abs(lz)<hd) return false;
    }
  }
  return true;
}
function facingToward(npc, target){
  const yaw=npc.yaw||0;
  const want=Math.atan2((target.x-npc.x), (target.z-npc.z));
  let d=want-yaw;
  while(d>Math.PI) d-=Math.PI*2;
  while(d<-Math.PI) d+=Math.PI*2;
  return Math.abs(d)<1.2;
}
function remember(save, who, x, z, day, region){
  const t=bag(save);
  t.memory.push({who:String(who||'you'), x:x, z:z, day:day||0, region:String(region||'')});
  if(t.memory.length>48) t.memory.splice(0, t.memory.length-48);
  return t.memory;
}
function sawTheft(npc, thief, colliders){
  if(!npc||!thief) return false;
  const d=Math.hypot((npc.x||0)-(thief.x||0), (npc.z||0)-(thief.z||0));
  if(d>16) return false;
  if(!facingToward(npc, thief)) return false;
  return losClear(npc, thief, colliders);
}
function nearMemory(save, x, z, day, region){
  return (bag(save).memory||[]).filter(m=>m.region===String(region)&&Math.abs((m.day||0)-(day||0))<=1&&Math.hypot(m.x-x,m.z-z)<8);
}
function takeOwned(save, opt){
  opt=opt||{};
  const t=bag(save);
  const item=opt.item;
  if(!item) return {ok:false, why:'nothing to take'};
  const owned=!!(item.owner||opt.owner);
  if(!owned){
    item.stolen=false;
    track().stamp(save, item, opt.loc||{type:'bag'});
    return {ok:true, stolen:false, seen:false, item:item};
  }
  item.owner=item.owner||opt.owner;
  item.originTown=item.originTown||opt.town;
  const witnesses=(opt.witnesses||[]).filter(n=>sawTheft(n, opt.thief||{x:opt.x,z:opt.z,yaw:0}, opt.colliders));
  const memory=nearMemory(save, opt.x, opt.z, opt.day, opt.region);
  const seen=witnesses.length>0;
  const remembered=!seen&&memory.length>0;
  item.stolen=true;
  track().stamp(save, item, opt.loc||{type:'bag'});
  const town=String(opt.town||item.originTown||'guild');
  if(seen||remembered){
    const h=heatOf(save, town);
    h.heat=Math.min(100, (h.heat||0)+ (seen?18:8));
    report(save, {town:town, item:item, seen:seen, remembered:remembered, day:opt.day||0});
  }
  return {ok:true, stolen:true, seen:seen, remembered:remembered, unnoticed:!seen&&!remembered, item:item};
}
function report(save, ev){
  const t=bag(save);
  const poster={
    id:'p_'+(t.posters.length+1)+'_'+(ev.item&&ev.item.id||'x'),
    town:String(ev.town),
    itemId:ev.item&&ev.item.id,
    itemName:ev.item&&ev.item.name||'stolen goods',
    reward:12,
    open:true,
    fake:false,
    day:ev.day||0,
    seen:!!ev.seen
  };
  t.posters.push(poster);
  if(root.CONTRACTS&&save.village){
    save.village.contracts=save.village.contracts||[];
    save.village.contracts.push({
      id:poster.id, town:poster.town, specialty:'adventurer', kind:'recover',
      item:poster.itemId, qty:1, stage:'board', done:0, reward:poster.reward, poster:true
    });
  }
  return poster;
}
function fence(save, item, town, day){
  if(!item) return {ok:false, why:'no item'};
  const origin=String(item.originTown||'');
  const here=String(town);
  if(!item.stolen) return {ok:false, why:'that is not stolen'};
  if(origin&&origin===here) return {ok:false, why:'fences here know these goods'};
  item.fenced=true;
  item.fenceTown=here;
  item.fenceDay=day||0;
  bag(save).fenced.push({id:item.id, name:item.name, origin:origin, town:here, day:day||0, surfaced:false});
  track().locate(save, item.id, {type:'fence', town:here});
  return {ok:true, paid:Math.max(2, Math.floor((item.value||6)/3)), item:item};
}
function surface(save, day){
  const t=bag(save);
  const out=[];
  t.fenced.forEach(row=>{
    if(row.surfaced) return;
    if((day||0)-(row.day||0)<2) return;
    row.surfaced=true;
    const poster=report(save, {town:row.origin||row.town, item:{id:row.id, name:row.name}, seen:false, day:day});
    poster.traced=true;
    out.push(poster);
  });
  return out;
}
function recover(save, posterId, item, who){
  const t=bag(save);
  const poster=t.posters.find(p=>p.id===posterId&&p.open);
  if(!poster) return {ok:false, why:'no open poster'};
  if(!item||item.id!==poster.itemId) return {ok:false, why:'that is not the stolen item'};
  poster.open=false;
  item.stolen=false;
  const town=poster.town;
  const h=heatOf(save, town);
  const selfSteal=!!(item.thief&&who&&item.thief===who);
  if(selfSteal&&poster.seen){
    h.cred=Math.max(0, (h.cred||100)-25);
    t.cred=h.cred;
    if(root.REPUTATION&&save.village){
      const rep=root.REPUTATION.ensure(save);
      root.REPUTATION.shift(rep, 'city', town, -6, save.village.day||0);
    }
    return {ok:true, paid:0, exposed:true, poster:poster};
  }
  if(selfSteal&&!poster.seen){
    poster.fake=true;
    h.cred=Math.max(0, (h.cred||100)-4);
  }
  track().locate(save, item.id, {type:'returned', town:town});
  return {ok:true, paid:poster.reward||12, exposed:false, fake:!!poster.fake, poster:poster};
}
function hire(save, town, posterId){
  const poster=(bag(save).posters||[]).find(p=>p.id===posterId&&p.open);
  if(!poster) return {ok:false, why:'no poster'};
  poster.hired=true;
  poster.town=String(town||poster.town);
  return {ok:true, poster:poster, note:'An adventurer takes the recovery job. It may be the thief.'};
}
function boardRows(save, town){
  return (bag(save).posters||[]).filter(p=>p.open&&String(p.town)===String(town));
}
root.THEFT={heatOf, losClear, facingToward, remember, sawTheft, nearMemory, takeOwned, report, fence, surface, recover, hire, boardRows};
if(typeof module!=='undefined'&&module.exports) module.exports=root.THEFT;
})(typeof window!=='undefined'?window:globalThis);
