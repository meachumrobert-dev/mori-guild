/* Heirloom letters. Invented in-world notes. Real archives are pattern only. */
(function(root){
'use strict';
const NOTES=[
  {kind:'love', name:'A folded letter', text:'Mira of Ashfen to her sister: the barley held. I am well. Do not wait by the south gate after dark.'},
  {kind:'grudge', name:'A blotched note', text:'The miller of Redhollow still owes the guild a winter of flour. I write it so the children will not forget the debt.'},
  {kind:'war', name:'A field dispatch', text:'Third watch, the reed war: the east ford is lost. Fall back to the barrow road. Burn nothing you can carry.'},
  {kind:'order', name:'A sealed guild order', sealed:true, text:'By the old seal: the door under the star chart opens when three clears are counted. The word is "kindling".'}
];
const RATE=5;
let addItemHook=null;
function bind(o){ addItemHook=o&&o.addItem; }
function hash(s){ let h=2166136261; String(s).split('').forEach(c=>{ h^=c.charCodeAt(0); h=Math.imul(h,16777619); }); return h>>>0; }
function fromChest(S, chestKey){
  if(!S) return null;
  const key=String(chestKey==null?((S.seed||'mori')+'|chest|'+(S.clears|0)+'|'+(S.inv||[]).length):chestKey);
  if((hash(key+'|letter')%RATE)!==0) return null;
  const held={};
  (S.inv||[]).forEach(it=>{ if(it&&it.kind==='letter'&&it.name) held[it.name]=1; });
  const fresh=NOTES.filter(n=>!held[n.name]);
  if(!fresh.length) return null;
  const n=fresh[hash(key+'|pick')%fresh.length];
  const item={name:n.name, kind:'letter', cat:'Letter', value:0, note:n.text, sealed:!!n.sealed, clears:S.clears|0, slot:null};
  if(item.sealed&&(S.clears|0)<3) item.note='The seal holds. It will open after three dungeon clears.';
  if(typeof addItemHook==='function') addItemHook(item);
  else if(typeof S.addItem==='function') S.addItem(item);
  else {
    if(!item.id) item.id='L'+(S.nid=(S.nid||1)+1);
    (S.inv||(S.inv=[])).push(item);
  }
  return item;
}
function unseal(S){
  (S.inv||[]).forEach(it=>{
    if(!it||!it.sealed) return;
    if((S.clears|0)>=3){ it.sealed=false; it.note=NOTES.filter(n=>n.sealed)[0].text; }
  });
}
function pages(){ return NOTES.map(n=>({title:n.name, body:n.text+(n.sealed?' This one starts sealed.':''), tag:n.kind})); }
root.LETTERS={NOTES, RATE, fromChest, unseal, pages, bind};
if(typeof module!=='undefined') module.exports=root.LETTERS;
})(typeof window!=='undefined'?window:global);
