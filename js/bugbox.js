/* In-game Bug & Suggestion Box. Local save, copy, JSON export, and a
   prefilled issue link. A future server can plug in through setEndpoint.
   This pass never opens a network connection. */
(function(root){
'use strict';
const KEY='mori_guild3d_bugbox';
let endpoint=null;
function store(){
  try{ return JSON.parse((root.localStorage&&localStorage.getItem(KEY))||'null'); }catch(e){ return null; }
}
function write(box){
  try{ if(root.localStorage) localStorage.setItem(KEY, JSON.stringify(box)); }catch(e){}
  return box;
}
function fresh(){ return {v:1, notes:[], endpoint:null}; }
function ensure(save){
  if(save){
    if(!save.bugbox||typeof save.bugbox!=='object') save.bugbox=fresh();
    if(!Array.isArray(save.bugbox.notes)) save.bugbox.notes=[];
    return save.bugbox;
  }
  const cur=store()||fresh();
  if(!Array.isArray(cur.notes)) cur.notes=[];
  return cur;
}
function setEndpoint(url){ endpoint=url||null; return endpoint; }
function getEndpoint(){ return endpoint; }
function submit(save, note){
  const box=ensure(save);
  const row={
    id:'n'+(box.notes.length+1)+'_'+Date.now(),
    kind:note.kind||'bug',
    text:String(note.text||'').slice(0,2000),
    region:note.region||'',
    x:note.x, z:note.z,
    build:note.build||root.MORI_BUILD||'batch10',
    source:note.source||'player',
    t:note.t||Date.now()
  };
  box.notes.unshift(row);
  if(box.notes.length>80) box.notes.length=80;
  if(!save) write(box);
  return row;
}
function logAnomaly(save, note){
  note=note||{};
  note.kind=note.kind||'anomaly';
  note.source=note.source||'bot';
  return submit(save, note);
}
function exportJSON(save){
  return JSON.stringify(ensure(save), null, 2);
}
function issueUrl(note, repo){
  repo=repo||'meachumrobert-dev/mori-guild';
  const title=encodeURIComponent((note.kind||'bug')+': '+(note.text||'').slice(0,72));
  const body=encodeURIComponent([
    note.text||'',
    '',
    'Region: '+(note.region||''),
    'Place: '+(note.x!=null?Number(note.x).toFixed(1):'?')+', '+(note.z!=null?Number(note.z).toFixed(1):'?'),
    'Build: '+(note.build||''),
    'Source: '+(note.source||'player')
  ].join('\n'));
  return 'https://github.com/'+repo+'/issues/new?title='+title+'&body='+body;
}
function copyText(save){
  return ensure(save).notes.map(n=>'['+n.kind+'] '+n.text+' @ '+n.region+' '+n.x+','+n.z+' '+n.build).join('\n');
}
root.BUGBOX={KEY, fresh, ensure, submit, logAnomaly, exportJSON, issueUrl, copyText, setEndpoint, getEndpoint};
if(typeof module!=='undefined'&&module.exports) module.exports=root.BUGBOX;
})(typeof window!=='undefined'?window:globalThis);
