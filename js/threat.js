/* Area danger: region tier, town safety and patrols, Coilblight, and
   grave-miasma. Crossovers raise the rating and pick a fog palette.
   Rare +4 over-tier dungeon mouths post a Guild close-down quest. */
(function(root){
'use strict';
const MIASMA=['#8a1830','#6a2a8a','#2a3a8a'];
const PLAGUE=['#d4c040','#4aaa3a','#9ec8d8'];
function hash(s){ let h=2166136261; String(s).split('').forEach(c=>{ h^=c.charCodeAt(0); h=Math.imul(h,16777619); }); return h>>>0; }
function areaTier(opt){
  opt=opt||{};
  const stage=opt.stage|0;
  const dist=Math.max(0, opt.distKm||0);
  let t=0;
  if(stage>=2) t=1;
  if(stage>=3) t=2;
  if(stage>=4) t=3;
  if(dist>40) t=Math.max(t, 2);
  if(dist>90) t=Math.max(t, 3);
  if(dist>160) t=Math.max(t, 4);
  if(opt.deep) t=Math.max(t, 4);
  return Math.max(0, Math.min(6, t+(opt.plus|0)));
}
function safety(opt){
  opt=opt||{};
  let s=0.35;
  if(opt.walls) s+=0.2;
  if(opt.garrison) s+=0.15;
  if(opt.light) s+=0.1;
  if(opt.cleared) s+=0.1;
  if(opt.patrol) s+=0.2;
  if(opt.blight) s-=0.25;
  if(opt.miasma) s-=0.2;
  return Math.max(0, Math.min(1, s));
}
function rating(opt){
  opt=opt||{};
  const tier=areaTier(opt);
  const safe=safety(opt);
  const unpatrolled=safe<0.45?1:0;
  const blight=opt.blight?1:0;
  const miasma=opt.miasma?1:0;
  const stack=unpatrolled+blight+miasma;
  const score=tier+unpatrolled+blight*1.2+miasma*1.2+(stack>=2?1:0);
  return {tier, safety:safe, unpatrolled:!!unpatrolled, blight:!!blight, miasma:!!miasma, stack, score:+score.toFixed(2),
    label:'Area tier '+tier+(unpatrolled?' · unpatrolled':'')+(blight?' · blight':'')+(miasma?' · miasma':'')};
}
function fogPalette(opt){
  const r=rating(opt);
  if(r.blight&&r.miasma) return {kind:'crossover', colors:MIASMA.concat(PLAGUE), layered:true};
  if(r.miasma) return {kind:'miasma', colors:MIASMA.slice(), layered:false};
  if(r.blight) return {kind:'plague', colors:PLAGUE.slice(), layered:false};
  return {kind:'none', colors:[], layered:false};
}
function spawnTable(base, opt){
  const r=rating(opt);
  const table=(base||[]).slice();
  const extra=[];
  if(r.tier>=2) extra.push('direwolf','boar');
  if(r.tier>=2&&(opt.biome==='snow'||opt.biome==='tundra')) extra.push('winterwolf');
  if(r.tier>=3) extra.push('owlbear','troll');
  if(r.miasma) extra.push('skeleton','ghoul','shadow');
  if(r.blight) extra.push('wolf','zombie');
  if(r.unpatrolled&&r.tier>=1) extra.push('wolf','goblin');
  const chance=Math.min(0.55, 0.08+r.score*0.07);
  return {table:table.concat(extra), chance, rating:r};
}
function overtier(seed, regionId, area){
  const h=hash(String(seed)+'|over|'+regionId);
  if(h%100>=7) return null;
  const tier=(area&&area.tier!=null)?area.tier:areaTier({stage:2});
  const biome=(area&&area.biome)||'wild';
  const tag=(area&&area.name)||('region '+regionId);
  return {id:'over-'+regionId, region:regionId, plus:4, level:tier+4, name:tag+' rift', biome:biome, seed:String(seed)+'|rift|'+regionId+'|'+biome, quest:'close_rift_'+regionId};
}
function magicNeed(spellLvl, enh){
  const n=Math.max(spellLvl||0, enh||0);
  if(n<=1) return {tier:0, label:'plain leather, iron, or common wood'};
  if(n<=2) return {tier:1, label:'masterwork or uncommon hide'};
  if(n<=3) return {tier:2, label:'darkwood, ironwood, or exotic hide'};
  if(n<=4) return {tier:3, label:'mithral or dragonhide'};
  return {tier:4, label:'adamantine or mythic hide'};
}
function baseCapacity(baseKey, material){
  const m=String(material||baseKey||'').toLowerCase();
  if(/adamant|myth/.test(m)) return 5;
  if(/mithral|dragon/.test(m)) return 4;
  if(/darkwood|ironwood|exotic/.test(m)) return 3;
  if(/masterwork|mw/.test(m)) return 2;
  if(/leather|iron|wood|cloak|boots|ring|amulet|hat|scroll|potion|wand|rod|staff|chain|breast/.test(m)) return 2;
  return 1;
}
root.THREAT={MIASMA, PLAGUE, areaTier, safety, rating, fogPalette, spawnTable, overtier, magicNeed, baseCapacity, hash};
if(typeof module!=='undefined'&&module.exports) module.exports=root.THREAT;
})(typeof window!=='undefined'?window:globalThis);
