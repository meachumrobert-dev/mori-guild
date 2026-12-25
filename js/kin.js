/* Peoples and beastfolk. A tribe starts near no tech. Trade and teaching
   move a method. A mix of the two is a hybrid, not a replacement. */
(function(root){
'use strict';
const PEOPLES={
  human:{span:80, tech:2, lore:'road', label:'Humaen', driftFrom:'Human'},
  dwarf:{span:400, tech:3, lore:'stone', label:'Dorv\'in', driftFrom:'Dwarven'},
  elf:{span:1000, tech:3, lore:'star', label:'Ael\'fyn', driftFrom:'Elven'},
  halfling:{span:150, tech:2, lore:'hearth', label:'Haef\'lyng', driftFrom:'Halfling'},
  gnome:{span:200, tech:3, lore:'bench', label:'Nho\'m', driftFrom:'Gnome'},
  catfolk:{span:90, tech:2, lore:'night-path', label:'Catr\'raan', driftFrom:'Catfolk'},
  gahlyn:{span:60, tech:3, lore:'coil', label:'Gahlyn', driftFrom:'Goblin'}
};
function raceLabel(key){ return (PEOPLES[key]&&PEOPLES[key].label)||String(key||''); }
const TRIBES={
  wolfkin:{tech:0, lore:'hunt-moon', biome:'forest'},
  goatkin:{tech:0, lore:'high-path', biome:'hill'},
  otterkin:{tech:0, lore:'tide-name', biome:'coast'},
  lizardkin:{tech:0, lore:'warm-mud', biome:'marsh'}
};
function trade(tribe, offer){
  if(!tribe||(offer|0)<1) return {ok:false, why:'nothing offered'};
  const next=(tribe.tech|0)+1;
  return {ok:true, tech:next, lore:tribe.lore, hybrid:offer>0&&next>0};
}
function branch(a, b){
  return {id:a+'+'+b, parents:[a,b], hybrid:true};
}
root.KIN={PEOPLES, TRIBES, trade, branch, raceLabel, star:['uneven','connected']};
if(typeof module!=='undefined'&&module.exports) module.exports=root.KIN;
})(typeof window!=='undefined'?window:globalThis);
