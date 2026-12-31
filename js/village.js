/* One door for the village loop. The page calls this. The pieces stay separate.
   Stockpile, elder, contracts, regard, tithe, and the workshop. */
(function(root){
'use strict';
const S=()=>root.STOCKPILE, E=()=>root.ELDER, C=()=>root.CONTRACTS, R=()=>root.REPUTATION, T=()=>root.TITHE, W=()=>root.WORKSHOP;
function migrate(save){
  if(!save) return save;
  S().migrate(save);
  R().migrate(save);
  if(!save.village.contracts) save.village.contracts=[];
  if(save.village.day==null) save.village.day=0;
  if(!save.village.tree) save.village.tree=['charter'];
  return save;
}
function town(save, id){ return S().ensure(save, id||'guild'); }
function specialty(id){ return String(id)==='guild'?'merchant':'adventurer'; }
function ensureContract(save, id, hasHall){
  const list=save.village.contracts;
  let c=list.find(x=>x.town===String(id)&&x.stage);
  if(!c){
    const t=town(save, id);
    const offer=E().offer(t);
    c=C().blank({town:id, specialty:hasHall?'merchant':specialty(id), kind:hasHall?'deliver':'clear', item:offer.item||'oak_beam', qty:offer.qty||40});
    if(!hasHall){ const a=E().adventurer(false); c.kind=a.kind; c.item=a.item; c.qty=a.qty; c.specialty='adventurer'; }
    list.push(c);
  }
  return c;
}
function quote(save, id, item, qty){
  const t=town(save, id);
  qty=qty||1;
  const each=S().price(t, item);
  const mul=R().priceMul(R().ensure(save), id);
  const paid=Math.round(each*qty*mul*100)/100;
  return {each, mul, paid, purse:t.coin||0, can:paid<=(t.coin||0)+1e-6};
}
function sell(save, id, item, qty){
  const t=town(save, id);
  const have=(save.reag&&save.reag[item])||0;
  qty=Math.min(qty|0, have);
  if(qty<1) return {ok:false, why:'you do not have that'};
  const q=quote(save, id, item, qty);
  if(!q.can) return {ok:false, why:'the town cannot pay '+q.paid+' gold', paid:0, quote:q};
  const deal=S().sell(t, item, qty);
  if(!deal.ok) return deal;
  const paid=q.paid;
  save.reag[item]-=qty;
  if(save.reag[item]<=0) delete save.reag[item];
  save.gold=Math.round(((save.gold||0)+paid)*100)/100;
  return {ok:true, paid, each:deal.each, quote:q};
}
function craft(save, recipeId){
  const list=W().RECIPES||[];
  const r=list.find(x=>x.id===recipeId);
  if(!r) return {ok:false, why:'unknown recipe'};
  if(r.cap) return {ok:false, cap:true, why:'The village stops at black powder and Greek fire. That is the ceiling, not a bench job.'};
  if(!save.reag) save.reag={};
  if(!save.inv) save.inv=[];
  const label=id=>id.replace(/_/g,' ');
  function have(id){
    let n=save.reag[id]|0;
    save.inv.forEach(it=>{ if(it&&(it.rid===id||it.reagent===id)) n+=it.qty!=null?it.qty:1; });
    return n;
  }
  for(const k in r.in){ if(have(k)<r.in[k]) return {ok:false, why:'Your pack is short of '+label(k)+'. Need '+r.in[k]+', you have '+have(k)+'.'}; }
  const took=[];
  function take(id, qty){
    let left=qty;
    const fromBag=Math.min(left, save.reag[id]|0);
    if(fromBag){ save.reag[id]-=fromBag; left-=fromBag; if(save.reag[id]<=0) delete save.reag[id]; }
    for(let i=save.inv.length-1;i>=0&&left>0;i--){
      const it=save.inv[i];
      if(!it||(it.rid!==id&&it.reagent!==id)) continue;
      const q=it.qty!=null?it.qty:1;
      const t=Math.min(left, q);
      left-=t;
      if(q-t<=0) save.inv.splice(i,1);
      else it.qty=q-t;
    }
    took.push(qty+' '+label(id));
  }
  for(const k in r.in) take(k, r.in[k]);
  const made=[];
  for(const k in r.out){ save.reag[k]=(save.reag[k]|0)+r.out[k]; made.push(r.out[k]+' '+ (W().RECIPES?r.name:label(k))); }
  const note='Made '+r.name+'. Took '+took.join(', ')+' from your pack. You now hold '+(save.reag[Object.keys(r.out)[0]]||0)+'.';
  return {ok:true, recipe:r.id, out:r.out, name:r.name, note};
}
function deliver(save, id, ctx){
  const c=(save.village.contracts||[]).find(x=>x.id===id);
  if(!c) return {ok:false, why:'no such contract'};
  ctx=ctx||{};
  if(c.kind==='clear'){
    const need=c.needClears!=null?c.needClears:((save.clears||0)+1);
    c.needClears=need;
    const cleared=(save.clears||0)>=need||(save.roomClears||0)>(c.needRooms||0)||!!c.cleared||!!ctx.cleared;
    if(!cleared) return {ok:false, why:'clear the threats on the road first'};
    c.cleared=true;
  }
  if(c.kind==='recover'){
    const item=(save.inv||[]).find(it=>it&&it.id===c.item);
    if(!item) return {ok:false, why:'bring the stolen item named on the poster'};
    if(root.THEFT){
      const rec=root.THEFT.recover(save, c.id, item, 'you');
      if(!rec.ok) return rec;
      save.inv=save.inv.filter(it=>it!==item);
      save.gold=Math.round(((save.gold||0)+(rec.paid||0))*100)/100;
      c.stage='done';
      return {ok:true, stage:'done', done:1, paid:rec.paid, exposed:rec.exposed};
    }
  }
  if(c.stage==='player'&&c.kind==='deliver'){
    const have=(save.reag&&save.reag[c.item])||0;
    if(have<c.qty) return {ok:false, why:'short of '+c.item};
    save.reag[c.item]-=c.qty;
    S().ensure(save, c.town).items[c.item]=(S().ensure(save, c.town).items[c.item]||0)+c.qty;
  }
  const hit=C().handIn(c, {cleared:!!c.cleared, item:ctx.item});
  if(hit.ok&&c.kind==='clear'&&!c.paid){
    c.paid=true;
    const reward=c.reward||10;
    save.gold=Math.round(((save.gold||0)+reward)*100)/100;
    hit.reward=reward;
  }
  return hit;
}
function onDay(save, id, hasHall){
  migrate(save);
  save.village.day=(save.village.day||0)+1;
  const day=save.village.day;
  const t=town(save, id);
  const notes=[];
  W().list().forEach(r=>{ if(!r.cap) S().produce(t, r); });
  if(root.FOLK){
    const key=String(id);
    if(!save.village.folk) save.village.folk={};
    if(!save.village.folk[key]) save.village.folk[key]=root.FOLK.roster(key, t.pop||36);
    root.FOLK.tick(save.village.folk[key], t, (day*8)%24, false);
    if(root.TRADES){
      const staffed=root.TRADES.staff(save.village.folk[key], t.pop||save.village.folk[key].length);
      root.TRADES.produce(staffed.assignment, t);
      t.services=staffed.open;
      if(staffed.missing.length) notes.push('no '+staffed.missing[0]);
      if(!staffed.open.smith) notes.push('no repairs');
    }
  }
  if(root.HAMLETS){
    if(!save.village.hamlets) save.village.hamlets=[root.HAMLETS.fresh('Briar','human')];
    save.village.hamlets.forEach(h=>{
      const y=root.HAMLETS.year(h);
      t.items=t.items||{};
      t.items.grain=(t.items.grain|0)+y.tithe;
      notes.push('tithe '+y.tithe);
    });
  }
  if(root.RUMOR&&t.gossip){
    const tell={id:'wash', text:'news from the washhouse', weight:1};
    const step=root.RUMOR.carry(tell, Math.min(30, day*4), day);
    t.rumor=step.faded?'':step.text;
    if(step.faded) notes.push('rumor faded');
  }
  if(S().income) S().income(t);
  T().apply(t);
  if((t.coin||0)<20) t.coin=80;
  if(root.THEFT) root.THEFT.surface(save, day);
  ensureContract(save, id, hasHall);
  save.village.contracts.forEach(c=>{
    if(c.town!==String(id)) return;
    const run=C().runCaravan(t, c, day);
    if(run.slow) notes.push('research slowed');
    if(run.ok&&c.specialty==='adventurer'){
      const hit=C().collateral(()=>((day*17+c.qty)%100)/100);
      if(hit){ t.happiness=Math.max(0,(t.happiness|0)-1); notes.push(hit.note); }
    }
  });
  return {day, notes};
}
function answer(save, id, hasHall){
  migrate(save);
  const t=town(save, id);
  let line=E().say(t, {hasHall:!!hasHall});
  if(root.LEGEND){ const extra=root.LEGEND.mention(save); if(extra) line+=' '+extra; }
  if(root.RAIDS){ const watch=root.RAIDS.elderLine(); if(watch) line+=' '+watch; }
  return line;
}
function elderHTML(save, id, hasHall){
  migrate(save);
  const t=town(save, id);
  const who=E().nameFor(id);
  const o=E().offer(t);
  const steps=E().nextSteps(t, {hasHall});
  const adv=E().adventurer(hasHall);
  const rumor=root.LEGEND?root.LEGEND.mention(save):'';
  let h='<p><b>'+who+'</b></p><p>'+o.text+'</p>';
  if(rumor) h+='<p>'+rumor+'</p>';
  if(adv) h+='<p>'+adv.text+'</p>';
  h+='<div class="sec">What next</div><ul>'+steps.map(s=>'<li>'+s+'</li>').join('')+'</ul>';
  if(root.TRADES){
    const folk=save.village&&save.village.folk&&save.village.folk[String(id)];
    const staffed=root.TRADES.staff(folk||[], (t.pop|0)||(folk?folk.length:10));
    const gap=staffed.missing.slice(0,4);
    const lay=root.TRADES.layout({x:0,z:0,wind:'east',stream:{x:14,z:6}}, Math.max(16, (folk&&folk.length)||(t.pop|0)||16));
    const places=lay.map(b=>b.id+' '+b.place).join(', ');
    const rung=root.LADDER?root.LADDER.next(0):null;
    h+='<div class="sec">Town work</div><p class="small">Tier '+staffed.tier.name+'. '+(gap.length?('Nobody covers '+gap.join(', ')+'. No smith means no repairs.'):'Every trade this town can ask for has someone.')+'</p><p class="small">'+places+'.</p>'+(rung?'<p class="small">Next station: '+rung.name+' at skill '+rung.skill+'.</p>':'');
  }
  h+='<div class="sec">Sell into the stockpile</div>';
  const reag=save.reag||{};
  const ids=Object.keys(reag).filter(k=>reag[k]>0);
  const page=Math.max(0, save.village.sellPage|0);
  const pageSize=8;
  const pages=Math.max(1, Math.ceil(ids.length/pageSize));
  const slice=ids.slice(page*pageSize, page*pageSize+pageSize);
  h+=slice.length?slice.map(k=>{
    const q=quote(save, id, k, 1);
    const label=(root.ELDER&&ELDER.label?ELDER.label(k):k.replace(/_/g,' '));
    return '<div class="row"><span>'+label+' ×'+reag[k]+' · '+q.paid+' gp</span><button type="button" data-sell="'+k+'">'+(q.can?'Sell 1':'Town cannot pay')+'</button></div>';
  }).join(''):'<p class="small">Nothing in the bag to sell.</p>';
  if(ids.length>pageSize) h+='<div class="row"><button type="button" data-sellpage="'+(page>0?page-1:0)+'">Previous goods</button><span class="small">Page '+(page+1)+' of '+pages+'</span><button type="button" data-sellpage="'+Math.min(pages-1,page+1)+'">More goods</button></div>';
  h+='<div class="sec">Workshop</div>';
  W().list().forEach(r=>{
    h+='<div class="row"><span>'+r.name+(r.cap?' (ceiling)':'')+'</span>';
    if(!r.cap) h+='<button type="button" data-craft="'+r.id+'">Make</button>';
    h+='</div>';
  });
  if(root.RECIPES&&root.RECIPES.panel) h+=root.RECIPES.panel(save);
  return h;
}
function boardHTML(save, id, hasHall){
  migrate(save);
  ensureContract(save, id, hasHall!==false&&String(id)==='guild');
  const spec=String(id)==='guild'?'merchant':'adventurer';
  const rows=C().board(save.village.contracts, spec, id);
  const tree=(save.village.tree||[]).join(', ');
  const townName=(save._townNames&&save._townNames[id])||((root.ELDER&&ELDER.nameFor)?ELDER.nameFor(id):('town '+id));
  let h='<p>Shared tree: '+tree+'. This board keeps to '+spec+' work for '+townName+'.</p>';
  function jobLine(c){
    const item=c.kind==='clear'?'road threats':c.kind==='recover'?('stolen '+(c.itemName||'goods')):((root.ELDER&&ELDER.label)?ELDER.label(c.item):String(c.item||'').replace(/_/g,' '));
    const stage=c.stage==='board'?'posted':c.stage==='caravan'?'caravan':c.stage;
    return c.kind+' · '+item+' ×'+c.qty+' · '+stage+' · '+c.done+'/'+C().NEED+' · '+townName;
  }
  h+=rows.length?rows.map(c=>'<div class="row"><span>'+jobLine(c)+'</span><button type="button" data-contract="'+c.id+'">Record</button></div>').join(''):'<p class="small">Nothing on the board yet. Deliver the elder\'s first job.</p>';
  if(root.THEFT){
    const posters=root.THEFT.boardRows(save, id);
    if(posters.length) h+='<div class="sec">Reward posters</div>'+posters.map(p=>'<div class="row theftPoster"><span>Wanted: return '+p.itemName+' · reward '+p.reward+' gp</span><button type="button" data-recover="'+p.id+'">Return goods</button><button type="button" data-hire="'+p.id+'">Hire recovery</button></div>').join('');
  }
  const player=(save.village.contracts||[]).filter(c=>c.town===String(id)&&c.stage==='player');
  if(player.length) h+='<div class="sec">Your first job</div>'+player.map(c=>'<div class="row"><span>'+(c.kind==='clear'?'clear the road threats':(((root.ELDER&&ELDER.label)?ELDER.label(c.item):c.item)+' ×'+c.qty))+'</span><button type="button" data-contract="'+c.id+'">'+(c.kind==='clear'?'Report clear':'Deliver')+'</button></div>').join('');
  return h;
}
function cityName(save, id){
  if(save&&save._townNames&&save._townNames[id]) return save._townNames[id];
  if(root.PLANET&&PLANET.cityState){ try{ return PLANET.cityState(+id).name; }catch(e){} }
  return (root.ELDER&&ELDER.nameFor)?ELDER.nameFor(id):('town '+id);
}
function repHTML(save, townId){
  const rep=R().ensure(save);
  const line=bag=>Object.keys(bag).map(k=>(/^\d+$/.test(k)?cityName(save,k):k)+' '+bag[k]).join(', ')||'none yet';
  const rels=Object.keys(rep.rel).filter(k=>{
    if(townId==null||townId==='guild') return true;
    return k.split('|').indexOf(String(townId))>=0;
  }).map(k=>{
    const parts=k.split('|');
    return cityName(save, parts[0])+' and '+cityName(save, parts[1])+' '+rep.rel[k];
  }).join(', ')||'none seeded';
  return '<p>People: '+line(rep.personal)+'</p><p>Guilds: '+line(rep.guild)+'</p><p>Cities: '+line(rep.city)+'</p><p>Between cities: '+rels+'</p><p class="small">A quest can move regard by at most '+R().DAY_CAP+' in one day. Prices ease when a city likes you.</p>';
}
root.VILLAGE={migrate, town, sell, quote, craft, deliver, onDay, answer, elderHTML, boardHTML, repHTML, ensureContract};
if(typeof module!=='undefined'&&module.exports) module.exports=root.VILLAGE;
})(typeof window!=='undefined'?window:globalThis);
