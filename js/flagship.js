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
  if(!S.flagship) S.flagship={paint:'seed', roll:0, shield:1, pack:false, collector:false, elevator:false, samples:[], boarded:false, view:'exterior'};
  if(!S.flagship.paint) S.flagship.paint='seed';
  return S.flagship;
}
function setPaint(S, id){
  const f=fresh(S);
  if(!PAINTS[id]) return {ok:false, why:'no such paint'};
  f.paint=id;
  return {ok:true, paint:PAINTS[id]};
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
  return {
    title:'Star Seed viewscreen',
    deg720:nav.deg720,
    zone:nav.zone,
    galactic:nav.galactic,
    wobble:nav.wobble,
    barrels:'1-2-2-1',
    torque:torque(),
    paint:PAINTS[f.paint]||PAINTS.seed,
    defense:DEFENSE,
    pack:!!f.pack,
    collector:!!f.collector,
    elevator:!!f.elevator,
    dims:TRUE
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
function buildScene(T, S){
  const f=fresh(S);
  const paint=PAINTS[f.paint]||PAINTS.seed;
  const d=dims();
  const scene=new T.Scene();
  scene.background=new T.Color('#05060c');
  scene.add(new T.HemisphereLight('#cfe0ff','#1a1420',1.35));
  const sun=new T.DirectionalLight('#fff6dd',1.7); sun.position.set(40,30,20); scene.add(sun);
  const fill=new T.PointLight('#9ad0ff', 1.1, 260); fill.position.set(0, 30, 40); scene.add(fill);
  const stars=[];
  for(let i=0;i<700;i++){ const a=Math.random()*Math.PI*2, e=Math.random()*Math.PI-Math.PI/2; stars.push(Math.cos(e)*Math.cos(a)*400, Math.sin(e)*400, Math.cos(e)*Math.sin(a)*400); }
  const sg=new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(stars,3));
  scene.add(new T.Points(sg, new T.PointsMaterial({color:'#dfe6ff', size:1.4, sizeAttenuation:false})));

  const ship=new T.Group(); ship.name='flagship'; scene.add(ship);
  const hull=new T.Mesh(new T.SphereGeometry(1, 36, 24), mat(T, paint.hull));
  hull.scale.set(d.radius, d.radius*0.92, d.length/2);
  hull.name='eggHull'; ship.add(hull);

  const buckler=new T.Mesh(new T.SphereGeometry(d.radius*0.42, 24, 16, 0, Math.PI*2, 0, Math.PI/2), mat(T, '#d8c27a', {emissive:'#6a5420', emissiveIntensity:0.25}));
  buckler.rotation.x=Math.PI/2; buckler.position.z=d.length/2-2; buckler.name='bowBuckler'; ship.add(buckler);
  const crest=new T.Mesh(new T.CircleGeometry(d.radius*0.16, 20), mat(T, '#f0d2b4'));
  crest.position.set(0, 0, d.length/2+d.radius*0.18); crest.name='delrothCrest'; ship.add(crest);
  const eyeL=new T.Mesh(new T.SphereGeometry(1.1, 8, 6), mat(T, '#1a1a1f')); eyeL.position.set(-2.2, 1.2, d.length/2+d.radius*0.2); ship.add(eyeL);
  const eyeR=eyeL.clone(); eyeR.position.x=2.2; ship.add(eyeR);

  const crater=new T.Mesh(new T.SphereGeometry(d.radius*0.22, 18, 12, 0, Math.PI*2, 0, Math.PI/2), mat(T, '#2a3038'));
  crater.rotation.x=-Math.PI/2; crater.position.z=-d.length/2+1; crater.name='sternCrater'; ship.add(crater);

  for(let i=0;i<6;i++){
    const fin=new T.Mesh(new T.BoxGeometry(1.2, 10, 16), mat(T, '#0c0c10'));
    const a=i/6*Math.PI*2;
    fin.position.set(Math.cos(a)*d.radius*0.92, Math.sin(a)*d.radius*0.7, -d.length*0.12);
    fin.lookAt(0,0,d.length); fin.name='spaceFin'; ship.add(fin);
  }
  for(let i=0;i<10;i++){
    const sc=new T.Mesh(new T.BoxGeometry(3.2, 0.4, 5.5), mat(T, paint.trim));
    const a=i/10*Math.PI*2;
    sc.position.set(Math.cos(a)*d.radius*0.7, Math.sin(a)*d.radius*0.55, d.length*0.28);
    sc.name='hullScale'; ship.add(sc);
  }
  for(let i=0;i<3;i++){
    const eng=new T.Mesh(new T.CylinderGeometry(3.2, 4.2, 14, 12), mat(T, '#3a3a42'));
    eng.rotation.x=Math.PI/2; eng.position.set((i-1)*10, -6, -d.length/2+8); eng.name='mainEngine'; ship.add(eng);
    const glow=new T.Mesh(new T.SphereGeometry(2.4, 10, 8), new T.MeshBasicMaterial({color:paint.flame}));
    glow.position.set((i-1)*10, -6, -d.length/2+1); ship.add(glow);
  }
  const flame=new T.Mesh(new T.ConeGeometry(3, 18, 8), new T.MeshBasicMaterial({color:paint.flame, transparent:true, opacity:0.7}));
  flame.rotation.x=-Math.PI/2; flame.position.set(d.radius*0.55, 2, 8); flame.name='flameDecal'; ship.add(flame);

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
    const elev=new T.Mesh(new T.TorusGeometry(d.radius*1.6, 1.1, 8, 32), mat(T, '#9ad0ff', {emissive:'#224466', emissiveIntensity:0.4}));
    elev.rotation.x=Math.PI/2; elev.position.y=-d.radius*1.4; elev.name='gravityRingElevator'; orbit.add(elev);
    const cable=new T.Mesh(new T.CylinderGeometry(0.4, 0.4, d.radius*2.2, 8), mat(T, '#88aacc'));
    cable.position.y=-d.radius*1.5; orbit.add(cable);
  }
  if(f.collector){
    for(let i=0;i<6;i++){
      const hex=new T.Mesh(new T.CylinderGeometry(7, 7, 0.6, 6), mat(T, '#d4b44a', {emissive:'#665010', emissiveIntensity:0.35}));
      const a=i/6*Math.PI*2;
      hex.position.set(Math.cos(a)*d.radius*2.1, 4, -d.length*0.7+Math.sin(a)*10);
      hex.rotation.x=Math.PI/2; hex.name='hexDish'; orbit.add(hex);
    }
  }
  const planet=new T.Mesh(new T.SphereGeometry(28, 24, 16), mat(T, '#3a7a4a'));
  planet.position.set(0, -d.radius*2.4, 10); planet.name='planet'; scene.add(planet);

  const bridge=new T.Group(); bridge.name='bridgeSet'; bridge.visible=false; scene.add(bridge);
  const floor=new T.Mesh(new T.BoxGeometry(36, 0.4, 22), mat(T, '#2a3038')); bridge.add(floor);
  const canvas=typeof document!=='undefined'?document.createElement('canvas'):null;
  let screenMat=new T.MeshBasicMaterial({color:'#07140c'});
  if(canvas){
    canvas.width=1024; canvas.height=512;
    const g=canvas.getContext('2d');
    const hud=viewHud(S, 40);
    g.fillStyle='#04140c'; g.fillRect(0,0,1024,512);
    g.fillStyle='#a3ff12'; g.font='28px monospace';
    g.fillText('STAR SEED VIEWSCREEN', 36, 48);
    g.fillStyle='#d8ffe4'; g.font='22px monospace';
    g.fillText('720 deg  '+hud.deg720, 36, 100);
    g.fillText('zone  '+hud.zone.join(' , '), 36, 136);
    g.fillText('barrels  '+hud.barrels+'   torque '+hud.torque, 36, 172);
    g.fillText('galactic lean  '+(((hud.galactic&&hud.galactic.lean)||0).toFixed(4)), 36, 208);
    g.fillText('tide  '+(((hud.wobble&&hud.wobble.tide)||0).toFixed(3))+'   tilt  '+(((hud.wobble&&hud.wobble.tilt)||0).toFixed(3)), 36, 244);
    g.fillText('Digital Mori Pack  '+(hud.pack?'ARMED':'standby'), 36, 280);
    g.fillText('hex collectors  '+(hud.collector?'harvest / fail-closed':'stowed'), 36, 316);
    g.fillText('egg  2.0 mi x 2.5 mi', 36, 352);
    const tex=new T.CanvasTexture(canvas);
    screenMat=new T.MeshBasicMaterial({map:tex});
  }
  const screen=new T.Mesh(new T.PlaneGeometry(22, 10), screenMat);
  screen.position.set(0, 6, -10); screen.name='viewscreen'; bridge.add(screen);

  return {scene, ship, interior, orbit, bridge, planet, dims:d, paint};
}
function applyView(built, view){
  if(!built) return;
  const v=view||'exterior';
  built.ship.visible=v!=='bridge';
  built.interior.visible=v==='interior';
  built.bridge.visible=v==='bridge';
  built.orbit.visible=v==='exterior';
  built.planet.visible=v!=='bridge';
  built.ship.children.forEach(o=>{ if(o!==built.interior) o.visible=v!=='interior'; });
  built.interior.visible=v==='interior';
  built.interior.traverse(o=>{ if(o.isMesh) o.visible=v==='interior'; });
}
function cameraFor(view, d){
  d=d||dims();
  if(view==='bridge') return {x:0, y:5.4, z:6.2, lx:0, ly:6, lz:-10};
  if(view==='interior') return {x:0, y:10, z:34, lx:0, ly:2, lz:0};
  return {x:d.length*1.15, y:d.radius*0.55, z:d.across*1.35, lx:0, ly:0, lz:0};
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
  return live;
}
function setView(view, S){
  if(S) fresh(S).view=view;
  if(live){ live.view=view; applyView(live, view); }
  return view;
}
function tick(dt){
  if(!live) return;
  live.interior.children.forEach(o=>{ if(o.userData&&o.userData.spin) o.rotation.z+=o.userData.spin*(dt||0.016); });
}
function leave(){ live=null; }
function current(){ return live; }

root.FLAGSHIP={TRUE, SCALE, PAINTS, DEFENSE, dims, barrels, torque, decks, fresh, setPaint, combatRoll, setDefense, deployCollector, deployElevator, sampleSoil, ricochet, packScan, viewHud, buildScene, applyView, cameraFor, enter, setView, tick, leave, current};
if(typeof module!=='undefined'&&module.exports) module.exports=root.FLAGSHIP;
})(typeof window!=='undefined'?window:globalThis);
