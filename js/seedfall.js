/* Seedfall. One layout, two skins. Data for the codex and the tech tree. The Classic realm is not this mode. */
(function(root){
'use strict';
const NAMES={
  mobius:'Möbius Gate', klein:'Klein Gate', harvest:'Harvest Cage', core:'Gate Core',
  ring:'Ring Gate', governor:'Spin governor', throttle:'Bleed-through aperture', casimir:'Casimir alternator'
};
const SKINS={
  scifi:{id:'scifi', ship:'Colony ship', shuttle:'Shuttle', astro:'Astrometrics', bay:'Shuttle bay', core:'Heart core', station:'Power station', crawl:'Service crawlway', mori:'Ship computer', body:'Android', hold:'Cargo hold', bridge:'Bridge', habitat:'Habitat ring', power:'Power room'},
  fantasy:{id:'fantasy', ship:'Sky-ark', shuttle:'Skiff', astro:'Star-chart observatory', bay:'Skiff dock', core:'Heart core', station:'Rune station', crawl:'Service crawlway', mori:'Ship mind', body:'Clockwork golem', hold:'Archive hold', bridge:'Command deck', habitat:'Habitat ring', power:'Heart chamber'}
};
const DECKS=[
  {id:'bridge', x:48, z:104, hw:8, hd:7},
  {id:'habitat', x:48, z:126, hw:14, hd:8},
  {id:'bay', x:48, z:80, hw:10, hd:7},
  {id:'astro', x:74, z:104, hw:7, hd:6},
  {id:'hold', x:92, z:104, hw:6, hd:6},
  {id:'crawl', x:48, z:93, hw:2.2, hd:4},
  {id:'power', x:48, z:58, hw:8, hd:6}
];
const TECH=[
  {id:'drills', name:'Drills', fantasy:'Rune drills', need:null},
  {id:'hull', name:'Hull', fantasy:'Shipwright hull', need:'drills'},
  {id:'decks', name:'Decks', fantasy:'Rune decks', need:'hull'},
  {id:'hydro', name:'Hydroponics', fantasy:'Living beds', need:'decks'},
  {id:'astro', name:'Scanners', fantasy:'Star-chart', need:'decks'},
  {id:'bays', name:'Shuttle bays', fantasy:'Skiff docks', need:'hull'},
  {id:'pods', name:'Colonist pods', fantasy:'Colonist berths', need:'hydro'},
  {id:'probes', name:'Daughter probes', fantasy:'Lodestone probes', need:'astro'},
  {id:'second', name:'Second colony ship', fantasy:'Second sky-ark', need:'probes'}
];
const FORMULAS=[
  {id:'heat', name:'Heat', body:'Q = m · c · ΔT. Heat the coolant must carry.'},
  {id:'mass', name:'Fusion fuel', body:'E = Δm · c². What a change in mass is worth as fuel.'},
  {id:'rocket', name:'Tsiolkovsky', body:'Δv = v_e · ln(m0 / mf).'},
  {id:'thrust', name:'Thrust', body:'F = ṁ · v_e.'},
  {id:'jet', name:'Jet power', body:'P = ½ · ṁ · v_e² / η.'},
  {id:'force', name:'Force', body:'F = m · a.'},
  {id:'grav', name:'Gravity', body:'g = GM / r².'},
  {id:'stoich', name:'Smelting', body:'Stoichiometry and mass percent. An alloy is checked by mass %, not by hope.'},
  {id:'density', name:'Armor weight', body:'mass = density × volume.'},
  {id:'stress', name:'Stress', body:'stress = F / A, set against yield strength.'}
];
const MATERIALS=[
  {id:'steel', name:'Steel', sym:'Fe-mix', mass:55.8, valency:2, density:7.85},
  {id:'mythril', name:'Mythril', sym:'My', mass:88, valency:3, density:2.5, oxide:'My₂O₃'},
  {id:'adamant', name:'Adamant', sym:'Ad', mass:196, valency:4, density:12},
  {id:'titanium', name:'Titanium', sym:'Ti', mass:47.9, valency:4, density:4.5}
];
const LORE=[
  {id:'equation', tag:'system', title:'Ship Equation X', body:'Mass, fuel, power, heat, thrust, gravity, and shielding are one coupled system. Change one and the others move.'},
  {id:'rules', tag:'system', title:'Design rules', body:'Graceful failure. Over-build the parts that must not fail. Rule of Three: 3 spines, 3 drive clusters, 3 grid trunks. The ship never dies all at once.'},
  {id:'power', tag:'system', title:'Power', body:'A citadel heart core and three power stations of about 200 MW each, sized for 10,000 people. Cross-tied breakers. A section grid can island itself.'},
  {id:'drive', tag:'system', title:'Drive', body:'Pulsed fusion hydrogen eggs, stepped D-D, then D-He3, then p-B11. Steering pods. Magsail braking.'},
  {id:'life', tag:'system', title:'Life support', body:'Algae for air only. Crops for food. Living soil. The smelter gives oxygen.'},
  {id:'people', tag:'system', title:'Population', body:'About 10,000 recommended. About 34,000 at the rail. Four rings, as counter-rotating pairs.'},
  {id:'armor', tag:'system', title:'Armor', body:'Layered dragon-scale hull. A nose shield that stacks. The metal path runs steel, titanium, maraging, high-entropy alloys, nanotwinned glass, then self-healing. The spine braid is three strands: carbon tube, aramid, and a metal-ceramic fibre.'},
  {id:'bio', tag:'system', title:'Biomimicry', body:'Arapaima scale, mantis shrimp, nacre, pangolin, scaly-foot snail, woodpecker, tardigrade, bombardier beetle. Each is a hull or joint idea, not a creature on the ship.'},
  {id:'weapons', tag:'system', title:'Defense', body:'Layered and generic: missiles, then a spinal rail, then lasers, then a point-defense rail.'},
  {id:'hiss', tag:'rosetta', title:'The sky hiss', body:'An invented note: a steady hiss in the sky charts was the leftover warmth of the first fire. Pattern only. No real archive.'},
  {id:'clock', tag:'rosetta', title:'The star clock', body:'A pulsar used as a clock, retold as the Lamp of Vellum. Invented name.'},
  {id:'units', tag:'rosetta', title:'The units mix-up', body:'Two yards used the same word for different lengths. A probe missed. The tablet says: write the unit beside the number.'},
  {id:'scrub', tag:'rosetta', title:'The air scrub', body:'A scrubber was rebuilt from ship cloth and a spare fan. The air held.'},
  {id:'mirror', tag:'rosetta', title:'The mirror flaw', body:'A mirror was ground a hair too flat. The fix was a ring of tension, not a new mirror.'},
  {id:'overflow', tag:'rosetta', title:'The overflow', body:'A counter rolled over and a latch stuck open. The tablet says: bound the count.'},
  {id:'patch', tag:'rosetta', title:'The far patch', body:'A lost probe took a new word from home and woke. Invented. No real probe.'},
  {id:'flyby', tag:'rosetta', title:'The flyby lean', body:'A flyby leaned a little more than the chart. The tablet leaves the cause open.'},
  {id:'anchor', tag:'[STORY]', title:'Phantom Anchor', body:'[STORY] A hold that is not a place. Working name.'},
  {id:'bubble', tag:'[STORY]', title:'Warp bubble and time rails', body:'[STORY] A bubble and a rail. Working names. Not a drive you can build in this slice.'},
  {id:'sleep', tag:'[STORY]', title:'True long sleep', body:'[STORY] Sleep that does not age the sleeper. The kindling ingredient is still lost.'},
  {id:'kindling', tag:'[STORY]', title:'Lost kindling', body:'[STORY] The ingredient the long sleep still lacks. Found in letters, not in a shop.'},
  {id:'trap-zero', tag:'trap', title:'Zero-point trap', body:'A tablet on why a zero-point tap does not give free power. The books do not balance.'},
  {id:'trap-magnet', tag:'trap', title:'Magnet motor trap', body:'A tablet on why a magnet motor stalls. The push it spends is the push it claims to make.'},
  {id:'trap-loop', tag:'trap', title:'Closed loop trap', body:'A tablet on why a closed power loop cannot feed itself and a load.'},
  {id:'gate', tag:'[STORY]', title:'Gate Core chain', body:'[STORY] Twin wells and a 2D strip, then the '+NAMES.mobius+', then the '+NAMES.klein+' (a 4D crossing), then the '+NAMES.harvest+', then the '+NAMES.core+' (core 5), then the '+NAMES.ring+' in a 4D pocket, then the '+NAMES.governor+' (trash in, power out), then the '+NAMES.throttle+', then the '+NAMES.casimir+' feeding the throat. The core is a pipe. It is not a source. Working names, kept here so they can be renamed.'},
  {id:'keys', tag:'keystone', title:'Five keystones', body:'Kaluza–Klein, blackfold, Israel junction, holography, and exotic matter. The exotic-matter tablet is the '+NAMES.casimir+', and it is the hard one to find.'}
];
function skinOf(S){ const id=S&&S.skin==='fantasy'?'fantasy':'scifi'; return SKINS[id]; }
function deck(id){ return DECKS.filter(d=>d.id===id)[0]||DECKS[0]; }
function deckName(skin, id){ return skin[id]||id; }
function inside(d,x,z){ return Math.abs(x-d.x)<=d.hw&&Math.abs(z-d.z)<=d.hd; }
function deckAt(x,z){ for(let i=0;i<DECKS.length;i++) if(inside(DECKS[i],x,z)) return DECKS[i]; return null; }
const PAD=6;
let group=null, builtSkin=null, boxList=[], baseY=PAD;
function floorAt(x,z){ return deckAt(x,z)?baseY:null; }
function freshSupplies(){ return {food:80, water:80, fuel:60, ore:8, colonies:[]}; }
function tick(ship, dt){ if(!ship||!dt) return ship; ship.food=Math.max(0,(ship.food||0)-dt*0.015); ship.water=Math.max(0,(ship.water||0)-dt*0.02); ship.fuel=Math.max(0,(ship.fuel||0)-dt*0.004); return ship; }
function boxes(){ return boxList; }
function addBox(T, parent, w,h,d, x,y,z, mat){ const m=new T.Mesh(new T.BoxGeometry(w,h,d), mat); m.position.set(x,y,z); parent.add(m); return m; }
function build(scene, T, skinId){
  if(group&&group.parent) group.parent.remove(group);
  const skin=SKINS[skinId]||SKINS.scifi;
  const sci=skin.id==='scifi';
  const hull=sci?0x8aa0b8:0x6b5344, glow=sci?0x7fd0ff:0xe6c36a, floor=sci?0x2c3848:0x3a2a1c, wall=sci?0x9aa8b8:0xc4a574;
  group=new T.Group(); group.name='seedfall';
  boxList=[];
  const floorM=new T.MeshLambertMaterial({color:floor}), wallM=new T.MeshLambertMaterial({color:wall}), glowM=new T.MeshLambertMaterial({color:glow, emissive:glow, emissiveIntensity:0.4});
  DECKS.forEach(d=>{
    addBox(T, group, d.hw*2, 0.2, d.hd*2, d.x, baseY, d.z, floorM);
    addBox(T, group, d.hw*2, 2.4, 0.25, d.x, baseY+1.2, d.z-d.hd, wallM);
    addBox(T, group, d.hw*0.7, 2.4, 0.25, d.x-d.hw*0.55, baseY+1.2, d.z+d.hd, wallM);
    addBox(T, group, d.hw*0.7, 2.4, 0.25, d.x+d.hw*0.55, baseY+1.2, d.z+d.hd, wallM);
    addBox(T, group, 0.25, 2.4, d.hd*2, d.x-d.hw, baseY+1.2, d.z, wallM);
    addBox(T, group, 0.25, 2.4, d.hd*2, d.x+d.hw, baseY+1.2, d.z, wallM);
    boxList.push({x:d.x, z:d.z-d.hd, hw:d.hw, hd:0.2});
    boxList.push({x:d.x-d.hw*0.55, z:d.z+d.hd, hw:d.hw*0.35, hd:0.2});
    boxList.push({x:d.x+d.hw*0.55, z:d.z+d.hd, hw:d.hw*0.35, hd:0.2});
    boxList.push({x:d.x-d.hw, z:d.z, hw:0.2, hd:d.hd});
    boxList.push({x:d.x+d.hw, z:d.z, hw:0.2, hd:d.hd});
  });
  const shell=new T.Mesh(new T.SphereGeometry(18, 10, 8), new T.MeshLambertMaterial({color:hull, transparent:true, opacity:0.18, depthWrite:false}));
  shell.scale.set(1.1, 0.45, 2.2); shell.position.set(48, baseY+3, 96); group.add(shell);
  const nose=new T.Mesh(new T.OctahedronGeometry(4), new T.MeshLambertMaterial({color:glow, emissive:glow, emissiveIntensity:0.25}));
  nose.position.set(48, baseY+3, 52); group.add(nose);
  [-8,0,8].forEach(x=>{ const arm=new T.Mesh(new T.BoxGeometry(1.2,1.2,10), new T.MeshLambertMaterial({color:hull})); arm.position.set(48+x, baseY+1, 40); group.add(arm); });
  const ring=new T.Mesh(new T.TorusGeometry(16, 0.6, 6, 20), new T.MeshLambertMaterial({color:glow}));
  ring.rotation.x=Math.PI/2; ring.position.set(48, baseY+3, 126); group.add(ring);
  const body=new T.Mesh(new T.BoxGeometry(0.6,1.6,0.4), glowM);
  body.position.set(52, baseY+1, 78); body.name=skin.body; group.add(body);
  const core=new T.Mesh(new T.OctahedronGeometry(1.4), glowM);
  core.position.set(48, baseY+1.2, 58); group.add(core);
  [-3,0,3].forEach(x=>{ const st=new T.Mesh(new T.CylinderGeometry(0.5,0.5,1.6,6), wallM); st.position.set(48+x, baseY+0.9, 62); group.add(st); });
  scene.add(group); builtSkin=skin.id;
}
function enter(scene, T, S, player, heightAt){
  if(!S.ship) S.ship=freshSupplies();
  const skin=S.skin==='fantasy'?'fantasy':'scifi';
  let y=PAD;
  if(typeof heightAt==='function'){ DECKS.forEach(d=>{ const h=heightAt(d.x,d.z); if(h>y) y=h; }); y+=1.2; }
  if(!group||builtSkin!==skin||Math.abs(baseY-y)>0.4){ baseY=y; build(scene, T, skin); }
  if(player&&!(S.ship&&S.ship.away)){ const b=deck('bridge'); player.pos.x=b.x; player.pos.z=b.z; player.pos.y=baseY; }
}
function targets(S){
  const skin=skinOf(S);
  if(S.ship&&S.ship.away){
    return [
      {x:6, z:8, r:3.2, label:'Return '+skin.shuttle, kind:'return', deck:'bay'},
      {x:-6, z:8, r:3.2, label:'Drop a colony marker', kind:'colony', deck:'away'},
      {x:0, z:14, r:2.6, label:skin.mori, kind:'mori', deck:'away'}
    ];
  }
  const out=[];
  DECKS.forEach(d=>out.push({x:d.x+1.2, z:d.z, r:2.2, label:skin.mori+' · '+deckName(skin,d.id), kind:'mori', deck:d.id}));
  out.push({x:48, z:76, r:2.6, label:'Launch '+skin.shuttle, kind:'launch', deck:'bay'});
  out.push({x:74, z:106, r:2.4, label:'Read the codex', kind:'codex', deck:'astro'});
  out.push({x:48, z:54, r:2.4, label:'Ship supplies', kind:'supplies', deck:'power'});
  [['habitat','bridge'],['bay','bridge'],['astro','bridge'],['hold','astro'],['power','bay'],['crawl','bridge']].forEach(pair=>{
    const here=deck(pair[1]);
    out.push({x:here.x, z:here.z+here.hd-1.2, r:1.6, label:'Lift to '+deckName(skin, pair[0]), kind:'lift', deck:pair[0]});
  });
  return out;
}
function voice(skinId, deckId){
  const skin=SKINS[skinId]||SKINS.scifi;
  return 'Mori, '+skin.mori+', on the '+deckName(skin, deckId)+'. I can hear you on every deck.';
}
function pages(){
  const tech=TECH.map(t=>({title:t.name+' / '+t.fantasy, tag:'tech', body:'Needs '+(t.need||'nothing')+'.'}));
  const sums=FORMULAS.map(f=>({title:f.name, tag:'formula', body:f.body}));
  const mats=MATERIALS.map(m=>({title:m.name+' ('+m.sym+')', tag:'material', body:'Mass '+m.mass+', valency '+m.valency+', density '+m.density+' g/cm³.'+(m.oxide?' Oxide '+m.oxide+'.':'')}));
  return tech.concat(sums, mats, LORE);
}
root.SEEDFALL={NAMES, SKINS, DECKS, TECH, FORMULAS, MATERIALS, LORE, skinOf, deck, floorAt, freshSupplies, tick, boxes, build, enter, targets, voice, pages, PAD};
if(typeof module!=='undefined') module.exports=root.SEEDFALL;
})(typeof window!=='undefined'?window:global);
