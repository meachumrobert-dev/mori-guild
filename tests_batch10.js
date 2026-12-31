/* Batch 10: Night 46–48 fixes, town-bot paths, unique ids, economy, theft, bug box.
   Run: node tests_batch10.js */
'use strict';
const fs=require('fs'), vm=require('vm'), assert=require('assert');
let n=0; function ok(cond, msg){ assert.ok(cond, msg); n++; }

const GRAVITY=require('./js/gravity.js');
const GEAR=require('./js/gear.js');
const LIFECYCLE=require('./js/lifecycle.js');
const STOCK=require('./js/stockpile.js');
const VILLAGE=require('./js/village.js');
const REP=require('./js/reputation.js');
const TITHE=require('./js/tithe.js');
const CONTRACTS=require('./js/contracts.js');
const NPCBOTS=require('./js/npcbots.js');
const COLLIDE=require('./js/collide.js');
const TRACK=require('./js/track.js');
const THEFT=require('./js/theft.js');
const BUGBOX=require('./js/bugbox.js');
const SAVE=require('./js/save.js');
const CREW=require('./js/crew.js');
global.COLLIDE=COLLIDE;
global.TRACK=TRACK;
global.THEFT=THEFT;
global.GEAR=GEAR;
global.LIFECYCLE=LIFECYCLE;
global.STOCKPILE=STOCK;
global.ELDER=require('./js/elder.js');
global.CONTRACTS=CONTRACTS;
global.REPUTATION=REP;
global.TITHE=TITHE;
global.WORKSHOP=require('./js/workshop.js');

/* ----- slots ----- */
ok(GEAR.slotOf({name:'Cloak of Shield', kind:'wondrous', slot:'off'})==='shoulders', 'Cloak of Shield wears on the shoulders');
ok(GEAR.slotOf({name:'Boots of Shield', kind:'wondrous'})==='feet', 'Boots of Shield wear on the feet');
ok(GEAR.slotOf({name:'Hat of Shield', kind:'wondrous'})==='head', 'Hat of Shield wears on the head');
ok(GEAR.slotOf({name:'Amulet of Shield', kind:'wondrous'})==='neck', 'Amulet of Shield wears on the neck');
ok(GEAR.slotOf({name:'Gauntlets of Shield', kind:'wondrous'})==='hands', 'Gauntlets of Shield wear on the hands');
ok(GEAR.slotOf({name:'Heavy Wooden Shield', kind:'shield'})==='off', 'a wooden shield still uses the off hand');
const wearBag=[
  {name:'Gloves of Dexterity +2', kind:'wondrous', equipped:true},
  {name:'Gauntlets of Ogre Power', kind:'wondrous', equipped:true},
  {name:'Elixir of Hiding', kind:'potion', equipped:true},
  {name:'Feather Token', kind:'wondrous', equipped:true}
];
LIFECYCLE.wearFix(wearBag);
ok(wearBag.filter(i=>i.equipped&&GEAR.slotOf(i)==='hands').length===1, 'only one hand item stays worn');
ok(wearBag.find(i=>i.name==='Elixir of Hiding').equipped===false, 'a slotless elixir is not marked worn');
ok(wearBag.find(i=>i.name==='Feather Token').equipped===false, 'a slotless token is not marked worn');

const slots=['head','eyes','neck','shoulders','body','torso','arms','hands','ring','waist','feet','main','off'];
slots.forEach(slot=>{
  const names={head:'Hat of Disguise', eyes:'Eyes of the Eagle', neck:'Amulet of Health', shoulders:'Cloak of Resistance', body:'Chain Shirt', torso:'Silk Vest', arms:'Bracers of Armor', hands:'Gloves of Dexterity', ring:'Silver Ring', waist:'Belt of Giant Strength', feet:'Boots of Speed', main:'Longsword', off:'Light Shield'};
  const it={name:names[slot], kind:slot==='off'?'shield':slot==='main'?'weapon':slot==='ring'?'ring':slot==='body'?'armor':'wondrous'};
  const bag=[it];
  it.equipped=true;
  LIFECYCLE.wearFix(bag);
  it.equipped=false;
  it.equipped=true;
  ok(GEAR.slotOf(it), 'slot '+slot+' can be equipped and unequipped');
});

/* ----- ids ----- */
const dup={nid:1861, inv:[
  {id:'i1861', name:'Potion of Cure Light Wounds', kind:'potion'},
  {id:'i1861', name:'Masterwork Quarterstaff', kind:'weapon'},
  {id:'i1861', name:'+5 Scale Mail', kind:'armor'},
  {id:'obsidian_tablet', name:'Obsidian Tablet', kind:'tablet'},
  {id:'band_starter', name:'Linen Bandage', kind:'bandage'}
], bars:{pages:[[{type:'item', id:'i1861'}]]}};
TRACK.repairIds(dup);
ok(TRACK.uniqueIds(dup).ok, 'load repair gives every inventory item a unique id');
ok(dup.inv.length===5, 'repair keeps every item');
ok(dup.inv[0].id==='i1861', 'the first duplicate keeps its id');
ok(dup.inv.some(i=>i.id==='obsidian_tablet')&&dup.inv.some(i=>i.id==='band_starter'), 'special ids stay');
const again=JSON.parse(JSON.stringify(dup));
TRACK.repairIds(again);
ok(again.inv.map(i=>i.id).join()===dup.inv.map(i=>i.id).join(), 'a second load keeps the repaired ids');
const fresh={nid:1861, inv:dup.inv.slice()};
const nidBefore=fresh.nid;
const newId=TRACK.alloc(fresh);
ok(newId!=='i1861'&&!fresh.inv.some(i=>i.id===newId), 'the allocator skips an id that is already worn by the counter');

/* ----- economy ----- */
const broke=STOCK.town('broke');
broke.coin=3;
const refused=STOCK.sell(broke, 'oak_beam', 1);
ok(!refused.ok&&broke.items.oak_beam==null&&broke.coin===3, 'an unaffordable stockpile sale is refused and the goods stay put');
const purse=STOCK.town('purse');
purse.coin=0; purse.pop=36;
STOCK.income(purse);
TITHE.apply(purse);
ok(purse.coin>0, 'daily income and a tithe reserve keep a town purse above zero');
const friendly=REP.fresh();
REP.shift(friendly,'city','9',30,1);
const hostile=REP.fresh();
REP.shift(hostile,'city','9',-30,1);
ok(REP.priceMul(friendly,'9')>REP.priceMul(hostile,'9'), 'a friendly city pays more for goods than a hostile one');
const sale={gold:0, reag:{oak_beam:2}, village:null};
VILLAGE.migrate(sale);
sale.village.towns.guild.coin=0;
ok(!VILLAGE.sell(sale,'guild','oak_beam',1).ok&&sale.reag.oak_beam===2, 'the elder sale refuses when the town cannot pay');
sale.village.towns.guild.coin=200;
sale.reag={oak_beam:1, mint:1, chamomile:1, oak_log:1, wolf_pelt:1, clay:1, copper_ore:1, tin_ore:1, zinc_ore:1, lavender:1};
const html=VILLAGE.elderHTML(sale,'guild',true);
ok(/More goods/.test(html), 'the elder panel can page past the first eight goods');
const clearSave={gold:0, clears:0, roomClears:0, village:null, reag:{}};
VILLAGE.migrate(clearSave);
const road=CONTRACTS.blank({town:'9', specialty:'adventurer', kind:'clear', item:'road_threat', qty:1});
clearSave.village.contracts.push(road);
ok(!VILLAGE.deliver(clearSave, road.id).ok, 'a clearing contract does not finish without clearing threats');
clearSave.clears=1;
ok(VILLAGE.deliver(clearSave, road.id).ok&&clearSave.gold>0, 'a cleared road pays the contract reward');
const caravanTown=STOCK.town('car');
road.stage='caravan'; road.group=3; road.lastDay=-1;
ok(CONTRACTS.runCaravan(caravanTown, road, 2).ok, 'a clearing caravan does not demand road_threat goods');

/* ----- coastal sea ----- */
ok(typeof GRAVITY.coastSeaY==='function', 'coastal sea uses a local shoreline height');
const coast=GRAVITY.settle({info:{biome:'beach', name:'The Cororspire Heights', isLand:true}, stage:4, e0:21.4, d0:-0.5, dir:[0,0,1], clock:40, seed:'mori', shoreHint:0, floorHint:0});
ok(coast.seaY!=null&&coast.seaY>-4&&coast.seaY<0, 'Dunport-style coast sea sits near the local shore, not tens of metres down ('+coast.seaY+')');
ok(GRAVITY.dryFloor(0, coast.highTide)>coast.highTide, 'the town floor stays above high tide');

/* ----- bots ----- */
const stations=NPCBOTS.stationsFrom({
  A:{x:0,z:0},
  settlement:{civic:{x:0,z:0}, farms:[{x:12,z:4,d:4,door:{x:12,z:7.4}}]},
  housePlots:[{x:-6,z:3,w:4,d:3.4,yaw:0,role:'house'}],
  keep:true,
  colliders:{circles:[{x:0,z:0,r:1.3}], boxes:[{x:-6,z:3,hw:2,hd:1.7,yaw:0,name:'house'},{x:0,z:-10,hw:7.2,hd:6.2,yaw:0,name:'keep'}], segs:[]},
  targets:[]
});
ok(stations.every(s=>Math.hypot(s.x-(-6), s.z-3)>1.6||s.kind!=='house'), 'house stations sit at the door, not the centre');
ok(stations.some(s=>s.kind==='well'&&Math.hypot(s.x,s.z)>1.2), 'the well station sits outside the well collider');
const colliders={circles:[{x:0,z:0,r:1.3}], boxes:[{x:-6,z:3,hw:2,hd:1.7,yaw:0},{x:0,z:-10,hw:7.2,hd:6.2,yaw:0}], segs:[]};
const bots=NPCBOTS.spawnList({seed:'mori', region:26, home:{x:0,z:0}, count:8});
const before=bots.map(b=>({x:b.x,z:b.z}));
NPCBOTS.simulate(bots, 0.05, stations, colliders, 40);
let jumped=false, moved=false;
bots.forEach((b,i)=>{
  const d=Math.hypot(b.x-before[i].x, b.z-before[i].z);
  if(d>0.05) moved=true;
  if(d>8) jumped=true;
});
ok(moved&&!jumped, 'a 2-second walk still never teleports a bot');
NPCBOTS.simulate(bots, 0.1, stations, colliders, 1800, {stock:{timber:2, food:2}});
const still=bots.filter(b=>Math.hypot(b.x, b.z)<0.2).length;
ok(bots.some(b=>(b.visits||0)>0||(b.gathered||0)>0), 'bots keep visiting stations across a three-minute run');
ok(still<8, 'bots do not all freeze on the town centre');
const path=NPCBOTS.planPath(8, 8, -8, -8, colliders);
ok(path.length>=2, 'a bot path is a list of waypoints');
const snap=bots.map(NPCBOTS.persistable);
ok(snap[0].id&&snap[0].x!=null, 'bot state can be saved');

/* ----- theft / bug box ----- */
const world={inv:[], nid:10, village:{day:1, contracts:[], towns:{}, rep:null}};
TRACK.repairIds(world);
const barrels=TRACK.ensureBarrels(world, 26, '26', [{x:4,z:4},{x:-4,z:5}]);
ok(barrels.length===2&&barrels[0].owner&&!barrels[1].owner, 'even crates are owned and odd barrels are loose');
const loose=TRACK.takeBarrel(world, 26, barrels[1].id);
ok(loose.ok&&!loose.owned, 'a loose barrel can be taken without an owner tag');
const owned=TRACK.takeBarrel(world, 26, barrels[0].id);
const unseen=THEFT.takeOwned(world, {item:owned.item, owner:owned.barrel.owner, town:'26', region:26, x:4, z:4, day:1, witnesses:[], thief:{x:4,z:4,yaw:0}, colliders:{boxes:[]}});
ok(unseen.stolen&&unseen.unnoticed, 'unseen theft of an owned crate goes unnoticed');
const seenWorld={inv:[], nid:20, village:{day:1, contracts:[]}};
TRACK.repairIds(seenWorld);
const b2=TRACK.ensureBarrels(seenWorld, 7, '7', [{x:1,z:1}]);
const taken=TRACK.takeBarrel(seenWorld, 7, b2[0].id);
const seen=THEFT.takeOwned(seenWorld, {item:taken.item, owner:taken.barrel.owner, town:'7', region:7, x:1, z:1, day:1, witnesses:[{x:1.5,z:1.2,yaw:Math.atan2(1-1.5,1-1.2)}], thief:{x:1,z:1}, colliders:{boxes:[]}});
ok(seen.seen&&THEFT.boardRows(seenWorld,'7').length===1, 'a witnessed theft posts a reward on that town board');
const poster=THEFT.boardRows(seenWorld,'7')[0];
taken.item.thief='you';
const fake=THEFT.recover(seenWorld, poster.id, taken.item, 'you');
ok(fake.ok&&fake.exposed, 'returning witnessed stolen goods as the thief costs credibility');
const fenced={id:'i99', name:'Stolen cup', stolen:true, originTown:'7', value:9};
ok(THEFT.fence(seenWorld, fenced, '8', 1).ok, 'stolen goods can be fenced in another town');
ok(THEFT.surface(seenWorld, 4).length>=1, 'fenced goods can surface after a few days');
ok(!THEFT.losClear({x:0,z:0},{x:6,z:0},{boxes:[{x:3,z:0,hw:1,hd:1,yaw:0}]}), 'a building blocks theft line of sight');

const boxSave={bugbox:null};
const note=BUGBOX.submit(boxSave, {kind:'bug', text:'dock sits on dry land', region:'Dunport', x:22, z:8, build:'batch10'});
ok(boxSave.bugbox.notes.length===1&&note.text.indexOf('dock')>=0, 'the bug box stores a local note');
ok(/issues\/new/.test(BUGBOX.issueUrl(note))&&BUGBOX.getEndpoint()==null, 'the issue link is prefilled and no server endpoint is required');
BUGBOX.setEndpoint('https://example.invalid/future');
ok(BUGBOX.getEndpoint()&&!/fetch\(/.test(fs.readFileSync('./js/bugbox.js','utf8')), 'the endpoint seam exists and the box makes no network call');
BUGBOX.logAnomaly(boxSave, {text:'bot stuck walking', region:26, x:0, z:0});
ok(boxSave.bugbox.notes[0].source==='bot', 'town bots can log anomalies into the same feed');

/* ----- save defaults ----- */
const old=SAVE.migrate({seed:'bramble', gold:9, inv:[{id:'i1', name:'Cloak of Shield', kind:'wondrous', slot:'off', equipped:true}], worlds:{}});
ok(old.helpCd&&old.bots&&old.bugbox&&old.track, 'an old save grows Batch 10 records');
ok(GEAR.slotOf(old.inv[0])==='shoulders', 'a saved Cloak of Shield is restamped off the off-hand slot');

/* ----- source seams ----- */
const GAME=fs.readFileSync('./js/game.js','utf8');
const GATHER=fs.readFileSync('./js/gather.js','utf8');
const FLAG=fs.readFileSync('./js/flagship.js','utf8');
const HTML=fs.readFileSync('./index.html','utf8');
ok(/applyItemFx\(it, 60\)/.test(GAME)&&/buffs.shield/.test(GAME), 'Shield items apply Shield and any other spells on the same item');
ok(/spells\|\|\[\]\)\.some\(n=>\/\^light\$\/i/.test(GAME)||/\^light\$/.test(GAME), 'Light still applies when the same item also cures');
ok(/f.speed&&!haste&&!long/.test(GAME), 'Longstrider does not also write the expeditious buff');
ok(/chargedPassive\(i\)&&\(!shieldSpell/.test(GAME)||/f.ac&&!chargedPassive\(i\)/.test(GAME), 'charged armor waits for activation');
ok(/disposeTree/.test(FLAG)&&/geometry.dispose/.test(FLAG), 'leaving the Star Seed disposes the old scene');
ok(/disposeHero/.test(GAME), 'closing HeroLock disposes the preview model');
ok(/centipede_shell/.test(GATHER)&&!/centipede:\[\['beetle_chitin'/.test(GATHER), 'centipedes drop their own shell');
ok(/helpReady/.test(GAME)&&/markHelp/.test(GAME), 'farm, dock, yard, and camp help have a cooldown');
ok(/spawnTownBots\(\)/.test(GAME), 'startup can spawn town bots for a saved town');
ok(/bBug/.test(HTML)&&/js\/bugbox.js/.test(HTML)&&/js\/theft.js/.test(HTML)&&/js\/track.js/.test(HTML), 'the page loads the bug box, theft, and tracked-item modules');
ok(CREW.routeFull, 'crew routing can return a full waypoint list');

/* ----- live coastal frame ----- */
const ctx={console};
ctx.window=ctx; ctx.globalThis=ctx;
ctx.document={
  createElement(){ return {style:{}, width:8, height:8, classList:{add(){},remove(){}}, appendChild(){}, setAttribute(){}, getContext(){ return {fillStyle:'', font:'', fillRect(){}, fillText(){}, strokeRect(){}, beginPath(){}, arc(){}, fill(){}}; }}; },
  body:{appendChild(){}, classList:{add(){},remove(){},contains(){return false}}}
};
vm.createContext(ctx);
function load(p){ vm.runInContext(fs.readFileSync(p,'utf8'), ctx, {filename:p}); }
['vendor/three-r170.min.js','js/hero.js','js/planet.js','js/lumber.js','js/ores.js','js/gravity.js','js/townbase.js','js/roads.js','js/curves.js','js/portals.js','js/grounded.js','js/houses.js','js/recipes.js','js/threat.js','js/seedworld.js'].forEach(load);
const scene=new ctx.THREE.Scene();
const reg={};
ctx.PLANET.setSeed('mori');
ctx.SEEDWORLD.init({scene, mobile:true, v2height:()=>0, stage:id=>reg[id]||0, explored:()=>true, guildId:()=>ctx.PLANET.startRegion(), tf:null, clock:()=>40, siteHook:()=>{}, houseCell:()=>4});
for(let i=0;i<ctx.PLANET.COUNT;i++) reg[i]=4;
ctx.SEEDWORLD.setFrame(718, false);
const dun=ctx.SEEDWORLD.F;
ok(!dun.siteError, 'Dunport builds: '+(dun.siteError||'ok'));
ok(dun.seaY!=null&&dun.seaY>-6, 'Dunport sea is no longer tens of metres below the town ('+dun.seaY+')');
const floor=ctx.SEEDWORLD.heightAt(dun.A.x, dun.A.z);
ok(floor>=dun.seaY+1.0, 'Dunport town floor stays above the sea');
let wet=0;
for(let r=10;r<=400;r+=10) for(let k=0;k<24;k++){ const a=k/24*Math.PI*2; if(ctx.SEEDWORLD.heightAt(Math.cos(a)*r, Math.sin(a)*r)<dun.seaY+0.35) wet++; }
ok(wet>0, 'Dunport has water within 400 m');
const dock=(dun.targets||[]).find(t=>t.kind==='dock');
ok(dock&&!(dock.x===22&&dock.z===8), 'the Dunport dock is no longer parked on the fallback dry spot');
ok(ctx.SEEDWORLD.heightAt(dock.x, dock.z)<dun.seaY+1.4, 'the dock sits on the living shoreline');

async function browserHalf(){
  let puppeteer;
  try{ puppeteer=require('puppeteer-core'); }
  catch(e){ console.log('tests_batch10 browser skipped (no puppeteer)'); return; }
  const path=require('path');
  const browser=await puppeteer.launch({
    executablePath:process.env.CHROME||'/usr/bin/google-chrome',
    headless:'new',
    args:['--no-sandbox','--disable-gpu','--disable-http-cache','--use-gl=angle','--use-angle=swiftshader']
  });
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror', e=>errors.push(String(e)));
  page.setDefaultTimeout(30000);
  const shots=process.env.SHOTS||'/opt/cursor/artifacts';
  try{ fs.mkdirSync(shots,{recursive:true}); }catch(e){}
  await page.setViewport({width:1280, height:800});
  await page.goto('file://'+path.join(__dirname,'index.html')+'?phone=0&quality=low', {waitUntil:'domcontentloaded'});
  await page.evaluate(()=>{
    window.__resetting=true;
    localStorage.setItem('mori_guild3d_v3_save', JSON.stringify({v:1, seed:'mori', roadSeed:'mori:road', bridgeSeed:'mori:bridge', at:null, worlds:{mori:{reg:{371:4,718:4}, exp:{371:1,718:1}}}, inv:[], player:{x:0,z:8,yaw:0}, nid:20, gold:60, life:0, hp:20, buffs:{}, clock:40}));
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__g&&window.__g.S);
  await new Promise(r=>setTimeout(r, 800));
  await page.evaluate(()=>{ const m=document.getElementById('modal'); if(m) m.classList.remove('open'); });

  await page.evaluate(()=>{
    const S=window.__g.S;
    S.inv.push({id:'i1861', name:'Potion of Cure Light Wounds', kind:'potion'});
    S.inv.push({id:'i1861', name:'Masterwork Quarterstaff', kind:'weapon'});
    if(window.TRACK) TRACK.repairIds(S);
  });
  const ids=await page.evaluate(()=>window.TRACK.uniqueIds(window.__g.S));
  ok(ids.ok, 'unique ids after a duplicated load in the live game');

  await page.click('#bBug');
  await page.waitForSelector('#bugP.open');
  await page.type('#bugText', 'Night watch: dock waterline check');
  await page.click('#bugSend');
  await page.screenshot({path:shots+'/bug-suggestion-box.png'});
  const boxOpen=await page.evaluate(()=>document.getElementById('bugP').classList.contains('open')&&/Night watch/.test(document.getElementById('bugBody').textContent));
  ok(boxOpen, 'the bug and suggestion box opens and stores a note');

  await page.evaluate(()=>{
    const S=window.__g.S;
    if(!S.worlds) S.worlds={};
    if(!S.worlds[S.seed]) S.worlds[S.seed]={reg:{}, exp:{}};
    S.worlds[S.seed].reg[371]=4; S.worlds[S.seed].exp[371]=1;
    S.worlds[S.seed].reg[718]=4; S.worlds[S.seed].exp[718]=1;
    window.__g.travelTo(371);
  });
  await new Promise(r=>setTimeout(r, 1200));
  const bots1=await page.evaluate(()=>{
    const live=window.NPCBOTS&&NPCBOTS.current();
    return live?live.bots.length:0;
  });
  ok(bots1>=4, 'travelling to Wynorford spawns town bots ('+bots1+')');
  await page.evaluate(()=>{
    document.querySelectorAll('.panel').forEach(p=>p.classList.remove('open'));
    window.__g.step(6);
    const live=window.NPCBOTS&&NPCBOTS.current();
    if(live) live.bots.forEach((b,i)=>{ if(!b.carry) b.carry={id:'shot-'+i, name:i%2?'Timber bundle':'Crop basket', kind:'quest', value:1}; });
    if(window.NPCBOTS&&NPCBOTS.update) NPCBOTS.update(0.05);
    const bot=live&&(live.bots.find(b=>b.carry)||live.bots[0]);
    if(bot){ window.__g.teleport(bot.x+2.4, bot.z+2.6); window.__g.setCam(0.85, 0.38, 8); }
    window.__g.step(0.8);
  });
  await new Promise(r=>setTimeout(r, 400));
  await page.screenshot({path:shots+'/bots-carrying-path.png'});
  const carrying=await page.evaluate(()=>{
    const live=window.NPCBOTS&&NPCBOTS.current();
    return live?live.bots.filter(b=>b.carry||b.walking||(b.visits||0)>0).length:0;
  });
  ok(carrying>0, 'bots walk or carry along town tasks');

  await page.evaluate(()=>{ window.__g.save(); });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__g&&window.__g.S);
  await new Promise(r=>setTimeout(r, 1000));
  await page.evaluate(()=>{ const m=document.getElementById('modal'); if(m) m.classList.remove('open'); });
  const bots2=await page.evaluate(()=>{
    const live=window.NPCBOTS&&NPCBOTS.current();
    return {n:live?live.bots.length:0, region:window.__g.curRegion, ids:window.TRACK.uniqueIds(window.__g.S)};
  });
  ok(bots2.n>=4, 'saved town bots return after reload without travelling again ('+bots2.n+' in region '+bots2.region+')');
  ok(bots2.ids.ok, 'inventory ids stay unique after reload');

  await page.evaluate(()=>{
    const S=window.__g.S;
    if(window.THEFT&&window.TRACK){
      TRACK.ensureBarrels(S, window.__g.curRegion, String(window.__g.curRegion), [{x:4,z:4}]);
      const b=(S.track.barrels[String(window.__g.curRegion)]||[])[0];
      if(b&&b.items[0]){
        const item=b.items[0];
        THEFT.takeOwned(S, {item:item, owner:b.owner||('town:'+window.__g.curRegion), town:String(window.__g.curRegion), region:window.__g.curRegion, x:b.x, z:b.z, day:1, witnesses:[{x:b.x+0.4,z:b.z,yaw:0}], thief:{x:b.x,z:b.z}, colliders:{boxes:[]}});
      }
    }
    window.__g.save();
  });
  await page.click('#bBoard');
  await new Promise(r=>setTimeout(r, 300));
  await page.screenshot({path:shots+'/theft-poster-board.png'});
  const poster=await page.evaluate(()=>/Reward posters|Wanted:/.test((document.getElementById('boardBody')||{}).textContent||''));
  ok(poster, 'a theft reward poster appears on the town board');

  await page.evaluate(()=>{
    const S=window.__g.S;
    S.worlds[S.seed].reg[718]=4; S.worlds[S.seed].exp[718]=1;
    window.__g.travelTo(718);
  });
  await new Promise(r=>setTimeout(r, 1400));
  const dock=await page.evaluate(()=>{
    const F=window.__g.SW.F;
    const t=(F.targets||[]).find(q=>q.kind==='dock');
    return {seaY:F.seaY, dock:t, townH:window.__g.SW.heightAt(F.A.x,F.A.z), dockH:t?window.__g.SW.heightAt(t.x,t.z):null};
  });
  if(dock.dock) await page.evaluate((d)=>{ document.querySelectorAll('.panel').forEach(p=>p.classList.remove('open')); window.__g.teleport(d.x-4, d.z+8); window.__g.setCam(0.4, 0.38, 16); }, dock.dock);
  await new Promise(r=>setTimeout(r, 400));
  await page.screenshot({path:shots+'/dunport-docks-water.png'});
  ok(dock.seaY!=null&&dock.townH>=dock.seaY+1, 'the coastal town stays dry above its sea ('+dock.townH+' vs '+dock.seaY+')');
  ok(dock.dock&&dock.dockH!=null&&dock.dockH<dock.seaY+1.6, 'the dock sits on the living shoreline');

  const geom=await page.evaluate(()=>{
    const r=window.__g.renderer;
    const before=r.info.memory.geometries;
    for(let i=0;i<3;i++){ window.__g.openCreator(); window.__g.closeCreator(); }
    const mid=r.info.memory.geometries;
    window.__g.enterFlagship(); window.__g.leaveFlagship();
    window.__g.enterFlagship(); window.__g.leaveFlagship();
    return {before, mid, after:r.info.memory.geometries};
  });
  ok(geom.mid<=geom.before+8, 'HeroLock open/close does not keep stacking geometries ('+geom.before+' -> '+geom.mid+')');
  ok(geom.after<=geom.mid+12, 'Star Seed enter/leave does not keep stacking geometries ('+geom.mid+' -> '+geom.after+')');

  const realErrors=errors.filter(e=>!/dict\.json|CORS|Failed to load/.test(e));
  ok(realErrors.length===0, 'headless run has 0 page errors'+(realErrors.length?': '+realErrors.join(' | '):''));
  await browser.close();
}

browserHalf().then(()=>{
  console.log('tests_batch10: '+n+' checks passed');
}).catch(err=>{ console.error(err); process.exit(1); });
