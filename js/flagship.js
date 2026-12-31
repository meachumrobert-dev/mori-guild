/* Star Seed Flagship. Egg hull at 2:5, internal 1-2-2-1 habitat barrels,
   away shuttles, math viewscreen, 8-layer defense, orbital collectors.
   Original names only. Collectors harvest energy and fail closed. */
(function(root){
'use strict';
const TRUE={radiusMi:1, acrossMi:2, lengthMi:2.5, ratio:[2,5]};
const SCALE=48; // scene units: 1 mile ≈ 48, so the egg reads on screen
const PAINTS={
  seed:{hull:'#c9d4c0', trim:'#2a4a38', flame:'#ff8a2a', name:'Seed hull'},
  night:{hull:'#1c2430', trim:'#8ab4ff', flame:'#66e0ff', name:'Night hull'},
  ember:{hull:'#3a2218', trim:'#ffb060', flame:'#ff4d2a', name:'Ember hull'},
  guild:{hull:'#d8cfb8', trim:'#a3ff12', flame:'#facc15', name:'Guild hull'}
};
const DEFENSE=[
  {id:1, name:'Outer multiphasic gravity shield', note:'Tunes against all 5 galactic forces.'},
  {id:2, name:'Laser- and plasma-resistant outer armor skin', note:'Slight give. Can magnetize or polarize.'},
  {id:3, name:'Polarizable structural hull plating and frame', note:'Hull and frame share the polarize mode.'},
  {id:4, name:'Anti-depolarization energy and gravity barrier layers', note:'Keeps the hull from dropping polarity under fire.'},
  {id:5, name:'Predictive gravity-shield ricochet', note:'About 30% returns to the attacker, or about 70% into another hostile ship.'},
  {id:6, name:'Full-spectrum shield sensor scrambler and anti-hack jamming', note:'Shifting interference and decoy signatures.'},
  {id:7, name:'Active counter-intrusion on enemy scan beams', note:'Rides a hostile scan back to the source.'},
  {id:8, name:'Digital Mori Pack', note:'Stealth payload as fake sensor data. Checks if enemy sensors are centralized, then spoofs, shuts down maintenance, or opens a boarding window.'}
];
function dims(){
  return {
    radius:TRUE.radiusMi*SCALE,
    across:TRUE.acrossMi*SCALE,
    length:TRUE.lengthMi*SCALE,
    ratio:TRUE.ratio.slice(),
    trueMi:TRUE
  };
}
function barrels(){
  return [
    {id:'b1', spin:1, dir:1, residents:10000, g:0.3},
    {id:'b2', spin:2, dir:-1, residents:10000, g:0.3},
    {id:'b3', spin:2, dir:1, residents:10000, g:0.3},
    {id:'b4', spin:1, dir:-1, residents:5000, g:0.3}
  ];
}
function torque(list){
  return (list||barrels()).reduce((s,b)=>s+(b.spin*b.dir), 0);
}
function decks(){
  return [
    {id:'obs', name:'Top observation and shopping', y:0.42},
    {id:'bridge', name:'Bridge and nav deck', y:0.28},
    {id:'lab', name:'Guild and soil-sample lab', y:0.16},
    {id:'bay', name:'Central shuttle bay', y:0.02},
    {id:'dine', name:'Bottom dining and shopping', y:-0.22},
    {id:'astro', name:'Public astrophysics, observation, and screening', y:-0.4}
  ];
}
function fresh(S){
  S=S||{};
  if(!S.flagship) S.flagship={paint:'seed', roll:0, shield:1, pack:false, collector:false, elevator:false, samples:[], boarded:false, view:'exterior', flames:true};
  if(!S.flagship.paint) S.flagship.paint='seed';
  if(S.flagship.flames==null) S.flagship.flames=true;
  return S.flagship;
}
function setPaint(S, id){
  const f=fresh(S);
  if(!PAINTS[id]) return {ok:false, why:'no such paint'};
  f.paint=id;
  return {ok:true, paint:PAINTS[id]};
}
function setFlames(S, on){
  const f=fresh(S);
  f.flames=on!==false;
  return {ok:true, flames:!!f.flames};
}
function combatRoll(S, dir){
  const f=fresh(S);
  f.roll=((f.roll||0)+(dir||1)*Math.PI/2)%(Math.PI*4);
  return {ok:true, roll:f.roll, deg720:(f.roll*180/Math.PI)};
}
function setDefense(S, layer, on){
  const f=fresh(S);
  f['L'+layer]=on!==false;
  if(layer===8) f.pack=!!on;
  return {ok:true, layer, on:!!on};
}
function deployCollector(S, on){
  const f=fresh(S);
  f.collector=!!on;
  f.collectorMode='harvest';
  f.weapon=false;
  return {ok:true, collector:f.collector, mode:'harvest', failClosed:true, weapon:false};
}
function deployElevator(S, on){
  const f=fresh(S);
  f.elevator=!!on;
  return {ok:true, elevator:f.elevator};
}
function sampleSoil(S, region){
  const f=fresh(S);
  const row={region:region||0, t:Date.now(), kind:'soil'};
  f.samples.push(row);
  return row;
}
function ricochet(hit){
  hit=hit||{};
  if(hit.otherHostile) return {back:0, redirect:0.7, drain:0.3};
  return {back:0.3, redirect:0, drain:0.7};
}
function packScan(central){
  if(!central) return {ok:true, linked:false, action:'listen'};
  return {ok:true, linked:true, action:'spoof', shutdown:true, boardWindow:true};
}
function viewHud(S, clock){
  const f=fresh(S);
  const G=root.GRAVITY;
  const nav=G?G.navGrid({x:12, y:4, z:-8, yaw:f.roll, roll:f.roll}, clock||0, 'star-seed'):{deg720:0, zone:[50,50]};
  const chart=G&&G.chart?G.chart(clock||0):null;
  return {
    title:'Star Seed viewscreen',
    deg720:nav.deg720,
    zone:nav.zone,
    galactic:nav.galactic,
    wobble:nav.wobble,
    barrels:'1-2-2-1',
    torque:torque(),
    paint:PAINTS[f.paint]||PAINTS.seed,
    flames:!!f.flames,
    defense:DEFENSE,
    pack:!!f.pack,
    collector:!!f.collector,
    elevator:!!f.elevator,
    dims:TRUE,
    chart:chart,
    moon:nav.moon|| (chart&&chart.moon),
    sun:nav.sun|| (chart&&chart.sun),
    tides:nav.tides|| (chart&&chart.tides),
    galaxy:nav.galaxy|| (chart&&chart.galaxy),
    stars:(chart&&chart.stars)||[],
    milky:(chart&&chart.milky)||null
  };
}

function mat(T, hex, extra){
  return new T.MeshLambertMaterial(Object.assign({color:hex}, extra||{}));
}
function add(parent, mesh, x, y, z){
  mesh.position.set(x||0, y||0, z||0);
  parent.add(mesh);
  return mesh;
}
function canvasTex(T, w, h, paint){
  if(typeof document==='undefined') return null;
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  const g=canvas.getContext('2d');
  paint(g, w, h);
  const tex=new T.CanvasTexture(canvas);
  if(T.SRGBColorSpace) tex.colorSpace=T.SRGBColorSpace;
  tex.needsUpdate=true;
  return {canvas, tex, g};
}
function paintCrest(g, w, h){
  g.fillStyle='#120c08'; g.fillRect(0,0,w,h);
  g.strokeStyle='#f0d27a'; g.lineWidth=18;
  g.beginPath(); g.arc(w/2, h/2, w*0.42, 0, Math.PI*2); g.stroke();
  g.fillStyle='#1a1210'; g.beginPath(); g.arc(w/2, h/2, w*0.38, 0, Math.PI*2); g.fill();
  g.fillStyle='#39ff6a';
  g.beginPath(); g.ellipse(w*0.38, h*0.46, 28, 18, -0.2, 0, Math.PI*2); g.fill();
  g.beginPath(); g.ellipse(w*0.62, h*0.46, 28, 18, 0.2, 0, Math.PI*2); g.fill();
  g.fillStyle='#0a0a0c';
  g.beginPath(); g.ellipse(w*0.38, h*0.46, 10, 14, 0, 0, Math.PI*2); g.fill();
  g.beginPath(); g.ellipse(w*0.62, h*0.46, 10, 14, 0, 0, Math.PI*2); g.fill();
  g.fillStyle='#2a2a2f';
  g.beginPath(); g.moveTo(w*0.28, h*0.34); g.lineTo(w*0.22, h*0.12); g.lineTo(w*0.40, h*0.30); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(w*0.72, h*0.34); g.lineTo(w*0.78, h*0.12); g.lineTo(w*0.60, h*0.30); g.closePath(); g.fill();
  g.fillStyle='#111114';
  g.fillRect(w*0.30, h*0.10, w*0.40, h*0.10);
  g.fillRect(w*0.36, h*0.02, w*0.28, h*0.12);
  g.fillStyle='#f0d27a'; g.font='bold 42px sans-serif'; g.textAlign='center';
  g.fillText('DELROTH', w/2, h*0.78);
  g.fillStyle='#a3ff12'; g.font='22px sans-serif';
  g.fillText('STAR SEED', w/2, h*0.88);
  g.strokeStyle='#9e1420'; g.lineWidth=4;
  g.beginPath(); g.moveTo(w*0.30, h*0.58); g.lineTo(w*0.46, h*0.62); g.stroke();
}
function paintHud(g, w, h, hud){
  g.fillStyle='#061018'; g.fillRect(0,0,w,h);
  g.fillStyle='#0b1c14'; g.fillRect(16,16,w-32,h-32);
  g.strokeStyle='#8ab4ff'; g.lineWidth=3; g.strokeRect(16,16,w-32,h-32);
  const gal=hud.galaxy||{};
  const moon=hud.moon||{};
  const tides=hud.tides||{};
  const wob=hud.wobble||{};
  g.fillStyle='#a3ff12'; g.font='bold 28px sans-serif'; g.textAlign='left';
  g.fillText('STAR SEED  3D BRIDGE', 36, 52);
  g.fillStyle='#d8ffe4'; g.font='18px monospace';
  g.fillText('720° dial  '+Number(hud.deg720||0).toFixed(1)+'°', 36, 86);
  g.fillText('zone  '+(hud.zone||[0,0]).join(' , ')+'   barrels  '+(hud.barrels||'1-2-2-1')+'   torque  '+(hud.torque||0), 36, 112);
  g.fillText('galactic tilt  '+(gal.tiltDeg||60.2)+'°   '+((gal.spur)||'Orion-Cygnus Spur'), 36, 138);
  g.fillText('Sgr A*  '+(gal.distLy||26670)+' ly   bob  '+Number(gal.bobLy||0).toFixed(2)+' ly', 36, 164);
  g.fillText('Moon lock  '+(moon.lock||'1:1')+'   '+Number(moon.distanceKm||384400).toFixed(0)+' km   lib  '+Number(moon.libLonDeg||0).toFixed(2)+'° / '+Number(moon.libLatDeg||0).toFixed(2)+'°', 36, 190);
  g.fillText('tides  moon '+Number(tides.moonTide||wob.tide||0).toFixed(3)+'   sun×3  '+Number(tides.sunTide||0).toFixed(3)+'   '+(tides.spring?'SPRING':tides.neap?'NEAP':'mid'), 36, 216);
  g.fillText('solar pull  ×'+(tides.solarPull||3)+'   collectors  '+(hud.collector?'harvest / fail-closed':'stowed'), 36, 242);

  const cx=210, cy=400, r=92;
  g.strokeStyle='#8ab4ff'; g.lineWidth=4;
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI*2); g.stroke();
  g.beginPath(); g.arc(cx, cy, r*0.62, 0, Math.PI*2); g.stroke();
  const ang=((hud.deg720||0)%720)/720*Math.PI*2 - Math.PI/2;
  g.strokeStyle='#a3ff12'; g.lineWidth=5;
  g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx+Math.cos(ang)*r*0.9, cy+Math.sin(ang)*r*0.9); g.stroke();
  g.fillStyle='#facc15'; g.font='16px sans-serif'; g.textAlign='center';
  g.fillText('720°', cx, cy+r+22);

  const gx0=360, gy0=300, cell=3.1;
  g.strokeStyle='#1e3a2a'; g.lineWidth=1;
  for(let i=0;i<=20;i++){
    g.beginPath(); g.moveTo(gx0+i*cell*5, gy0); g.lineTo(gx0+i*cell*5, gy0+20*cell*5); g.stroke();
    g.beginPath(); g.moveTo(gx0, gy0+i*cell*5); g.lineTo(gx0+20*cell*5, gy0+i*cell*5); g.stroke();
  }
  const zx=(hud.zone&&hud.zone[0])||50, zz=(hud.zone&&hud.zone[1])||50;
  g.fillStyle='#a3ff12';
  g.fillRect(gx0+(zx/99)*20*cell*5-4, gy0+(zz/99)*20*cell*5-4, 8, 8);
  g.fillStyle='#d8ffe4'; g.font='14px sans-serif'; g.textAlign='left';
  g.fillText('100×100 zone grid', gx0, gy0-10);

  const mx=980, my=390, mr=150;
  g.fillStyle='#0a1020'; g.beginPath(); g.arc(mx, my, mr, 0, Math.PI*2); g.fill();
  g.strokeStyle='#c9b27a'; g.lineWidth=2; g.stroke();
  g.save(); g.translate(mx, my); g.rotate((gal.tiltDeg||60.2)*Math.PI/180);
  g.strokeStyle='#6a7aaa'; g.beginPath(); g.ellipse(0,0, mr*0.92, mr*0.28, 0, 0, Math.PI*2); g.stroke();
  g.strokeStyle='#8ab4ff';
  for(let a=0;a<4;a++){
    g.beginPath();
    for(let t=0;t<40;t++){
      const u=t/39, rr=20+u*mr*0.8, th=a*Math.PI/2+u*2.4;
      const x=Math.cos(th)*rr, y=Math.sin(th)*rr*0.32;
      if(!t) g.moveTo(x,y); else g.lineTo(x,y);
    }
    g.stroke();
  }
  g.restore();
  g.fillStyle='#facc15'; g.beginPath(); g.arc(mx, my, 5, 0, Math.PI*2); g.fill();
  (hud.stars||[]).forEach((st,i)=>{
    const a=i/Math.max(1,(hud.stars||[]).length)*Math.PI*2;
    const rr=28+(st.ly||8)*6;
    g.fillStyle='#ffffff';
    g.beginPath(); g.arc(mx+Math.cos(a)*rr, my+Math.sin(a)*rr*0.55, 3, 0, Math.PI*2); g.fill();
  });
  g.fillStyle='#d8ffe4'; g.font='14px sans-serif'; g.textAlign='center';
  g.fillText('Milky Way · nearby stars', mx, my+mr+20);

  g.textAlign='left'; g.fillStyle='#9ad0ff'; g.font='15px monospace';
  const stars=(hud.stars||[]).slice(0,7).map(s=>s.name+' '+s.ly+' ly').join('  ·  ');
  g.fillText(stars, 36, h-36);
}
function helixPoints(T, radius, length, turns, yOff){
  const pts=[];
  const n=48;
  for(let i=0;i<=n;i++){
    const t=i/n;
    const a=t*Math.PI*2*turns;
    pts.push(new T.Vector3(Math.cos(a)*radius, yOff+Math.sin(a)*radius*0.35, -length/2+t*length*0.82));
  }
  return pts;
}
function buildScene(T, S){
  const f=fresh(S);
  const paint=PAINTS[f.paint]||PAINTS.seed;
  const d=dims();
  const scene=new T.Scene();
  scene.background=new T.Color('#05060c');
  scene.add(new T.HemisphereLight('#cfe0ff','#1a1420',1.25));
  const sun=new T.DirectionalLight('#fff6dd',1.85); sun.position.set(50,36,28); scene.add(sun);
  const fill=new T.PointLight('#9ad0ff', 1.2, 320); fill.position.set(0, 30, 40); scene.add(fill);
  const rim=new T.PointLight(paint.flame, 1.4, 180); rim.position.set(0, -8, -d.length*0.55); scene.add(rim);

  const stars=[];
  for(let i=0;i<900;i++){ const a=Math.random()*Math.PI*2, e=Math.random()*Math.PI-Math.PI/2; stars.push(Math.cos(e)*Math.cos(a)*420, Math.sin(e)*420, Math.cos(e)*Math.sin(a)*420); }
  const sg=new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(stars,3));
  scene.add(new T.Points(sg, new T.PointsMaterial({color:'#dfe6ff', size:1.35, sizeAttenuation:false})));

  const galaxy=new T.Group(); galaxy.name='galaxyLayer'; scene.add(galaxy);
  const galTilt=((root.GRAVITY&&root.GRAVITY.GALAXY&&root.GRAVITY.GALAXY.tiltDeg)||60.2)*Math.PI/180;
  galaxy.rotation.z=galTilt;
  galaxy.position.set(-40, 70, -180);
  const disk=[];
  for(let i=0;i<1400;i++){
    const arm=i%5, t=Math.random();
    const rr=18+t*90, th=arm*(Math.PI*2/5)+t*3.2+(Math.random()-0.5)*0.35;
    disk.push(Math.cos(th)*rr, (Math.random()-0.5)*6, Math.sin(th)*rr);
  }
  const dg=new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(disk,3));
  galaxy.add(new T.Points(dg, new T.PointsMaterial({color:'#c9d4ff', size:1.6, sizeAttenuation:true})));
  const bulge=new T.Mesh(new T.SphereGeometry(10, 16, 12), new T.MeshBasicMaterial({color:'#ffe6b0'}));
  bulge.scale.set(1.6, 0.7, 1); galaxy.add(bulge);

  const ship=new T.Group(); ship.name='flagship'; scene.add(ship);
  const hull=new T.Mesh(new T.SphereGeometry(1, 64, 40), mat(T, paint.hull, {emissive:paint.trim, emissiveIntensity:0.06}));
  hull.scale.set(d.radius*1.02, d.radius*0.88, d.length/2*1.08);
  hull.name='eggHull'; ship.add(hull);
  const belly=new T.Mesh(new T.SphereGeometry(1, 36, 24), mat(T, paint.trim));
  belly.scale.set(d.radius*0.72, d.radius*0.22, d.length*0.28); belly.position.y=-d.radius*0.55; belly.name='keelBand'; ship.add(belly);

  const crestPack=canvasTex(T, 512, 512, paintCrest);
  const buckler=new T.Mesh(new T.SphereGeometry(d.radius*0.48, 36, 24, 0, Math.PI*2, 0, Math.PI/2), mat(T, '#c8b06a', {emissive:'#6a5420', emissiveIntensity:0.28}));
  buckler.rotation.x=Math.PI/2; buckler.position.z=d.length/2-1.2; buckler.name='bowBuckler'; ship.add(buckler);
  let crestMat=mat(T, '#f0d2b4', {emissive:'#f0d27a', emissiveIntensity:0.35});
  if(crestPack) crestMat=new T.MeshBasicMaterial({map:crestPack.tex});
  const bowZ=d.length/2+d.radius*0.52;
  const crest=new T.Mesh(new T.CircleGeometry(d.radius*0.34, 40), crestMat);
  crest.position.set(0, 7, bowZ); crest.rotation.x=-0.42; crest.name='delrothCrest'; ship.add(crest);
  const crestRing=new T.Mesh(new T.TorusGeometry(d.radius*0.35, 1.1, 10, 40), mat(T, '#f0d27a', {emissive:'#ffd060', emissiveIntensity:0.7}));
  crestRing.position.copy(crest.position); crestRing.rotation.x=-0.42; crestRing.name='delrothCrestRing'; ship.add(crestRing);

  const crater=new T.Mesh(new T.SphereGeometry(d.radius*0.26, 24, 16, 0, Math.PI*2, 0, Math.PI/2), mat(T, '#1a1e24', {emissive:'#224466', emissiveIntensity:0.2}));
  crater.rotation.x=-Math.PI/2; crater.position.z=-d.length/2+0.4; crater.name='sternCrater'; ship.add(crater);
  const grapple=new T.Mesh(new T.TorusGeometry(d.radius*0.18, 0.55, 8, 24), mat(T, '#6a90b8', {emissive:'#224466', emissiveIntensity:0.45}));
  grapple.position.z=-d.length/2-1.2; grapple.name='magneticGrapple'; ship.add(grapple);
  for(let i=0;i<4;i++){
    const ant=new T.Mesh(new T.CylinderGeometry(0.18, 0.22, 9, 6), mat(T, '#9aa4b0'));
    const a=i/4*Math.PI*2;
    ant.position.set(Math.cos(a)*5.5, Math.sin(a)*5.5, -d.length/2-3.4);
    ant.rotation.x=Math.PI/2; ant.name='commsArray'; ship.add(ant);
  }

  for(let i=0;i<8;i++){
    const fin=new T.Mesh(new T.BoxGeometry(1.6, 16, 22), mat(T, '#07070a'));
    const a=i/8*Math.PI*2;
    fin.position.set(Math.cos(a)*d.radius*0.98, Math.sin(a)*d.radius*0.78, -d.length*0.08);
    fin.lookAt(0,0,d.length); fin.name='spaceFin'; ship.add(fin);
    const edge=new T.Mesh(new T.BoxGeometry(0.25, 16.2, 22.2), mat(T, '#1a1a22'));
    edge.position.copy(fin.position); edge.lookAt(0,0,d.length); ship.add(edge);
  }
  for(let i=0;i<14;i++){
    const sc=new T.Mesh(new T.BoxGeometry(4.2, 0.55, 7.2), mat(T, paint.trim, {emissive:paint.trim, emissiveIntensity:0.12}));
    const a=i/14*Math.PI*2;
    sc.position.set(Math.cos(a)*d.radius*0.74, Math.sin(a)*d.radius*0.58, d.length*0.30);
    sc.lookAt(0,0,d.length); sc.name='hullScale'; ship.add(sc);
  }

  const engines=[];
  for(let i=0;i<3;i++){
    const eng=new T.Group(); eng.name='mainEngine';
    const body=new T.Mesh(new T.CylinderGeometry(4.4, 5.6, 18, 16), mat(T, '#2a2e36'));
    body.rotation.x=Math.PI/2; eng.add(body);
    const nozzle=new T.Mesh(new T.CylinderGeometry(5.8, 3.6, 4.2, 16), mat(T, '#3a4048'));
    nozzle.rotation.x=Math.PI/2; nozzle.position.z=-10; eng.add(nozzle);
    const glow=new T.Mesh(new T.SphereGeometry(5.2, 14, 10), new T.MeshBasicMaterial({color:paint.flame}));
    glow.position.z=-14; glow.name='engineGlow'; eng.add(glow);
    const plume=new T.Mesh(new T.ConeGeometry(4.4, 22, 12), new T.MeshBasicMaterial({color:paint.flame, transparent:true, opacity:0.8}));
    plume.rotation.x=-Math.PI/2; plume.position.z=-20; plume.name='enginePlume'; eng.add(plume);
    eng.scale.setScalar(1.15);
    eng.position.set(d.radius*1.22, (i-1)*16, -d.length*0.22);
    ship.add(eng); engines.push(eng);
  }

  if(T.CatmullRomCurve3&&T.TubeGeometry){
    for(let k=0;k<3;k++){
      const pts=helixPoints(T, d.radius*1.02, d.length*0.86, 2.2+k*0.12, (k-1)*8);
      const curve=new T.CatmullRomCurve3(pts);
      const tube=new T.Mesh(new T.TubeGeometry(curve, 80, 0.55, 8, false), new T.MeshBasicMaterial({color:k===1?paint.flame:'#66e0ff'}));
      tube.name='energyConduit'; ship.add(tube);
    }
  }

  const topSaucer=new T.Mesh(new T.CylinderGeometry(d.radius*0.42, d.radius*0.48, 3.2, 28), mat(T, paint.hull, {emissive:paint.trim, emissiveIntensity:0.1}));
  topSaucer.position.y=d.radius*0.78; topSaucer.name='topSaucer'; ship.add(topSaucer);
  const botSaucer=topSaucer.clone(); botSaucer.position.y=-d.radius*0.78; botSaucer.name='bottomSaucer'; ship.add(botSaucer);

  const flameLivery=new T.Group(); flameLivery.name='flameLivery'; flameLivery.visible=!!f.flames; ship.add(flameLivery);
  for(let i=0;i<5;i++){
    const flame=new T.Mesh(new T.ConeGeometry(2.4+i*0.3, 16+i*2, 8), new T.MeshBasicMaterial({color:paint.flame, transparent:true, opacity:0.78}));
    flame.rotation.x=-Math.PI/2; flame.rotation.z=0.2*i;
    flame.position.set(d.radius*0.62, 3-i*1.4, 6-i*4);
    flame.name='flameDecal'; flameLivery.add(flame);
  }

  const interior=new T.Group(); interior.name='interior'; interior.visible=false; ship.add(interior);
  barrels().forEach((b,i)=>{
    const ring=new T.Mesh(new T.TorusGeometry(d.radius*0.42, 2.4, 8, 28), mat(T, i%2?'#6a8aaa':'#8aaa6a'));
    ring.rotation.y=Math.PI/2; ring.position.z=(i-1.5)*16; ring.userData.spin=b.dir*(0.4+b.spin*0.15); ring.name='habitatBarrel'; interior.add(ring);
  });
  decks().forEach(dk=>{
    const deck=new T.Mesh(new T.BoxGeometry(d.radius*0.72, 0.35, d.length*0.42), mat(T, '#6a6254'));
    deck.position.set(d.radius*0.28, dk.y*d.radius, 0); deck.name='deck'; interior.add(deck);
    const deckB=deck.clone(); deckB.position.x=-d.radius*0.28; interior.add(deckB);
  });
  const coreLight=new T.PointLight('#ffe6b0', 1.6, 90); coreLight.position.set(0, 8, 0); interior.add(coreLight);
  for(let i=0;i<4;i++){
    const shaft=new T.Mesh(new T.BoxGeometry(1.4, d.radius*1.2, 1.4), mat(T, '#2a2a30'));
    shaft.position.set((i<2?-1:1)*8, 0, (i%2?1:-1)*10); shaft.name='coreServiceShaft'; interior.add(shaft);
  }
  const lift=new T.Mesh(new T.BoxGeometry(3, d.radius*1.3, 3), mat(T, paint.trim));
  lift.position.set(0,0,0); lift.name='deckLift'; interior.add(lift);

  const orbit=new T.Group(); orbit.name='orbit'; scene.add(orbit);
  if(f.elevator){
    const elev=new T.Mesh(new T.TorusGeometry(d.radius*1.7, 1.35, 10, 48), mat(T, '#9ad0ff', {emissive:'#224466', emissiveIntensity:0.55}));
    elev.rotation.x=Math.PI/2; elev.position.y=-d.radius*1.55; elev.name='gravityRingElevator'; orbit.add(elev);
    const cable=new T.Mesh(new T.CylinderGeometry(0.45, 0.45, d.radius*2.4, 8), mat(T, '#88aacc'));
    cable.position.y=-d.radius*1.6; orbit.add(cable);
  }
  if(f.collector){
    const hexes=new T.Group(); hexes.name='hexCollectorArray'; orbit.add(hexes);
    const spots=[];
    for(let q=-2;q<=2;q++) for(let r=-2;r<=2;r++){
      if(Math.abs(q+r)>2) continue;
      spots.push([q, r]);
    }
    spots.forEach(([q,r],i)=>{
      const hex=new T.Mesh(new T.CylinderGeometry(6.2, 6.2, 0.7, 6), mat(T, '#e0c050', {emissive:'#886818', emissiveIntensity:0.45}));
      const x=q*11.2 + (r%2)*5.6;
      const z=r*9.6;
      hex.position.set(d.radius*1.35+x, 18+((i%3)-1)*0.6, -d.length*0.15+z);
      hex.rotation.x=Math.PI/2; hex.rotation.z=Math.PI/6; hex.name='hexDish'; hexes.add(hex);
      const rimH=new T.Mesh(new T.TorusGeometry(6.2, 0.28, 6, 6), mat(T, '#fff0a0', {emissive:'#aa8820', emissiveIntensity:0.4}));
      rimH.position.copy(hex.position); rimH.rotation.x=Math.PI/2; hexes.add(rimH);
    });
  }

  const planet=new T.Mesh(new T.SphereGeometry(28, 32, 20), mat(T, '#3a7a4a'));
  planet.position.set(0, -d.radius*2.6, 10); planet.name='planet'; scene.add(planet);
  const moon=new T.Mesh(new T.SphereGeometry(7.4, 20, 14), mat(T, '#c8c4b8'));
  moon.name='tideMoon'; scene.add(moon);
  const clock=(S&&S.clock)||40;
  const moonS=root.GRAVITY&&root.GRAVITY.moonState?root.GRAVITY.moonState(clock):{lon:0.6, libLon:0, libLat:0};
  const md=52;
  moon.position.set(Math.cos(moonS.lon||0.6)*md, -d.radius*2.2+Math.sin(moonS.lon||0.6)*8, 10+Math.sin(moonS.lon||0.6)*md*0.35);
  moon.lookAt(planet.position);
  moon.rotateY(moonS.libLon||0); moon.rotateX(moonS.libLat||0);

  const bridge=new T.Group(); bridge.name='bridgeSet'; bridge.visible=false; scene.add(bridge);
  const floor=new T.Mesh(new T.BoxGeometry(42, 0.45, 26), mat(T, '#1c242c')); floor.position.y=-0.2; bridge.add(floor);
  const wallL=new T.Mesh(new T.BoxGeometry(0.4, 10, 26), mat(T, '#24303a')); wallL.position.set(-21, 5, 0); bridge.add(wallL);
  const wallR=wallL.clone(); wallR.position.x=21; bridge.add(wallR);
  const ceil=new T.Mesh(new T.BoxGeometry(42, 0.3, 26), mat(T, '#151c22')); ceil.position.y=10; bridge.add(ceil);
  [[-12,-4],[12,-4],[-12,4],[12,4]].forEach(([x,z],i)=>{
    const console=new T.Mesh(new T.BoxGeometry(6.5, 1.4, 2.2), mat(T, '#2a3844', {emissive:'#123044', emissiveIntensity:0.25}));
    console.position.set(x, 0.9, z+6); console.name='bridgeConsole'; bridge.add(console);
    const glow=new T.Mesh(new T.BoxGeometry(5.6, 0.08, 1.6), new T.MeshBasicMaterial({color:i%2?'#66e0ff':'#a3ff12'}));
    glow.position.set(x, 1.64, z+6); bridge.add(glow);
  });
  const rail=new T.Mesh(new T.TorusGeometry(8, 0.12, 8, 24, Math.PI), mat(T, '#8ab4ff'));
  rail.rotation.x=Math.PI/2; rail.position.set(0, 1.2, 2); bridge.add(rail);

  const hud=viewHud(S, clock);
  const hudPack=canvasTex(T, 1280, 720, (g,w,h)=>paintHud(g,w,h,hud));
  let screenMat=new T.MeshBasicMaterial({color:'#07140c'});
  if(hudPack) screenMat=new T.MeshBasicMaterial({map:hudPack.tex});
  const screen=new T.Mesh(new T.PlaneGeometry(28, 14), screenMat);
  screen.position.set(0, 6.2, -12.2); screen.name='viewscreen'; bridge.add(screen);
  const frame=new T.Mesh(new T.BoxGeometry(29.2, 15.2, 0.4), mat(T, '#0c141c'));
  frame.position.set(0, 6.2, -12.45); bridge.add(frame);
  const dial=new T.Mesh(new T.TorusGeometry(2.2, 0.12, 8, 28), new T.MeshBasicMaterial({color:'#a3ff12'}));
  dial.position.set(-16, 6.4, -8); dial.name='rotationDial'; bridge.add(dial);

  return {scene, ship, interior, orbit, bridge, planet, moon, galaxy, engines, flameLivery, dims:d, paint, hudPack};
}
function applyView(built, view){
  if(!built) return;
  const v=view||'exterior';
  built.ship.visible=v!=='bridge';
  built.interior.visible=v==='interior';
  built.bridge.visible=v==='bridge';
  built.orbit.visible=v==='exterior';
  built.planet.visible=v!=='bridge';
  if(built.moon) built.moon.visible=v!=='bridge';
  if(built.galaxy) built.galaxy.visible=v!=='bridge';
  built.ship.children.forEach(o=>{ if(o!==built.interior) o.visible=v!=='interior'; });
  built.interior.visible=v==='interior';
  built.interior.traverse(o=>{ if(o.isMesh) o.visible=v==='interior'; });
}
function cameraFor(view, d){
  d=d||dims();
  if(view==='bridge') return {x:0, y:4.8, z:16, lx:0, ly:5.4, lz:-10};
  if(view==='interior') return {x:0, y:12, z:42, lx:0, ly:2, lz:0};
  return {x:d.radius*2.6, y:d.radius*1.15, z:d.length*1.05, lx:0, ly:2, lz:-8};
}

let live=null;
function enter(host){
  if(!host||!host.THREE) return null;
  const T=host.THREE;
  live=buildScene(T, host.S);
  live.view=(host.S&&host.S.flagship&&host.S.flagship.view)||'exterior';
  applyView(live, live.view);
  live.renderer=host.renderer;
  live.camera=host.camera;
  live.prev={scene:host.scene};
  live.clock=(host.S&&host.S.clock)||40;
  return live;
}
function setView(view, S){
  if(S) fresh(S).view=view;
  if(live){ live.view=view; applyView(live, view); }
  return view;
}
function tick(dt){
  if(!live) return;
  live.clock=(live.clock||0)+(dt||0.016);
  live.interior.children.forEach(o=>{ if(o.userData&&o.userData.spin) o.rotation.z+=o.userData.spin*(dt||0.016); });
  if(live.galaxy) live.galaxy.rotation.y+=(dt||0.016)*0.04;
  if(live.engines) live.engines.forEach((e,i)=>{ e.rotation.z+=(dt||0.016)*(0.8+i*0.2); });
  if(live.moon&&live.planet&&root.GRAVITY&&root.GRAVITY.moonState){
    const m=root.GRAVITY.moonState(live.clock);
    const md=52;
    live.moon.position.set(Math.cos(m.lon)*md, live.planet.position.y+8+Math.sin(m.lon)*8, live.planet.position.z+Math.sin(m.lon)*md*0.35);
    live.moon.lookAt(live.planet.position);
    live.moon.rotateY(m.libLon||0); live.moon.rotateX(m.libLat||0);
  }
}
function disposeTree(obj){
  if(!obj) return;
  obj.traverse(o=>{
    if(o.geometry&&o.geometry.dispose) o.geometry.dispose();
    const mats=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];
    mats.forEach(m=>{ if(!m) return; if(m.map&&m.map.dispose) m.map.dispose(); if(m.dispose) m.dispose(); });
  });
}
function leave(){
  if(live&&live.scene) disposeTree(live.scene);
  live=null;
}
function current(){ return live; }

root.FLAGSHIP={TRUE, SCALE, PAINTS, DEFENSE, dims, barrels, torque, decks, fresh, setPaint, setFlames, combatRoll, setDefense, deployCollector, deployElevator, sampleSoil, ricochet, packScan, viewHud, buildScene, applyView, cameraFor, enter, setView, tick, leave, current};
if(typeof module!=='undefined'&&module.exports) module.exports=root.FLAGSHIP;
})(typeof window!=='undefined'?window:globalThis);
