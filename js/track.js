/* Tracked world items. One id stays with an item from barrel to bag, ground,
   bot hands, stock, or a fence stall. Anonymous reagent stacks stay separate. */
(function(root){
'use strict';
const SPECIAL={obsidian_tablet:1, band_starter:1, p1:1, p2:1};
function bagOf(save){
  if(!save.track||typeof save.track!=='object') save.track={v:1, items:{}, issued:{}, ground:{}, barrels:{}, bots:{}, heat:{}, memory:[], posters:[], fenced:[], cred:100};
  const t=save.track;
  if(!t.items) t.items={};
  if(!t.issued) t.issued={};
  if(!t.ground) t.ground={};
  if(!t.barrels) t.barrels={};
  if(!t.bots) t.bots={};
  if(!t.heat) t.heat={};
  if(!Array.isArray(t.memory)) t.memory=[];
  if(!Array.isArray(t.posters)) t.posters=[];
  if(!Array.isArray(t.fenced)) t.fenced=[];
  if(t.cred==null) t.cred=100;
  return t;
}
function nidNum(id){
  const m=String(id||'').match(/^i(\d+)$/);
  return m?+m[1]:0;
}
function walkIds(save, fn){
  (save.inv||[]).forEach(it=>{ if(it&&it.id) fn(String(it.id), it); });
  const t=save.track;
  if(!t) return;
  Object.keys(t.items||{}).forEach(id=>fn(id, t.items[id]));
  Object.keys(t.ground||{}).forEach(reg=>{
    (t.ground[reg]||[]).forEach(g=>{ if(g&&g.id) fn(String(g.id), g); if(g&&g.item&&g.item.id) fn(String(g.item.id), g.item); });
  });
  Object.keys(t.barrels||{}).forEach(reg=>{
    (t.barrels[reg]||[]).forEach(b=>{
      (b.items||[]).forEach(it=>{ if(it&&it.id) fn(String(it.id), it); });
    });
  });
  Object.keys(t.bots||{}).forEach(reg=>{
    (t.bots[reg]||[]).forEach(b=>{ if(b&&b.carry&&b.carry.id) fn(String(b.carry.id), b.carry); });
  });
}
function usedSet(save){
  const used={};
  walkIds(save, id=>{ used[id]=1; });
  const t=save.track;
  if(t&&t.issued) Object.keys(t.issued).forEach(id=>{ used[id]=1; });
  return used;
}
function raiseNid(save){
  let max=save.nid||1;
  walkIds(save, id=>{ const n=nidNum(id); if(n>=max) max=n+1; });
  save.nid=Math.max(save.nid||1, max);
  return save.nid;
}
function alloc(save, prefer){
  bagOf(save);
  raiseNid(save);
  const used=usedSet(save);
  if(prefer&&SPECIAL[prefer]){ save.track.issued[prefer]=1; return prefer; }
  if(prefer&&!used[prefer]&&/^i\d+$/.test(prefer)){
    save.track.issued[prefer]=1;
    const n=nidNum(prefer); if(n>=(save.nid||1)) save.nid=n+1;
    return prefer;
  }
  let id='i'+(save.nid||1);
  while(used[id]||SPECIAL[id]){ save.nid=(save.nid||1)+1; id='i'+save.nid; }
  save.nid=(save.nid||1)+1;
  save.track.issued[id]=1;
  return id;
}
function stamp(save, it, loc){
  if(!it) return it;
  bagOf(save);
  if(!it.id) it.id=alloc(save);
  else if(!SPECIAL[it.id]){
    const rec=save.track.items[it.id];
    if(rec&&rec.item&&rec.item!==it&&rec.name&&it.name&&rec.name!==it.name) it.id=alloc(save);
  }
  save.track.issued[it.id]=1;
  const rec=save.track.items[it.id]||{id:it.id};
  rec.name=it.name||rec.name;
  rec.kind=it.kind||rec.kind;
  rec.owner=it.owner!=null?it.owner:rec.owner||null;
  rec.originTown=it.originTown||rec.originTown||null;
  rec.stolen=!!(it.stolen||rec.stolen);
  rec.loc=loc||rec.loc||{type:'bag'};
  rec.item=it;
  save.track.items[it.id]=rec;
  it.owner=rec.owner;
  it.originTown=rec.originTown;
  it.stolen=rec.stolen;
  return it;
}
function locate(save, id, loc){
  const t=bagOf(save);
  const rec=t.items[id];
  if(rec) rec.loc=loc;
  return rec;
}
function repairIds(save){
  if(!save) return save;
  bagOf(save);
  raiseNid(save);
  const seen={};
  const remap={};
  function take(it){
    if(!it) return;
    const old=it.id?String(it.id):'';
    if(old&&SPECIAL[old]&&!seen[old]){ seen[old]=1; save.track.issued[old]=1; return; }
    if(old&&!seen[old]){ seen[old]=1; save.track.issued[old]=1; const n=nidNum(old); if(n>=(save.nid||1)) save.nid=n+1; return; }
    const next=alloc(save);
    if(old) remap[old]=(remap[old]||[]).concat([next]);
    it.id=next;
    seen[next]=1;
  }
  (save.inv||[]).forEach(take);
  Object.keys(save.track.ground||{}).forEach(reg=>{ (save.track.ground[reg]||[]).forEach(g=>{ if(g.item) take(g.item); else take(g); }); });
  Object.keys(save.track.barrels||{}).forEach(reg=>{ (save.track.barrels[reg]||[]).forEach(b=>{ (b.items||[]).forEach(take); }); });
  if(save.bars&&save.bars.pages){
    save.bars.pages.forEach(page=>{
      (page||[]).forEach(slot=>{
        if(!slot||slot.type!=='item'||!slot.id) return;
        const hits=(save.inv||[]).filter(it=>it&&it.id===slot.id);
        if(hits.length===1) return;
        const mapped=remap[slot.id];
        if(mapped&&mapped.length===1) slot.id=mapped[0];
      });
    });
  }
  (save.inv||[]).forEach(it=>stamp(save, it, {type:'bag'}));
  return save;
}
function uniqueIds(save){
  const ids=[];
  const dup=[];
  const seen={};
  (save.inv||[]).forEach(it=>{
    if(!it||!it.id) return;
    ids.push(it.id);
    if(seen[it.id]) dup.push(it.id);
    seen[it.id]=1;
  });
  return {ids, dup, ok:dup.length===0&&ids.length===(save.inv||[]).filter(Boolean).length};
}
function dropToGround(save, it, region, x, z){
  bagOf(save);
  stamp(save, it, {type:'ground', region:String(region), x:x, z:z});
  const key=String(region);
  if(!save.track.ground[key]) save.track.ground[key]=[];
  save.track.ground[key].push({id:it.id, x:x, z:z, item:it, owner:it.owner||null, stolen:!!it.stolen});
  return it;
}
function takeGround(save, region, id){
  const key=String(region);
  const list=(save.track.ground&&save.track.ground[key])||[];
  const i=list.findIndex(g=>g&&g.id===id);
  if(i<0) return null;
  const g=list.splice(i,1)[0];
  locate(save, id, {type:'bag'});
  return g.item||g;
}
function ensureBarrels(save, region, town, spots){
  bagOf(save);
  const key=String(region);
  if(save.track.barrels[key]&&save.track.barrels[key].length) return save.track.barrels[key];
  const list=[];
  (spots||[]).forEach((s,i)=>{
    const owned=i%2===0;
    const item={id:alloc(save), name:owned?'Town ledger crate':'Loose travel crate', kind:'trinket', value:4, owner:owned?('town:'+town):null, originTown:String(town), stolen:false};
    stamp(save, item, {type:'barrel', region:key, barrel:'b'+i});
    list.push({id:'b'+i, x:s.x, z:s.z, owner:item.owner, town:String(town), items:[item], empty:false});
  });
  save.track.barrels[key]=list;
  return list;
}
function takeBarrel(save, region, barrelId){
  const list=(bagOf(save).barrels[String(region)]||[]);
  const b=list.find(x=>x.id===barrelId);
  if(!b||b.empty||!(b.items&&b.items.length)) return {ok:false, why:'empty'};
  const it=b.items.shift();
  b.empty=!(b.items&&b.items.length);
  return {ok:true, item:it, barrel:b, owned:!!b.owner};
}
function restockBarrel(save, region, barrelId, item){
  const list=(bagOf(save).barrels[String(region)]||[]);
  const b=list.find(x=>x.id===barrelId);
  if(!b) return false;
  b.items=b.items||[];
  b.items.push(item);
  b.empty=false;
  stamp(save, item, {type:'barrel', region:String(region), barrel:barrelId});
  return true;
}
root.TRACK={SPECIAL, bagOf, alloc, stamp, locate, repairIds, uniqueIds, dropToGround, takeGround, ensureBarrels, takeBarrel, restockBarrel, raiseNid, usedSet};
if(typeof module!=='undefined'&&module.exports) module.exports=root.TRACK;
})(typeof window!=='undefined'?window:globalThis);
