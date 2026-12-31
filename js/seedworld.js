/* SEEDWORLD — streams the seeded planet around the player (chunks + LOD), draws the gray wireframe void,
   places roads / villages / city-states / barrows for programmed regions, and renders the globe map.
   The local frame is a tangent plane at a region centre (the planet is 3,185 km in radius, so a few km of
   ground is flat to the eye). +x = east, -z = north, y = metres above the frame's reference height. */
(function(){
'use strict';
const T=THREE, P=PLANET, M=HERO.M;
const MTon=!!(window.MT&&MT.on), TX=(kind,hex,scale,o)=>MTon?MT.M(kind,hex,scale,o):M(hex,o); // Mori Templates (optional pack)
const smooth=(a,b,x)=>{ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
const CH=64; // chunk size in metres
let opt=null, scene=null, root=null, chunkRoot=null, siteRoot=null, water=null;
const F={ id:-1, guild:false, O:[0,0,1], E:[1,0,0], Nn:[0,1,0], e0:0, stage:0, seaY:null, A:{x:0,z:0}, L:{x:0,z:8}, roads:[], curve:[], bridges:[], gradeLines:[], flats:[], targets:[], colliders:{segs:[],circles:[]}, info:null };
const corner=new Map(); // "ix,iz" -> {e, rough, col:[r,g,b], reg}
const chunks=new Map(); // key -> {lod, obj, reg}
const settling=[]; // chunks fading or geomorphing toward their final surface
const tmpC=new T.Color();
const BCOL={}; for(const k in P.BIOMES) BCOL[k]=new T.Color(P.BIOMES[k].c);

function toDir(x,z){ const R=P.R; const px=F.O[0]*R+F.E[0]*x-F.Nn[0]*z, py=F.O[1]*R+F.E[1]*x-F.Nn[1]*z, pz=F.O[2]*R+F.E[2]*x-F.Nn[2]*z; const l=Math.hypot(px,py,pz); return [px/l,py/l,pz/l]; }
function toLocal(d){ // unit dir -> local x,z (approximate, for directions)
  return {x:(d[0]*F.E[0]+d[1]*F.E[1]+d[2]*F.E[2])*P.R, z:-(d[0]*F.Nn[0]+d[1]*F.Nn[1]+d[2]*F.Nn[2])*P.R}; }
function stageOf(id){ return opt.stage(id)||0; }
function cornerAt(ix,iz){ const k=ix+','+iz; let c=corner.get(k); if(c) return c;
  const d=toDir(ix*CH,iz*CH); const s=P.sample(d[0],d[1],d[2]); const reg=P.regionOf(d[0],d[1],d[2]);
  const col=BCOL[s.biome]; c={e:s.e, rough:P.BIOMES[s.biome].rough, r:col.r, g:col.g, b:col.b, reg, biome:s.biome}; corner.set(k,c); return c; }
function regionAtLocal(x,z){ const d=toDir(x,z); return P.regionOf(d[0],d[1],d[2]); }
function chunkVoid(ix,iz){
  if(stageOf(regionAtLocal((ix+0.5)*CH,(iz+0.5)*CH))!==0) return false;
  // a tile that still touches programmed land keeps a mesh, so the border can ramp down instead of a cliff
  for(let a=0;a<=1;a++) for(let b=0;b<=1;b++) if(stageOf(regionAtLocal((ix+a)*CH,(iz+b)*CH))!==0) return false;
  return true; }
function isVoidAt(x,z){ return chunkVoid(Math.floor(x/CH),Math.floor(z/CH)); }
/* One height function of world metres. Two chunks that share an edge vertex both call it at that
   same (x, z), so the sample matches. Elevation is the planet noise at the vertex. Biome color and
   roughness sit on a global 32 m lattice and smoothstep across it, so a cell edge does not crease.
   Within BAND metres of a cube-sphere region border those parameters blend with the neighbour
   region. A void neighbour ramps the height onto the void plane, flat at both ends of the band. */
const BAND=96, LATTICE=32, SKIRT=3.5, FADE_S=0.5, MORPH_S=0.55, NORM_E=4;
const reliefCache=new Map(), latticeCache=new Map(), regLook=new Map();
function clearField(){ reliefCache.clear(); latticeCache.clear(); regLook.clear(); }
function worldMetres(x,z){ const R=P.R; return [F.O[0]*R+F.E[0]*x-F.Nn[0]*z, F.O[1]*R+F.E[1]*x-F.Nn[1]*z, F.O[2]*R+F.E[2]*x-F.Nn[2]*z]; }
function lerp4(a,b,c,d,sx,sz){ return (a*(1-sx)+b*sx)*(1-sz)+(c*(1-sx)+d*sx)*sz; }
function regionLook(id){ let p=regLook.get(id); if(p) return p;
  const c=P.regionCenter(id), s=P.sample(c[0],c[1],c[2]), col=BCOL[s.biome]||BCOL.grass, bio=P.BIOMES[s.biome]||P.BIOMES.grass;
  p={rough:bio.rough, r:col.r, g:col.g, b:col.b, biome:s.biome}; regLook.set(id,p); return p; }
function borderHit(x,z,reg){ let best=null;
  const dirs=[[1,0],[-1,0],[0,1],[0,-1],[0.707,0.707],[0.707,-0.707],[-0.707,0.707],[-0.707,-0.707]];
  for(let q=0;q<dirs.length;q++){ const dx=dirs[q][0], dz=dirs[q][1];
    if(regionAtLocal(x+dx*BAND,z+dz*BAND)===reg) continue;
    let lo=0, hi=BAND, nb=reg;
    for(let i=0;i<8;i++){ const mid=(lo+hi)*0.5, id=regionAtLocal(x+dx*mid,z+dz*mid); if(id!==reg){ hi=mid; nb=id; } else lo=mid; }
    if(nb!==reg && (!best||hi<best.dist)) best={dist:hi, reg:nb}; }
  return best; }
function latticeAt(x0,z0){ const k=x0+','+z0; let p=latticeCache.get(k); if(p) return p;
  const d=toDir(x0,z0), s=P.sample(d[0],d[1],d[2]), reg=P.regionOf(d[0],d[1],d[2]);
  const col=BCOL[s.biome]||BCOL.grass, bio=P.BIOMES[s.biome]||P.BIOMES.grass;
  let rough=bio.rough, r=col.r, g=col.g, b=col.b;
  const hit=borderHit(x0,z0,reg);
  if(hit&&hit.dist<BAND){ const w=smooth(0,BAND,hit.dist), kHere=0.5+0.5*w; const mine=regionLook(reg), o=regionLook(hit.reg);
    const rr=o.rough*(1-kHere)+mine.rough*kHere, cr=o.r*(1-kHere)+mine.r*kHere, cg=o.g*(1-kHere)+mine.g*kHere, cb=o.b*(1-kHere)+mine.b*kHere;
    rough=rr*(1-w)+rough*w; r=cr*(1-w)+r*w; g=cg*(1-w)+g*w; b=cb*(1-w)+b*w; }
  p={rough,r,g,b}; latticeCache.set(k,p); if(latticeCache.size>20000) latticeCache.clear(); return p; }
function fieldRaw(x,z){ const k=Math.round(x*100)+','+Math.round(z*100); let c=reliefCache.get(k); if(c) return c;
  const d=toDir(x,z), e=P.elevation(d[0],d[1],d[2]), reg=P.regionOf(d[0],d[1],d[2]);
  const x0=Math.floor(x/LATTICE)*LATTICE, z0=Math.floor(z/LATTICE)*LATTICE;
  const tx=(x-x0)/LATTICE, tz=(z-z0)/LATTICE, sx=tx*tx*(3-2*tx), sz=tz*tz*(3-2*tz);
  const a=latticeAt(x0,z0), bp=latticeAt(x0+LATTICE,z0), cn=latticeAt(x0,z0+LATTICE), dl=latticeAt(x0+LATTICE,z0+LATTICE);
  const rough=lerp4(a.rough,bp.rough,cn.rough,dl.rough,sx,sz);
  const r=lerp4(a.r,bp.r,cn.r,dl.r,sx,sz), g=lerp4(a.g,bp.g,cn.g,dl.g,sx,sz), bb=lerp4(a.b,bp.b,cn.b,dl.b,sx,sz);
  let voidK=stageOf(reg)===0?1:0;
  if(voidK<1){ const hit=borderHit(x,z,reg); if(hit&&hit.dist<BAND&&stageOf(hit.reg)===0) voidK=1-smooth(0,BAND,hit.dist); }
  const wm=worldMetres(x,z); const pre=(e-F.e0)+P.detail(wm[0],wm[1],wm[2],rough);
  c={pre,voidK,r,g,b:bb,rough}; reliefCache.set(k,c); if(reliefCache.size>70000) reliefCache.clear(); return c; }
function rawH(x,z){ const f=fieldRaw(x,z); let h=f.pre-F.d0; if(f.voidK>0) h*=(1-f.voidK); if(f.voidK>=1) h=0;
  return {h, v:f.voidK>=1, r:f.r, g:f.g, b:f.b, ro:f.rough}; }
/* terraform hook (v3.2): TFD(x,z) = Mori's height delta for the current region (sparse grid, see terraform.js) */
let TFD=null;
function sampleGround(x,z){ const r=rawH(x,z); let h=r.v?0:r.h;
  if(!r.v){ for(const f of F.flats){ const k=1-smooth(f.r0,f.r1,Math.hypot(x-f.x,z-f.z)); if(k>0) h=h*(1-k)+f.h*k; }
    if(F.guild&&opt&&opt.v2height){ const k=smooth(110,200,Math.hypot(x,z)); h=opt.v2height(x,z)*(1-k)+h*k; } }
  return {h, r:r.r, g:r.g, b:r.b, v:!!r.v}; }
function heightAt(x,z){ let h=baseHeightAt(x,z); if(TFD) h+=TFD(x,z);
  if(F.gradeLines&&F.gradeLines.length&&window.ROADS&&roadDist(x,z)<ROADS.SHOULDER) return ROADS.earth(x,z,h,F.gradeLines).h;
  return h; }
function baseHeightAt(x,z){ return sampleGround(x,z).h; }
function colorAt(x,z){ const g=sampleGround(x,z); return [g.r, g.g, g.b]; }
function normalAt(x,z){ const hL=heightAt(x-NORM_E,z), hR=heightAt(x+NORM_E,z), hD=heightAt(x,z-NORM_E), hU=heightAt(x,z+NORM_E);
  const nx=-(hR-hL), ny=2*NORM_E, nz=-(hU-hD), l=Math.hypot(nx,ny,nz)||1; return [nx/l, ny/l, nz/l]; }
function stitchHeight(x,z,axis,step){ if(!(step>0)) return heightAt(x,z);
  if(axis==='z'){ const z0=Math.floor((z+1e-5)/step)*step, t=(z-z0)/step; if(t<=1e-5||t>=1-1e-5) return heightAt(x,z); return heightAt(x,z0)*(1-t)+heightAt(x,z0+step)*t; }
  const x0=Math.floor((x+1e-5)/step)*step, t=(x-x0)/step; if(t<=1e-5||t>=1-1e-5) return heightAt(x,z); return heightAt(x0,z)*(1-t)+heightAt(x0+step,z)*t; }
function edgeFor(i,j,seg,seams){ let step=0, axis=null;
  const consider=(on,nb,ax)=>{ if(!on||!(nb>0)||nb>=seg) return; const st=CH/nb; if(st>step){ step=st; axis=ax; } };
  consider(i===seg, seams&&seams.e, 'z'); consider(i===0, seams&&seams.w, 'z'); consider(j===seg, seams&&seams.s, 'x'); consider(j===0, seams&&seams.n, 'x');
  return step?{axis,step}:null; }
function bandBlend(i,j,seg,seams){
  let best=0, axis=null, step=0;
  const take=(dist,nb,ax)=>{
    if(!(nb>0)||nb>=seg) return;
    const span=Math.max(1, Math.round(seg/nb));
    if(dist>span) return;
    const w=1-dist/span;
    if(w>best){ best=w; axis=ax; step=CH/nb; }
  };
  take(seg-i, seams&&seams.e, 'z');
  take(i, seams&&seams.w, 'z');
  take(seg-j, seams&&seams.s, 'x');
  take(j, seams&&seams.n, 'x');
  return best?{w:best, axis, step}:null;
}
function meshHeight(x,z,i,j,seg,seams){
  const h=heightAt(x,z);
  const b=bandBlend(i,j,seg,seams);
  if(!b) return h;
  return h*(1-b.w)+stitchHeight(x,z,b.axis,b.step)*b.w;
}
function vertexColor(x,z,h){
  const gnd=sampleGround(x,z);
  let r=gnd.r, g=gnd.g, b=gnd.b;
  const nz=(Math.sin(x*0.37)*Math.cos(z*0.29)+Math.sin(x*0.11+z*0.07))*0.03;
  r+=nz; g+=nz; b+=nz*0.5;
  if(F.guild&&Math.hypot(x,z)<120){ const t=1-smooth(60,120,Math.hypot(x,z)); r=r*(1-t)+0.33*t; g=g*(1-t)+0.5*t; b=b*(1-t)+0.24*t; }
  if(typeof window!=='undefined'&&window.LOOK){ const sh=LOOK.shade(r, g, b, LOOK.slope(baseHeightAt, x, z)); r=sh[0]; g=sh[1]; b=sh[2]; }
  const col=[r,g,b];
  const d=TFD?TFD(x,z):0;
  if(d){
    if(d>4){ const t=smooth(4,26,d); col[0]+=(0.47-col[0])*t; col[1]+=(0.45-col[1])*t; col[2]+=(0.42-col[2])*t;
      if(d>30){ const u=smooth(30,46,d); col[0]+=(0.94-col[0])*u; col[1]+=(0.95-col[1])*u; col[2]+=(0.98-col[2])*u; } }
    else if(d<-0.7){ const t=smooth(0.7,2.6,-d)*0.85; col[0]+=(0.40-col[0])*t; col[1]+=(0.34-col[1])*t; col[2]+=(0.24-col[2])*t; }
  }
  if(F.seaY!=null&&h<F.seaY+1.2){ col[0]=col[0]*0.5+0.43; col[1]=col[1]*0.5+0.4; col[2]=col[2]*0.5+0.27; }
  return col;
}
/* Edge samples a built tile would use. side is e/w/n/s. neighborSeg is the neighbour's segment count
   (smaller means coarser). Tests compare these without a WebGL context. */
function seam(ix,iz,seg,side,neighborSeg){ const n=seg+1, seams={e:0,w:0,n:0,s:0}; seams[side]=neighborSeg||0; const out=[];
  for(let i=0;i<n;i++){ const ii=(side==='e')?seg:(side==='w'?0:i), jj=(side==='s')?seg:(side==='n'?0:i);
    const x=ix*CH+ii/seg*CH, z=iz*CH+jj/seg*CH, h=meshHeight(x,z,ii,jj,seg,seams), N=normalAt(x,z), C=vertexColor(x,z,h);
    out.push({x,z,h,nx:N[0],ny:N[1],nz:N[2],r:C[0],g:C[1],b:C[2]}); }
  return out; }
function slopeGap(x,z,dx,dz){ const L=Math.hypot(dx,dz)||1; dx/=L; dz/=L; const e=2;
  const h0=heightAt(x-dx*e,z-dz*e), h1=heightAt(x,z), h2=heightAt(x+dx*e,z+dz*e); return Math.abs((h2-h1)-(h1-h0))/e; }
function study(id, stageFn){ if(stageFn||!opt) opt={stage:stageFn||(()=>1), mobile:false, guildId:()=>id, explored:()=>false, v2height:null, tf:null};
  clearField(); corner.clear(); F.id=id; F.guild=false; F.stage=stageOf(id)||1; F.roads=[]; F.curve=[]; F.bridges=[]; F.gradeLines=[]; F.flats=[]; F.seaY=null; F.A={x:0,z:0}; F.L={x:0,z:8};
  const O=P.regionCenter(id); F.O=O; let E=P.cross([0,1,0],O); if(Math.hypot(E[0],E[1],E[2])<1e-3) E=[1,0,0]; E=P.norm(E); F.E=E; F.Nn=P.cross(O,E);
  F.e0=P.elevation(O[0],O[1],O[2]); F.d0=0; F.d0=rawH(0,0).h; }
function roadDist(x,z){ const segs=(F.curve&&F.curve.length)?F.curve:F.roads; let best=1e9; for(const s of segs){ const [x1,z1,x2,z2]=s; const vx=x2-x1, vz=z2-z1, L=vx*vx+vz*vz; let t=((x-x1)*vx+(z-z1)*vz)/L; t=Math.max(0,Math.min(1,t)); const d=Math.hypot(x-(x1+vx*t),z-(z1+vz*t)); if(d<best) best=d; } return best; }

/* ---------- chunks ---------- */
let matLand, matVoid, matVoidLine, voidPlaneG, voidLineG, treeG, trunkG, treeM, trunkM, CROWNS;
function mats(){ matLand=new T.MeshLambertMaterial({vertexColors:true});
  matVoid=new T.MeshBasicMaterial({color:'#2c2f36'}); matVoidLine=new T.LineBasicMaterial({color:'#9aa0aa', transparent:true, opacity:0.55});
  voidPlaneG=new T.PlaneGeometry(CH,CH,1,1); voidPlaneG.rotateX(-Math.PI/2); voidPlaneG.translate(CH/2,-0.02,CH/2);
  const pts=[]; const n=8; for(let i=0;i<=n;i++){ const t=i/n*CH; pts.push(t,0,0, t,0,CH, 0,0,t, CH,0,t); } voidLineG=new T.BufferGeometry(); voidLineG.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  treeG=new T.ConeGeometry(1.6,4.6,6); treeG.translate(0,4.2,0); trunkG=new T.CylinderGeometry(0.25,0.32,2.2,5); trunkG.translate(0,1.1,0);
  const soft=treeG, softTrunk=trunkG;
  const hard=new T.IcosahedronGeometry(1.7,1); hard.translate(0,3.4,0); hard.scale(1.15,0.72,1.15);
  const hardTrunk=new T.CylinderGeometry(0.38,0.48,2.4,6); hardTrunk.translate(0,1.2,0);
  const yew=new T.ConeGeometry(0.7,5.4,7); yew.translate(0,4.6,0);
  const yewTrunk=new T.CylinderGeometry(0.18,0.24,2.6,5); yewTrunk.translate(0,1.3,0);
  const iron=new T.OctahedronGeometry(1.15,0); iron.translate(0,3.1,0); iron.scale(1.2,0.7,1.2);
  const ironTrunk=new T.CylinderGeometry(0.42,0.55,1.8,6); ironTrunk.translate(0,0.9,0);
  CROWNS={soft:{crown:soft,trunk:softTrunk,color:'#2f6a38'}, hard:{crown:hard,trunk:hardTrunk,color:'#4a6a28'}, yew:{crown:yew,trunk:yewTrunk,color:'#1c3428'}, iron:{crown:iron,trunk:ironTrunk,color:'#1a2820'}};
  treeM=new T.MeshLambertMaterial({color:'#ffffff'}); trunkM=new T.MeshLambertMaterial({color:'#5a3d24'}); }
const Q={R:5, near:1, refreshCap:2, refreshMs:2.5, poolMax:12}; // set by the game's frame-time governor
function lodFor(d){ return d<=Q.near?16:d<=3?8:4; }
const pool={}, idxCache={}; // reused land geometries per LOD (memory budget: at most Q.poolMax spare per LOD)
function idxFor(seg){ if(idxCache[seg]) return idxCache[seg]; const n=seg+1, a=new Uint16Array(seg*seg*6); let q=0;
  for(let j=0;j<seg;j++) for(let i=0;i<seg;i++){ const A=j*n+i, B=A+1, C=A+n, D=C+1; a[q++]=A; a[q++]=C; a[q++]=B; a[q++]=B; a[q++]=C; a[q++]=D; } return idxCache[seg]=a; }
function tint(col,k,d){ if(d>4){ const t=smooth(4,26,d); col[k]+=(0.47-col[k])*t; col[k+1]+=(0.45-col[k+1])*t; col[k+2]+=(0.42-col[k+2])*t;
    if(d>30){ const u=smooth(30,46,d); col[k]+=(0.94-col[k])*u; col[k+1]+=(0.95-col[k+1])*u; col[k+2]+=(0.98-col[k+2])*u; } }
  else if(d<-0.7){ const t=smooth(0.7,2.6,-d)*0.85; col[k]+=(0.40-col[k])*t; col[k+1]+=(0.34-col[k+1])*t; col[k+2]+=(0.24-col[k+2])*t; } }
function finishColor(col,k,bcol,d,h){ col[k]=bcol[k]; col[k+1]=bcol[k+1]; col[k+2]=bcol[k+2]; if(d) tint(col,k,d);
  if(F.seaY!=null&&h<F.seaY+1.2){ col[k]=col[k]*0.5+0.43; col[k+1]=col[k+1]*0.5+0.4; col[k+2]=col[k+2]*0.5+0.27; } }
const stat={refreshed:0, refreshTotal:0, built:0, builtTotal:0, pooled:0, reused:0};
const dummy=new T.Object3D();
function treeBlocked(x,z,h){ return (F.seaY!=null&&h<F.seaY+1)||(opt.tf&&opt.tf.blocks(x,z,h)); }
const CUT={x:0,z:0,r:1e9};
let treeGate=null;
function setTreeGate(fn){ treeGate=fn; }
function placeChunkTrees(c,keepH){ const t=c.tl; if(!t||!t.crowns) return; if(!t.h||!keepH){ t.h=new Float32Array(t.list.length); t.bl=new Uint8Array(t.list.length); t.list.forEach((row,i)=>{ const h=heightAt(row[0],row[1]); t.h[i]=h; t.bl[i]=treeBlocked(row[0],row[1],h)?1:0; }); }
  t.cut=CUT.r; t.cx=CUT.x; t.cz=CUT.z; const counts={}; Object.keys(t.crowns).forEach(sh=>{ counts[sh]=0; }); let shown=0;
  t.list.forEach((row,i)=>{ const x=row[0], z=row[1], s=row[2], sp=row[3]||'pine', key=row[4]; const h=t.h[i];
    const sh=window.LUMBER?LUMBER.shapeOf(sp):'soft'; const pair=t.crowns[sh]||t.crowns.soft; if(!pair) return;
    const far=t.bl[i]||Math.hypot(x-CUT.x,z-CUT.z)>CUT.r; const stump=key&&treeGate&&treeGate(key); if(!far) shown++;
    dummy.position.set(x-c.ix*CH,h-0.3,z-c.iz*CH); const k=far?0.0001:(stump?s*0.18:s); const tall=sh==='yew'?1.35:sh==='iron'?0.8:sh==='soft'?1.25:1;
    dummy.scale.set(k,k*tall,k); dummy.rotation.set(0,i,0); dummy.updateMatrix();
    const n=counts[sh]||0; counts[sh]=n+1; pair.cr.setMatrixAt(n,dummy.matrix); pair.tr.setMatrixAt(n,dummy.matrix);
    const colr=window.LUMBER&&LUMBER.species(sp)?LUMBER.species(sp).color:pair.color; pair.cr.setColorAt(n,tmpC.set(colr).offsetHSL(0,0,(i%3-1)*0.03)); });
  t.shown=shown; Object.keys(t.crowns).forEach(sh=>{ const pair=t.crowns[sh]; pair.cr.count=counts[sh]||0; pair.tr.count=counts[sh]||0; pair.cr.instanceMatrix.needsUpdate=true; pair.tr.instanceMatrix.needsUpdate=true; if(pair.cr.instanceColor) pair.cr.instanceColor.needsUpdate=true; }); }
/* v3.4: 3D trees only inside the card distance; beyond it the impostor layer draws them (re-placed only when the cut moves 6 m) */
function cutTrees(px,pz,r){ CUT.x=px; CUT.z=pz; CUT.r=r; let n=0; for(const [,c] of chunks){ if(!c.tl) continue; const dx=(c.ix+0.5)*CH-px, dz=(c.iz+0.5)*CH-pz, dd=Math.hypot(dx,dz);
    const inside=dd+CH*0.72<r, outside=dd-CH*0.72>r; if(inside&&c.tl.mode==='in'&&c.tl.shown!=null) continue; if(outside&&c.tl.mode==='out') continue;
    c.tl.mode=inside?'in':outside?'out':'edge'; placeChunkTrees(c,true); n++; } return n; }
function cutSites(px,pz,r){ let hid=0; siteRoot.children.forEach(o=>{ const cd=o.userData.card; if(!cd) return; const v=Math.hypot(o.position.x-px,o.position.z-pz)<=r*(cd.big?1.6:1); if(o.visible!==v) o.visible=v; if(!v) hid++; }); return hid; }
/* v3.4: the seed's tree list for any chunk (near chunks draw it in 3D, far chunks hand it to the impostor cards) */
const tlCache=new Map();
function treeList(ix,iz){ const key=F.id+':'+ix+','+iz; let r=tlCache.get(key); if(r) return r; const cc=cornerAt(ix,iz); const B=P.BIOMES[cc.biome]; const cnt=chunkVoid(ix,iz)?0:Math.round((B.trees||0)*(opt.mobile?0.6:1)); const list=[];
  if(cnt>0){ const rnd=P.rngFor(P.seed,'tree',F.id,ix,iz);
    for(let t=0;t<cnt*2&&list.length<cnt;t++){ const x=ix*CH+rnd()*CH, z=iz*CH+rnd()*CH; const h=baseHeightAt(x,z); const s=0.7+rnd()*0.7;
      if(F.seaY!=null&&h<F.seaY+1) continue; if(F.flats.some(f=>Math.hypot(x-f.x,z-f.z)<f.r1*0.9)) continue; if(F.guild&&Math.hypot(x,z)<70) continue; if(F.roads.length&&roadDist(x,z)<5) continue;
      const sp=window.LUMBER?LUMBER.pick(cc.biome, rnd):'pine'; const tk=window.LUMBER?LUMBER.key(P.seed,F.id,ix,iz,list.length):('tree|'+ix+','+iz+'|'+list.length);
      list.push([x,z,s,sp,tk]); } }
  r={list, biome:cc.biome}; tlCache.set(key,r); if(tlCache.size>900) tlCache.delete(tlCache.keys().next().value); return r; }
function addTrees(rec){ if(!rec.near||rec.tl||!rec.land) return; const cc=cornerAt(rec.ix,rec.iz); const list=treeList(rec.ix,rec.iz).list; if(!list.length) return;
  const crowns={}; const shapes={};
  list.forEach(row=>{ const sh=window.LUMBER?LUMBER.shapeOf(row[3]):'soft'; shapes[sh]=1; });
  Object.keys(shapes).forEach(sh=>{ const spec=CROWNS[sh]||CROWNS.soft; const cr=new T.InstancedMesh(spec.crown,treeM,list.length), tr=new T.InstancedMesh(spec.trunk,trunkM,list.length);
    cr.castShadow=!opt.mobile; cr.count=0; tr.count=0; rec.obj.add(cr); rec.obj.add(tr); crowns[sh]={cr,tr,color:spec.color}; });
  rec.tl={list, crowns, taiga:cc.biome==='taiga'}; placeChunkTrees(rec); }
function treeChops(){ const out=[]; if(!window.LUMBER) return out;
  for(const [,c] of chunks){ if(!c.tl||!c.tl.list) continue; c.tl.list.forEach(row=>{ const sp=LUMBER.species(row[3])||LUMBER.species('pine'); const x=row[0], z=row[1];
    out.push({key:row[4], x, z, y:heightAt(x,z), type:'wood', rid:sp.log, tier:sp.tier, req:LUMBER.req(sp.tier), tree:true}); }); }
  return out; }
function refreshTrees(){ for(const [,c] of chunks) if(c.tl) placeChunkTrees(c,true); }
function writeNormals(arr,ix,iz,seg){ const n=seg+1;
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){ const N=normalAt(ix*CH+i/seg*CH, iz*CH+j/seg*CH), k=(j*n+i)*3; arr[k]=N[0]; arr[k+1]=N[1]; arr[k+2]=N[2]; } }
function skirtGeo(seg){ const n=seg+1, verts=4*n*2, pos=new Float32Array(verts*3), col=new Float32Array(verts*3), nor=new Float32Array(verts*3), idx=[];
  for(let e=0;e<4;e++){ const base=e*n*2; for(let k=0;k<n-1;k++){ const a=base+k*2, b=a+1, c=a+2, d=a+3; idx.push(a,b,c, b,d,c); } }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(pos,3)); g.setAttribute('color',new T.BufferAttribute(col,3)); g.setAttribute('normal',new T.BufferAttribute(nor,3)); g.setIndex(idx); return g; }
function writeSkirt(geo,landPos,landCol,seg){ const n=seg+1, pos=geo.attributes.position.array, col=geo.attributes.color.array, nor=geo.attributes.normal.array;
  const edges=[{pick:k=>k*n,nx:-1,nz:0},{pick:k=>k*n+seg,nx:1,nz:0},{pick:k=>k,nx:0,nz:-1},{pick:k=>seg*n+k,nx:0,nz:1}];
  edges.forEach((ed,e)=>{ 
    for(let k=0;k<n;k++){ const src=ed.pick(k)*3, dst=(e*n*2+k*2)*3;
      pos[dst]=landPos[src]; pos[dst+1]=landPos[src+1]-0.08; pos[dst+2]=landPos[src+2];
      pos[dst+3]=landPos[src]; pos[dst+4]=landPos[src+1]-SKIRT; pos[dst+5]=landPos[src+2];
      for(let t=0;t<2;t++){ col[dst+t*3]=landCol[src]; col[dst+t*3+1]=landCol[src+1]; col[dst+t*3+2]=landCol[src+2]; nor[dst+t*3]=0; nor[dst+t*3+1]=1; nor[dst+t*3+2]=0; } } });
  geo.attributes.position.needsUpdate=true; geo.attributes.color.needsUpdate=true; geo.attributes.normal.needsUpdate=true; geo.computeBoundingSphere(); }
function coarseY(x,z,step){ const x0=Math.floor((x+1e-6)/step)*step, z0=Math.floor((z+1e-6)/step)*step;
  const tx=Math.max(0,Math.min(1,(x-x0)/step)), tz=Math.max(0,Math.min(1,(z-z0)/step));
  const h00=heightAt(x0,z0), h10=heightAt(x0+step,z0), h01=heightAt(x0,z0+step), h11=heightAt(x0+step,z0+step);
  return (h00*(1-tx)+h10*tx)*(1-tz)+(h01*(1-tx)+h11*tx)*tz; }
function buildChunk(ix,iz,seg,near,seams,morphFrom,fadeIn){
  seams=seams||{e:0,w:0,n:0,s:0};
  const g=new T.Group(); g.position.set(ix*CH,0,iz*CH); g.userData.terrain=true; g.userData.noCull=true; const rec={lod:seg, near, obj:g, ix, iz, seg, seams};
  if(chunkVoid(ix,iz)){ const p=new T.Mesh(voidPlaneG,matVoid); p.userData.terrain=true; p.userData.noCull=true; g.add(p); const l=new T.LineSegments(voidLineG,matVoidLine); l.userData.terrain=true; l.userData.noCull=true; g.add(l); g.userData.void=true; return rec; }
  const n=seg+1; let geo=(pool[seg]||[]).pop(), pos, col;
  if(geo){ stat.reused++; pos=geo.attributes.position.array; col=geo.attributes.color.array; if(!geo.attributes.normal) geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(n*n*3),3)); }
  else { pos=new Float32Array(n*n*3); col=new Float32Array(n*n*3); }
  const bcol=new Float32Array(n*n*3), target=new Float32Array(n*n), morph=new Float32Array(n*n);
  let moving=false;
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){ const lx=i/seg*CH, lz=j/seg*CH, x=ix*CH+lx, z=iz*CH+lz, v=j*n+i, k=v*3;
    const gndH=meshHeight(x,z,i,j,seg,seams);
    let h=gndH;
    const y0=morphFrom?morphFrom(lx,lz):h;
    target[v]=h; morph[v]=y0; if(Math.abs(y0-h)>0.02) moving=true;
    pos[k]=lx; pos[k+1]=y0; pos[k+2]=lz;
    const paint=vertexColor(x,z,h);
    bcol[k]=paint[0]; bcol[k+1]=paint[1]; bcol[k+2]=paint[2]; col[k]=paint[0]; col[k+1]=paint[1]; col[k+2]=paint[2]; }
  if(!geo){ geo=new T.BufferGeometry(); geo.setAttribute('position',new T.BufferAttribute(pos,3)); geo.setAttribute('color',new T.BufferAttribute(col,3)); geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(n*n*3),3)); geo.setIndex(new T.BufferAttribute(idxFor(seg),1)); geo.userData.seg=seg; }
  else { geo.attributes.position.needsUpdate=true; geo.attributes.color.needsUpdate=true; }
  writeNormals(geo.attributes.normal.array,ix,iz,seg); geo.attributes.normal.needsUpdate=true; geo.computeBoundingSphere();
  const m=new T.Mesh(geo,matLand); m.receiveShadow=!opt.mobile; m.userData.terrain=true; m.userData.noCull=true; g.add(m); rec.land=m; rec.bcol=bcol; rec.target=target;
  const skirt=new T.Mesh(skirtGeo(seg),matLand); skirt.receiveShadow=!opt.mobile; skirt.userData.terrain=true; skirt.userData.noCull=true; writeSkirt(skirt.geometry,pos,col,seg); g.add(skirt); rec.skirt=skirt;
  if(moving){ rec.morph=morph; rec.morphT=0; let reach=SKIRT+1; for(let v=0;v<n*n;v++) reach=Math.max(reach, Math.abs(target[v]-morph[v])+SKIRT+1); if(geo.boundingSphere) geo.boundingSphere.radius+=reach; }
  else if(geo.boundingSphere) geo.boundingSphere.radius+=SKIRT+1;
  if(fadeIn){ const fm=matLand.clone(); fm.transparent=true; fm.opacity=0; fm.depthWrite=false; rec.fade=0; rec.fadeMat=fm; m.material=fm; skirt.material=fm; }
  if(rec.fadeMat||rec.morph) settling.push(rec);
  if(!rec.fadeMat&&near) addTrees(rec);
  return rec; }
function refreshChunk(c){ if(!c.land) return; const g=c.land.geometry, pos=g.attributes.position.array, col=g.attributes.color.array, n=c.seg+1, morphing=c.morph&&c.morphT<1;
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){ const v=j*n+i, k=v*3, x=c.ix*CH+pos[k], z=c.iz*CH+pos[k+2];
    const edgeH=meshHeight(x,z,i,j,c.seg,c.seams), dd=TFD?TFD(x,z):0, h=edgeH;
    c.target[v]=h; if(!morphing) pos[k+1]=h; const paint=vertexColor(x,z,h); c.bcol[k]=paint[0]; c.bcol[k+1]=paint[1]; c.bcol[k+2]=paint[2]; col[k]=paint[0]; col[k+1]=paint[1]; col[k+2]=paint[2]; }
  writeNormals(g.attributes.normal.array,c.ix,c.iz,c.seg);
  g.attributes.position.needsUpdate=true; g.attributes.color.needsUpdate=true; g.attributes.normal.needsUpdate=true; g.computeBoundingSphere();
  if(!morphing&&c.skirt) writeSkirt(c.skirt.geometry,pos,col,c.seg); if(c.tl) placeChunkTrees(c); }
function disposeChunk(c){ const si=settling.indexOf(c); if(si>=0) settling.splice(si,1); if(c.fadeMat){ c.fadeMat.dispose(); c.fadeMat=null; }
  if(c.skirt){ c.obj.remove(c.skirt); c.skirt.geometry.dispose(); c.skirt=null; }
  if(!c.obj.parent&&chunkRoot) chunkRoot.remove(c.obj); else if(c.obj.parent) c.obj.parent.remove(c.obj);
  c.obj.traverse(o=>{ if(o.isInstancedMesh){ o.dispose(); return; }
    if(o===c.land){ const sg=o.geometry.userData.seg; const pl=pool[sg]||(pool[sg]=[]); if(pl.length<Q.poolMax){ pl.push(o.geometry); stat.pooled++; } else o.geometry.dispose(); return; }
    if(o.geometry&&o.geometry!==voidPlaneG&&o.geometry!==voidLineG&&o.geometry!==treeG&&o.geometry!==trunkG) o.geometry.dispose(); }); }
const dirty=new Set();
function markDirty(x0,z0,x1,z1){ const a=Math.floor(x0/CH), b=Math.floor(x1/CH), c=Math.floor(z0/CH), d=Math.floor(z1/CH); for(let ix=a;ix<=b;ix++) for(let iz=c;iz<=d;iz++){ const k=ix+','+iz; if(chunks.has(k)) dirty.add(k); } }
function processDirty(){ stat.refreshed=0; if(!dirty.size) return 0; const t0=performance.now();
  for(const k of dirty){ if(stat.refreshed>=Q.refreshCap||performance.now()-t0>Q.refreshMs) break; dirty.delete(k); const c=chunks.get(k); if(c&&c.land){ refreshChunk(c); stat.refreshed++; stat.refreshTotal++; } }
  return stat.refreshed; }
let lastPC=null;
function neighborSeg(ix,iz,cx,cz){ const dx=ix-cx, dz=iz-cz, d=Math.max(Math.abs(dx),Math.abs(dz)); if(Math.hypot(dx,dz)>Q.R+0.5) return 0; return lodFor(d); }
function grabMorph(c){ if(!c||!c.land) return null; const pos=c.land.geometry.attributes.position.array, seg=c.seg, n=seg+1, copy=Float32Array.from(pos);
  return function(lx,lz){ const fx=Math.max(0,Math.min(seg,lx/CH*seg)), fz=Math.max(0,Math.min(seg,lz/CH*seg));
    const i0=Math.min(seg-1,Math.floor(fx)), j0=Math.min(seg-1,Math.floor(fz)), tx=fx-i0, tz=fz-j0;
    const h=(i,j)=>copy[(j*n+i)*3+1]; return (h(i0,j0)*(1-tx)+h(i0+1,j0)*tx)*(1-tz)+(h(i0,j0+1)*(1-tx)+h(i0+1,j0+1)*tx)*tz; }; }
function update(px,pz,budget){ if(F.id<0) return 0; const R=Q.R; const cx=Math.floor(px/CH), cz=Math.floor(pz/CH);
  const want=[]; for(let dz=-R;dz<=R;dz++) for(let dx=-R;dx<=R;dx++){ const d=Math.max(Math.abs(dx),Math.abs(dz)); if(Math.hypot(dx,dz)>R+0.5) continue; want.push([cx+dx,cz+dz,d]); }
  want.sort((a,b)=>a[2]-b[2]); const keep=new Set(); let built=0; budget=budget==null?(opt.mobile?2:4):budget;
  for(const [ix,iz,d] of want){ const k=ix+','+iz; keep.add(k); const lod=lodFor(d), near=d<=Q.near+1; const c=chunks.get(k);
    const seams={e:neighborSeg(ix+1,iz,cx,cz), w:neighborSeg(ix-1,iz,cx,cz), n:neighborSeg(ix,iz-1,cx,cz), s:neighborSeg(ix,iz+1,cx,cz)};
    const sig=seams.e+','+seams.w+','+seams.n+','+seams.s;
    if(c&&c.lod===lod&&c.near===near&&c.sig===sig) continue; if(c&&c.obj.userData.void){ continue; }
    if(built>=budget) continue;
    const prev=c&&c.land?grabMorph(c):null;
    if(c){ disposeChunk(c); dirty.delete(k); }
    const morphFrom=prev||function(lx,lz){ return coarseY(ix*CH+lx, iz*CH+lz, CH/Math.max(2,lod/2)); };
    const rec=buildChunk(ix,iz,lod,near,seams,morphFrom,!prev); rec.sig=sig; chunkRoot.add(rec.obj); chunks.set(k,rec); built++; }
  for(const [k,c] of chunks){ if(!keep.has(k)){ disposeChunk(c); chunks.delete(k); dirty.delete(k); } }
  stat.built=built; stat.builtTotal+=built; processDirty();
  if(water){ water.position.x=Math.round(px/50)*50; water.position.z=Math.round(pz/50)*50; }
  if(corner.size>6000) corner.clear();
  return built; }
function clearChunks(){ settling.length=0; for(const [,c] of chunks) disposeChunk(c); chunks.clear(); corner.clear(); dirty.clear(); clearField(); }

/* ---------- settlements ---------- */
function bannerTex(cs){ const c=document.createElement('canvas'); c.width=128; c.height=192; const x=c.getContext('2d');
  x.fillStyle=cs.banner[0]; x.fillRect(0,0,128,192); x.fillStyle=cs.banner[1];
  if(cs.paint){ cs.paint(x,c); const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; return t; }
  const r=P.rngFor(P.seed,'ban',cs.id); const pat=Math.floor(r()*4);
  if(pat===0) x.fillRect(0,0,64,192); else if(pat===1) x.fillRect(0,64,128,64); else if(pat===2){ x.beginPath(); x.moveTo(0,0); x.lineTo(128,192); x.lineTo(0,192); x.fill(); } else { x.beginPath(); x.arc(64,90,34,0,7); x.fill(); }
  x.fillStyle=cs.banner[1]===cs.banner[0]?'#fff':(pat===3?cs.banner[0]:cs.banner[1]); x.font='bold 54px Georgia,serif'; x.textAlign='center'; x.textBaseline='middle';
  const glyph={lord:'♜',council:'⚖',theocracy:'☀',guild:'⚒',clan:'☠',sanctum:'✠'}[cs.gov]||'✦'; x.fillStyle=pat===3?cs.banner[0]:'#ffffff'; x.globalAlpha=0.92; x.fillText(glyph,64,92);
  const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; return t; }
function signSprite(lines, col){ const c=document.createElement('canvas'); c.width=512; c.height=128; const x=c.getContext('2d');
  x.fillStyle='rgba(12,10,20,0.78)'; x.fillRect(0,0,512,128); x.strokeStyle=col||'#facc15'; x.lineWidth=6; x.strokeRect(3,3,506,122);
  x.fillStyle='#fff'; x.textAlign='center'; x.font='bold 44px Georgia,serif'; x.fillText(lines[0],256,52); x.font='26px Georgia,serif'; x.fillStyle='#e9e2cc'; x.fillText(lines[1]||'',256,98);
  const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; const s=new T.Sprite(new T.SpriteMaterial({map:t, depthWrite:false})); s.scale.set(16,4,1); return s; }
function mk(g,m,x,y,z,parent){ if(MTon) MT.fit(g,m); const o=new T.Mesh(g,m); o.position.set(x,y,z); o.castShadow=!opt.mobile; o.receiveShadow=!opt.mobile; (parent||siteRoot).add(o); return o; }
function nearestRoad(x,z){ let best=null; for(const s of F.roads){ const x1=s[0],z1=s[1],x2=s[2],z2=s[3]; const vx=x2-x1, vz=z2-z1, L2=vx*vx+vz*vz||1; let t=((x-x1)*vx+(z-z1)*vz)/L2; t=Math.max(0,Math.min(1,t));
    const px=x1+vx*t, pz=z1+vz*t, d=Math.hypot(x-px,z-pz), L=Math.sqrt(L2)||1; if(!best||d<best.d) best={d,px,pz,tx:vx/L,tz:vz/L}; } return best; }
function frameHouse(plot, biome, thatch){ const h=heightAt(plot.x,plot.z); const g=new T.Group(); g.position.set(plot.x,h,plot.z); g.rotation.y=plot.yaw||0; siteRoot.add(g);
  const depth=window.TOWNBASE?TOWNBASE.foundationDepth(heightAt, plot):0.7;
  mk(new T.BoxGeometry((plot.w||4)+0.5, depth, (plot.d||3.4)+0.5), TX('stone_block','#7a766c',1.2), 0, -depth/2+0.05, 0, g);
  const rnd=P.rngFor(P.seed,'hue',F.id,Math.round(plot.x),Math.round(plot.z));
  const WL=MTon?MT.list('buildings.walls',['#cdb48a']):['#cdb48a','#b9a07a','#d8cfbf','#a78462','#e2d6b8'];
  const snow=/snow|tundra|taiga/.test(biome||'');
  const RL=thatch?['#c2a15a','#a8843a','#d8c27a']: snow?['#c8b48a','#b8a070','#d8c8a0','#a89068']: (MTon?MT.list('buildings.roofs',['#8a3b26']):['#8a3b26','#5a4a3a','#3d5a6b','#6b3a5a','#7a6a2a']);
  const wall=WL[Math.floor(rnd()*WL.length)], roofC=RL[Math.floor(rnd()*RL.length)];
  const pitch=window.GROUNDED?GROUNDED.pitchFor(biome,rnd()).rad:34*Math.PI/180;
  const spec=GROUNDED.cottageFrame({w:plot.w, d:plot.d, wallH:plot.wallH||2.5, pitch, overhang:0.4, doorW:plot.role==='work'?1.15:0.95});
  GROUNDED.attachFrame(T, g, spec, {stone:TX('stone_block','#8d8a80',1.2), timber:TX('wood_planks','#5a3d28',1.2), wall:TX('plaster',wall,2.5), roof:TX(thatch?'cornfield':'roof_shingle',roofC,1.5), door:TX('wood_planks','#4a3020',1), window:M('#ffd27a',{e:'#ffb020',ei:0.55})}, {fit:MTon&&MT.fit, shadow:!opt.mobile});
  F.colliders.circles.push({x:plot.x,z:plot.z,r:0.4});
  if(!F.colliders.boxes) F.colliders.boxes=[];
  F.colliders.boxes.push({x:plot.x, z:plot.z, hw:plot.w/2, hd:plot.d/2, yaw:plot.yaw||0, name:'house'});
  g.userData.card={cell:opt.houseCell?opt.houseCell(plot.x,plot.z):4, w:Math.max(plot.w,plot.d)*1.1, h:(g.userData.h||4), tint:wall, role:plot.role};
  return g; }
function drapeSoil(g, w, d, mat){ const n=3, pos=[], idx=[];
  for(let iz=0;iz<=n;iz++) for(let ix=0;ix<=n;ix++){ const lx=-w/2+(w*ix)/n, lz=-d/2+(d*iz)/n; const y=heightAt(g.position.x+lx, g.position.z+lz)-g.position.y+0.03; pos.push(lx,y,lz); }
  for(let iz=0;iz<n;iz++) for(let ix=0;ix<n;ix++){ const a=iz*(n+1)+ix, b=a+1, c=a+(n+1), d0=c+1; idx.push(a,c,b, b,c,d0); }
  const geo=new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos,3)); geo.setIndex(idx); geo.computeVertexNormals();
  const mesh=new T.Mesh(geo, mat); mesh.receiveShadow=true; g.add(mesh); return mesh; }
function layFarm(f){ const h=heightAt(f.x,f.z); const g=new T.Group(); g.position.set(f.x,h,f.z); siteRoot.add(g);
  const soil=TX('soil','#6a4a28',2.2), straw=TX('cornfield','#c2a15a',2);
  drapeSoil(g, f.w, f.d, soil);
  if(f.edge&&f.edge.length>2){ for(let i=1;i<f.edge.length;i++){ const a=f.edge[i-1], b=f.edge[i]; const mx=(a.x+b.x)/2, mz=(a.z+b.z)/2, sl=Math.hypot(b.x-a.x,b.z-a.z)||0.2; const row=mk(new T.BoxGeometry(sl,0.06,0.28),straw,mx,0.12,mz,g); row.rotation.y=-Math.atan2(b.z-a.z,b.x-a.x); } }
  else for(let i=-2;i<=2;i++) mk(new T.BoxGeometry(f.w*0.86,0.06,0.28),straw,0,0.1,i*(f.d/6),g);
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sz])=>mk(new T.BoxGeometry(0.14,0.7,0.14),TX('wood_planks','#5a3d28',1),sx*(f.w/2-0.2),0.35,sz*(f.d/2-0.2),g));
  g.userData.card={cell:4, w:f.w, h:0.8, tint:'#c2a15a', role:'farm'};
  return g; }
let roadSeed='road', bridgeSeed='bridge';
function setSeeds(road, bridge){ if(road) roadSeed=String(road); if(bridge) bridgeSeed=String(bridge); }
function layRoadWorks(id, A){
  if(!window.ROADS||!window.PORTALS) return;
  const nbs=P.neighbors(id).filter(n=>P.regionInfo(n).isLand).map(n=>({id:n, name:P.regionInfo(n).name, land:true}));
  const stones=PORTALS.ends(id, Math.min(F.roads.length, 3), nbs, P.seed);
  F.bridges=[]; F.curve=[];
  const placed=[];
  F.roads.slice(0,3).forEach((seg,i)=>{
    const built=ROADS.build([seg], heightAt, {seaY:F.seaY, step:14, sway:10, cap:28, gap:6, smooth:true, tech:F.stage>=4?2:0, roadSeed:roadSeed+'|'+id+'|'+i, bridgeSeed:bridgeSeed+'|'+id+'|'+i, id:()=>'road-'+id+'-'+i});
    built.meshes.forEach(spec=>{
      if(spec.kind==='ribbon'){
        const rib=roadRibbon(spec); if(rib){ rib.userData.road=spec.id; siteRoot.add(rib); placed.push(spec); }
        if(spec.points) F.gradeLines.push({pts:spec.points});
        (spec.points||[]).forEach((p,k)=>{ if(!k) return; const a=spec.points[k-1]; F.curve.push([a.x,a.z,p.x,p.z]); });
      } else if(spec.kind==='bridge'&&spec.mesh){
        F.bridges.push(spec);
        placeBridge(spec);
      }
    });
    const dest=stones.filter(s=>s.road===i)[0];
    if(!dest) return;
    const far=seg[2], farz=seg[3];
    if(F.targets.some(t=>t.kind==='portal'&&t.dest===dest.dest)) return;
    const spot=findLand(far, farz);
    const ws=new T.Group(); ws.position.set(spot.x, heightAt(spot.x,spot.z), spot.z); siteRoot.add(ws);
    mk(new T.CylinderGeometry(0.45,0.7,2.2,6), M('#6f7480'), 0, 1.1, 0, ws);
    mk(new T.TorusGeometry(0.6,0.05,6,16), M('#a3ff12',{e:'#a3ff12',ei:1}), 0, 1.8, 0, ws);
    F.targets.push({x:spot.x, z:spot.z+1.2, r:2.2, label:'🗿 Waystone to '+dest.name, kind:'portal', dest:dest.dest});
  });
  if(window.RECIPES){
    const trees=[];
    for(let ix=-1;ix<=1;ix++) for(let iz=-1;iz<=1;iz++) treeList(Math.floor(A.x/CH)+ix, Math.floor(A.z/CH)+iz).list.forEach(row=>{ if(row[3]==='ironwood') trees.push({x:row[0], z:row[1], species:'ironwood'}); });
    const hive=RECIPES.hive(P.seed, id, trees);
    if(hive){ const spent=opt.spentHive&&opt.spentHive(id, hive.x, hive.z); mk(new T.BoxGeometry(0.8,0.6,0.8), M(spent?'#8a7a4a':'#e2b84a'), hive.x, heightAt(hive.x,hive.z)+1.2, hive.z); F.targets.push({x:hive.x, z:hive.z, r:2.4, label:spent?'🐝 Spent hive':'🐝 '+hive.name, kind:spent?'spent':'hive', rid:'royal_honey'}); }
  }
}
function roadRibbon(spec){
  if(!spec||!spec.pos||spec.pos.length<9) return null;
  const g=new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(spec.pos,3));
  g.setAttribute('normal', new T.Float32BufferAttribute(spec.nor,3));
  g.setAttribute('color', new T.Float32BufferAttribute(spec.col,3));
  g.setIndex(spec.idx);
  const mat=new T.MeshLambertMaterial({vertexColors:true, side:T.FrontSide, depthWrite:true, transparent:false, polygonOffset:true, polygonOffsetFactor:spec.material.polygonOffsetFactor, polygonOffsetUnits:spec.material.polygonOffsetUnits});
  const mesh=new T.Mesh(g, mat); mesh.name='roadRibbon'; mesh.userData.terrain=true; mesh.userData.road=spec.id; mesh.receiveShadow=true; return mesh;
}
function placeDock(x,z){
  const y=Math.max(heightAt(x,z), (F.seaY||0)+0.35);
  const g=new T.Group(); g.position.set(x,y,z); g.name='dock'; siteRoot.add(g);
  mk(new T.BoxGeometry(8,0.28,2.4), TX('wood_planks','#6a4a2a',1.4), 0, 0.2, 0, g);
  [[-3.4,-0.9],[3.4,-0.9],[-3.4,0.9],[3.4,0.9]].forEach(([px,pz])=>mk(new T.CylinderGeometry(0.12,0.14,1.6,6), TX('wood_planks','#4a3020',1), px, -0.5, pz, g));
  mk(new T.BoxGeometry(0.2,1.4,0.2), M('#3a3a3a'), 3.6, 0.9, 0, g);
  g.userData.card={cell:4, w:8, h:2, tint:'#6a4a2a', role:'dock'};
}
function placeYard(x,z){
  const y=Math.max(heightAt(x,z), (F.seaY||0)+0.4);
  const g=new T.Group(); g.position.set(x,y,z); g.name='shipyard'; siteRoot.add(g);
  mk(new T.BoxGeometry(7,0.22,5), TX('wood_planks','#5a3d28',1.3), 0, 0.15, 0, g);
  mk(new T.BoxGeometry(4.2,0.5,1.4), TX('wood_planks','#3a2a1a',1.2), 0, 0.55, 0, g);
  mk(new T.BoxGeometry(0.2,2.4,0.2), M('#3a3a3a'), -1.6, 1.4, 0, g);
  mk(new T.BoxGeometry(2.2,0.08,1.4), M('#d8c27a'), -0.4, 2.2, 0, g);
  g.userData.card={cell:4, w:7, h:3, tint:'#5a3d28', role:'yard'};
}
function placeBridge(b){
  const spec=ROADS.bridgeGeom({span:b.span, width:(ROADS.HALF||1.45)*2, tech:b.tech|0, style:b.style, bays:b.bays});
  const g=new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(spec.pos,3));
  g.setIndex(spec.idx);
  g.computeVertexNormals();
  const mat=new T.MeshLambertMaterial({color:spec.style==='arch'?'#8a877c':'#6a4a2a', depthWrite:true, transparent:false, side:T.FrontSide});
  const mesh=new T.Mesh(g, mat);
  mesh.position.set(b.x, b.y+ROADS.LIFT, b.z); mesh.rotation.y=b.yaw||0;
  mesh.name='bridge'; mesh.userData.bridge=spec.style; mesh.userData.bridgeId=b.id; mesh.userData.living=!!b.living; mesh.userData.terrain=true; siteRoot.add(mesh);
  if(b.living){ [-0.45,0.45].forEach(x=>{ const eye=new T.Mesh(new T.SphereGeometry(0.22,8,6), new T.MeshBasicMaterial({color:'#ffd27a'})); eye.position.set(x, 0.72, 0.2); mesh.add(eye); }); }
}
function onLand(x,z){ if(isVoidAt(x,z)) return false; const h=heightAt(x,z); if(F.seaY!=null&&h<F.seaY+1.1) return false; return true; }
function findLand(x,z){ if(onLand(x,z)) return {x:x,z:z}; for(let r=8;r<=200;r+=8){ for(let k=0;k<12;k++){ const a=k/12*Math.PI*2, px=x+Math.cos(a)*r, pz=z+Math.sin(a)*r; if(onLand(px,pz)) return {x:px,z:pz}; } } return {x:x,z:z}; }
function routeLeg(x0,z0,dx,dz){
  const start=findLand(x0+dx*36, z0+dz*36);
  let x=start.x, z=start.z, pts=[[x,z]];
  for(let i=0;i<7;i++){ let best=null, bh=1e9;
    for(let s=-1;s<=1;s++){ const a=Math.atan2(dz,dx)+s*0.4; const nx=x+Math.cos(a)*40, nz=z+Math.sin(a)*40; if(!onLand(nx,nz)) continue; const h=heightAt(nx,nz); if(h<bh){ bh=h; best={x:nx,z:nz}; } }
    if(!best) break; x=best.x; z=best.z; pts.push([x,z]); if(Math.hypot(x-x0,z-z0)>260) break; }
  const end=pts[pts.length-1];
  return [pts[0][0], pts[0][1], end[0], end[1]];
}
function buildSite(){
  const id=F.id, st=F.stage, inf=F.info; const rnd=P.rngFor(P.seed,'site',id);
  const hub0=findLand(F.A.x, F.A.z); F.A.x=hub0.x; F.A.z=hub0.z; const A=F.A;
  if(!F.guild){ const spot=findLand(F.L.x+3, F.L.z-2); const ws=new T.Group(); ws.position.set(spot.x,heightAt(spot.x,spot.z),spot.z); siteRoot.add(ws);
    mk(new T.CylinderGeometry(0.5,0.8,2.6,6),M('#6f7480'),0,1.3,0,ws); const rune=mk(new T.TorusGeometry(0.7,0.06,6,20),M('#a3ff12',{e:'#a3ff12',ei:1}),0,2.0,0,ws); ws.userData.rune=rune; F.waystone=ws;
    F.colliders.circles.push({x:spot.x,z:spot.z,r:0.9}); F.targets.push({x:spot.x,z:spot.z+1,r:3.2,label:'🗿 Waystone — open the Globe',kind:'globe'}); }
  if(st===0){ if(!F.guild) F.targets.push({x:F.L.x,z:F.L.z-8,r:6,label:'▦ Unprogrammed void — ask Mori to seed it',kind:'void'}); return; }
  if(!inf.isLand) return;
  // roads to programmed neighbours
  if(st>=2){ const nb=P.neighbors(id).filter(n=>stageOf(n)>=2&&P.regionInfo(n).isLand).slice(0,3); let dirs=nb.map(n=>{ const l=toLocal(P.regionCenter(n)); const m=Math.hypot(l.x,l.z)||1; return [l.x/m,l.z/m]; });
    if(!dirs.length) dirs=[[1,0],[-0.2,-0.98]];
    dirs.forEach(([dx,dz])=>F.roads.push(routeLeg(A.x,A.z,dx,dz)));
    if(F.guild) F.roads.push([0,22,A.x,A.z]);
    layRoadWorks(id, A);
    }
  // barrow dungeon
  if(st>=2&&!F.guild&&rnd()<0.75){ const bx=A.x-80, bz=A.z-70; F.flats.push({x:bx,z:bz,r0:8,r1:18,h:rawH(bx,bz).h});
    const g=new T.Group(); g.position.set(bx,heightAt(bx,bz),bz); siteRoot.add(g); const stone=TX('stone_rubble','#5d5a56',1.4);
    mk(new T.SphereGeometry(7,12,6,0,Math.PI*2,0,Math.PI/2),M('#4f6b38'),0,-1,0,g).scale.y=0.55;
    mk(new T.BoxGeometry(0.9,3.4,0.9),stone,-1.8,1.7,5.6,g); mk(new T.BoxGeometry(0.9,3.4,0.9),stone,1.8,1.7,5.6,g); mk(new T.BoxGeometry(4.6,0.8,1.1),stone,0,3.6,5.6,g);
    mk(new T.PlaneGeometry(2.7,2.8),new T.MeshBasicMaterial({color:'#050508'}),0,1.4,5.5,g);
    const nm=P.regionName(id).replace(/^The /,'').split(' ')[0]+' Barrow'; const lv=Math.min(9,1+Math.round(P.angle(P.regionCenter(id),P.regionCenter(opt.guildId()))*4));
    if(!F.colliders.boxes) F.colliders.boxes=[];
    F.colliders.boxes.push({x:bx, z:bz-1.2, hw:5.5, hd:4.2, yaw:0, name:'barrow'}); F.targets.push({x:bx,z:bz+8,r:3.4,label:'🕳 Enter the '+nm+' (danger +'+lv+')',kind:'dungeon',name:nm,lvl:lv}); F.barrow={x:bx,z:bz+9}; }
  if(st>=2&&!F.guild&&window.THREAT){ const over=THREAT.overtier(P.seed, id, {tier:Math.min(4, st), biome:inf.biome, name:P.regionName(id)}); if(over){ const ox=A.x+70, oz=A.z-60; F.flats.push({x:ox,z:oz,r0:6,r1:14,h:rawH(ox,oz).h});
    const g=new T.Group(); g.position.set(ox,heightAt(ox,oz),oz); siteRoot.add(g); mk(new T.SphereGeometry(5,10,6,0,Math.PI*2,0,Math.PI/2),M('#4a1830'),0,-0.6,0,g).scale.y=0.5;
    const riftName=String(over.name||'rift').replace(/^the\s+/i,'');
    F.targets.push({x:ox,z:oz+6,r:4.4,label:'🕳 Close the '+riftName+' (danger +'+(over.level)+')',kind:'dungeon',name:over.name,lvl:over.level,over:true,prio:100}); F.overtier=over; F.riftGate=Math.atan2(oz-A.z, ox-A.x); } }
  // villages: plots, a haul path, and a field sited by a water probe — not a flow model
  const mains=F.roads.slice();
  if(st>=3&&window.GROUNDED){
    const cs=st>=4?P.cityState(id,opt.guildId()):null;
    const prof=(st>=4?GROUNDED.civicProfile:GROUNDED.hamletProfile)({id, biome:inf.biome, gov:cs?cs.gov:'hamlet', power:cs?cs.power:1, guild:!!F.guild, clan:!!(cs&&cs.clan), sister:!!(cs&&cs.sister), rng:P.rngFor(P.seed,'civic',id)});
    const blocks=[]; if(F.barrow) blocks.push({x:F.barrow.x,z:F.barrow.z,r:8}); if(F.waystone) blocks.push({x:F.L.x+3,z:F.L.z-2,r:2}); if(st>=4) blocks.push({x:A.x,z:A.z-10,r:6});
    const plan=GROUNDED.planSettlement({rng:rnd, anchor:A, city:st>=4, biome:inf.biome, heightAt, seaY:F.seaY, roadDist, nearestRoad, blocks, irrigationReach:prof.irrigationReach});
    const phase=st>=4?2:1; const reach=plan.reach||48; const core=reach*(phase>=2?1:0.62);
    const plots=(plan.plots||[]).filter(p=>Math.hypot(p.x-A.x,p.z-A.z)<=core+8);
  F.settlement={form:plan.form, civic:{x:plan.civic.x,z:plan.civic.z}, farms:plan.farms, plots:plots.length, reserved:Math.max(0,(plan.plots||[]).length-plots.length), phase:phase, districts:{core:'houses', roads:'planned', expansion:phase>=2?'open':'reserved'}, culture:prof.culture, race:prof.race, arts:prof.arts, beast:prof.beast, reach:reach, crest:prof.crest};
    plan.paths.forEach(p=>{ const mx=(p[0]+p[2])/2, mz=(p[1]+p[3])/2; if(Math.hypot(p[2]-p[0],p[3]-p[1])<6) return; if(Math.hypot(mx-A.x,mz-A.z)>core+14) return; F.roads.push(p); });
    if(Math.hypot(plan.civic.x-A.x,plan.civic.z-A.z)>4) F.flats.push({x:plan.civic.x,z:plan.civic.z,r0:8,r1:14,h:baseHeightAt(plan.civic.x,plan.civic.z)});
    F.housePlots=plots.slice();
    plots.forEach(p=>frameHouse(p, inf.biome, prof.thatch));
    if(window.HOUSES){
      const lanes=(plan.paths||[]).filter(p=>Math.hypot(p[2]-p[0],p[3]-p[1])<80);
      const laid=HOUSES.along(lanes, rnd, {blocks:[{x:plan.civic.x,z:plan.civic.z,r:8}]});
      laid.plots.forEach(p=>frameHouse(p, inf.biome, prof.thatch));
      laid.fences.forEach(f=>{
        [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sz])=>{
          const c=Math.cos(f.yaw||0), s=Math.sin(f.yaw||0);
          const lx=sx*f.hw, lz=sz*f.hd;
          mk(new T.CylinderGeometry(0.08,0.1,0.7,5), TX('bark','#5a3a22',1), f.x+lx*c-lz*s, heightAt(f.x,f.z)+0.35, f.z+lx*s+lz*c);
        });
      });
    }
    plan.farms.forEach(f=>{
      layFarm(f);
      F.flats.push({x:f.x, z:f.z, r0:Math.max(f.w,f.d)*0.42, r1:Math.max(f.w,f.d)*0.72, h:heightAt(f.x,f.z)});
    });
    if(prof.beast==='brush-kin'){ const bx=plan.civic.x+22, bz=plan.civic.z-16; frameHouse({x:bx,z:bz,yaw:0.4,w:3.2,d:2.8,wallH:2.2,role:'camp'}, inf.biome, true);
      F.targets.push({x:bx,z:bz+2,r:3,label:'brush-kin camp',kind:'camp'}); }
    mk(new T.CylinderGeometry(0.7,0.9,0.9,8),TX('stone_block','#8d8a80',1.2),plan.civic.x,heightAt(plan.civic.x,plan.civic.z)+0.45,plan.civic.z);
    F.colliders.circles.push({x:plan.civic.x,z:plan.civic.z,r:1.3});
    const who=prof.race+(prof.minorities&&prof.minorities.length?' · also '+prof.minorities[0]:'');
    const nm=P.regionName(id).replace(/^The |^High |^Low |^Old /,'').split(' ')[0];
    if(st<4) F.targets.push({x:plan.civic.x,z:plan.civic.z+2.5,r:4,label:'🏘 '+nm+' · '+who,kind:'village'});
    plan.farms.forEach(f=>F.targets.push({x:f.x,z:f.z,r:3.2,label:'🌾 '+f.crop+' · water probe '+f.waterM+' m · haul '+f.haul+' m',kind:'farm'}));
  }
  const lanes=F.roads.slice(mains.length);
  if(lanes.length&&window.ROADS){
    const plotsNow=((F.settlement&&F.housePlots)||[]).concat(((F.settlement&&F.settlement.farms)||[]).map(f=>({x:f.x,z:f.z,w:f.w,d:f.d,yaw:f.yaw||0})));
    let lines=window.TOWNBASE?TOWNBASE.stitch(lanes):lanes.map(s=>[{x:s[0],z:s[1]},{x:s[2],z:s[3]}]);
    if(window.TOWNBASE){
      lines=lines.map(pts=>{
        let sm=TOWNBASE.smoothPolyline(pts, 3);
        sm=TOWNBASE.avoidPlots(sm, plotsNow, 3.1);
        return sm;
      });
    }
    const built=ROADS.buildPoly?ROADS.buildPoly(lines, heightAt, {step:3.2, gap:100, smooth:true, plots:plotsNow, seaY:F.seaY, half:1.15, id:(s,i)=>'lane-'+id+'-'+i}):ROADS.build(lanes, heightAt, {step:6, cap:48, sway:0, gap:100, smooth:true, plots:plotsNow, seaY:F.seaY, roadSeed:roadSeed+'|lane|'+id, bridgeSeed:bridgeSeed+'|lane|'+id, id:(s,i)=>'lane-'+id+'-'+i});
    built.meshes.forEach(spec=>{
      if(spec.kind==='ribbon'){
        const rib=roadRibbon(spec); if(rib) siteRoot.add(rib);
        if(spec.points) F.gradeLines.push({pts:spec.points});
        (spec.points||[]).forEach((p,k)=>{ if(!k) return; const a=spec.points[k-1]; F.curve.push([a.x,a.z,p.x,p.z]); });
      }
    });
    F.roadEnds=window.TOWNBASE?TOWNBASE.seededLayout(P.seed, id, A, F.roads):null;
  }
  // city-state
  if(st>=4){ const cs=P.cityState(id,opt.guildId()); const stone=TX('stone_castle','#9a958a',3), dark=TX('stone_castle','#6e6a62',3); const floor=window.TOWNBASE?TOWNBASE.townFloor(heightAt(A.x,A.z), F.highTide):heightAt(A.x,A.z); const h0=Math.max(heightAt(A.x,A.z), floor); const RW=72, segs=28;
    const gates=F.roads.map(r=>Math.atan2(r[3]-r[1],r[2]-r[0]));
    if(F.riftGate!=null) gates.push(F.riftGate);
    if(F.barrow) gates.push(Math.atan2(F.barrow.z-A.z, F.barrow.x-A.x));
    for(let i=0;i<segs;i++){ const a0=i/segs*Math.PI*2, a1=(i+1)/segs*Math.PI*2, am=(a0+a1)/2; if(gates.some(g=>Math.abs(Math.atan2(Math.sin(am-g),Math.cos(am-g)))<0.16)) continue;
      const x0=A.x+Math.cos(a0)*RW, z0=A.z+Math.sin(a0)*RW, x1=A.x+Math.cos(a1)*RW, z1=A.z+Math.sin(a1)*RW; const L=Math.hypot(x1-x0,z1-z0); const mx=(x0+x1)/2, mz=(z0+z1)/2;
      const wy=Math.max(heightAt(mx,mz), F.highTide!=null?F.highTide+1.2:heightAt(mx,mz));
      mk(new T.BoxGeometry(L+0.8,1.1,2.1), dark, mx, wy+0.2, mz).rotation.y=-Math.atan2(z1-z0,x1-x0);
      const w=mk(new T.BoxGeometry(L+0.6,6,1.6),stone,mx,wy+3.1,mz); w.rotation.y=-Math.atan2(z1-z0,x1-x0); w.name='cityWall'; F.colliders.segs.push([x0,z0,x1,z1]);
      if(i%4===0){ mk(new T.CylinderGeometry(2.2,2.5,9,8),dark,x0,Math.max(heightAt(x0,z0), wy)+4.5,z0); mk(new T.ConeGeometry(2.8,3,8),M(cs.banner[0]),x0,Math.max(heightAt(x0,z0), wy)+10.5,z0); } }
    // keep
    const kp=new T.Group(); kp.position.set(A.x,h0,A.z-10); siteRoot.add(kp); kp.userData.card={cell:cs.gov==='clan'?7:5, w:20, h:21, big:true}; F.keep=kp;
    mk(new T.BoxGeometry(16,1.2,14), dark, 0, 0.2, 0, kp);
    kp.userData.noCull=true; kp.userData.frame=true;
    mk(new T.BoxGeometry(14,12,12),stone,0,6,0,kp); [[-7,-6],[7,-6],[-7,6],[7,6]].forEach(([x,z])=>{ mk(new T.CylinderGeometry(2,2.2,16,8),dark,x,8,z,kp); mk(new T.ConeGeometry(2.7,4,8),M(cs.banner[0]),x,18,z,kp); });
    mk(new T.BoxGeometry(3,5,0.4),TX('wood_planks','#3a2a1a',1.5),0,2.5,6.1,kp);
    const bm=new T.MeshLambertMaterial({map:bannerTex(cs), side:T.DoubleSide}); [[-4.2],[4.2]].forEach(([x])=>{ const b=mk(new T.PlaneGeometry(2.6,4.2),bm,x,8,6.15,kp); });
    const pole=mk(new T.CylinderGeometry(0.15,0.15,8,5),M('#3a3a3a'),0,16,0,kp); const flag=mk(new T.PlaneGeometry(4.5,3),bm,2.3,18.5,0,kp); F.flag=flag;
    const sg=signSprite([(cs.guild?'⚒ ':'⚑ ')+cs.name, cs.govName+' · '+cs.ruler], cs.banner[0]); sg.position.set(0,25,0); kp.add(sg);
    if(!F.colliders.boxes) F.colliders.boxes=[];
    F.colliders.boxes.push({x:A.x, z:A.z-10, hw:7.2, hd:6.2, yaw:0, name:'keep'}); F.targets.push({x:A.x,z:A.z-2,r:5,label:'⚑ '+cs.name+' — '+cs.ruler,kind:'city',city:id});
    F.city=cs; }
  function house(x,z,rndFn){ const r=rndFn||rnd; return frameHouse({x,z,yaw:r()*6.28,w:4+r()*1.5,d:3.4+r(),wallH:2.5,role:'house'}, inf.biome, true); }
  if(opt.siteHook) opt.siteHook(F,{root:siteRoot,mk,M,TX,heightAt,signSprite,bannerTex,house,rnd});
}

/* ---------- frames ---------- */
function setFrame(id, guild){
  F.siteError=null;
  clearChunks(); tlCache.clear(); while(siteRoot.children.length){ const o=siteRoot.children.pop(); o.traverse(q=>{ if(q.geometry) q.geometry.dispose(); }); }
  F.id=id; F.guild=!!guild; F.info=P.regionInfo(id); F.stage=stageOf(id); F.roads=[]; F.curve=[]; F.bridges=[]; F.gradeLines=[]; F.flats=[]; F.targets=[]; F.colliders={segs:[],circles:[],boxes:[]}; F.city=null; F.barrow=null; F.flag=null; F.waystone=null; F.keep=null; F.clan=null; F.settlement=null; F.overtier=null; F.highTide=null; F.roadEnds=null; F.housePlots=null; F.riftGate=null;
  const O=P.regionCenter(id); F.O=O; let E=P.cross([0,1,0],O); if(Math.hypot(...E)<1e-3) E=[1,0,0]; E=P.norm(E); F.E=E; F.Nn=P.cross(O,E);
  F.e0=F.stage>0?P.elevation(O[0],O[1],O[2]):0; F.d0=0; F.d0=F.stage>0?(rawH(0,0).h):0;
  const inf=F.info; const coastal=!guild&&F.stage>0&&(window.GRAVITY?GRAVITY.coastal(inf, F.e0):(inf.biome==='beach'||/coast/i.test(inf.name||'')));
  if(window.GRAVITY){
    const sea=GRAVITY.settle({info:inf, stage:F.stage, e0:F.e0, d0:F.d0, dir:F.O, clock:opt.clock?opt.clock():40, seed:P.seed, guild:!!guild, shoreHint:coastal?rawH(30,0).h:null, floorHint:rawH(0,0).h});
    F.seaY=sea.seaY; F.highTide=sea.highTide; F.wobble=sea.wobble;
  } else {
    F.seaY=(F.stage>0&&F.e0<400)?-F.e0:null;
    if(coastal){ const shore=rawH(30,0).h; F.seaY=shore-1.6; F.highTide=F.seaY+0.7; }
  }
  TFD=(opt.tf&&F.stage>0)?opt.tf.bind(id):(opt.tf&&opt.tf.bind(-1),null);
  F.A=guild?{x:170,z:140}:{x:0,z:0}; F.L=guild?{x:0,z:8}:{x:0,z:F.stage>=4?55:F.stage>=3?50:26};
  if(coastal){ try{ const land=findLand(F.A.x, F.A.z); F.A.x=land.x; F.A.z=land.z; const landL=findLand(F.L.x, F.L.z); F.L.x=landL.x; F.L.z=landL.z; }catch(err){ F.siteError=String(err&&err.message||err); } }
  if(F.stage>0&&inf.isLand&&F.stage>=3){ const floor=window.TOWNBASE?TOWNBASE.townFloor(rawH(F.A.x,F.A.z).h, F.highTide):rawH(F.A.x,F.A.z).h; F.flats.push({x:F.A.x,z:F.A.z,r0:F.stage>=4?28:10,r1:F.stage>=4?62:18,h:floor}); }
  if(F.seaY!=null&&inf.isLand&&F.stage>=3){ const floor=rawH(F.A.x,F.A.z).h; if(floor<F.seaY+1.35){ F.seaY=floor-1.8; F.highTide=F.seaY+0.45; } }
  if(coastal&&F.seaY!=null&&inf.isLand){
    let low=1e9;
    for(let r=20;r<=400;r+=20) for(let k=0;k<16;k++){ const a=k/16*Math.PI*2; low=Math.min(low, rawH(Math.cos(a)*r, Math.sin(a)*r).h); }
    const floor=rawH(F.A.x,F.A.z).h;
    if(low>F.seaY+0.4) F.seaY=Math.min(floor-1.6, low-0.3);
    if(low<floor-0.35) F.seaY=Math.max(F.seaY, Math.min(floor-1.45, low+0.22));
    if(floor<F.seaY+1.35) F.seaY=floor-1.6;
    F.highTide=window.GRAVITY?GRAVITY.highTide(F.seaY, opt.clock?opt.clock():40, P.seed):F.seaY+0.5;
  }
  if(!guild&&F.stage>0){ const floor=window.TOWNBASE?TOWNBASE.townFloor(Math.max(rawH(F.L.x,F.L.z).h, rawH(F.A.x,F.A.z).h), F.highTide):rawH(F.L.x,F.L.z).h; F.flats.push({x:F.L.x,z:F.L.z,r0:10,r1:28,h:floor}); }
  if(water){ root.remove(water); if(water.geometry) water.geometry.dispose(); water=null; }
  if(F.seaY!=null){ water=new T.Mesh(new T.PlaneGeometry(1600,1600),new T.MeshLambertMaterial({color:'#2a6db5',transparent:true,opacity:0.82})); water.rotation.x=-Math.PI/2; water.position.y=F.seaY; water.userData.sw=true; root.add(water); }
  try{ buildSite(); }catch(err){ F.siteError=String(err&&err.message||err); }
  if(F.seaY!=null&&!F.guild){
    const shore=window.GRAVITY?GRAVITY.shorePoint(heightAt, F.seaY, F.A):{x:22,z:8};
    const dock={x:shore.x, z:shore.z}, yard={x:shore.x+6, z:shore.z+4};
    placeDock(dock.x, dock.z); placeYard(yard.x, yard.z);
    F.targets.push({x:dock.x,z:dock.z,r:4.2,label:'⚓ Dock',kind:'dock'}); F.targets.push({x:yard.x,z:yard.z,r:4.2,label:'🚢 Shipyard',kind:'yard'});
    if(window.CURVES){ F.shore=CURVES.shore(shore.x,shore.z,18,5,3,30); for(let i=1;i<F.shore.length;i++){ const a=F.shore[i-1], p=F.shore[i]; const mx=(a.x+p.x)/2, mz=(a.z+p.z)/2, sl=Math.hypot(p.x-a.x,p.z-a.z)||0.2; const sand=mk(new T.BoxGeometry(sl,0.16,1.6), TX('sand','#e6d7a4',2), mx, F.seaY+0.06, mz); sand.rotation.y=-Math.atan2(p.z-a.z,p.x-a.x); } } }
  lastPC=null; }
function landing(){ const L=F.L; return {x:L.x, z:L.z}; }

/* ---------- globe ---------- */
const G={ scene:null, cam:null, grp:null, mesh:null, samples:null, lines:null, labels:[], open:false, dist:4.3, sel:-1 };
const GRES=48;
function buildGlobe(){
  if(!G.scene){ G.scene=new T.Scene(); G.scene.background=new T.Color('#05060c'); G.cam=new T.PerspectiveCamera(38,1,0.01,100); G.cam.position.set(0,0,G.dist);
    G.scene.add(new T.HemisphereLight('#ffffff','#334',1.2)); const dl=new T.DirectionalLight('#fff',1.6); dl.position.set(3,2,4); G.scene.add(dl);
    const sp=[]; const r=P.rngFor('stars','x'); for(let i=0;i<900;i++){ const d=P.norm([r()-0.5,r()-0.5,r()-0.5]); sp.push(d[0]*40,d[1]*40,d[2]*40); }
    const sg=new T.BufferGeometry(); sg.setAttribute('position',new T.Float32BufferAttribute(sp,3)); G.scene.add(new T.Points(sg,new T.PointsMaterial({color:'#cfd8ff',size:1.3,sizeAttenuation:false})));
    G.grp=new T.Group(); G.scene.add(G.grp);
    const atm=new T.Mesh(new T.SphereGeometry(1.09,40,24),new T.MeshBasicMaterial({color:'#5fa8ff',transparent:true,opacity:0.08,side:T.BackSide,blending:T.AdditiveBlending,depthWrite:false})); G.scene.add(atm); }
  if(G.mesh){ G.grp.remove(G.mesh); G.mesh.geometry.dispose(); }
  // cube-sphere mesh, GRES cells per face (3 per region)
  const pos=[], idx=[], smp=[]; const n=GRES+1;
  for(let f=0;f<6;f++){ const base=pos.length/3; for(let j=0;j<n;j++) for(let i=0;i<n;i++){ const u=i/GRES*2-1, v=j/GRES*2-1; const d=fromFace(f,u,v); pos.push(d[0],d[1],d[2]);
      // region of a point nudged toward the cell centre so shared edges stay consistent per face
      const uc=Math.max(-0.999,Math.min(0.999,u+(i<GRES?1:-1)*0.5/GRES)), vc=Math.max(-0.999,Math.min(0.999,v+(j<GRES?1:-1)*0.5/GRES)); const dc=fromFace(f,uc,vc);
      const s=P.sample(d[0],d[1],d[2]); smp.push({d, e:s.e, biome:s.biome, reg:P.regionOf(dc[0],dc[1],dc[2])}); }
    for(let j=0;j<GRES;j++) for(let i=0;i<GRES;i++){ const a=base+j*n+i, b=a+1, c=a+n, d=c+1; idx.push(a,b,c, b,d,c); } }
  const geo=new T.BufferGeometry(); geo.setAttribute('position',new T.Float32BufferAttribute(pos,3)); geo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(pos.length),3)); geo.setIndex(idx);
  G.samples=smp; G.mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true})); G.grp.add(G.mesh); refreshGlobe(); }
function fromFace(f,u,v){ u=Math.tan(u*Math.PI/4); v=Math.tan(v*Math.PI/4); let x,y,z;
  if(f===0){ x=1; z=-u; y=v; } else if(f===1){ x=-1; z=u; y=v; } else if(f===2){ y=1; x=u; z=-v; } else if(f===3){ y=-1; x=u; z=v; } else if(f===4){ z=1; x=u; y=v; } else { z=-1; x=-u; y=v; }
  const l=Math.hypot(x,y,z); return [x/l,y/l,z/l]; }
function owners(){ // claimed regions: programmed land within reach of a city-state seat
  const cities=[]; for(let id=0;id<P.COUNT;id++) if(stageOf(id)>=4) cities.push(id);
  const own=new Map(); const cc=cities.map(c=>P.regionCenter(c));
  for(let id=0;id<P.COUNT;id++){ if(stageOf(id)<1) continue; const inf=P.regionInfo(id); if(!inf.isLand) continue; let best=-1, bd=0.3; cities.forEach((c,i)=>{ const a=P.angle(inf.c,cc[i]); if(a<bd){ bd=a; best=c; } }); if(best>=0) own.set(id,best); }
  return {cities, own}; }
function edgeNeighbor(id, k){ const cs=P.regionCorners(id), c=P.regionCenter(id); const a=cs[k], b=cs[(k+1)%4]; const m=P.norm([(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2]); const o=P.norm([m[0]+(m[0]-c[0])*0.15,m[1]+(m[1]-c[1])*0.15,m[2]+(m[2]-c[2])*0.15]); return P.regionOf(o[0],o[1],o[2]); }
function arc(a,b,r,steps){ const pts=[]; const om=P.angle(a,b); for(let i=0;i<=steps;i++){ const t=i/steps; let p; if(om<1e-4) p=a; else { const s1=Math.sin((1-t)*om)/Math.sin(om), s2=Math.sin(t*om)/Math.sin(om); p=[a[0]*s1+b[0]*s2,a[1]*s1+b[1]*s2,a[2]*s1+b[2]*s2]; }
    const l=r+Math.sin(t*Math.PI)*om*0.18; pts.push(new T.Vector3(p[0]*l,p[1]*l,p[2]*l)); } return pts; }
function refreshGlobe(){ if(!G.mesh) return; const {cities, own}=owners(); G.own=own; G.cities=cities;
  const col=G.mesh.geometry.attributes.color, pos=G.mesh.geometry.attributes.position; const c=new T.Color(), vc=new T.Color('#4a4e57');
  G.samples.forEach((s,i)=>{ const st=stageOf(s.reg); let r=1;
    if(st===0){ c.copy(vc); } else { c.copy(BCOL[s.biome]); if(s.e>0) r=1+Math.min(s.e,6000)/P.R*12; const o=own.get(s.reg); if(o!=null){ tmpC.set(P.cityState(o,opt.guildId()).banner[0]); c.lerp(tmpC,0.38); } if(st>=2&&s.e>0) c.offsetHSL(0,0,0.03); }
    col.setXYZ(i,c.r,c.g,c.b); pos.setXYZ(i,s.d[0]*r,s.d[1]*r,s.d[2]*r); });
  col.needsUpdate=true; pos.needsUpdate=true; G.mesh.geometry.computeVertexNormals(); G.mesh.geometry.computeBoundingSphere();
  // lines: void wireframe, region grid, borders, relations, markers
  if(G.lines){ G.grp.remove(G.lines); G.lines.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); G.labels.forEach(l=>l.el.remove()); G.labels=[]; }
  const L=new T.Group(); G.lines=L; G.grp.add(L);
  const vp=[], gp=[], bp=[], bc=[]; const SUB=3;
  for(let id=0;id<P.COUNT;id++){ const st=stageOf(id); const f=Math.floor(id/(P.N*P.N)), rr=id%(P.N*P.N), j=Math.floor(rr/P.N), i=rr%P.N;
    const u0=i/P.N*2-1, v0=j/P.N*2-1, du=2/P.N;
    if(st===0){ for(let k=0;k<=SUB;k++){ for(let s=0;s<SUB;s++){ const a=fromFace(f,u0+du*k/SUB,v0+du*s/SUB), b=fromFace(f,u0+du*k/SUB,v0+du*(s+1)/SUB); vp.push(a[0]*1.002,a[1]*1.002,a[2]*1.002,b[0]*1.002,b[1]*1.002,b[2]*1.002);
        const a2=fromFace(f,u0+du*s/SUB,v0+du*k/SUB), b2=fromFace(f,u0+du*(s+1)/SUB,v0+du*k/SUB); vp.push(a2[0]*1.002,a2[1]*1.002,a2[2]*1.002,b2[0]*1.002,b2[1]*1.002,b2[2]*1.002); } } }
    else { const o=own.get(id); const cs=P.regionCorners(id);
      for(let k=0;k<4;k++){ const nb=edgeNeighbor(id,k); const a=cs[k], b=cs[(k+1)%4];
        if(o!=null&&own.get(nb)!==o){ const cc=new T.Color(P.cityState(o,opt.guildId()).banner[0]); const pts=arc(a,b,1.012,3); for(let q=0;q<pts.length-1;q++){ bp.push(pts[q].x,pts[q].y,pts[q].z,pts[q+1].x,pts[q+1].y,pts[q+1].z); bc.push(cc.r,cc.g,cc.b,cc.r,cc.g,cc.b); } }
        else if(stageOf(nb)===0){ const pts=arc(a,b,1.006,3); for(let q=0;q<pts.length-1;q++) gp.push(pts[q].x,pts[q].y,pts[q].z,pts[q+1].x,pts[q+1].y,pts[q+1].z); } } } }
  const seg=(arr,mat)=>{ const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(arr,3)); const l=new T.LineSegments(g,mat); L.add(l); return l; };
  seg(vp,new T.LineBasicMaterial({color:'#9aa3b5',transparent:true,opacity:0.35}));
  seg(gp,new T.LineBasicMaterial({color:'#a3ff12',transparent:true,opacity:0.9}));
  if(bp.length){ const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(bp,3)); g.setAttribute('color',new T.Float32BufferAttribute(bc,3)); L.add(new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true}))); }
  // explored markers
  const ex=[]; for(let id=0;id<P.COUNT;id++) if(opt.explored(id)){ const c=P.regionCenter(id); ex.push(c[0]*1.02,c[1]*1.02,c[2]*1.02); }
  if(ex.length){ const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(ex,3)); L.add(new T.Points(g,new T.PointsMaterial({color:'#ffffff',size:5,sizeAttenuation:false}))); }
  // relations
  G.rels=[]; const RC={ally:'#3dff7a',rival:'#ff3b3b',vassal:'#ffd23b'};
  for(let a=0;a<cities.length;a++) for(let b=a+1;b<cities.length;b++){ const A=cities[a], B=cities[b]; const ang=P.angle(P.regionCenter(A),P.regionCenter(B)); if(ang>0.5) continue; const rel=relation(A,B); G.rels.push(Object.assign({a:A,b:B},rel)); if(rel.type==='neutral') continue;
    const pts=arc(P.regionCenter(A),P.regionCenter(B),1.03,24); const g=new T.BufferGeometry().setFromPoints(pts);
    const m=rel.type==='vassal'?new T.LineDashedMaterial({color:RC.vassal,dashSize:0.02,gapSize:0.012}):new T.LineBasicMaterial({color:RC[rel.type]}); const l=new T.Line(g,m); if(rel.type==='vassal') l.computeLineDistances(); L.add(l); }
  // pins + labels
  const pin=(d,colA,colB,text,sub,big)=>{ const g=new T.Group(); const up=new T.Vector3(d[0],d[1],d[2]); g.position.copy(up).multiplyScalar(1.0); g.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),up); L.add(g);
    const h=big?0.11:0.08; const pole=new T.Mesh(new T.CylinderGeometry(0.0035,0.0035,h,5),new T.MeshBasicMaterial({color:'#ddd'})); pole.position.y=h/2; g.add(pole);
    const fl=new T.Mesh(new T.PlaneGeometry(0.045,0.03),new T.MeshBasicMaterial({color:colA,side:T.DoubleSide})); fl.position.set(0.023,h-0.016,0); g.add(fl);
    const st=new T.Mesh(new T.PlaneGeometry(0.045,0.008),new T.MeshBasicMaterial({color:colB,side:T.DoubleSide})); st.position.set(0.023,h-0.016,0.0005); g.add(st);
    const el=document.createElement('div'); el.className='glabel'; el.innerHTML='<b style="color:'+colA+'">'+text+'</b>'+(sub?'<br><span>'+sub+'</span>':''); document.body.appendChild(el); G.labels.push({el, p:new T.Vector3(d[0],d[1],d[2]).multiplyScalar(1+h)}); };
  const gid=opt.guildId(); if(!cities.includes(gid)) pin(P.regionCenter(gid),'#a3ff12','#1a1a1f','The Guild','start point · Seedkeeper Mori',true);
  cities.forEach(id=>{ const cs=P.cityState(id,gid); pin(P.regionCenter(id),cs.banner[0],cs.banner[1],cs.name,cs.govName, cs.guild); });
  selLines(); }
function relation(a,b){ const gid=opt.guildId(); P.cityState(a,gid); P.cityState(b,gid); return P.relation(a,b); }
function selLines(){ if(G.selL){ G.grp.remove(G.selL); G.selL.geometry.dispose(); G.selL=null; } if(G.sel<0) return; const cs=P.regionCorners(G.sel); const pts=[]; for(let k=0;k<4;k++) pts.push(...arc(cs[k],cs[(k+1)%4],1.016,4));
  G.selL=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:'#22d3ee'})); G.grp.add(G.selL); }
function focus(id){ const d=P.regionCenter(id); G.grp.rotation.set(Math.atan2(d[1],Math.hypot(d[0],d[2])),-Math.atan2(d[0],d[2]),0,'XYZ'); }
const tv=new T.Vector3(), tn=new T.Vector3();
function renderGlobe(renderer){ const w=innerWidth,h=innerHeight; const mob=w<760; G.cam.aspect=w/h; G.cam.position.set(0,0,G.dist*(mob?1.35:1)); G.cam.clearViewOffset();
  if(mob) G.cam.setViewOffset(w,h,0,h*0.2,w,h); else G.cam.setViewOffset(w,h,-w*0.17,0,w,h); G.cam.updateProjectionMatrix(); G.grp.updateMatrixWorld(true);
  renderer.render(G.scene,G.cam);
  G.labels.forEach(l=>{ tv.copy(l.p).applyMatrix4(G.grp.matrixWorld); tn.copy(tv).normalize(); const facing=tn.dot(tv.clone().sub(G.cam.position).normalize().negate())>0.15;
    tv.project(G.cam); if(!facing||tv.z>1){ l.el.style.display='none'; return; } l.el.style.display='block'; l.el.style.left=((tv.x+1)/2*w)+'px'; l.el.style.top=((1-tv.y)/2*h)+'px'; }); }
function hideLabels(){ G.labels.forEach(l=>l.el.style.display='none'); }
const ray=new T.Raycaster();
function pick(cx,cy){ const w=innerWidth,h=innerHeight; ray.setFromCamera(new T.Vector2(cx/w*2-1,-(cy/h)*2+1),G.cam); const hit=ray.intersectObject(G.mesh,false)[0]; if(!hit) return -1;
  const p=G.grp.worldToLocal(hit.point.clone()).normalize(); return P.regionOf(p.x,p.y,p.z); }

let lastAnim=null;
function settle(dt){ if(!(dt>0)) return;
  for(let i=settling.length-1;i>=0;i--){ const c=settling[i]; let live=false;
    if(c.fadeMat&&c.fade<1){ c.fade=Math.min(1,c.fade+dt/FADE_S); c.fadeMat.opacity=c.fade;
      if(c.fade>=1){ if(c.land) c.land.material=matLand; if(c.skirt) c.skirt.material=matLand; c.fadeMat.dispose(); c.fadeMat=null; if(c.near) addTrees(c); }
      else live=true; }
    if(c.morph&&c.morphT<1&&c.land){ c.morphT=Math.min(1,c.morphT+dt/MORPH_S); const u=c.morphT*c.morphT*(3-2*c.morphT);
      const arr=c.land.geometry.attributes.position.array, tgt=c.target;
      for(let v=0;v<tgt.length;v++) arr[v*3+1]=c.morph[v]*(1-u)+tgt[v]*u;
      c.land.geometry.attributes.position.needsUpdate=true;
      if(c.skirt) writeSkirt(c.skirt.geometry, arr, c.land.geometry.attributes.color.array, c.seg);
      if(c.morphT<1) live=true; else c.morph=null; }
    if(!live) settling.splice(i,1); } }
window.SEEDWORLD={ CH, F, Q, stat, markDirty, baseHeightAt, roadDist, treeList, cutTrees, cutSites, get siteRoot(){ return siteRoot; }, get CUT(){ return CUT; }, get root(){ return root; }, get chunks(){ return chunks; }, get dirtyCount(){ return dirty.size; }, get poolSize(){ return Object.values(pool).reduce((a,p)=>a+p.length,0); },
  biomeAt(x,z){ return cornerAt(Math.floor(x/CH),Math.floor(z/CH)).biome; },
  isVoidAt, setQuality(o){ Object.assign(Q,o); lastPC=null; },
  init(o){ opt=o; scene=o.scene; mats(); root=new T.Group(); root.userData.sw=true; scene.add(root); chunkRoot=new T.Group(); siteRoot=new T.Group(); root.add(chunkRoot); root.add(siteRoot); },
  setFrame, setSeeds, heightAt, update, landing, clearChunks, get chunkCount(){ return chunks.size; }, toDir, regionAtLocal, study, seam, slopeGap, colorAt, vertexColor, meshHeight, treeChops, refreshTrees, setTreeGate,
  animate(t){ const dt=lastAnim==null?0:Math.min(0.1,Math.max(0,t-lastAnim)); lastAnim=t; settle(dt); if(F.waystone) F.waystone.userData.rune.rotation.y=t*1.5; if(F.flag) F.flag.rotation.y=Math.sin(t*1.6)*0.25; },
  globe:{ G, build:buildGlobe, refresh:refreshGlobe, render:renderGlobe, pick, focus, hideLabels, select(id){ G.sel=id; selLines(); }, drag(dx,dy){ G.grp.rotation.y+=dx*0.005; G.grp.rotation.x=Math.max(-1.45,Math.min(1.45,G.grp.rotation.x+dy*0.005)); }, zoom(k){ G.dist=Math.max(1.55,Math.min(5,G.dist*k)); }, owners, relation } };
})();
