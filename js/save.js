/* Versioned saves. An old local save keeps every field it already had.
   saveV 4 adds road and bridge seeds, dungeon resume fields, and a codex shape.
   Hard reset rolls a new world. Mori's memory, what you have learned, and the
   Codex live in a separate store and come back, unless you forget everything. */
(function(root){
'use strict';
const VERSION=4;
const MIND_KEY='mori_guild3d_mind';
const MIND=['memBook','bonds','npcMem','lore','codex','alchemy'];
function clone(v){ return v===undefined?undefined:JSON.parse(JSON.stringify(v)); }
function codexOf(c){
  if(!c) return {seen:{}};
  if(Array.isArray(c)){ const seen={}; c.forEach(id=>{ if(id) seen[id]=1; }); return {seen:seen}; }
  if(typeof c!=='object') return {seen:{}};
  if(c.seen&&typeof c.seen==='object'&&!Array.isArray(c.seen)) return c;
  const seen={};
  Object.keys(c).forEach(k=>{ if(k!=='v'&&c[k]) seen[k]=1; });
  c.seen=seen;
  return c;
}
function dunOf(dun, seed){
  const out=dun&&typeof dun==='object'&&!Array.isArray(dun)?dun:{};
  Object.keys(out).forEach(name=>{
    const d=out[name];
    if(!d||typeof d!=='object'||Array.isArray(d)) return;
    if(!Array.isArray(d.dead)) d.dead=[];
    if(!Array.isArray(d.open)) d.open=[];
    if(!Array.isArray(d.tm)) d.tm=[];
    if(d.rested==null) d.rested=false;
    if(d.lvl==null) d.lvl=1;
    if(!d.layoutSeed) d.layoutSeed=(seed||'mori')+'|'+name;
  });
  return out;
}
/* raw is the save as it was stored. A fresh roll may already have filled
   roadSeed; raw tells us the old file never had one, so we derive it. */
function migrate(save, raw){
  if(!save||typeof save!=='object') return save;
  const src=raw&&typeof raw==='object'?raw:save;
  if(!save.seed) save.seed=src.seed||'mori';
  if(!src.roadSeed) save.roadSeed=save.seed+':road';
  if(!src.bridgeSeed) save.bridgeSeed=save.seed+':bridge';
  if(!Array.isArray(save.inv)) save.inv=[];
  if(!Array.isArray(save.structs)) save.structs=[];
  if(!Array.isArray(save.jobs)) save.jobs=[];
  if(!save.worlds||typeof save.worlds!=='object'||Array.isArray(save.worlds)) save.worlds={};
  if(!save.buffs||typeof save.buffs!=='object') save.buffs={};
  if(!save.player||typeof save.player!=='object') save.player={x:0,z:8,yaw:0};
  save.dun=dunOf(save.dun, save.seed);
  save.codex=codexOf(save.codex);
  if(!save.memBook||typeof save.memBook!=='object'||Array.isArray(save.memBook)) save.memBook={};
  if(!save.bonds||typeof save.bonds!=='object'||Array.isArray(save.bonds)) save.bonds={};
  if(!save.npcMem||typeof save.npcMem!=='object'||Array.isArray(save.npcMem)) save.npcMem={};
  if(!save.lore||typeof save.lore!=='object'||Array.isArray(save.lore)) save.lore={};
  if(!save.alchemy||typeof save.alchemy!=='object'||Array.isArray(save.alchemy)) save.alchemy={known:{}, gather:0, mix:0};
  if(!save.alchemy.known||typeof save.alchemy.known!=='object') save.alchemy.known={};
  if(!save.roads||typeof save.roads!=='object') save.roads={bridge:null};
  save.saveV=VERSION;
  return save;
}
function mindOf(save){
  const m={v:VERSION};
  MIND.forEach(k=>{ if(save&&save[k]!==undefined) m[k]=clone(save[k]); });
  return m;
}
function applyMind(save, mind){
  if(!save||!mind||typeof mind!=='object') return save;
  MIND.forEach(k=>{ if(mind[k]!==undefined) save[k]=clone(mind[k]); });
  return save;
}
root.SAVE={VERSION, MIND_KEY, MIND, migrate, mindOf, applyMind, codexOf};
if(typeof module!=='undefined'&&module.exports) module.exports=root.SAVE;
})(typeof window!=='undefined'?window:globalThis);
