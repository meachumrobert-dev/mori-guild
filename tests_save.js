/* Old saves load forward. A hard reset keeps memory, knowledge, and the Codex.
   Run: node tests_save.js */
'use strict';
const assert=require('assert');
let n=0; function ok(cond, msg){ assert.ok(cond, msg); n++; }
const SAVE=require('./js/save.js');

const old={
  v:1, gold:140, hp:12, life:3, larpy:8, seed:'bramble',
  inv:[{id:'keep-me', name:'Heirloom Ring', kind:'ring', value:20}],
  structs:[{type:'house', plot:2, seed:3, crooked:false}],
  jobs:[{kind:'build', what:'house'}],
  player:{x:12, z:-4, yaw:1},
  worlds:{bramble:{reg:{1:2}}},
  dun:{'The Undercroft':{tm:['none'], dead:[0,2], open:[1], rested:true, lvl:2}},
  memBook:{mori:[{id:'m1', text:'you like the square', forgotten:false, pinned:true}]},
  bonds:{mori:{xp:12, perk:false}},
  npcMem:{oswin:{met:3, talks:2}},
  lore:{npc_mori:{t:1}},
  codex:['wolf','skeleton'],
  alchemy:{known:{chamomile:[true,false,false,false]}, gather:2, mix:0},
  quests:{dagna_shield:{stage:1}},
  clears:2, crafted:4, reag:{iron_ore:3},
  house:{ritual:true}
};
const rolled={seed:'fresh-9', roadSeed:'road-rolled', bridgeSeed:'bridge-rolled'};
const loaded=Object.assign({}, rolled, JSON.parse(JSON.stringify(old)));
const save=SAVE.migrate(loaded, old);
ok(save.gold===140&&save.hp===12&&save.life===3&&save.larpy===8, 'gold and life survive the migration');
ok(save.inv[0].id==='keep-me'&&save.inv[0].name==='Heirloom Ring', 'the bag is the same bag');
ok(save.structs[0].type==='house'&&save.structs[0].plot===2, 'a built house stays on its plot');
ok(save.jobs[0].what==='house'&&save.player.z===-4&&save.player.x===12, 'the job and the place are kept');
ok(save.seed==='bramble'&&save.roadSeed==='bramble:road'&&save.bridgeSeed==='bramble:bridge', 'an old world keeps its seed and gains derived road and bridge seeds');
ok(save.roadSeed!=='road-rolled'&&save.bridgeSeed!=='bridge-rolled', 'a fresh roll does not replace seeds the old file never stored');
ok(save.worlds.bramble.reg[1]===2, 'explored regions stay explored');
const dun=save.dun['The Undercroft'];
ok(dun.dead.join()==='0,2'&&dun.open.join()==='1'&&dun.rested===true&&dun.lvl===2&&dun.tm[0]==='none', 'dungeon progress is not rewritten');
ok(dun.layoutSeed==='bramble|The Undercroft', 'an old crawl gets a stable layout seed');
ok(save.memBook.mori[0].text==='you like the square'&&save.memBook.mori[0].pinned===true, 'Mori\'s memory is still there');
ok(save.bonds.mori.xp===12&&save.npcMem.oswin.met===3&&save.lore.npc_mori.t===1, 'bonds, talks, and lore cards stay');
ok(save.codex.seen.wolf===1&&save.codex.seen.skeleton===1, 'an old codex list becomes discovered pages');
ok(save.alchemy.known.chamomile[0]===true&&save.alchemy.gather===2, 'what you learned to brew is kept');
ok(save.quests.dagna_shield.stage===1&&save.clears===2&&save.crafted===4&&save.reag.iron_ore===3&&save.house.ritual===true, 'quests, clears, and the house are not dropped');
ok(save.saveV===SAVE.VERSION, 'the save is stamped with the current version');
const again=SAVE.migrate(JSON.parse(JSON.stringify(save)));
ok(again.roadSeed===save.roadSeed&&again.dun['The Undercroft'].dead.join()==='0,2'&&again.codex.seen.wolf===1, 'migrating twice does not move the world or the book');

const themed={seed:'bramble', roadSeed:'bramble:road', bridgeSeed:'bramble:bridge', dun:{crypt:{dead:[4], open:[], theme:'crypt', layoutSeed:'kept'}}};
const keptTheme=SAVE.migrate(themed);
ok(keptTheme.dun.crypt.theme==='crypt'&&keptTheme.dun.crypt.layoutSeed==='kept'&&keptTheme.dun.crypt.dead[0]===4, 'a theme the save already chose is left alone');

const mind=SAVE.mindOf(save);
const fresh={seed:'world-2', roadSeed:'road-2', bridgeSeed:'bridge-2', gold:60, inv:[], memBook:{}, bonds:{}, lore:{}, codex:{seen:{}}, alchemy:{known:{}}};
SAVE.applyMind(fresh, mind);
ok(fresh.gold===60&&fresh.inv.length===0&&fresh.seed==='world-2'&&fresh.roadSeed==='road-2', 'a new world does not inherit the old pack or the old seeds');
ok(fresh.memBook.mori[0].text==='you like the square'&&fresh.bonds.mori.xp===12, 'Mori\'s memory comes back from the separate store');
ok(fresh.lore.npc_mori.t===1&&fresh.alchemy.known.chamomile[0]===true, 'player knowledge comes back from the separate store');
ok(fresh.codex.seen.wolf===1&&fresh.codex.seen.skeleton===1, 'the Codex comes back from the separate store');
ok(SAVE.applyMind({gold:1, memBook:{old:true}}, null).memBook.old===true, 'forgetting everything does not copy a mind back in');

console.log('tests_save: '+n+' checks passed');
