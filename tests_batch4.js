/* Batch 4: ring slot, brew bill, legacy potions, dungeon reuse roll, letters, Seedfall data.
   Run: node tests_batch4.js */
'use strict';
const assert=require('assert');
let n=0; function ok(cond, msg){ assert.ok(cond, msg); n++; }
global.window=global;
require('./js/srd.js');
const GEAR=require('./js/gear.js');
const SAVE=require('./js/save.js');
const D=require('./js/dungeons.js');
const LETTERS=require('./js/letters.js');
const SEED=require('./js/seedfall.js');

const ring=GEAR.slotOf({name:'Ring of Force Shield', kind:'ring'});
ok(ring==='ring', 'Ring of Force Shield is a ring, not a shield');
ok(GEAR.slotOf({name:'+1 Heavy Wooden Shield', kind:'shield'})==='off', 'a shield still uses the off hand');

const old=SAVE.migrate({v:1, seed:'keep', inv:[{name:'Potion of Cure Light Wounds', fx:{regen:1}, value:1}]});
const bot=old.inv[0];
ok(bot.fx.heal==='1d8+1'&&bot.value===50&&!bot.fx.regen, 'a legacy cure light bottle migrates to a heal');
ok(SAVE.migrate({v:1, seed:'old'}).mode==='classic', 'a save with no mode loads as Classic');
const kept=SAVE.migrate({v:1, seed:'ship', mode:'seedfall', skin:'fantasy', ship:{food:3}});
ok(kept.mode==='seedfall'&&kept.skin==='fantasy'&&kept.ship.food===3, 'Seedfall fields survive a load');

const low=D.rollRun(2, 'a');
const high=D.rollRun(8, 'b');
ok(low.rooms>=3&&low.rooms<=5&&low.el<=3, 'a low-level run is a small dungeon');
ok(high.rooms>=5&&high.rooms<=8&&high.el>=10&&high.el<=14, 'a higher run rolls medium to large and party level +2 to +6');
const layout=D.plan('mori|The Undercroft', null, {rooms:6});
const again=D.roster(layout.theme, layout.rooms.length, 'mori|The Undercroft|run|2');
ok(again.length===layout.rooms.length&&again[again.length-1][1][0]===layout.theme.boss, 'a stored layout can take a new roster');
ok(D.plan('mori|The Undercroft').rooms.length===8, 'a fresh plan with no size still builds the long crawl');

const S={seed:'letter-seed', clears:0, inv:[]};
let found=null;
for(let i=0;i<12;i++){ S.clears=i; S.inv=[]; const note=LETTERS.fromChest(S); if(note){ found=note; break; } }
ok(!!found&&LETTERS.NOTES.some(n=>n.name===found.name), 'a chest can hold an invented heirloom letter');
ok(!/classified|jefferies|adamantium/i.test(JSON.stringify(LETTERS.pages())), 'letters stay invented and inside the naming rules');

ok(SEED.SKINS.scifi.bay!==SEED.SKINS.fantasy.bay, 'the two skins name the same bay differently');
ok(SEED.DECKS.length>=7&&SEED.deck('bridge')&&SEED.deck('hold')&&SEED.deck('crawl'), 'the hub has the starter decks');
ok(SEED.floorAt(SEED.deck('bridge').x, SEED.deck('bridge').z)===SEED.PAD, 'a deck has a walkable floor');
ok(SEED.floorAt(0,0)==null, 'outside the ship the ground is the world');
const pages=SEED.pages();
ok(pages.some(p=>/Q = m/.test(p.body))&&pages.some(p=>/Δv/.test(p.body)), 'the codex carries the starter formulas');
ok(pages.some(p=>/Adamant \(Ad\)/.test(p.title))&&!pages.some(p=>/adamantium/i.test(p.title+p.body)), 'the metal is adamant, symbol Ad');
ok(pages.some(p=>p.tag==='[STORY]'&&/pipe/.test(p.body)), 'the Gate Core is tagged story and is a pipe');
ok(pages.some(p=>/Service crawlway|crawl/i.test(p.title+p.body)||SEED.SKINS.scifi.crawl==='Service crawlway'), 'the crawlway keeps its own name');
const ship=SEED.freshSupplies();
SEED.tick(ship, 10);
ok(ship.food<80&&ship.water<80&&ship.fuel<60, 'supplies fall with time');
const away=SEED.targets({skin:'scifi', ship:{away:{seed:'x'}}});
const home=SEED.targets({skin:'fantasy', ship:{}});
ok(away.some(t=>t.kind==='return')&&home.some(t=>t.kind==='launch')&&home.some(t=>t.kind==='codex'), 'the bay launches, and an away mission can return');

console.log('tests_batch4: '+n+' checks passed');
