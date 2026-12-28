/* Town foundations, snap-ready road ends, smooth terrain-mapped lanes,
   and autonomous settlement growth. Player help speeds the same clock. */
(function(root){
'use strict';
function hypot(x,z){ return Math.hypot(x,z); }
function ang(a,b){ return Math.atan2(Math.sin(a-b), Math.cos(a-b)); }
function seededLayout(seed, regionId, hub, roads){
  const ends=[];
  (roads||[]).forEach((seg,i)=>{
    if(!seg||seg.length<4) return;
    const yaw0=Math.atan2(seg[3]-seg[1], seg[2]-seg[0]);
    ends.push({id:'road-'+regionId+'-'+i+'-a', x:seg[0], z:seg[1], yaw:yaw0+Math.PI, road:i, end:'a'});
    ends.push({id:'road-'+regionId+'-'+i+'-b', x:seg[2], z:seg[3], yaw:yaw0, road:i, end:'b'});
  });
  return {seed:String(seed||'mori'), region:regionId, hub:hub||{x:0,z:0}, ends, snap:true};
}
function nearestEnd(layout, x, z, maxD){
  maxD=maxD==null?6:maxD;
  let best=null, bd=maxD;
  ((layout&&layout.ends)||[]).forEach(e=>{
    const d=hypot(e.x-x, e.z-z);
    if(d<bd){ bd=d; best=e; }
  });
  return best;
}
function snapSegment(layout, x0, z0, x1, z1){
  const a=nearestEnd(layout, x0, z0, 8);
  const b=nearestEnd(layout, x1, z1, 8);
  return {
    x0:a?a.x:x0, z0:a?a.z:z0,
    x1:b?b.x:x1, z1:b?b.z:z1,
    snappedA:!!a, snappedB:!!b, a, b
  };
}
function slopeAngle(heightAt, x, z){
  if(typeof heightAt!=='function') return 0;
  const e=2;
  const hx=heightAt(x+e,z)-heightAt(x-e,z);
  const hz=heightAt(x,z+e)-heightAt(x,z-e);
  return Math.atan2(Math.hypot(hx,hz), 2*e);
}
function contourStep(heightAt, x, z, tx, tz, step){
  step=step||8;
  const px=-tz, pz=tx;
  let best={x:x+tx*step, z:z+tz*step, score:1e9};
  for(let s=-2;s<=2;s++){
    const nx=x+tx*step+px*s*1.6, nz=z+tz*step+pz*s*1.6;
    const h=heightAt?heightAt(nx,nz):0;
    const h0=heightAt?heightAt(x,z):0;
    const score=Math.abs(h-h0)+Math.abs(s)*0.15;
    if(score<best.score) best={x:nx, z:nz, score};
  }
  return best;
}
function smoothPolyline(pts, rounds){
  pts=(pts||[]).map(p=>({x:p.x, z:p.z}));
  rounds=rounds==null?2:rounds;
  for(let r=0;r<rounds;r++){
    if(pts.length<3) break;
    const next=[pts[0]];
    for(let i=0;i<pts.length-1;i++){
      const a=pts[i], b=pts[i+1];
      next.push({x:a.x*0.75+b.x*0.25, z:a.z*0.75+b.z*0.25});
      next.push({x:a.x*0.25+b.x*0.75, z:a.z*0.25+b.z*0.75});
    }
    next.push(pts[pts.length-1]);
    pts=next;
  }
  return pts;
}
function stitch(segs){
  const left=(segs||[]).map(s=>s.slice());
  const lines=[];
  while(left.length){
    let cur=left.shift();
    let grew=true;
    while(grew){
      grew=false;
      for(let i=0;i<left.length;i++){
        const s=left[i];
        const d00=hypot(cur[0]-s[0], cur[1]-s[1]);
        const d01=hypot(cur[0]-s[2], cur[1]-s[3]);
        const d10=hypot(cur[cur.length-2]-s[0], cur[cur.length-1]-s[1]);
        const d11=hypot(cur[cur.length-2]-s[2], cur[cur.length-1]-s[3]);
        if(d10<1.2){ cur=cur.concat([s[2],s[3]]); left.splice(i,1); grew=true; break; }
        if(d11<1.2){ cur=cur.concat([s[0],s[1]]); left.splice(i,1); grew=true; break; }
        if(d00<1.2){ cur=[s[2],s[3]].concat(cur); left.splice(i,1); grew=true; break; }
        if(d01<1.2){ cur=[s[0],s[1]].concat(cur); left.splice(i,1); grew=true; break; }
      }
    }
    const pts=[];
    for(let i=0;i<cur.length;i+=2) pts.push({x:cur[i], z:cur[i+1]});
    lines.push(pts);
  }
  return lines;
}
function avoidPlots(pts, plots, pad){
  pad=pad==null?2.4:pad;
  return (pts||[]).map(p=>{
    let x=p.x, z=p.z;
    (plots||[]).forEach(h=>{
      const dx=x-h.x, dz=z-h.z;
      const hw=(h.w||4)/2+pad, hd=(h.d||3.4)/2+pad;
      const yaw=h.yaw||0, c=Math.cos(yaw), s=Math.sin(yaw);
      const lx=dx*c+dz*s, lz=-dx*s+dz*c;
      if(Math.abs(lx)<hw && Math.abs(lz)<hd){
        const pushX=hw-Math.abs(lx), pushZ=hd-Math.abs(lz);
        let ox=lx, oz=lz;
        if(pushX<pushZ) ox=(lx<0?-1:1)*hw;
        else oz=(lz<0?-1:1)*hd;
        x=h.x+(ox*c-oz*s);
        z=h.z+(ox*s+oz*c);
      }
    });
    return {x, z};
  });
}
function hitsPlot(pts, plots, pad){
  pad=pad==null?1.6:pad;
  let n=0;
  (pts||[]).forEach(p=>{
    (plots||[]).forEach(h=>{
      if(hypot(p.x-h.x, p.z-h.z)<Math.max(h.w||4, h.d||3.4)*0.45+pad) n++;
    });
  });
  return n;
}
function foundationDepth(heightAt, plot){
  if(typeof heightAt!=='function'||!plot) return 0.6;
  const samples=[];
  for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) samples.push(heightAt(plot.x+i*(plot.w||4)*0.4, plot.z+j*(plot.d||3.4)*0.4));
  const lo=Math.min.apply(null, samples), hi=Math.max.apply(null, samples);
  return Math.max(0.45, hi-lo+0.35);
}
function townFloor(rawH, highTide){
  if(root.GRAVITY) return root.GRAVITY.dryFloor(rawH, highTide);
  if(highTide==null) return rawH;
  return Math.max(rawH, highTide+1.45);
}
function freshTown(id){
  return {id:id, stock:{timber:4, ore:2, herbs:3, food:6}, level:1, progress:0, houses:0, helped:0, last:0};
}
function gatherTick(town, dt, biome){
  town=town||freshTown(0);
  const rate=0.015*(dt||1);
  const b=String(biome||'grass');
  town.stock.timber+=rate*(/forest|jungle|taiga/.test(b)?1.4:0.7);
  town.stock.ore+=rate*(/mountain|desert/.test(b)?1.3:0.5);
  town.stock.herbs+=rate*(/swamp|forest|grass/.test(b)?1.2:0.6);
  town.stock.food+=rate*1.1;
  town.progress+=rate*(1+(town.helped||0)*0.35);
  if(town.progress>=1){
    town.progress-=1;
    town.level=Math.min(8, (town.level||1)+1);
    town.houses=(town.houses||0)+1;
    town.stock.timber=Math.max(0, town.stock.timber-2);
    town.stock.ore=Math.max(0, town.stock.ore-1);
  }
  town.last=(town.last||0)+(dt||1);
  return town;
}
function help(town, kind){
  town=town||freshTown(0);
  town.helped=(town.helped||0)+1;
  town.progress=(town.progress||0)+0.35;
  if(kind==='farm') town.stock.food+=2;
  if(kind==='dock'||kind==='yard') town.stock.timber+=1;
  if(kind==='camp') town.stock.herbs+=1;
  return town;
}
function bendLimit(a, b, c){
  const a1=Math.atan2(b.z-a.z, b.x-a.x), a2=Math.atan2(c.z-b.z, c.x-b.x);
  return Math.abs(ang(a2, a1));
}
function maxBend(pts){
  let m=0;
  for(let i=1;i<(pts||[]).length-1;i++) m=Math.max(m, bendLimit(pts[i-1], pts[i], pts[i+1]));
  return m;
}
root.TOWNBASE={seededLayout, nearestEnd, snapSegment, slopeAngle, contourStep, smoothPolyline, stitch, avoidPlots, hitsPlot, foundationDepth, townFloor, freshTown, gatherTick, help, maxBend};
if(typeof module!=='undefined'&&module.exports) module.exports=root.TOWNBASE;
})(typeof window!=='undefined'?window:globalThis);
