/* HeroLock stick-frame rig. One THREE.Skeleton, one continuous SkinnedMesh,
   attachment sockets, morph-target head, procedural clips, and canvas UV skins.
   Joint plan follows the CC0 Quaternius Warrior body (Root through hands and feet)
   without shipping that mesh. Offline, no CDN. */
(function(root){
'use strict';
const T=typeof THREE!=='undefined'?THREE:null;
const BONE_NAMES=[
  'Root','Hips','Abdomen','Torso','Neck','Head',
  'Shoulder.L','UpperArm.L','LowerArm.L','Hand.L',
  'Shoulder.R','UpperArm.R','LowerArm.R','Hand.R',
  'UpperLeg.L','LowerLeg.L','Foot.L',
  'UpperLeg.R','LowerLeg.R','Foot.R',
  'Tail','Tail.2','Tail.3',
  'Ear.L','Ear.R',
  'Weapon.R','Shield.L','BackPack','HeadGear'
];
const SOCKETS=['Weapon.R','Shield.L','BackPack','HeadGear','Ear.L','Ear.R','Tail'];
const CLIP_NAMES=['Idle','Walk','Run','Attack','Gather','Cast','Death'];
const MORPHS=['jaw_wide','cheek_full','eye_tilt_up','eye_tilt_down','eye_big','eye_apart','brow_raise','brow_lower','nose_long','ear_big','muzzle'];

function hexRgb(hex){
  const h=String(hex||'#888888').replace('#','');
  const n=parseInt(h.length===3?h.split('').map(c=>c+c).join(''):h,16)||0;
  return [(n>>16)&255,(n>>8)&255,n&255];
}
function canvasTex(draw, size){
  size=size||128;
  if(typeof document==='undefined'||!document.createElement) return null;
  const c=document.createElement('canvas'); c.width=c.height=size;
  const x=c.getContext&&c.getContext('2d');
  if(!x) return null;
  try{ draw(x,size); }catch(e){ return null; }
  if(!T) return {canvas:c};
  const t=new T.CanvasTexture(c);
  if(T.SRGBColorSpace) t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.needsUpdate=true;
  return t;
}
function paintSkin(x, size, p){
  const rgb=hexRgb(p.skin||'#d9a982');
  x.fillStyle='rgb('+rgb[0]+','+rgb[1]+','+rgb[2]+')';
  x.fillRect(0,0,size,size);
  for(let i=0;i<420;i++){
    const px=(i*47)%size, py=(i*91)%size;
    const k=((i*13)%17)-8;
    x.fillStyle='rgba('+(rgb[0]+k)+','+(rgb[1]+k)+','+(rgb[2]+k)+',0.18)';
    x.fillRect(px,py,2,2);
  }
  if(p.catEars||p.muzzle||p.undead){
    x.strokeStyle='rgba(20,16,12,0.28)'; x.lineWidth=1;
    for(let y=8;y<size;y+=10){ x.beginPath(); x.moveTo(0,y); x.lineTo(size,y+((y/10)%2?3:-2)); x.stroke(); }
  }
  if(p.scars){
    x.strokeStyle='rgba(158,20,32,0.7)'; x.lineWidth=2;
    x.beginPath(); x.moveTo(size*0.3,size*0.2); x.lineTo(size*0.55,size*0.7); x.stroke();
  }
}
function paintCloth(x, size, hex, kind){
  const rgb=hexRgb(hex);
  x.fillStyle='rgb('+rgb[0]+','+rgb[1]+','+rgb[2]+')';
  x.fillRect(0,0,size,size);
  if(kind==='leather'){
    x.strokeStyle='rgba(20,12,8,0.35)'; x.lineWidth=1;
    for(let i=0;i<8;i++){ x.beginPath(); x.moveTo(0,i*16); x.lineTo(size,i*16+4); x.stroke(); }
    x.fillStyle='rgba(180,150,70,0.55)';
    for(let i=0;i<12;i++) x.fillRect((i*29)%size,(i*17)%size,3,3);
  } else if(kind==='brass'){
    x.fillStyle='rgba(198,185,145,0.35)';
    for(let i=0;i<20;i++) x.fillRect((i*19)%size,(i*31)%size,4,4);
  } else {
    x.fillStyle='rgba(255,255,255,0.06)';
    for(let y=0;y<size;y+=6) x.fillRect(0,y,size,2);
  }
}
function skinTexture(p){ return canvasTex((x,s)=>paintSkin(x,s,p), 128); }
function clothTexture(hex, kind){ return canvasTex((x,s)=>paintCloth(x,s,hex,kind), 128); }

function bone(name, x,y,z){
  const b=new T.Bone(); b.name=name; b.position.set(x||0,y||0,z||0); return b;
}
function makeSkeleton(){
  const bones={};
  BONE_NAMES.forEach(n=>{ bones[n]=bone(n); });
  const B=bones;
  B.Root.add(B.Hips);
  B.Hips.position.set(0,0.92,0);
  B.Hips.add(B.Abdomen); B.Abdomen.position.set(0,0.12,0);
  B.Abdomen.add(B.Torso); B.Torso.position.set(0,0.16,0);
  B.Torso.add(B.Neck); B.Neck.position.set(0,0.24,0);
  B.Neck.add(B.Head); B.Head.position.set(0,0.12,0);
  B.Head.add(B['Ear.L']); B['Ear.L'].position.set(-0.12,0.04,0);
  B.Head.add(B['Ear.R']); B['Ear.R'].position.set(0.12,0.04,0);
  B.Head.add(B.HeadGear); B.HeadGear.position.set(0,0.12,0);
  B.Torso.add(B['Shoulder.L']); B['Shoulder.L'].position.set(-0.16,0.16,0);
  B['Shoulder.L'].add(B['UpperArm.L']); B['UpperArm.L'].position.set(-0.08,0,0);
  B['UpperArm.L'].add(B['LowerArm.L']); B['LowerArm.L'].position.set(0,-0.28,0);
  B['LowerArm.L'].add(B['Hand.L']); B['Hand.L'].position.set(0,-0.26,0);
  B['Hand.L'].add(B['Shield.L']); B['Shield.L'].position.set(0,-0.04,0.04);
  B.Torso.add(B['Shoulder.R']); B['Shoulder.R'].position.set(0.16,0.16,0);
  B['Shoulder.R'].add(B['UpperArm.R']); B['UpperArm.R'].position.set(0.08,0,0);
  B['UpperArm.R'].add(B['LowerArm.R']); B['LowerArm.R'].position.set(0,-0.28,0);
  B['LowerArm.R'].add(B['Hand.R']); B['Hand.R'].position.set(0,-0.26,0);
  B['Hand.R'].add(B['Weapon.R']); B['Weapon.R'].position.set(0,-0.04,0.05);
  B.Torso.add(B.BackPack); B.BackPack.position.set(0,0.08,-0.16);
  B.Hips.add(B['UpperLeg.L']); B['UpperLeg.L'].position.set(-0.09,-0.02,0);
  B['UpperLeg.L'].add(B['LowerLeg.L']); B['LowerLeg.L'].position.set(0,-0.42,0);
  B['LowerLeg.L'].add(B['Foot.L']); B['Foot.L'].position.set(0,-0.42,0.04);
  B.Hips.add(B['UpperLeg.R']); B['UpperLeg.R'].position.set(0.09,-0.02,0);
  B['UpperLeg.R'].add(B['LowerLeg.R']); B['LowerLeg.R'].position.set(0,-0.42,0);
  B['LowerLeg.R'].add(B['Foot.R']); B['Foot.R'].position.set(0,-0.42,0.04);
  B.Hips.add(B.Tail); B.Tail.position.set(0,0.02,-0.1);
  B.Tail.add(B['Tail.2']); B['Tail.2'].position.set(0,-0.04,-0.16);
  B['Tail.2'].add(B['Tail.3']); B['Tail.3'].position.set(0,0.04,-0.16);
  const list=BONE_NAMES.map(n=>B[n]);
  const skeleton=new T.Skeleton(list);
  return {bones:B, list, skeleton};
}

function addCyl(out, boneIndex, y0, y1, r0, r1, segs, radial, ox, oz){
  segs=segs||6; radial=radial||10; ox=ox||0; oz=oz||0;
  const base=out.pos.length/3;
  for(let i=0;i<=segs;i++){
    const t=i/segs, y=y0+(y1-y0)*t, r=r0+(r1-r0)*t;
    for(let k=0;k<=radial;k++){
      const a=k/radial*Math.PI*2;
      const x=ox+Math.cos(a)*r, z=oz+Math.sin(a)*r;
      out.pos.push(x,y,z);
      out.nor.push(Math.cos(a),0,Math.sin(a));
      out.uv.push(k/radial, t);
      out.skinIndex.push(boneIndex, boneIndex, 0, 0);
      out.skinWeight.push(1, 0, 0, 0);
    }
  }
  const stride=radial+1;
  for(let i=0;i<segs;i++) for(let k=0;k<radial;k++){
    const a=base+i*stride+k, b=a+1, c=a+stride, d=c+1;
    out.idx.push(a,c,b, b,c,d);
  }
}
function blendJoint(out, from, to, y, band){
  const pos=out.pos, si=out.skinIndex, sw=out.skinWeight;
  for(let i=0;i<pos.length;i+=3){
    const dy=Math.abs(pos[i+1]-y);
    if(dy>band) continue;
    const u=1-dy/band;
    const vi=i/3;
    si[vi*4]=from; si[vi*4+1]=to;
    sw[vi*4]=1-u*0.5; sw[vi*4+1]=u*0.5;
  }
}
function bodyGeometry(bones, p){
  const idxOf=n=>BONE_NAMES.indexOf(n);
  const out={pos:[], nor:[], uv:[], idx:[], skinIndex:[], skinWeight:[]};
  const hip=p.undead?0.15:0.17;
  addCyl(out, idxOf('Hips'), 0.78, 0.96, hip, hip*0.95, 4, 12);
  addCyl(out, idxOf('Abdomen'), 0.96, 1.14, hip*0.95, 0.16, 4, 12);
  addCyl(out, idxOf('Torso'), 1.14, 1.42, 0.16, 0.15, 5, 12);
  addCyl(out, idxOf('Neck'), 1.42, 1.54, 0.055, 0.05, 3, 8);
  addCyl(out, idxOf('UpperArm.L'), 1.10, 1.38, 0.048, 0.044, 5, 8, -0.24, 0);
  addCyl(out, idxOf('LowerArm.L'), 0.84, 1.10, 0.042, 0.046, 5, 8, -0.24, 0);
  addCyl(out, idxOf('Hand.L'), 0.74, 0.84, 0.04, 0.046, 2, 8, -0.24, 0);
  addCyl(out, idxOf('UpperArm.R'), 1.10, 1.38, 0.048, 0.044, 5, 8, 0.24, 0);
  addCyl(out, idxOf('LowerArm.R'), 0.84, 1.10, 0.042, 0.046, 5, 8, 0.24, 0);
  addCyl(out, idxOf('Hand.R'), 0.74, 0.84, 0.04, 0.046, 2, 8, 0.24, 0);
  addCyl(out, idxOf('UpperLeg.L'), 0.48, 0.90, 0.062, 0.07, 5, 8, -0.09, 0);
  addCyl(out, idxOf('LowerLeg.L'), 0.08, 0.48, 0.05, 0.058, 5, 8, -0.09, 0);
  addCyl(out, idxOf('Foot.L'), 0.00, 0.08, 0.055, 0.05, 2, 8, -0.09, 0.03);
  addCyl(out, idxOf('UpperLeg.R'), 0.48, 0.90, 0.062, 0.07, 5, 8, 0.09, 0);
  addCyl(out, idxOf('LowerLeg.R'), 0.08, 0.48, 0.05, 0.058, 5, 8, 0.09, 0);
  addCyl(out, idxOf('Foot.R'), 0.00, 0.08, 0.055, 0.05, 2, 8, 0.09, 0.03);
  if(p.tail){
    addCyl(out, idxOf('Tail'), 0.86, 0.94, 0.028, 0.022, 3, 6, 0, -0.16);
    addCyl(out, idxOf('Tail.2'), 0.78, 0.88, 0.022, 0.016, 3, 6, 0, -0.32);
    addCyl(out, idxOf('Tail.3'), 0.80, 0.90, 0.016, 0.01, 3, 6, 0, -0.48);
  }
  blendJoint(out, idxOf('Torso'), idxOf('UpperArm.L'), 1.36, 0.08);
  blendJoint(out, idxOf('Torso'), idxOf('UpperArm.R'), 1.36, 0.08);
  blendJoint(out, idxOf('UpperArm.L'), idxOf('LowerArm.L'), 1.10, 0.06);
  blendJoint(out, idxOf('UpperArm.R'), idxOf('LowerArm.R'), 1.10, 0.06);
  blendJoint(out, idxOf('Hips'), idxOf('UpperLeg.L'), 0.90, 0.07);
  blendJoint(out, idxOf('Hips'), idxOf('UpperLeg.R'), 0.90, 0.07);
  blendJoint(out, idxOf('UpperLeg.L'), idxOf('LowerLeg.L'), 0.48, 0.06);
  blendJoint(out, idxOf('UpperLeg.R'), idxOf('LowerLeg.R'), 0.48, 0.06);
  const g=new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(out.pos,3));
  g.setAttribute('normal', new T.Float32BufferAttribute(out.nor,3));
  g.setAttribute('uv', new T.Float32BufferAttribute(out.uv,2));
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(out.skinIndex,4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(out.skinWeight,4));
  g.setIndex(out.idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function headGeometry(p){
  const g=new T.SphereGeometry(0.13, 20, 16);
  g.scale(1, 1.12, 1.05);
  const pos=g.attributes.position;
  const morphs=[];
  MORPHS.forEach(name=>{
    const arr=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++){
      let x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
      if(name==='jaw_wide'&&y<0) x*=1.28;
      if(name==='cheek_full'&&Math.abs(x)>0.05&&z>0){ x*=1.12; z*=1.06; }
      if(name==='eye_tilt_up'&&z>0.06&&y>0) y+=0.012;
      if(name==='eye_tilt_down'&&z>0.06&&y>0) y-=0.012;
      if(name==='eye_big'&&z>0.07&&Math.abs(y)<0.04){ x*=1.08; }
      if(name==='eye_apart'&&z>0.07) x*=1.1;
      if(name==='brow_raise'&&z>0.05&&y>0.03) y+=0.014;
      if(name==='brow_lower'&&z>0.05&&y>0.03) y-=0.014;
      if(name==='nose_long'&&z>0.08&&Math.abs(x)<0.03) z+=0.03;
      if(name==='ear_big'&&Math.abs(x)>0.1) x*=1.12;
      if(name==='muzzle'&&z>0.04&&y<0.02){ z+=0.04; y-=0.01; }
      arr[i*3]=x; arr[i*3+1]=y; arr[i*3+2]=z;
    }
    morphs.push(new T.Float32BufferAttribute(arr,3));
  });
  g.morphAttributes.position=morphs;
  g.morphTargetsRelative=false;
  return g;
}
function applyMorphs(mesh, p){
  if(!mesh||!mesh.morphTargetInfluences) return;
  const inf=mesh.morphTargetInfluences;
  const dict=mesh.morphTargetDictionary||{};
  function set(name, v){ const i=dict[name]; if(i!=null) inf[i]=Math.max(0, Math.min(1, v||0)); }
  set('jaw_wide', p.jawWidth);
  set('cheek_full', p.cheek);
  set('eye_tilt_up', Math.max(0, p.eyeAngle||0));
  set('eye_tilt_down', Math.max(0, -(p.eyeAngle||0)));
  set('eye_big', p.eyeSize);
  set('eye_apart', p.eyeSpacing);
  set('brow_raise', Math.max(0, p.brow||0));
  set('brow_lower', Math.max(0, -(p.brow||0)));
  set('nose_long', p.noseLen);
  set('ear_big', p.earSize);
  set('muzzle', p.muzzle?0.85:0);
}

function qTrack(bone, times, eulers){
  const values=[];
  eulers.forEach(e=>{
    const q=new T.Quaternion().setFromEuler(new T.Euler(e[0]||0, e[1]||0, e[2]||0));
    values.push(q.x,q.y,q.z,q.w);
  });
  return new T.QuaternionKeyframeTrack(bone+'.quaternion', times, values);
}
function makeClips(){
  const idle=new T.AnimationClip('Idle', 2, [
    qTrack('Torso', [0,1,2], [[0.02,0,0],[ -0.02,0,0],[0.02,0,0]]),
    qTrack('Head', [0,1,2], [[0,0.04,0],[0,-0.04,0],[0,0.04,0]]),
    qTrack('Tail', [0,1,2], [[0,0.25,0],[0,-0.25,0],[0,0.25,0]])
  ]);
  const walk=new T.AnimationClip('Walk', 0.8, [
    qTrack('UpperLeg.L', [0,0.4,0.8], [[0.55,0,0],[-0.55,0,0],[0.55,0,0]]),
    qTrack('UpperLeg.R', [0,0.4,0.8], [[-0.55,0,0],[0.55,0,0],[-0.55,0,0]]),
    qTrack('LowerLeg.L', [0,0.4,0.8], [[0.2,0,0],[0.55,0,0],[0.2,0,0]]),
    qTrack('LowerLeg.R', [0,0.4,0.8], [[0.55,0,0],[0.2,0,0],[0.55,0,0]]),
    qTrack('UpperArm.L', [0,0.4,0.8], [[-0.4,0,0],[0.4,0,0],[-0.4,0,0]]),
    qTrack('UpperArm.R', [0,0.4,0.8], [[0.4,0,0],[-0.4,0,0],[0.4,0,0]])
  ]);
  const run=new T.AnimationClip('Run', 0.5, [
    qTrack('UpperLeg.L', [0,0.25,0.5], [[0.85,0,0],[-0.85,0,0],[0.85,0,0]]),
    qTrack('UpperLeg.R', [0,0.25,0.5], [[-0.85,0,0],[0.85,0,0],[-0.85,0,0]]),
    qTrack('UpperArm.L', [0,0.25,0.5], [[-0.7,0,0],[0.7,0,0],[-0.7,0,0]]),
    qTrack('UpperArm.R', [0,0.25,0.5], [[0.7,0,0],[-0.7,0,0],[0.7,0,0]]),
    qTrack('Torso', [0,0.25,0.5], [[0.12,0,0],[0.12,0,0],[0.12,0,0]])
  ]);
  const attack=new T.AnimationClip('Attack', 0.45, [
    qTrack('UpperArm.R', [0,0.18,0.45], [[0,0,0],[-2.1,0,0.2],[0,0,0]]),
    qTrack('Torso', [0,0.18,0.45], [[0,0,0],[0,-0.25,0],[0,0,0]])
  ]);
  const gather=new T.AnimationClip('Gather', 0.6, [
    qTrack('UpperArm.R', [0,0.3,0.6], [[-0.4,0,0],[-1.3,0,0.3],[-0.4,0,0]]),
    qTrack('LowerArm.R', [0,0.3,0.6], [[0.2,0,0],[0.8,0,0],[0.2,0,0]])
  ]);
  const cast=new T.AnimationClip('Cast', 0.9, [
    qTrack('UpperArm.L', [0,0.45,0.9], [[0,0,0.2],[-1.4,0,0.4],[0,0,0.2]]),
    qTrack('UpperArm.R', [0,0.45,0.9], [[0,0,-0.2],[-1.4,0,-0.4],[0,0,-0.2]]),
    qTrack('Head', [0,0.45,0.9], [[0,0,0],[-0.15,0,0],[0,0,0]])
  ]);
  const death=new T.AnimationClip('Death', 1.1, [
    qTrack('Hips', [0,0.6,1.1], [[0,0,0],[0.4,0,0.2],[1.35,0,0.1]]),
    qTrack('Torso', [0,0.6,1.1], [[0,0,0],[0.3,0,0],[0.5,0,0]])
  ]);
  return {Idle:idle, Walk:walk, Run:run, Attack:attack, Gather:gather, Cast:cast, Death:death};
}

function matFor(p, hex, map){
  return new T.MeshLambertMaterial({color:hex, map:map||null});
}

function attachHead(p, U, bones, M){
  const head=new T.Group(); head.name='head';
  const map=skinTexture(p);
  const mat=matFor(p, p.skin, map);
  const geo=headGeometry(p);
  const mesh=new T.Mesh(geo, mat);
  mesh.name='headMesh';
  mesh.morphTargetDictionary={};
  MORPHS.forEach((n,i)=>{ mesh.morphTargetDictionary[n]=i; });
  mesh.morphTargetInfluences=MORPHS.map(()=>0);
  applyMorphs(mesh, p);
  head.add(mesh);
  U.headMesh=mesh;
  const es=0.95+(p.eyeSize||0.5)*0.6, sp=0.034+(p.eyeSpacing||0.5)*0.03;
  const iris=new T.MeshLambertMaterial({color:p.eyeGlow, emissive:p.eyeGlow, emissiveIntensity:0.2+(p.glow||0)*1.2});
  U.irisMat=iris; U.glow=p.glow||0;
  [-1,1].forEach(s=>{
    const eg=new T.Group(); eg.position.set(s*sp,0.018,0.112); eg.rotation.z=s*(p.eyeAngle||0)*0.45; head.add(eg);
    const white=new T.Mesh(new T.SphereGeometry(0.021,10,8), M(p.muzzle?'#101010':'#f3f0ea'));
    white.scale.set(1.35*es,0.85*es,0.55); eg.add(white);
    const ir=new T.Mesh(new T.SphereGeometry(0.0135,10,8), iris); ir.position.z=0.008; ir.scale.set(es,es,0.6); eg.add(ir);
  });
  const ez=0.6+(p.earSize||0.5)*0.9;
  const earM=M(p.skin);
  if(p.catEars){
    [-1,1].forEach(s=>{
      const g=new T.Group(); g.position.set(s*0.02,0.04,0); g.rotation.z=-s*(0.25+(p.earAngle||0)*0.5);
      (s<0?bones['Ear.L']:bones['Ear.R']).add(g);
      const outer=new T.Mesh(new T.ConeGeometry(0.045*ez,0.1*ez,4), earM); outer.position.y=0.04*ez; outer.scale.z=0.5; g.add(outer);
    });
  } else if((p.pointy||0)>0){
    [-1,1].forEach(s=>{
      const g=new T.Group(); g.rotation.z=-s*(1.15-(p.earAngle||0)*0.6);
      (s<0?bones['Ear.L']:bones['Ear.R']).add(g);
      const len=0.07*ez*(0.6+(p.pointy||0)*0.8)*(p.race==='gahlyn'?1.55:1);
      const ear=new T.Mesh(new T.ConeGeometry(0.026, len, 5), earM); ear.position.y=len*0.5; ear.scale.z=0.45; g.add(ear);
      if(p.race==='gahlyn'){
        const notch=new T.Mesh(new T.BoxGeometry(0.012,0.02,0.01), M('#3a4a28')); notch.position.set(s*0.01,len*0.45,0.01); g.add(notch);
        const cuff=new T.Mesh(new T.TorusGeometry(0.016,0.004,5,10), M('#a38a62',{e:'#5c4632',ei:0.25})); cuff.position.y=len*0.22; cuff.rotation.x=Math.PI/2; g.add(cuff);
      }
    });
  } else {
    [-1,1].forEach(s=>{
      const e=new T.Mesh(new T.SphereGeometry(0.028*ez,8,6), earM); e.scale.set(0.45,1.1,0.8);
      (s<0?bones['Ear.L']:bones['Ear.R']).add(e);
    });
  }
  if(p.hairStyle&&p.hairStyle!=='none'){
    const hairM=M(p.hair);
    const cap=new T.Mesh(new T.SphereGeometry(0.138,16,10,0,Math.PI*2,0,Math.PI*0.52), hairM);
    cap.position.set(0,0.012,-0.008); cap.scale.set(1.02,1.12,1.08); head.add(cap);
    if(p.hairStyle==='wolfcut'||p.kit==='gahlyn'){
      for(let i=0;i<11;i++){ const a=-0.12*Math.PI+i/10*Math.PI*1.24;
        const sh=new T.Mesh(new T.ConeGeometry(0.032,0.1+(i%3)*0.028,5), hairM);
        sh.position.set(Math.cos(a)*0.12,-0.02-(i%2)*0.02,-Math.sin(a)*0.11);
        sh.rotation.x=Math.PI-Math.sin(a)*0.35; sh.rotation.z=-Math.cos(a)*0.45; head.add(sh); }
    } else if(p.hairStyle==='long'){
      const fall=new T.Mesh(new T.BoxGeometry(0.24,0.32,0.06), hairM); fall.position.set(0,-0.12,-0.1); head.add(fall);
    }
  }
  if(p.beard){ const b=new T.Mesh(new T.ConeGeometry(0.1,0.22,10), M(p.hair)); b.position.set(0,-0.17,0.06); b.rotation.x=Math.PI-0.25; b.scale.z=0.6; head.add(b); }
  if(p.tusks){ [-1,1].forEach(s=>{ const t=new T.Mesh(new T.ConeGeometry(0.009,0.035,5), M('#e9e0c4')); t.position.set(s*0.035,-0.07,0.11); t.rotation.z=s*0.15; head.add(t); }); }
  bones.Head.add(head);
  U.head=head;
  return head;
}

function gahlynKit(p, U, bones, M){
  const brass=M('#a38a62',{e:'#5c4632',ei:0.2});
  const coat=M(p.armor||'#3a2c24',{side:T.DoubleSide});
  const torso=bones.Torso;
  const jacket=new T.Mesh(new T.CylinderGeometry(0.18,0.22,0.52,12,1,true), coat);
  jacket.position.set(0,-0.02,0); jacket.scale.z=0.78; torso.add(jacket);
  [-0.08,0.08].forEach(x=>{
    const buckle=new T.Mesh(new T.BoxGeometry(0.03,0.02,0.012), brass); buckle.position.set(x,0.04,0.16); torso.add(buckle);
  });
  const tubeM=new T.MeshLambertMaterial({color:'#3bbd88', emissive:'#1c5631', emissiveIntensity:0.85});
  [[-0.12,0.02,0.1],[0.12,0.0,0.1],[-0.06,-0.12,0.12]].forEach(([x,y,z])=>{
    const tube=new T.Mesh(new T.CylinderGeometry(0.012,0.012,0.28,6), tubeM); tube.position.set(x,y,z); tube.rotation.z=x*2; torso.add(tube);
  });
  const pack=new T.Group(); bones.BackPack.add(pack);
  const coil=new T.Mesh(new T.TorusGeometry(0.07,0.018,6,14), brass); coil.rotation.y=Math.PI/2; pack.add(coil);
  const core=new T.Mesh(new T.SphereGeometry(0.035,8,6), new T.MeshLambertMaterial({color:'#3bbd88', emissive:'#3bbd88', emissiveIntensity:0.9})); pack.add(core);
  U.coil=core;
  const gog=new T.Group(); bones.HeadGear.add(gog); gog.position.set(0,0.02,0.1);
  [-0.04,0.04].forEach((x,i)=>{
    const rim=new T.Mesh(new T.CylinderGeometry(0.028,0.028,0.02,12), brass); rim.rotation.x=Math.PI/2; rim.position.set(x,0.04,0.04); gog.add(rim);
    const lensCol=i? '#56c8ff':'#3bbd88';
    const lens=new T.Mesh(new T.CircleGeometry(0.02,12), new T.MeshLambertMaterial({color:lensCol, emissive:lensCol, emissiveIntensity:0.9, side:T.DoubleSide}));
    lens.position.set(x,0.04,0.052); gog.add(lens);
  });
  U.goggles=gog;
  const wrench=new T.Group(); bones['Weapon.R'].add(wrench);
  const shaft=new T.Mesh(new T.CylinderGeometry(0.01,0.012,0.28,6), brass); wrench.add(shaft);
  const jaw=new T.Mesh(new T.BoxGeometry(0.05,0.02,0.03), brass); jaw.position.y=0.14; wrench.add(jaw);
  U.wrench=wrench;
}

function playClip(U, name, fade){
  if(!U||!U.mixer||!U.clips||!U.clips[name]) return;
  const next=U.mixer.clipAction(U.clips[name]);
  if(U.action===next) return;
  next.reset(); next.setLoop(name==='Death'?T.LoopOnce:T.LoopRepeat); next.clampWhenFinished=name==='Death';
  next.play();
  if(U.action) U.action.crossFadeTo(next, fade==null?0.18:fade, false);
  U.action=next; U.clip=name;
}

function buildRig(p, helpers){
  helpers=helpers||{};
  const M=helpers.M||function(c){ return new T.MeshLambertMaterial({color:c}); };
  p=p||{};
  const U={limbs:{}, bones:{}, clips:{}, sockets:{}};
  const root=new T.Group(); root.userData.hero=U; root.userData.params=p; root.userData.rig=true;
  const body=new T.Group(); body.scale.setScalar(p.height||1); root.add(body); U.body=body;
  const sk=makeSkeleton();
  U.bones=sk.bones; U.skeleton=sk.skeleton;
  body.add(sk.bones.Root);
  body.updateMatrixWorld(true);
  sk.skeleton.calculateInverses();
  const skinMap=skinTexture(p);
  const clothMap=clothTexture(p.top||'#efe6d2', p.kit==='gahlyn'?'leather':'cloth');
  const skinMat=matFor(p, p.skin, skinMap);
  const geo=bodyGeometry(sk.bones, p);
  const mesh=new T.SkinnedMesh(geo, skinMat);
  mesh.name='bodySkin';
  mesh.castShadow=true;
  mesh.frustumCulled=false;
  body.add(mesh);
  mesh.bind(sk.skeleton);
  U.skin=mesh;
  const shirt=new T.SkinnedMesh(geo.clone(), matFor(p, p.top||'#efe6d2', clothMap));
  shirt.scale.set(1.04,1.01,1.04); shirt.position.y=0.0;
  shirt.bind(sk.skeleton); shirt.name='shirtSkin'; body.add(shirt); U.shirt=shirt;
  U.limbs.armL=sk.bones['UpperArm.L'];
  U.limbs.armR=sk.bones['UpperArm.R'];
  U.limbs.legL=sk.bones['UpperLeg.L'];
  U.limbs.legR=sk.bones['UpperLeg.R'];
  U.torso=sk.bones.Torso;
  U.sockets={
    'Weapon.R':sk.bones['Weapon.R'], 'Shield.L':sk.bones['Shield.L'], BackPack:sk.bones.BackPack,
    HeadGear:sk.bones.HeadGear, 'Ear.L':sk.bones['Ear.L'], 'Ear.R':sk.bones['Ear.R'], Tail:sk.bones.Tail
  };
  attachHead(p, U, sk.bones, M);
  if(p.kit==='gahlyn') gahlynKit(p, U, sk.bones, M);
  if(p.tail){
    const tm=M(p.skin);
    const t1=new T.Mesh(new T.CylinderGeometry(0.02,0.028,0.16,6), tm); t1.position.set(0,-0.02,-0.08); t1.rotation.x=1.1; sk.bones.Tail.add(t1);
    U.tail=sk.bones.Tail;
  }
  U.clips=makeClips();
  U.mixer=new T.AnimationMixer(body);
  U.clipNames=CLIP_NAMES.slice();
  playClip(U, 'Idle', 0);
  U.lastT=0;
  root.traverse(o=>{ if(o.isMesh) o.castShadow=true; });
  return root;
}

function tick(root, t, speed){
  const U=root&&root.userData&&root.userData.hero; if(!U||!U.mixer) return;
  const dt=U.lastT?Math.min(0.05, Math.max(0, t-U.lastT)):1/60;
  U.lastT=t;
  let want='Idle';
  if(speed>1.15) want='Run';
  else if(speed>0.12) want='Walk';
  if(root.userData.clip) want=root.userData.clip;
  playClip(U, want, 0.16);
  U.mixer.update(dt);
  if(U.irisMat&&U.glow>0.4) U.irisMat.emissiveIntensity=0.6+U.glow*0.9+Math.sin(t*3)*0.25;
  if(U.coil) U.coil.material.emissiveIntensity=0.7+Math.sin(t*4)*0.25;
}

function plantFeet(model, heightAt){
  if(!model||typeof heightAt!=='function') return 0;
  const y=heightAt(model.position.x, model.position.z);
  model.position.y=y;
  return y;
}

function triangleCount(root){
  let n=0;
  if(!root) return 0;
  root.traverse(o=>{
    if(!o.isMesh||!o.geometry) return;
    const g=o.geometry;
    if(g.index) n+=g.index.count/3;
    else if(g.attributes.position) n+=g.attributes.position.count/3;
  });
  return Math.round(n);
}

const RIG={
  BONE_NAMES, SOCKETS, CLIP_NAMES, MORPHS,
  makeSkeleton, bodyGeometry, headGeometry, applyMorphs, makeClips,
  skinTexture, clothTexture, buildRig, tick, playClip, plantFeet, triangleCount
};
root.RIG=RIG;
if(typeof module!=='undefined'&&module.exports) module.exports=RIG;
})(typeof window!=='undefined'?window:globalThis);
