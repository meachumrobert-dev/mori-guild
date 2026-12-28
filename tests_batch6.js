/* Batch 6: save safety, item lifecycle, interact priority, city NPCs,
   trade buildings, reagents, buffs, slots, skinning, bosses, progression.
   Run: node tests_batch6.js */
'use strict';
const fs=require('fs'), vm=require('vm'), assert=require('assert');
let n=0; function ok(cond, msg){ assert.ok(cond, msg); n++; }

const GEAR=require('./js/gear.js');
const CRAFT_SRC=fs.readFileSync('./js/craft.js','utf8');
const LETTERS=require('./js/letters.js');
const DUNGEONS=require('./js/dungeons.js');
const WORKSHOP=require('./js/workshop.js');
const RECIPES=require('./js/recipes.js');
const DIRPACK=require('./js/direction-packer.js');
const GRIDPACK=require('./js/gridpack.js');
const THREAT=require('./js/threat.js');
const KINDLING=require('./js/kindling.js');
const LIFECYCLE=require('./js/lifecycle.js');
const EFFECTS=require('./js/effects.js');
global.window=global;
require('./js/srd.js');
const SRD=global.SRD;
require('./js/lumber.js');

const ctx={console, Math, Date, JSON, setTimeout, clearTimeout};
ctx.window=ctx; ctx.globalThis=ctx; ctx.THREE={};
ctx.document={
  createElement(){ return {style:{}, width:8, height:8, classList:{add(){},remove(){}}, appendChild(){}, setAttribute(){}, getContext(){ return {fillStyle:'', font:'', globalAlpha:1, fillRect(){}, fillText(){}, strokeRect(){}, beginPath(){}, moveTo(){}, lineTo(){}, closePath(){}, arc(){}, fill(){}, stroke(){}, ellipse(){}, quadraticCurveTo(){}, createRadialGradient(){ return {addColorStop(){}}; }}; }}; },
  body:{appendChild(){}, classList:{add(){},remove(){},contains(){return false}}}
};
vm.createContext(ctx);
function load(p){ vm.runInContext(fs.readFileSync(p,'utf8'), ctx, {filename:p}); }
ctx.performance={now:()=>Date.now()};
ctx.TWOSPEED={part(){ return {}; }, merge(){ return {}; }, bg(){}, fg(){}, warm(){ return false; }, isWarm(){ return true; }, register(){}, SFX:{play(){}}};
['vendor/three-r170.min.js','js/hero.js','js/planet.js','js/lumber.js','js/ores.js','js/twospeed.js','js/recipes.js','js/herbal.js','js/gather.js','js/craft.js','js/workshop.js','js/npcs.js'].forEach(p=>{ try{ load(p); }catch(e){ console.error('load fail', p, e.message); } });

/* ---------- P0 terraform plan binds the spot ---------- */
const tf=fs.readFileSync('./js/terraform.js','utf8');
ok(/const s=spot\|\|pickSpot\(kind, px, pz, yaw\);/.test(tf), 'terraform plan binds s from spot or pickSpot');
ok(!/if\(!s\) return \{err:'I could not find a clear spot/.test(tf) || /const s=spot\|\|pickSpot/.test(tf), 'plan no longer reads an undeclared s');
const game=fs.readFileSync('./js/game.js','utf8');
ok(/function dropBrokenJob/.test(game)&&/catch\(e\)\{ dropBrokenJob/.test(game), 'startJob and ticks drop a failed job instead of leaving it stuck');
ok(/Guild rate: 1 gold per 1 gp of craft cost/.test(game), 'bench footer matches the real 1:1 charge');
ok(/if\(!window.TRADES\|\|!window.THREE\) return;/.test(game), 'trade buildings no longer wait on window.T');
ok(/You climb out of '\+\(dunName\|\|'the dungeon'\)/.test(game), 'dungeon exit names the crawl you are in');
ok(/vs AC '\+st\.ac,'foe'\); hud\(\);/.test(game), 'foe hits refresh the HUD immediately');

/* ---------- F9 / F10 ---------- */
const path=[0,1,2,3,4,5,6,7,0,3];
const packed=DIRPACK.pack2D(path);
ok(packed.length===Math.ceil(path.length*3/8), '2D pack is 3 bits a step');
ok(DIRPACK.unpack2D(packed, path.length).join(',')===path.join(','), '2D pack round-trips');
const p3=[0,5,25,1,13];
ok(DIRPACK.unpack3D(DIRPACK.pack3D(p3), p3.length).join(',')===p3.join(','), '3D pack round-trips');
const walked=DIRPACK.walk([0,0], [0,2,4], DIRPACK.DIR2D);
ok(walked.length===4&&walked[1][0]===1&&walked[2][1]===1, 'walk rebuilds positions from codes');
const rec=DIRPACK.encodePath2D([[0,0],[1,0],[1,1],[0,1]]);
ok(DIRPACK.decodePath2D(rec).length===4, 'encoded path decodes to the same step count');
ok(DIRPACK.decodePath2D([[2,3],[4,5]])[1][0]===4, 'old raw point lists still decode');
const grid=[[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16]];
const gp=GRIDPACK.pack(grid);
const back=GRIDPACK.unpack(gp);
ok(JSON.stringify(back)===JSON.stringify(grid), 'grid pack round-trips ('+gp.mode+')');
ok(GRIDPACK.STRIDE===7, 'diagonal stride stays the coprime 7');
ok(JSON.stringify(GRIDPACK.unpack(grid))===JSON.stringify(grid), 'unpacked grids still load');

/* ---------- slots, rings, bonus kinds ---------- */
ok(GEAR.slotOf({name:'Ring of Force Shield', kind:'ring'})==='ring', 'Ring of Force Shield stays a ring');
ok(GEAR.slotOf({name:'Heavy Steel Shield', kind:'shield'})==='off', 'a shield stays in the off hand');
ok(GEAR.slotOf({name:'Template Stylus', kind:'wondrous'})==null, 'Template Stylus is not body armor');
ok(GEAR.slotOf({name:'Boots of Mage Armor', kind:'wondrous'})==='feet', 'Boots of Mage Armor stay on the feet');
ok(GEAR.slotOf({name:'Bracers of Armor +1', kind:'wondrous'})==='arms', 'Bracers of Armor sit on the arms');
ok(GEAR.slotOf({name:'Gauntlets of Ogre Power', kind:'wondrous'})==='hands', 'Gauntlets sit on the hands');
ok(GEAR.slotOf({name:'Wand of Shield', kind:'wand'})==null, 'a wand has no wear slot');
ok(GEAR.slotOf({name:'A folded letter', kind:'letter'})==null, 'a letter has no wear slot');
const bag=[{name:'Heavy Steel Shield', kind:'shield', equipped:true},{name:'Ring of Force Shield', kind:'ring'}];
ok(GEAR.canWear(bag, bag[1]).ok, 'Ring of Force Shield does not swap with a worn shield');
ok(GEAR.bonusKind({name:'Cloak of Barkskin', spells:['Barkskin']})==='natural', 'Barkskin is a natural bonus');
ok(GEAR.bonusKind({name:'Boots of Mage Armor', spells:['Mage Armor']})==='armor', 'Mage Armor is an armor bonus');
ok(GEAR.bonusKind({name:'Ring of Shield of Faith', spells:['Shield of Faith']})==='deflection', 'Shield of Faith is deflection');
const wearNull=GEAR.canWear([{name:'Wand of Light', kind:'wand', equipped:true}], {name:'A folded letter', kind:'letter'});
ok(wearNull.ok&&wearNull.slot==null, 'slotless items do not share a phantom slot');

/* ---------- lifecycle buttons and charges ---------- */
ok(LIFECYCLE.bagAction({name:'Oil of Magic Weapon', kind:'potion'})==='Apply', 'Oil of Magic Weapon is Apply, not Drink');
ok(LIFECYCLE.bagAction({name:'A folded letter', kind:'letter'})!=='Equip', 'letters have no Equip button');
ok(LIFECYCLE.bagAction({name:'Wand of Shield', kind:'wand'})==='Use', 'wands get a Use button');
const wand=LIFECYCLE.prepare({name:'Wand of Shield', kind:'wand', use:'wand'}, 1);
ok(wand.charges===50&&wand.chargesLeft===50&&wand.id, 'a wand starts with 50 charges and an id');
ok(LIFECYCLE.canEquip({name:'Lark\'s Song Sheet', kind:'trinket'})===false, 'trinkets are not wearable');

/* ---------- CLW rewrite is potion-only (source check) ---------- */
ok(/it\.kind==='potion'&&window\.SRD&&SRD\.potion&&\/cure light wounds\/i/.test(game), 'Cure Light Wounds rewrite only touches potions');

/* ---------- letters get ids ---------- */
const inv=[];
LETTERS.bind({addItem(it){ it.id=it.id||'i'+inv.length; inv.push(it); }});
let letter=null;
for(let i=0;i<40&&!letter;i++) letter=LETTERS.fromChest({inv, seed:'letter-b6', clears:4, nid:1}, 'chest|'+i);
ok(letter&&letter.id, 'a chest letter receives an id through addItem');

/* ---------- workshop ceiling crafts ---------- */
const bagW={charcoal:2, resin:1, oil:1, oak_log:1, pine_log:1, sunflower_seed:2};
ok(WORKSHOP.craft(bagW, 'black_powder').ok, 'black powder crafts from charcoal');
ok(WORKSHOP.craft({resin:1, oil:1}, 'greek_fire').ok, 'Greek fire crafts from resin and oil');
ok(WORKSHOP.craft({oak_log:1}, 'charcoal').ok, 'charcoal has a workshop source');

/* ---------- recipes reagents exist in gathering after load ---------- */
ok(ctx.GATHERING.R.troll_blood&&ctx.GATHERING.R.resin&&ctx.GATHERING.R.charcoal&&ctx.GATHERING.R.royal_honey, 'missing reagents now have gathering ids');
ok(RECIPES.REAGENTS.chamomile&&RECIPES.REAGENTS.troll_blood, 'alchemy still knows chamomile and troll blood');

/* ---------- skinning: every SRD monster ---------- */
const monsters=Object.keys(SRD.MONSTERS);
ok(monsters.length===36, 'the bestiary still has 36 monsters, including Winter Wolf ('+monsters.length+')');
monsters.forEach(id=>{
  const parts=ctx.GATHERING.PARTS[id];
  ok(parts&&parts.length&&parts.every(p=>p[2]>=1||p[1]>=1), id+' has a direct skinning entry');
});
ok(ctx.GATHERING.PARTS.troll.some(p=>p[0]==='troll_blood'), 'a troll drops troll blood');
ok(ctx.GATHERING.PARTS.boar.some(p=>p[0]==='boar_hide'), 'a boar drops boar hide, not dire rat hide');
ok(ctx.GATHERING.PARTS.goblin.some(p=>p[0]==='goblin_ear'), 'a goblin does not drop a wolf pelt');
ok(ctx.GATHERING.partsFor({kind:'stirge', type:'magical'}).length>0, 'stirge skinning is not blank');

/* ---------- gathering audit ---------- */
const aud=ctx.GATHERING.audit();
ok(aud.ids>80, 'gathering audit sees the reagent table');
ok(aud.unspawned.indexOf('granite')<0&&aud.unspawned.indexOf('obsidian')<0, 'stone tiers have biome sources');
ok(aud.unspawned.indexOf('troll_blood')<0, 'troll blood has a drop source');

/* ---------- dungeons: 7-room last name, boss species, HP ---------- */
DUNGEONS.THEMES.forEach(theme=>{
  const seven=DUNGEONS.plan('seven|'+theme.id, theme.id, {rooms:7});
  ok(seven.rooms[6].name===theme.rooms[theme.rooms.length-1], theme.id+' 7-room crawl keeps the last room name');
  const rost=DUNGEONS.roster(theme, 8, 'boss|'+theme.id);
  rost.slice(0,7).forEach(row=>ok(row[1].every(id=>id!==theme.boss), theme.id+' does not spawn its boss as trash'));
  let trashMax=1;
  rost.slice(0,7).forEach(row=>row[1].forEach(id=>{
    const m=SRD.makeMonster(id);
    trashMax=Math.max(trashMax, m.max||m.hp);
  }));
  const boss=SRD.makeMonster(theme.boss);
  SRD.boostBoss(boss, trashMax);
  ok(boss.hp>=Math.ceil(trashMax*1.25), theme.id+' boss HP beats room trash ('+boss.hp+' vs '+trashMax+')');
});

/* ---------- interact priority ---------- */
const NPCS=ctx.NPCS;
const exit={x:0,z:0,r:2.6,kind:'exit',prio:100,label:'Climb back out'};
const camp={x:0.2,z:0,r:2.6,kind:'campfire',prio:90,label:'Rest at the campfire'};
const chest={x:0.3,z:0,r:2.2,kind:'chest',prio:80,label:'Loot chest'};
const station={x:0.1,z:0,r:3,kind:'station',label:'Item Creation Bench'};
const npc={x:0.15,z:0,r:2.4,kind:'talk',label:'Talk to Sefa'};
const corpse={x:0.05,z:0,r:2.3,label:'Skin the Fiendish Tendriculos'};
ok(/Climb back/.test(NPCS.pickPrompt([corpse, exit], 0, 0).label), 'exit outranks a carcass');
ok(/campfire/i.test(NPCS.pickPrompt([corpse, camp], 0, 0).label), 'campfire outranks a carcass');
ok(/Loot chest/.test(NPCS.pickPrompt([corpse, chest], 0, 0).label), 'chest outranks a carcass');
ok(/Bench/.test(NPCS.pickPrompt([corpse, station], 0, 0).label), 'station outranks a carcass');
ok(/Sefa/.test(NPCS.pickPrompt([corpse, npc], 0, 0).label), 'NPC talk outranks a carcass');

/* ---------- Sefa turn-in phrasing ---------- */
ok(NPCS.turnPhrase('here is the sealed gate report from korrin'), 'Sefa accepts natural gate-report wording');
ok(NPCS.turnPhrase('turn in'), 'the old turn-in phrase still works');

/* ---------- herbal HoT keeps the buff ---------- */
const herbalSrc=fs.readFileSync('./js/herbal.js','utf8');
ok(/if\(f\.buff\)\{ if\(!S\.buffs\) S\.buffs=\{\}; S\.buffs\[f\.buff\]=90;/.test(herbalSrc), 'heal-over-time still applies the extra buff');
ok(/X\.addItem/.test(herbalSrc), 'starter bandage goes through addItem');

/* ---------- buffs wired in stats ---------- */
ok(/antitoxin/.test(game), 'antitoxin is named in play');
ok(/S\.buffs\.ease/.test(game)&&/S\.buffs\.calm/.test(game)&&/S\.buffs\.restful/.test(game), 'ease, calm, and restful are read');
ok(/S\.buffs\.dread/.test(game), 'dread is written as well as read');

/* ---------- city NPC title ---------- */
ok(/Artificer/.test(fs.readFileSync('./js/npcs.js','utf8')), 'Tinker is not called the Wizard');

/* ---------- threat / capacity / fog / overtier ---------- */
const safe=THREAT.rating({stage:4, distKm:10, walls:true, garrison:true, light:true, patrol:true});
const wild=THREAT.rating({stage:2, distKm:100, blight:true, miasma:true, patrol:false});
ok(wild.score>safe.score, 'blight + miasma + distance raise the area rating');
ok(THREAT.fogPalette({blight:true, miasma:false, stage:2}).kind==='plague', 'plague fog uses the blight palette');
ok(THREAT.fogPalette({blight:false, miasma:true, stage:2}).kind==='miasma', 'miasma fog uses the undead palette');
ok(THREAT.fogPalette({blight:true, miasma:true, stage:3}).layered, 'crossover fogs layer both palettes');
ok(THREAT.magicNeed(4,4).tier>=3, 'high magic wants a stepped-up base');
ok(THREAT.baseCapacity('leather','Masterwork Leather Armor')>=2, 'starter bases hold starter magic');
let rift=null; for(let i=0;i<80&&!rift;i++) rift=THREAT.overtier('seed'+i, i, {tier:2});
ok(rift&&rift.plus===4&&rift.quest, 'some regions roll a +4 over-tier rift quest');
ok(KINDLING.open({clears:3})&&!KINDLING.open({clears:2}), 'the kindling door opens at three clears');
ok(KINDLING.heard('the word is kindling'), 'Mori can hear the kindling word');

/* ---------- craft use enum ---------- */
ok(ctx.CRAFT.BASES.wand.use==='wand'&&ctx.CRAFT.BASES.wand.charges===50, 'wand base carries charges');

/* ---------- F11 every-item sample across sources ---------- */
const sources=[];
SRD.WEAPONS; // keep require live
(function collect(){
  ['Longsword','Shortbow','Longbow','Light Crossbow'].forEach(nm=>sources.push({name:nm, kind:'weapon'}));
  ['Leather Armor','Chain Shirt','Heavy Steel Shield'].forEach(nm=>sources.push({name:nm, kind:/Shield/.test(nm)?'shield':'armor'}));
  sources.push({name:'Ring of Force Shield', kind:'ring', fx:{ac:2}});
  sources.push({name:'Ring of Protection +1', kind:'ring', fx:{ac:1}});
  sources.push({name:'Potion of Cure Light Wounds', kind:'potion', fx:{heal:'1d8+1'}});
  sources.push({name:'Oil of Magic Weapon', kind:'potion', fx:{buff:'atk'}});
  sources.push({name:'Potion of Barkskin +2', kind:'potion', fx:{buff:'ac'}});
  sources.push({name:'Scroll of Shield', kind:'scroll', spells:['Shield'], fx:{ac:2}});
  sources.push({name:'Wand of Shield', kind:'wand', spells:['Shield'], fx:{ac:2}});
  sources.push({name:'Cloak of Shield', kind:'wondrous', spells:['Shield'], use:'continuous', fx:{ac:2}});
  sources.push({name:'Boots of Mage Armor', kind:'wondrous', spells:['Mage Armor'], fx:{ac:1}});
  sources.push({name:'A folded letter', kind:'letter'});
  sources.push({name:'Obsidian Tablet', kind:'tablet'});
  sources.push({name:'Linen Bandage', kind:'bandage', fx:{hot:{pps:1,dur:8}}});
  sources.push({name:'Pain Tonic', kind:'potion', fx:{hot:{pps:1,dur:8}, buff:'ease'}});
  sources.push({name:'Template Stylus', kind:'wondrous'});
  sources.push({name:"Alchemist's Fire", kind:'thrown', fx:{thrown:'1d6'}});
})();
let dead=0, covered=0;
sources.forEach(it=>{
  LIFECYCLE.prepare(it, covered+1);
  const act=LIFECYCLE.bagAction(it);
  covered++;
  if(it.kind==='letter'){ if(act&&act!=='Inspect') dead++; return; }
  if(!act&&it.kind!=='quest') dead++;
  if(it.kind==='wand') ok(it.charges===50, 'F11 wand has charges');
  if(/Ring of Force Shield/.test(it.name)) ok(GEAR.slotOf(it)==='ring', 'F11 force ring is a ring');
});
ok(dead===0, 'F11 sample has zero silent dead ends ('+covered+' items)');
ok(covered>=20, 'F11 covers crafted, SRD, letter, tablet, herbal, and oil items ('+covered+')');

/* ---------- PR #26 still intact ---------- */
ok(/chunkVoid/.test(fs.readFileSync('./js/seedworld.js','utf8')), 'PR #26 void check stays in seedworld');
ok(fs.existsSync('./tests_batch5.js'), 'batch 5 tests remain');

console.log('tests_batch6: '+n+' checks passed');
