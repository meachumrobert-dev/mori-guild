/* Circles and arcs as data. A plaza, a ring wall, a bowed path, a shore.
   The center of anything Mori sets down sits in front of the player. */
(function(root){
'use strict';
function arc(cx, cz, r, a0, sweep, n){
  n=Math.max(2, n|0||12);
  const pts=[];
  for(let i=0;i<=n;i++){
    const a=a0+sweep*i/n;
    pts.push({x:cx+Math.cos(a)*r, z:cz+Math.sin(a)*r, a:a});
  }
  return pts;
}
function segments(pts){
  const out=[];
  for(let i=1;i<(pts||[]).length;i++) out.push([pts[i-1].x, pts[i-1].z, pts[i].x, pts[i].z]);
  return out;
}
function ring(cx, cz, r, n){ return arc(cx, cz, r, 0, Math.PI*2, n||20); }
function angGap(a, b){ return Math.abs(Math.atan2(Math.sin(a-b), Math.cos(a-b))); }
function ringWall(cx, cz, r, n, gates, gap){
  gap=gap==null?0.18:gap;
  const pts=ring(cx, cz, r, n||24);
  const segs=[];
  for(let i=1;i<pts.length;i++){
    const a=(pts[i-1].a+pts[i].a)/2;
    if((gates||[]).some(g=>angGap(a, g)<gap)) continue;
    segs.push([pts[i-1].x, pts[i-1].z, pts[i].x, pts[i].z]);
  }
  return segs;
}
function bow(x0, z0, x1, z1, amount){
  const mx=(x0+x1)/2, mz=(z0+z1)/2, dx=x1-x0, dz=z1-z0, len=Math.hypot(dx, dz)||1;
  const px=-dz/len, pz=dx/len;
  const cx=mx+px*(amount||0), cz=mz+pz*(amount||0);
  const n=Math.max(2, Math.round(len/6));
  const pts=[{x:x0,z:z0}];
  for(let i=1;i<=n;i++){
    const t=i/n, u=1-t;
    pts.push({x:u*u*x0+2*u*t*cx+t*t*x1, z:u*u*z0+2*u*t*cz+t*t*z1});
  }
  return segments(pts);
}
function plaza(cx, cz, r){
  return {shape:'circle', x:cx, z:cz, r:r, edge:ring(cx, cz, r, 16)};
}
function fieldEdge(w, d, bowAmt){
  const n=6, pts=[];
  bowAmt=bowAmt==null?1.2:bowAmt;
  for(let i=0;i<=n;i++){
    const t=i/n;
    pts.push({x:-w/2+w*t, z:d/2+Math.sin(t*Math.PI)*bowAmt});
  }
  return pts;
}
function shore(cx, cz, r, waves, amp, n){
  n=n||28; waves=waves||5; amp=amp==null?r*0.08:amp;
  const pts=[];
  for(let i=0;i<=n;i++){
    const a=i/n*Math.PI*2, rr=r+Math.sin(a*waves)*amp;
    pts.push({x:cx+Math.cos(a)*rr, z:cz+Math.sin(a)*rr, a:a, r:rr});
  }
  return pts;
}
function bank(x0, z0, x1, z1, amp, seed, n){
  n=n||8; amp=amp||4;
  const dx=x1-x0, dz=z1-z0, len=Math.hypot(dx, dz)||1, px=-dz/len, pz=dx/len;
  const phase=(seed||1)*0.7;
  const pts=[];
  for(let i=0;i<=n;i++){
    const t=i/n;
    const off=(i===0||i===n)?0:Math.sin(t*Math.PI*2+phase)*amp;
    pts.push({x:x0+dx*t+px*off, z:z0+dz*t+pz*off});
  }
  return pts;
}
function ahead(px, pz, yaw, dist){
  return {x:(px||0)+Math.sin(yaw||0)*dist, z:(pz||0)+Math.cos(yaw||0)*dist};
}
/* The circle's center is dist meters in front of the player, not under them. */
function layArc(origin, yaw, spec){
  spec=spec||{};
  origin=origin||{x:0,z:0};
  const dist=spec.dist==null?8:spec.dist;
  const c=ahead(origin.x, origin.z, yaw||0, dist);
  const r=spec.r||4, n=spec.n||8;
  const sweep=spec.sweep==null?Math.PI*2:spec.sweep;
  const a0=spec.a0==null?(yaw||0)+Math.PI:spec.a0;
  const pts=arc(c.x, c.z, r, a0, sweep, n);
  const full=Math.abs(Math.abs(sweep)-Math.PI*2)<1e-3;
  const use=full?pts.slice(0, -1):pts;
  return {center:c, r:r, pieces:use.map((p,i)=>({kind:spec.kind||'wall', x:p.x, z:p.z, yaw:p.a+Math.PI/2, shape:spec.shape||'arc', i:i}))};
}
root.CURVES={arc, segments, ring, ringWall, bow, plaza, fieldEdge, shore, bank, ahead, layArc};
if(typeof module!=='undefined'&&module.exports) module.exports=root.CURVES;
})(typeof window!=='undefined'?window:globalThis);
