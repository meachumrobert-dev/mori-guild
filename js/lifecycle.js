/* Bag item lifecycle. Every insert gets an id. Slotless things stay
   slotless. Charged wands, rods, and staffs keep charges. Use enums
   from the bench match the bag. */
(function(root){
'use strict';
const SLOTLESS={wand:1, rod:1, staff:1, trinket:1, letter:1, quest:1, tablet:1, potion:1, scroll:1, thrown:1, bandage:1, salve:1};
const WEARABLE={weapon:1, armor:1, shield:1, ring:1, wondrous:1, charm:1, boots:1, cursed:1};
function wearKind(it){
  if(!it) return false;
  if(SLOTLESS[it.kind]) return false;
  if(it.kind==='wondrous'||it.kind==='charm'||it.kind==='cursed'){
    const G=root.GEAR||(typeof GEAR!=='undefined'?GEAR:null);
    const slot=G?G.slotOf(it):it.slot;
    return !!slot;
  }
  return !!WEARABLE[it.kind];
}
function bagAction(it){
  if(!it) return null;
  if(it.kind==='tablet') return 'Open';
  if(it.kind==='scroll') return 'Read';
  if(it.kind==='thrown') return 'Throw';
  if(it.kind==='bandage') return 'Bind';
  if(it.kind==='salve') return 'Apply';
  if(/oil of magic weapon/i.test(it.name||'')) return 'Apply';
  if(it.kind==='potion') return 'Drink';
  if(charged(it)) return 'Use';
  if(wearKind(it)) return it.equipped?'Unequip':'Equip';
  if(it.kind==='quest') return null;
  return 'Inspect';
}
function charged(it){
  if(!it) return false;
  if(it.kind==='wand'||it.kind==='rod'||it.kind==='staff') return true;
  if(it.use==='charges'||it.use==='wand'||it.use==='command') return true;
  if(/wand|rod|staff/i.test(it.name||'')&&/shield|barkskin|mage armor|light|cure/i.test((it.name||'')+' '+(it.spells||[]).join(' '))) return true;
  return false;
}
function initCharges(it){
  if(!it) return it;
  if(it.kind==='wand'||it.use==='wand'){ if(it.charges==null) it.charges=50; if(it.chargesLeft==null) it.chargesLeft=it.charges; }
  else if(charged(it)){ if(it.charges==null) it.charges=it.kind==='staff'?10:5; if(it.chargesLeft==null) it.chargesLeft=it.charges; }
  return it;
}
function normalizeUse(it){
  if(!it) return it;
  const u=String(it.use||'');
  if(u==='Wand (50 charges)'||u==='wand') it.use='wand';
  else if(u==='Potion (use-activated, drink)'||u==='potion') it.use='potion';
  else if(u==='Scroll (spell completion)'||u==='scroll') it.use='scroll';
  else if(/continuous/i.test(u)) it.use='continuous';
  else if(/charge/i.test(u)) it.use='charges';
  else if(/command/i.test(u)) it.use='command';
  else if(/use-activated/i.test(u)) it.use='use';
  return it;
}
function stampSlot(it){
  if(!it) return it;
  if(SLOTLESS[it.kind]){ it.slot=null; if(!wearKind(it)) it.equipped=false; return it; }
  const G=root.GEAR||(typeof GEAR!=='undefined'?GEAR:null);
  if(G) it.slot=G.slotOf(it);
  if(!it.slot) it.equipped=false;
  return it;
}
function prepare(it, nid){
  if(!it) return it;
  if(!it.id) it.id='i'+(nid||Date.now());
  normalizeUse(it);
  initCharges(it);
  stampSlot(it);
  if(root.EFFECTS) EFFECTS.price(it);
  return it;
}
function wearFix(inv){
  const G=root.GEAR||(typeof GEAR!=='undefined'?GEAR:null);
  const worn={};
  (inv||[]).forEach(it=>{
    if(!it) return;
    stampSlot(it);
    if(!it.equipped) return;
    if(!wearKind(it)||!it.slot){ it.equipped=false; return; }
    const slot=it.slot==='ring'||it.slot==='ring2'?'ring':it.slot;
    if(slot==='ring'){
      worn.ring=(worn.ring||0)+1;
      if(worn.ring>2) it.equipped=false;
      return;
    }
    if(worn[slot]) it.equipped=false;
    else worn[slot]=it;
  });
  return inv;
}
function canEquip(it){ return wearKind(it); }
root.LIFECYCLE={SLOTLESS, WEARABLE, wearKind, bagAction, charged, initCharges, normalizeUse, stampSlot, prepare, canEquip, wearFix};
if(typeof module!=='undefined'&&module.exports) module.exports=root.LIFECYCLE;
})(typeof window!=='undefined'?window:globalThis);
