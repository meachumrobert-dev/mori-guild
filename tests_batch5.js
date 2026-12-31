/* Batch 5: regions build, legacy dungeon resumes, letters, prompts, skinning, dungeon catch-up.
   Run: node tests_batch5.js */
'use strict';
const fs=require('fs'), vm=require('vm'), assert=require('assert');
let n=0; function ok(cond, msg){ assert.ok(cond, msg); n++; }

const D=require('./js/dungeons.js');
const LETTERS=require('./js/letters.js');
const CREW=require('./js/crew.js');
const ASSEMBLE=require('./js/assemble.js');

const ctx={console};
ctx.window=ctx; ctx.globalThis=ctx; ctx.THREE={};
ctx.document={
  createElement(){ return {style:{}, width:8, height:8, classList:{add(){},remove(){}}, appendChild(){}, setAttribute(){}, getContext(){ return {fillStyle:'', font:'', globalAlpha:1, fillRect(){}, fillText(){}, strokeRect(){}, beginPath(){}, moveTo(){}, lineTo(){}, closePath(){}, arc(){}, fill(){}, stroke(){}}; }}; },
  body:{appendChild(){}, classList:{add(){},remove(){},contains(){return false}}}
};
vm.createContext(ctx);
function load(p){ vm.runInContext(fs.readFileSync(p,'utf8'), ctx, {filename:p}); }
['vendor/three-r170.min.js','js/hero.js','js/planet.js','js/lumber.js','js/ores.js','js/roads.js','js/portals.js','js/grounded.js','js/houses.js','js/recipes.js','js/twospeed.js','js/seedworld.js','js/npcs.js','js/gather.js'].forEach(load);

const scene=new ctx.THREE.Scene();
const reg={};
ctx.PLANET.setSeed('mori');
ctx.SEEDWORLD.init({scene, mobile:true, v2height:()=>0, stage:id=>reg[id]||0, explored:()=>true, guildId:()=>ctx.PLANET.startRegion(), tf:null, siteHook:()=>{}, houseCell:()=>4});
for(let i=0;i<ctx.PLANET.COUNT;i++) reg[i]=4;
function frame(id, guild){
  let threw=null;
  try{ ctx.SEEDWORLD.setFrame(id, !!guild); }catch(e){ threw=e; }
  return threw;
}
const guild=ctx.PLANET.startRegion();
ok(!frame(guild, true)&&!ctx.SEEDWORLD.F.siteError, 'the guild frame builds with no site error');
ctx.SEEDWORLD.F.siteError='stale error';
ok(!frame(20, false)&&ctx.SEEDWORLD.F.siteError==null, 'a stale site error is cleared on the next region');
const F=ctx.SEEDWORLD.F;
ok(F.city&&F.city.name==='Galcrest'&&F.roads.length>0, 'Galcrest has its roads ('+F.roads.length+')');
const keep=(F.colliders.boxes||[]).filter(b=>b.name==='keep')[0];
ok(!!keep&&Math.abs(keep.hw-7.2)<0.01&&Math.abs(keep.hd-6.2)<0.01, 'the keep is a box on the wall, not a round base');
ok(!F.roads.some(r=>Math.hypot(r[2]-r[0], r[3]-r[1])>500), 'region roads are not 900 m spokes');
const names={};
(F.targets||[]).filter(t=>t.kind==='portal').forEach(t=>{ names[t.dest]=(names[t.dest]||0)+1; });
ok(Object.keys(names).every(k=>names[k]===1), 'each waystone destination is listed once');
ok(!frame(0, false)&&!ctx.SEEDWORLD.F.siteError, 'the Corport Coast frame does not throw');
const C=ctx.SEEDWORLD.F;
ok(C.info&&/coast/i.test(C.info.name||''), 'region 0 is a coast ('+(C.info&&C.info.name)+')');
function dry(x,z){ return !ctx.SEEDWORLD.isVoidAt(x,z)&&ctx.SEEDWORLD.heightAt(x,z)>=C.seaY+1.1; }
ok(C.seaY!=null&&dry(C.A.x,C.A.z)&&dry(C.L.x,C.L.z), 'the coastal hub and landing sit on dry land, and the sea level is set');
const sea=ctx.SEEDWORLD.root.children.some(o=>o.position&&Math.abs(o.position.y-C.seaY)<0.05);
ok(sea, 'the coastal frame draws the sea plane');
const stones={};
(C.targets||[]).filter(t=>t.kind==='portal').forEach(t=>{ stones[t.dest]=(stones[t.dest]||0)+1; });
ok(Object.keys(stones).length>=1&&Object.keys(stones).every(k=>stones[k]===1), 'coastal waystones are one per neighbour');

const theme=D.themeById('furnace');
const legacy={tm:new Array(17).fill('halffiend'), dead:[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]};
const back=D.resumeEncounters(legacy, 'mori|The Undercroft', theme);
const count=back.encounters.reduce((s,e)=>s+e[1].length,0);
ok(back.legacy&&back.rooms===8&&count===17&&back.encounters[7][1][0]===theme.boss, 'a legacy run rebuilds the old 17-foe roster');
let idx=0; const rows=[];
back.encounters.forEach(e=>e[1].forEach(()=>{ const i=idx++; rows.push({i, dead:legacy.dead.indexOf(i)>=0, tmpl:legacy.tm[i]}); }));
ok(rows.filter(r=>r.dead).length===16&&rows[16].tmpl==='halffiend'&&!rows[16].dead, 'cleared legacy slots stay clear and the boss keeps its template');
const fresh={rooms:8, tm:[], dead:[]};
const rolled=D.roster(theme, 8, 'mori|The Undercroft');
D.stampRoster(fresh, rolled);
const again=D.resumeEncounters(fresh, 'mori|The Undercroft', theme);
ok(again.stored&&JSON.stringify(again.encounters)===JSON.stringify(fresh.roster), 'a new run stores its roster and resumes that same list');

const bag={seed:'letter-seed', clears:4, inv:[]};
let drops=0, skips=0;
for(let i=0;i<40;i++){ const before=bag.inv.length; LETTERS.fromChest(bag, 'run|'+i); if(bag.inv.length>before) drops++; else skips++; }
const seen={};
bag.inv.forEach(it=>{ seen[it.name]=(seen[it.name]||0)+1; });
ok(drops>0&&skips>0, 'letters drop on some chests and not others ('+drops+' / '+skips+')');
ok(Object.keys(seen).every(k=>seen[k]===1), 'a run does not hold two letters with the same name');

const NPCS=ctx.NPCS;
const oswin={x:0, z:0, r:2.4, kind:'talk', label:'💬 Talk to Warden Oswin Hale · Guild Hall steward'};
const potion={x:0.4, z:0.2, r:2.2, kind:'station', label:'🧪 Buy Potion of Cure Light Wounds (50 gp)'};
const bench={x:1, z:0, r:3.2, kind:'station', label:'🔮 Item Creation Bench'};
const merra={x:1.1, z:0.2, r:2.4, kind:'talk', label:'💬 Talk to Merra Quill · bench artificer'};
const hall={x:0, z:5, r:3, kind:'hall', label:'🏛 Guild Hall (rest: full HP)'};
ok(/Buy Potion/.test(NPCS.pickPrompt([oswin, potion], 0, 0).label), 'the potion stall wins over Oswin');
ok(/Item Creation Bench/.test(NPCS.pickPrompt([merra, bench], 1, 0).label), 'the bench wins over Merra');
ok(/Guild Hall \(rest/.test(NPCS.pickPrompt([oswin, hall], 0, 4).label), 'the Hall rest prompt wins at the door');
ok(/Oswin/.test(NPCS.pickPrompt([oswin], 0, 0).label), 'Oswin can still be talked to when no station is in range');

const G=ctx.GATHERING;
['magmin','fireelem','hellhound','salamander','azer'].forEach(id=>{
  const ids=(G.PARTS[id]||[]).map(p=>p[0]);
  ok(ids.indexOf('fire_gland')<0&&ids.indexOf('ember_core')>=0, id+' drops an ember, not a fire beetle gland');
});
ok(G.PARTS.firebeetle.some(p=>p[0]==='fire_gland'), 'the fire beetle still has its gland');
ok(G.skinLine([])===''&&/Ember Core/.test('down'+G.skinLine(['Ember Core'], {type:'elemental', kind:'magmin'})), 'an empty skin line is omitted, and a real drop is named');

const walk=(x,z)=>z>=-1&&z<=4&&!(x>8&&x<12);
const far={x:0,z:1};
const home=CREW.closeGap(far, {x:20,z:1}, walk, 6);
ok(home.x>far.x&&home.x<=8.05&&walk(home.x, home.z), 'a mate behind in a corridor closes the gap and does not cross the wall');
const blocked=CREW.closeGap({x:0,z:1}, {x:30,z:40}, walk, 8);
ok(walk(blocked.x, blocked.z), 'a catch-up step stays on a walkable tile');

const house=ASSEMBLE.compose(ASSEMBLE.vary('house','roof-seat'));
const top=house.parts.filter(p=>p.kind==='wall').reduce((m,p)=>Math.max(m, p.y+p.sy/2), 0);
ok(Math.abs(top-house.plate)<0.08, 'the wall top meets the roof plate');

console.log('tests_batch5: '+n+' checks passed');
