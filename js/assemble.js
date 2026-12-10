/* Mori assembles a building from pieces. A blueprint is a range.
   The same seed repeats. A new seed changes rooms, storeys, or the roof.
   The door faces the road when there is one, otherwise the player.
   Nothing here is copied from another game. */
(function(root){
'use strict';
const PIECES={
  foundation:{h:0.28},
  floor:{h:0.18},
  wall:{t:0.16},
  door:{w:0.95, h:2.05},
  window:{w:0.62, h:0.72, sill:0.95},
  stair:{w:0.9},
  arch:{h:0.22}
};
const STOREY=3.05;
const BLUEPRINTS={
  cottage:{id:'cottage', rooms:[1,1], storeys:[1,1], roofs:['gable'], w:[4.2,5.0], d:[3.4,4.0]},
  house:{id:'house', rooms:[1,2], storeys:[1,2], roofs:['gable','hip'], w:[4.6,6.4], d:[3.6,5.0]},
  greathall:{id:'greathall', rooms:[2,3], storeys:[1,2], roofs:['gable','hip'], w:[8.0,11.0], d:[5.0,6.6]},
  tower:{id:'tower', rooms:[1,1], storeys:[2,3], roofs:['cone'], r:[1.7,2.3], round:true},
  roundhut:{id:'roundhut', rooms:[1,1], storeys:[1,1], roofs:['cone'], r:[1.45,1.85], round:true}
};
function hash(str){ let h=2166136261; const s=String(str==null?'mori':str); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function unit(n){ let a=n|0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }
function rngOf(seed){ let n=0; return function(){ n+=1; return unit(hash(String(seed)+'|'+n)); }; }
function vary(id, seed){
  const b=BLUEPRINTS[id]||BLUEPRINTS.cottage;
  const r=rngOf(seed==null?'mori':seed);
  const span=(pair)=>pair[0]+r()*(pair[1]-pair[0]);
  const count=(pair)=>pair[0]+Math.floor(r()*(pair[1]-pair[0]+1));
  const roofs=b.roofs;
  return {id:b.id, rooms:count(b.rooms), storeys:count(b.storeys), roof:roofs[Math.floor(r()*roofs.length)],
    w:b.round?null:+span(b.w||[4,5]).toFixed(2), d:b.round?null:+span(b.d||[3,4]).toFixed(2),
    r:b.round?+span(b.r).toFixed(2):null, round:!!b.round, seed:String(seed==null?'mori':seed)};
}
/* Door faces the road. With no road, it faces the player.
   The ridge runs across the wind so a slope meets the weather. */
function windrose(opt){
  opt=opt||{};
  const face=opt.face==null?0:opt.face;
  const door=opt.roadYaw==null?face+Math.PI:opt.roadYaw;
  const wind=opt.windYaw==null?0.6:opt.windYaw;
  const sun=opt.sunYaw==null?Math.PI:opt.sunYaw;
  const along=Math.abs(Math.cos(wind))>Math.abs(Math.sin(wind))?'z':'x';
  return {door:door, ridge:wind+Math.PI/2, ridgeAlong:along, wind:wind, sun:sun};
}
function push(parts, kind, x, y, z, sx, sy, sz, rx, ry, rz){
  parts.push({kind, x, y, z, sx, sy, sz, rx:rx||0, ry:ry||0, rz:rz||0});
}
function hit(a, b){
  return Math.abs(a.x-b.x)<(a.hw+b.hw) && Math.abs(a.z-b.z)<(a.hd+b.hd) && a.y1>b.y0 && b.y1>a.y0;
}
function furniture(w, d, rooms){
  const out=[];
  out.push({id:'hearth', x:-w*0.28, z:-d*0.32, hw:0.42, hd:0.32, y0:0.28, y1:1.15});
  out.push({id:'table', x:rooms>1?w*0.18:0, z:0.15, hw:0.55, hd:0.4, y0:0.28, y1:0.95});
  return out;
}
function windowsOn(wall, spec){
  const margin=0.5;
  const len=wall.len;
  const inner=len-margin*2;
  if(inner<0.7) return [];
  const n=Math.max(1, Math.min(4, Math.floor(inner/1.7)));
  const list=[];
  for(let i=0;i<n;i++){
    const t=(i+0.5)/n;
    const along=wall.origin+margin+inner*t;
    const sill=wall.floorTop+PIECES.window.sill;
    const head=sill+PIECES.window.h;
    if(head>wall.plate-0.12) continue;
    const win={x:wall.axis==='x'?along:wall.fixed, z:wall.axis==='z'?along:wall.fixed, y:(sill+head)/2,
      sill:sill, head:head, hw:wall.axis==='x'?PIECES.window.w/2:0.08, hd:wall.axis==='z'?PIECES.window.w/2:0.08,
      y0:sill, y1:head, wall:wall.id, storey:wall.storey};
    if(wall.door && Math.abs(along-wall.doorAt)<PIECES.door.w*0.5+0.35) continue;
    if(spec.blocks.some(b=>hit(win, b))) continue;
    list.push(win);
  }
  return list;
}
function slopeY(plate, run, pitch){ return plate+(run/2)*Math.sin(pitch); }
function gable(parts, w, d, plate, pitch, overhang){
  const run=d/2+overhang, rise=run*Math.sin(pitch);
  const y=slopeY(plate, run, pitch);
  [-1,1].forEach(s=>push(parts,'roof',0,y,s*(run/2),w+overhang*2,0.12,run,s*pitch,0,0));
  push(parts,'ridge',0,plate+rise,0,w+overhang,0.12,0.14);
  return {kind:'gable', rise:rise, plate:plate, covers:w+overhang*2};
}
function hip(parts, w, d, plate, pitch, overhang){
  const run=Math.min(w,d)/2+overhang, rise=run*Math.sin(pitch), y=slopeY(plate, run, pitch);
  push(parts,'roof',0,y,0,w+overhang*2,0.12,d+overhang*2,pitch*0.65,0,0);
  push(parts,'ridge',0,plate+rise,0,w*0.45,0.12,0.16);
  return {kind:'hip', rise:rise, plate:plate, slopes:4, covers:Math.max(w,d)+overhang};
}
function cone(parts, r, plate){
  const h=Math.max(1.1, r*0.95);
  push(parts,'cone',0,plate+h/2,0,r+0.28,h,r+0.28);
  return {kind:'cone', rise:h, plate:plate, r:r+0.28};
}
function compose(plan, rose){
  plan=plan||vary('cottage','mori');
  rose=rose||windrose({});
  const parts=[];
  const pitch=28*Math.PI/180;
  const overhang=0.35;
  if(plan.round){
    const r=plan.r||1.8, storeys=plan.storeys||1;
    const plate=storeys*STOREY;
    push(parts,'foundation',0,0.14,0,r*2+0.3,0.28,r*2+0.3);
    const door={x:0, z:r, y:0.28+PIECES.door.h/2, w:PIECES.door.w, h:PIECES.door.h, bottom:0.28, top:0.28+PIECES.door.h, face:'+z'};
    push(parts,'door',door.x,door.y,door.z+0.04,door.w*0.8,door.h,0.08);
    push(parts,'arch',0,door.top+0.08,r,door.w+0.3,PIECES.arch.h,0.2);
    const windows=[];
    for(let s=0;s<storeys;s++){
      const floorTop=s*STOREY+0.28;
      push(parts,'floor',0,s*STOREY+0.1,0,r*1.7,0.16,r*1.7);
      const n=8;
      for(let i=0;i<n;i++){
        const a=i/n*Math.PI*2;
        const x=Math.cos(a)*r, z=Math.sin(a)*r;
        if(s===0&&Math.abs(Math.atan2(z,x)-Math.PI/2)<0.45) continue;
        push(parts,'wall',x,floorTop+1.15,z,0.7,2.3,0.16,0, -a, 0);
        if(Math.abs(Math.atan2(z,x)-Math.PI/2)<0.5) continue;
        const sill=floorTop+PIECES.window.sill, head=sill+PIECES.window.h;
        if(head<plate-0.1){
          windows.push({x:x, z:z, y:(sill+head)/2, sill:sill, head:head, storey:s, wall:'ring'});
          push(parts,'window',x, (sill+head)/2, z, 0.4, PIECES.window.h, 0.08, 0, -a, 0);
        }
      }
    }
    const roof=cone(parts, r, plate);
    if(storeys>1) push(parts,'stair', r*0.35, STOREY*0.5, -r*0.2, PIECES.stair.w, STOREY, 0.9);
    return {id:plan.id, seed:plan.seed, rooms:1, storeys:storeys, round:true, r:r, roof:roof, rose:rose,
      door:door, windows:windows, parts:parts, furniture:[], plate:plate, height:plate+roof.rise,
      footprint:{w:r*2, d:r*2}, yaw:rose.door};
  }
  const w=plan.w||4.8, d=plan.d||3.8, rooms=plan.rooms||1, storeys=plan.storeys||1;
  const plate=storeys*STOREY;
  const blocks=furniture(w, d, rooms);
  if(storeys>1) blocks.push({id:'stair', x:-w/2+0.7, z:-d/2+0.7, hw:0.55, hd:0.7, y0:0.2, y1:plate});
  push(parts,'foundation',0,0.14,0,w+0.4,0.28,d+0.36);
  const doorBottom=0.28;
  const door={x:0, z:d/2, y:doorBottom+PIECES.door.h/2, w:PIECES.door.w, h:PIECES.door.h, bottom:doorBottom, top:doorBottom+PIECES.door.h, face:'+z'};
  push(parts,'door',door.x,door.y,door.z+0.05,door.w*0.86,door.h,0.08);
  push(parts,'arch',door.x,door.top+0.06,d/2,door.w+0.28,PIECES.arch.h,0.18);
  const windows=[];
  function addWall(wall){ windowsOn(wall, {blocks:blocks}).forEach(win=>{ windows.push(win); push(parts,'window',win.x,win.y,win.z,PIECES.window.w,PIECES.window.h,0.08); }); }
  for(let s=0;s<storeys;s++){
    const floorTop=s*STOREY+0.28;
    const top=s===storeys-1;
    const wallH=top?Math.max(2.4, plate-floorTop):2.4;
    const wallY=floorTop+wallH/2;
    push(parts,'floor',0,s*STOREY+0.1,0,w-0.2,PIECES.floor.h,d-0.2);
    const wallPlate=floorTop+wallH;
    addWall({id:'front', axis:'x', origin:-w/2, len:w, fixed:d/2, floorTop:floorTop, plate:wallPlate, storey:s, door:s===0, doorAt:0});
    addWall({id:'back', axis:'x', origin:-w/2, len:w, fixed:-d/2, floorTop:floorTop, plate:wallPlate, storey:s});
    addWall({id:'left', axis:'z', origin:-d/2, len:d, fixed:-w/2, floorTop:floorTop, plate:wallPlate, storey:s});
    addWall({id:'right', axis:'z', origin:-d/2, len:d, fixed:w/2, floorTop:floorTop, plate:wallPlate, storey:s});
    push(parts,'wall',0,wallY,-d/2,w-0.3,wallH,PIECES.wall.t);
    push(parts,'wall',-w/2,wallY,0,PIECES.wall.t,wallH,d-0.4);
    push(parts,'wall',w/2,wallY,0,PIECES.wall.t,wallH,d-0.4);
  }
  const sideH=storeys===1?Math.max(2.5, plate-doorBottom):2.5;
  const sideY=doorBottom+sideH/2;
  const side=(w-door.w)/2-0.12;
  if(side>0.3){
    push(parts,'wall',-(door.w/2+side/2),sideY,d/2,side,sideH,PIECES.wall.t);
    push(parts,'wall',(door.w/2+side/2),sideY,d/2,side,sideH,PIECES.wall.t);
  }
  if(rooms>1){
    const cuts=rooms-1;
    for(let i=1;i<=cuts;i++){
      const x=-w/2+w*i/rooms;
      push(parts,'wall',x,1.35,-d*0.18,PIECES.wall.t,2.2,d*0.42);
      push(parts,'wall',x,1.35,d*0.22,PIECES.wall.t,2.2,d*0.28);
      push(parts,'arch',x,2.15,0,0.22,PIECES.arch.h,1.15);
    }
  }
  if(storeys>1) push(parts,'stair',-w/2+0.75,STOREY*0.55,-d/2+0.7,PIECES.stair.w,STOREY-0.2,1.1);
  let roof;
  if(plan.roof==='hip') roof=hip(parts,w,d,plate,pitch,overhang);
  else if(rose.ridgeAlong==='z'){
    const run=w/2+overhang, rise=run*Math.sin(pitch), y=slopeY(plate, run, pitch);
    [-1,1].forEach(s=>push(parts,'roof',s*(run/2),y,0,run,0.12,d+overhang*2,0,0,s*pitch));
    push(parts,'ridge',0,plate+rise,0,0.14,0.12,d+overhang);
    roof={kind:'gable', rise:rise, plate:plate, covers:d+overhang*2, along:'z'};
  } else roof=gable(parts,w,d,plate,pitch,overhang);
  blocks.filter(b=>b.id!=='stair').forEach(b=>push(parts,b.id==='hearth'?'foundation':'floor',b.x,0.45,b.z,b.hw*2,0.32,b.hd*2));
  return {id:plan.id, seed:plan.seed, rooms:rooms, storeys:storeys, round:false, w:w, d:d, roof:roof, rose:rose,
    door:door, windows:windows, parts:parts, furniture:blocks, plate:plate, height:plate+roof.rise,
    footprint:{w:w, d:d}, yaw:rose.door};
}
function audit(spec){
  const problems=[];
  if(!spec||!spec.parts) return {ok:false, problems:['empty']};
  const found=spec.parts.some(p=>p.kind==='foundation');
  const floored=spec.parts.some(p=>p.kind==='floor');
  const roofed=spec.roof&&spec.roof.rise>0;
  if(!found) problems.push('foundation');
  if(!floored) problems.push('floor');
  if(!roofed) problems.push('roof');
  if(!spec.door||spec.door.bottom<0.2||spec.door.face!=='+z') problems.push('door');
  spec.windows.forEach(win=>{
    if(win.sill<1.0) problems.push('sill');
    if(win.head>spec.plate-0.05) problems.push('head');
    spec.furniture.forEach(f=>{ if(hit(win,f)) problems.push('blocked'); });
  });
  if(spec.roof.kind==='cone'&&spec.roof.r+0.01<spec.r) problems.push('cone');
  if(spec.roof.kind!=='cone'&&spec.roof.covers+0.01<Math.min(spec.w,spec.d)) problems.push('cover');
  if(spec.rooms>1&&!spec.parts.some(p=>p.kind==='arch')) problems.push('arch');
  if(spec.storeys>1&&!spec.parts.some(p=>p.kind==='stair')) problems.push('stair');
  const fronts=spec.windows.filter(w=>w.wall==='left'&&w.storey===0).map(w=>w.z).sort((a,b)=>a-b);
  if(fronts.length>2){
    const step=fronts[1]-fronts[0];
    for(let i=2;i<fronts.length;i++) if(Math.abs((fronts[i]-fronts[i-1])-step)>0.15) problems.push('spacing');
  }
  return {ok:!problems.length, problems:problems};
}
function walls(spec){
  if(!spec) return [];
  if(spec.round){
    const r=spec.r||1.8, n=8, gap=0.7, out=[];
    for(let i=0;i<n;i++){
      const a0=i/n*Math.PI*2, a1=(i+1)/n*Math.PI*2;
      const mid=(a0+a1)/2;
      if(Math.abs(Math.atan2(Math.sin(mid), Math.cos(mid))-Math.PI/2)<gap) continue;
      out.push([Math.cos(a0)*r, Math.sin(a0)*r, Math.cos(a1)*r, Math.sin(a1)*r]);
    }
    return out;
  }
  const w=spec.w||4.8, d=spec.d||3.8, gap=(spec.door&&spec.door.w)||1.1, z=d/2;
  return [[-w/2,-d/2,w/2,-d/2],[-w/2,-d/2,-w/2,d/2],[w/2,-d/2,w/2,d/2],[-w/2,z,-gap/2,z],[gap/2,z,w/2,z]];
}
function placeInFront(origin, face, spec){
  origin=origin||{x:0,z:0};
  face=face||0;
  const depth=spec&&spec.round?spec.r:(spec&&spec.d?spec.d/2:2);
  const dist=depth+6;
  return {x:origin.x+Math.sin(face)*dist, z:origin.z+Math.cos(face)*dist, yaw:face+Math.PI};
}
root.ASSEMBLE={PIECES, BLUEPRINTS, STOREY, vary, windrose, compose, audit, walls, placeInFront, hash, unit};
if(typeof module!=='undefined'&&module.exports) module.exports=root.ASSEMBLE;
})(typeof window!=='undefined'?window:globalThis);
