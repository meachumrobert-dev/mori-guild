/* Versioned saves. An old local save keeps every field it already had.
   saveV 5 adds road and bridge seeds, dungeon resume fields, and a codex shape.
   Hard reset rolls a new world. What Mori knows about the player, and general
   knowledge, come back. Places, NPCs, quests, stories and claims are filed as
   a previous world. Forget everything erases that store too. */
(function(root){
'use strict';
const VERSION=5;
const MIND_KEY='mori_guild3d_mind';
const MIND=['memBook','bonds','npcMem','lore','codex','alchemy'];
function clone(v){ return v===undefined?undefined:JSON.parse(JSON.stringify(v)); }
function isCloak(it){ return !!(it&&/cloak|cape|mantle/i.test(String(it.name||''))); }
function oneCloak(inv){
  const worn=(inv||[]).filter(it=>it.equipped&&isCloak(it));
  if(worn.length<=1) return worn.length;
  worn.sort((a,b)=>(b.value||0)-(a.value||0)||String(b.name).localeCompare(String(a.name)));
  worn.slice(1).forEach(it=>{ it.equipped=false; });
  return 1;
}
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
  if(!save.spentHives||typeof save.spentHives!=='object') save.spentHives={};
  if(!save.towns||typeof save.towns!=='object') save.towns={};
  if(!save.flagship||typeof save.flagship!=='object') save.flagship={paint:'seed', roll:0, samples:[]};
  if(!save.helpCd||typeof save.helpCd!=='object') save.helpCd={};
  if(!save.bots||typeof save.bots!=='object') save.bots={};
  if(!save.bugbox||typeof save.bugbox!=='object') save.bugbox={v:1, notes:[]};
  if(!save.track||typeof save.track!=='object') save.track={v:1, items:{}, issued:{}, ground:{}, barrels:{}, bots:{}, heat:{}, memory:[], posters:[], fenced:[], cred:100};
  if(root.TRACK) root.TRACK.repairIds(save);
  if(root.LIFECYCLE&&LIFECYCLE.wearFix) LIFECYCLE.wearFix(save.inv);
  if(save.idleBuild&&save.idleBuild.finishedTold==null) save.idleBuild.finishedTold=false;
  oneCloak(save.inv);
  (save.inv||[]).forEach(it=>{ if(!it) return; const f=it.fx||{}; if(/cure light wounds/i.test(it.name||'')&&f.regen&&!f.heal){ it.fx={heal:'1d8+1'}; it.value=50; it.kind='potion'; it.cat=it.cat||'Potion'; } });
  if(!save.mode) save.mode='classic';
  save.saveV=VERSION;
  return save;
}
const PLAYER_SRC={player:1, learn:1, name:1};
const WORLD_WORD=/\b(square|town|towns|village|city|bridge|road|claim|claims|quest|quests|story|stories|guildhold|undercroft|gravenmoor|havenwall|oswin|pell|merra|grizzik|tamsin|lark|vesk|korrin|dagna|brakka|sefa|tobin|wren)\b/i;
function isPlayerMem(m, id){
  if(!m) return false;
  const src=String(m.src||'');
  if(PLAYER_SRC[src]) return true;
  if(/quest|gift|place|story|claim|npc/.test(src)) return false;
  if(WORLD_WORD.test(String(m.text||''))) return false;
  if(id&&id!=='mori'&&id!=='player'&&id!=='you') return false;
  return true;
}
function claimsOf(save){
  if(!save) return null;
  const c={};
  if(save.land) c.land=clone(save.land);
  if(save.legend) c.legend=clone(save.legend);
  if(save.village){
    const towns=save.village.towns?Object.keys(save.village.towns):[];
    if(towns.length||save.village.claims) c.village={towns:towns, claims:clone(save.village.claims)||null};
  }
  return Object.keys(c).length?c:null;
}
function partWorld(src){
  src=src||{};
  if(src.parted&&src.previous) return src;
  const keptBook={}, keptBonds={};
  const stories=[];
  const book=src.memBook||{};
  Object.keys(book).forEach(id=>{
    (book[id]||[]).forEach(m=>{
      if(isPlayerMem(m, id)){ if(!keptBook[id]) keptBook[id]=[]; keptBook[id].push(clone(m)); }
      else stories.push(Object.assign(clone(m)||{}, {npc:id, world:'previous'}));
    });
  });
  const bonds=src.bonds||{};
  const oldBonds={};
  Object.keys(bonds).forEach(id=>{
    if(id==='mori'||id==='player') keptBonds[id]=clone(bonds[id]);
    else oldBonds[id]=clone(bonds[id]);
  });
  const previous={
    label:'a previous world',
    seed:src.seed||null,
    npcs:clone(src.npcMem)||{},
    bonds:oldBonds,
    quests:clone(src.quests)||null,
    claims:clone(src.claims)||null,
    lore:clone(src.lore)||{},
    stories:stories
  };
  return {parted:true, v:VERSION, memBook:keptBook, bonds:keptBonds, alchemy:clone(src.alchemy), codex:clone(src.codex), moriMem:clone(src.moriMem)||{}, previous:previous};
}
function mindOf(save){
  const m={v:VERSION};
  MIND.forEach(k=>{ if(save&&save[k]!==undefined) m[k]=clone(save[k]); });
  return m;
}
function packReset(save){
  const m=mindOf(save);
  if(!save) return m;
  if(save.quests) m.quests=clone(save.quests);
  const claims=claimsOf(save);
  if(claims) m.claims=claims;
  if(save.seed) m.seed=save.seed;
  if(save.moriMem) m.moriMem=clone(save.moriMem);
  return m;
}
function applyMind(save, mind){
  if(!save||!mind||typeof mind!=='object') return save;
  const parted=partWorld(mind);
  save.memBook=clone(parted.memBook)||{};
  save.bonds=clone(parted.bonds)||{};
  if(parted.alchemy) save.alchemy=clone(parted.alchemy);
  if(parted.codex) save.codex=clone(parted.codex);
  save.moriMem=Object.assign({}, save.moriMem||{}, clone(parted.moriMem)||{});
  save.npcMem={};
  save.lore={};
  save.previousWorld=clone(parted.previous);
  save.newMap=true;
  return save;
}
root.SAVE={VERSION, MIND_KEY, MIND, migrate, mindOf, packReset, applyMind, partWorld, codexOf, isPlayerMem};
if(typeof module!=='undefined'&&module.exports) module.exports=root.SAVE;
})(typeof window!=='undefined'?window:globalThis);
