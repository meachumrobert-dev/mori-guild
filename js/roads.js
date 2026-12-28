/* A road is a curve, then a graded bed cut into the ground.
   The bed cannot float and it cannot sink out of sight.
   Water and a steep gap become a bridge. */
(function(root){
'use strict';
const MAX_SLOPE=0.12, FILL=0.2, CUT=2.2, DECK=1.5, LIFT=0.06, HALF=1.45, SHOULDER=HALF*2.6;
function hash(str){ let h=2166136261; const s=String(str==null?'road':str); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function unit(h){ let a=h|0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }
function rngOf(seed){ let n=0; return function(){ n+=1; return unit(hash(String(seed)+'|'+n)); }; }
function bend(x1, z1, x2, z2, sway){
  const mx=(x1+x2)/2, mz=(z1+z2)/2;
  const dx=x2-x1, dz=z2-z1, len=Math.hypot(dx,dz)||1;
  return {x:mx+(-dz/len)*sway, z:mz+(dx/len)*sway};
}
function at(x1, z1, cx, cz, x2, z2, t){
  const u=1-t;
  return {x:u*u*x1+2*u*t*cx+t*t*x2, z:u*u*z1+2*u*t*cz+t*t*z2};
}
function cr1(p0,p1,p2,p3,u){
  const u2=u*u, u3=u2*u;
  return 0.5*((2*p1)+(-p0+p2)*u+(2*p0-5*p1+4*p2-p3)*u2+(-p0+3*p1-3*p2+p3)*u3);
}
function splineAt(pts, t){
  if(!pts||pts.length<2) return {x:0,z:0};
  if(pts.length<3){ const a=pts[0], b=pts[pts.length-1]; return {x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t}; }
  const n=pts.length-1, f=Math.min(n-1e-6, Math.max(0,t)*n), i=Math.floor(f), u=f-i;
  const p0=pts[Math.max(0,i-1)], p1=pts[i], p2=pts[Math.min(n,i+1)], p3=pts[Math.min(n,i+2)];
  return {x:cr1(p0.x,p1.x,p2.x,p3.x,u), z:cr1(p0.z,p1.z,p2.z,p3.z,u)};
}
/* Several bends, not one bow. A road seed picks the meander.
   Lower ground pulls the line, and both ends stay on the anchors. */
function meander(x1, z1, x2, z2, opt){
  opt=opt||{};
  const dx=x2-x1, dz=z2-z1, len=Math.hypot(dx,dz)||1;
  const px=-dz/len, pz=dx/len;
  const sway=opt.sway||0;
  const seed=opt.roadSeed;
  if(!sway&&(seed==null||seed==='')) return [{x:x1,z:z1},{x:x2,z:z2}];
  const rand=rngOf(seed==null||seed===''?('sway'+sway):seed);
  const knots=Math.max(2, Math.min(opt.smooth?10:6, Math.round(len/(opt.smooth?42:70))));
  const amp=sway||Math.min(opt.smooth?16:28, len*(opt.smooth?0.06:0.1));
  const waves=len>80?(2+Math.floor(rand()*2)):1;
  const heightAt=opt.heightAt;
  const pts=[{x:x1,z:z1}];
  for(let i=1;i<knots;i++){
    const t=i/knots;
    let x=x1+dx*t, z=z1+dz*t;
    const phase=0.45+rand()*0.7;
    let off=Math.sin(t*Math.PI*waves+phase)*(0.65+rand()*0.35)*amp;
    if(heightAt){
      const left=heightAt(x+px*10, z+pz*10), right=heightAt(x-px*10, z-pz*10);
      if(left<right-0.5) off+=Math.min(amp, right-left);
      else if(right<left-0.5) off-=Math.min(amp, left-right);
    }
    off=Math.max(-amp*1.5, Math.min(amp*1.5, off));
    pts.push({x:x+px*off, z:z+pz*off});
  }
  pts.push({x:x2,z:z2});
  return pts;
}
function samples(seg, opt){
  opt=opt||{};
  const x1=seg[0], z1=seg[1], x2=seg[2], z2=seg[3];
  const len=Math.hypot(x2-x1, z2-z1)||1;
  const step=opt.step||24;
  const n=Math.max(2, Math.min(opt.cap||28, Math.round(len/step)));
  let controls=meander(x1,z1,x2,z2,opt);
  if(opt.smooth&&root.TOWNBASE) controls=root.TOWNBASE.smoothPolyline(controls, 2);
  if(opt.plots&&root.TOWNBASE) controls=root.TOWNBASE.avoidPlots(controls, opt.plots, 2.6);
  const heightAt=opt.heightAt||function(){ return 0; };
  const out=[];
  for(let i=0;i<=n;i++){
    const p=splineAt(controls, i/n);
    out.push({x:p.x, z:p.z, ground:heightAt(p.x, p.z)});
  }
  return out;
}
function densify(pts, step){
  pts=(pts||[]).map(p=>({x:p.x, z:p.z}));
  if(pts.length<2) return pts;
  step=step||4;
  const out=[pts[0]];
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1], b=pts[i];
    const len=Math.hypot(b.x-a.x, b.z-a.z)||0;
    const n=Math.max(1, Math.round(len/step));
    for(let k=1;k<=n;k++){
      const t=k/n;
      out.push({x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t});
    }
  }
  return out;
}
function samplesPoly(pts, opt){
  opt=opt||{};
  let controls=(pts||[]).map(p=>({x:p.x, z:p.z}));
  if(opt.smooth&&root.TOWNBASE) controls=root.TOWNBASE.smoothPolyline(controls, opt.rounds==null?3:opt.rounds);
  if(opt.plots&&root.TOWNBASE) controls=root.TOWNBASE.avoidPlots(controls, opt.plots, 2.8);
  const dense=densify(controls, opt.step||4);
  const heightAt=opt.heightAt||function(){ return 0; };
  return dense.map(p=>({x:p.x, z:p.z, ground:heightAt(p.x, p.z)}));
}
function layPoly(pts, opt){
  opt=opt||{};
  return grade(samplesPoly(pts, opt), opt);
}
function endsOf(segs){
  const ends=[];
  (segs||[]).forEach((seg,i)=>{
    if(!seg||seg.length<4) return;
    const yaw=Math.atan2(seg[3]-seg[1], seg[2]-seg[0]);
    ends.push({i, end:'a', x:seg[0], z:seg[1], yaw:yaw+Math.PI});
    ends.push({i, end:'b', x:seg[2], z:seg[3], yaw});
  });
  return ends;
}
function snapOnto(ends, x, z, maxD){
  maxD=maxD==null?6:maxD;
  let best=null, bd=maxD;
  (ends||[]).forEach(e=>{
    const d=Math.hypot(e.x-x, e.z-z);
    if(d<bd){ bd=d; best=e; }
  });
  return best;
}
function styleFor(seed, index, tech){
  if(seed==null||seed==='') return (index%4)===3?'plank':bridgeStyle(tech);
  const r=unit(hash(String(seed)+'|style|'+index));
  if(r<0.22) return 'plank';
  if((tech|0)>=2&&r<0.7) return 'arch';
  return bridgeStyle(tech);
}
function trollFor(seed, index){
  if(seed==null||seed==='') return (index%4)===3;
  return unit(hash(String(seed)+'|troll|'+index))<0.22;
}
/* A troll hides under a normal span. The living bridge is rare, small, and the
   deck itself. A long gap is never that small deck: it stays a normal span. */
function crossing(seed, index, tech, span){
  const style=styleFor(seed, index, tech);
  let living;
  if(seed==null||seed==='') living=(index%19)===18;
  else living=unit(hash(String(seed)+'|living|'+index))<0.06;
  if(living&&span>18) living=false;
  if(living) return {style:'plank', living:true, troll:false, lurk:false, guard:false};
  return {style:style, living:false, troll:true, lurk:true, guard:false};
}
function grade(pts, opt){
  opt=opt||{};
  const slope=opt.maxSlope==null?MAX_SLOPE:opt.maxSlope;
  const step=opt.step||24;
  const sea=opt.seaY;
  const gapT=opt.gap==null?4:opt.gap;
  const ys=pts.map(p=>p.ground);
  for(let i=1;i<ys.length;i++){ const cap=ys[i-1]+slope*step; if(ys[i]>cap) ys[i]=cap; }
  for(let i=ys.length-2;i>=0;i--){ const cap=ys[i+1]+slope*step; if(ys[i]>cap) ys[i]=cap; }
  const bridges=[];
  const points=pts.map((p,i)=>{
    const prev=i?pts[i-1].ground:p.ground;
    const next=i<pts.length-1?pts[i+1].ground:p.ground;
    const water=sea!=null&&p.ground<sea+0.4;
    const ravine=p.ground+gapT<prev&&p.ground+gapT<next;
    const bridge=!!(water||ravine);
    let y=ys[i];
    if(bridge) y=Math.max(y, (water&&sea!=null?sea:Math.max(p.ground, prev))+DECK);
    const cut=p.ground-y;
    const row={x:p.x, z:p.z, y, ground:p.ground, cut, bank:Math.max(0, cut), bridge};
    if(bridge) bridges.push({id:'br-'+i, x:p.x, z:p.z, y, span:step, r:7});
    return row;
  });
  return {points, bridges};
}
function lay(seg, opt){
  opt=opt||{};
  const pts=samples(seg, opt);
  return grade(pts, opt);
}
/* One opaque ribbon, tops facing up. Shoulders are vertex colors on that
   same surface, so a camera on the left and the right see the same road. */
const MAT={transparent:false, opacity:1, depthWrite:true, side:'front', polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1, lift:LIFT};
function ribbon(points, opt){
  opt=opt||{};
  const half=opt.half==null?HALF:opt.half;
  const lift=opt.lift==null?LIFT:opt.lift;
  const pos=[], col=[], idx=[], nor=[];
  const dirt=[0.42,0.34,0.22], edge=[0.36,0.32,0.22];
  const across=[[-1,edge],[-0.42,dirt],[0,dirt],[0.42,dirt],[1,edge]];
  const span=across.length;
  for(let i=0;i<points.length;i++){
    const p=points[i], q=points[Math.min(points.length-1,i+1)], r=points[Math.max(0,i-1)];
    let tx=q.x-r.x, tz=q.z-r.z, len=Math.hypot(tx,tz)||1; tx/=len; tz/=len;
    const y=p.y+lift;
    across.forEach(([s,c])=>{
      pos.push(p.x+(-tz)*half*s, y, p.z+tx*half*s);
      nor.push(0,1,0);
      col.push(c[0],c[1],c[2]);
    });
    if(i<points.length-1){
      for(let k=0;k<span-1;k++){
        const a=i*span+k;
        idx.push(a, a+1, a+span, a+1, a+span+1, a+span);
      }
    }
  }
  return {pos, nor, col, idx, material:Object.assign({}, MAT)};
}
function sample(mesh, eye){
  const pos=mesh.pos, col=mesh.col, idx=mesh.idx, out=[];
  for(let t=0;t<idx.length;t+=3){
    const ia=idx[t], ib=idx[t+1], ic=idx[t+2];
    const ax=pos[ia*3], ay=pos[ia*3+1], az=pos[ia*3+2];
    const bx=pos[ib*3], by=pos[ib*3+1], bz=pos[ib*3+2];
    const cx=pos[ic*3], cy=pos[ic*3+1], cz=pos[ic*3+2];
    const nx=(by-ay)*(cz-az)-(bz-az)*(cy-ay);
    const ny=(bz-az)*(cx-ax)-(bx-ax)*(cz-az);
    const nz=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    const ex=eye.x-(ax+bx+cx)/3, ey=eye.y-(ay+by+cy)/3, ez=eye.z-(az+bz+cz)/3;
    if(nx*ex+ny*ey+nz*ez<=0) continue;
    out.push([(col[ia*3]+col[ib*3]+col[ic*3])/3, (col[ia*3+1]+col[ib*3+1]+col[ic*3+1])/3, (col[ia*3+2]+col[ib*3+2]+col[ic*3+2])/3, ny]);
  }
  return out;
}
/* One ribbon per segment. A second gravel pass, a shoulder, or a verge is a stray.
   Bridge rows are real decks, and only those rows. */
const STRAY=/shoulder|verge|gravel|bank|slab|mtroad|cutwall|decal/i;
function build(segs, heightAt, opt){
  opt=opt||{};
  const height=heightAt||function(){ return 0; };
  const meshes=[], bridges=[];
  (segs||[]).forEach((seg,i)=>{
    const laid=lay(seg, Object.assign({heightAt:height}, opt));
    const id=opt.id?opt.id(seg,i):('road-'+i);
    const rib=ribbon(laid.points, opt);
    meshes.push({id, kind:'ribbon', seg, points:laid.points, pos:rib.pos, nor:rib.nor, col:rib.col, idx:rib.idx, material:rib.material});
    const flush=(run, closed)=>{
      if(!run) return;
      const span=Math.hypot(run.x1-run.x0, run.z1-run.z0);
      if(span<3) return;
      if(!closed&&span>36) return;
      if(span>120) return;
      const yaw=Math.atan2(run.x1-run.x0, run.z1-run.z0);
      const deck=span+2.4;
      const bays=Math.max(1, Math.round(deck/4));
      const kind=crossing(opt.bridgeSeed, bridges.length, opt.tech|0, deck);
      const b={id:'br-'+id+'-'+bridges.length, kind:'bridge', mesh:true, road:id, snap:true,
        x:(run.x0+run.x1)/2, z:(run.z0+run.z1)/2, y:Math.max(run.y0, run.y1),
        span:deck, bays, piece:deck/bays, r:Math.max(3, span*0.35), yaw, tech:opt.tech|0,
        style:kind.style, troll:kind.troll, lurk:kind.lurk, guard:kind.guard, living:kind.living,
        x0:run.x0, z0:run.z0, x1:run.x1, z1:run.z1};
      bridges.push(b);
      meshes.push(b);
    };
    let run=null;
    laid.points.forEach((p,pi)=>{
      if(p.bridge){
        if(!run){
          const prev=pi?laid.points[pi-1]:p;
          run={x0:prev.x, z0:prev.z, y0:prev.y, x1:p.x, z1:p.z, y1:p.y};
        } else { run.x1=p.x; run.z1=p.z; run.y1=Math.max(run.y1, p.y); }
      } else if(run){
        run.x1=p.x; run.z1=p.z; run.y1=p.y;
        flush(run, true); run=null;
      }
    });
    if(run) flush(run, false);
  });
  return {meshes, bridges};
}
function buildPoly(lines, heightAt, opt){
  opt=opt||{};
  const height=heightAt||function(){ return 0; };
  const meshes=[], bridges=[];
  (lines||[]).forEach((pts,i)=>{
    if(!pts||pts.length<2) return;
    const laid=layPoly(pts, Object.assign({heightAt:height, smooth:true, step:opt.step||4}, opt));
    if(!laid.points||laid.points.length<2) return;
    const id=opt.id?opt.id(pts,i):('lane-'+i);
    const rib=ribbon(laid.points, opt);
    meshes.push({id, kind:'ribbon', points:laid.points, pos:rib.pos, nor:rib.nor, col:rib.col, idx:rib.idx, material:rib.material});
  });
  return {meshes, bridges};
}
function audit(list){
  const seen={}, bad=[];
  (list||[]).forEach(m=>{
    const kind=String(m.kind||''), name=String(m.name||'');
    if(STRAY.test(kind)||STRAY.test(name)) bad.push(m.id||kind||name);
    if(kind==='ribbon'){
      if(seen[m.id]) bad.push('dup:'+m.id);
      seen[m.id]=1;
    }
    if(kind==='bridge'&&!m.mesh) bad.push('bridge-without-mesh:'+(m.id||''));
  });
  return {ok:!bad.length, ribbons:Object.keys(seen).length, bad};
}
function bridgeStyle(tech){ return (tech|0)>=2?'arch':'trestle'; }
function earth(x, z, ground, lines){
  if(!lines||!lines.length) return {h:ground, t:0, cut:0, fill:0};
  let best=null;
  for(let n=0;n<lines.length;n++){
    const pts=lines[n].pts||lines[n];
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1], b=pts[i];
      if(a.bridge||b.bridge) continue;
      const vx=b.x-a.x, vz=b.z-a.z, L2=vx*vx+vz*vz||1;
      let t=((x-a.x)*vx+(z-a.z)*vz)/L2; t=t<0?0:t>1?1:t;
      const px=a.x+vx*t, pz=a.z+vz*t, d=Math.hypot(x-px, z-pz);
      if(!best||d<best.d) best={d, y:a.y+(b.y-a.y)*t};
    }
  }
  if(!best||best.d>=SHOULDER) return {h:ground, t:0, cut:0, fill:0};
  const inner=HALF*0.9;
  let k=1;
  if(best.d>inner){ const u=(best.d-inner)/(SHOULDER-inner); k=1-u*u*(3-2*u); }
  const h=ground*(1-k)+best.y*k;
  return {h, t:k, cut:Math.max(0, ground-h), fill:Math.max(0, h-ground)};
}
function pushBox(pos, idx, x, y, z, sx, sy, sz){
  const b=pos.length/3, hx=sx/2, hy=sy/2, hz=sz/2;
  [[-hx,-hy,-hz],[hx,-hy,-hz],[hx,hy,-hz],[-hx,hy,-hz],[-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz]].forEach(c=>pos.push(x+c[0], y+c[1], z+c[2]));
  [[0,1,2,0,2,3],[4,6,5,4,7,6],[0,4,5,0,5,1],[2,6,7,2,7,3],[0,3,7,0,7,4],[1,5,6,1,6,2]].forEach(f=>f.forEach(i=>idx.push(b+i)));
}
function bridgeGeom(b){
  b=b||{};
  const style=b.style||bridgeStyle(b.tech);
  const span=Math.max(4, b.span||8), w=b.width||HALF*2;
  const bays=b.bays||Math.max(1, Math.round(span/4));
  const piece=span/bays;
  const pos=[], idx=[];
  for(let i=0;i<bays;i++){
    const z=-span/2+(i+0.5)*piece;
    const lip=piece+((i===0||i===bays-1)?0.9:0);
    pushBox(pos, idx, 0, 0, z, w, 0.16, lip);
    if(style==='plank'){
      pushBox(pos, idx, 0, 0.06, z, w*0.7, 0.08, piece*0.9);
      pushBox(pos, idx, -w*0.32, -0.4, z, 0.14, 0.75, 0.14);
      pushBox(pos, idx, w*0.32, -0.4, z, 0.14, 0.75, 0.14);
    } else if(style==='arch'){
      const t=(i+0.5)/bays, rise=Math.sin(Math.PI*t)*Math.min(2.2, span*0.22);
      pushBox(pos, idx, 0, -rise*0.35, z, w*0.72, 0.22, piece*0.82);
    } else {
      pushBox(pos, idx, -w*0.36, -0.8, z, 0.16, 1.45, 0.16);
      pushBox(pos, idx, w*0.36, -0.8, z, 0.16, 1.45, 0.16);
      pushBox(pos, idx, 0, -0.12, z, w*0.82, 0.1, Math.max(0.2, piece*0.22));
    }
  }
  return {style, pos, idx, span, width:w, bays, piece, snap:true};
}
root.ROADS={MAX_SLOPE, FILL, CUT, LIFT, HALF, SHOULDER, MAT, bend, at, meander, splineAt, samples, densify, samplesPoly, grade, lay, layPoly, ribbon, sample, build, buildPoly, audit, earth, bridgeStyle, styleFor, trollFor, crossing, bridgeGeom, endsOf, snapOnto};
if(typeof module!=='undefined'&&module.exports) module.exports=root.ROADS;
})(typeof window!=='undefined'?window:globalThis);
