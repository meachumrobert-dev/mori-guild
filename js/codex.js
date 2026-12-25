/* The tablet's codex. A page stays dark until the world has shown it to you. */
(function(root){
'use strict';
const CATS={
  spells:{label:'Spells', sub:['abjuration','conjuration','divination','enchantment','evocation','illusion','necromancy','transmutation']},
  races:{label:'Races', sub:['peoples']},
  items:{label:'Items', sub:['materials','goods']},
  stations:{label:'Stations', sub:['craft']},
  jobs:{label:'Jobs', sub:['buildings']},
  bestiary:{label:'Bestiary', sub:['beasts']}
};
const PAGES={
  wolf:{cat:'bestiary', sub:'beasts', name:'Wolf', text:'A pack animal. It tests fences and runs when the light finds it.', level:1},
  direrat:{cat:'bestiary', sub:'beasts', name:'Dire rat', text:'Mean, numerous, and fond of granaries.', level:1},
  bog_iron_ore:{cat:'items', sub:'materials', name:'Bog iron ore', text:'Wet-ground iron. The first metal.', level:0},
  oak_log:{cat:'items', sub:'materials', name:'Oak log', text:'Beams, planks, charcoal, or the hearth.', level:0},
  guild_hall:{cat:'jobs', sub:'buildings', name:'Guild hall', text:'Where the town keeps its name and its rest.', level:0},
  bloomery:{cat:'stations', sub:'craft', name:'Bloomery', text:'Ore and charcoal become a bloom.', level:1},
  human:{cat:'races', sub:'peoples', name:'Humaen', text:'Short lives, quick towns, restless trade. Drifted from Human.', level:0},
  elf:{cat:'races', sub:'peoples', name:'Ael\'fyn', text:'Long-lived folk of star lore. Drifted from Elven.', level:0},
  dwarf:{cat:'races', sub:'peoples', name:'Dorv\'in', text:'Stone and forge. Drifted from Dwarven.', level:0},
  gnome:{cat:'races', sub:'peoples', name:'Nho\'m', text:'Small makers. Drifted from Gnome.', level:0},
  halfelf:{cat:'races', sub:'peoples', name:'Haelf\'yn', text:'A mixed road people. Drifted from Half-elf.', level:0},
  halforc:{cat:'races', sub:'peoples', name:'Haelf\'orkh', text:'Broad and stubborn. Drifted from Half-orc.', level:0},
  halfling:{cat:'races', sub:'peoples', name:'Haef\'lyng', text:'Hearth folk. Drifted from Halfling.', level:0},
  catfolk:{cat:'races', sub:'peoples', name:'Catr\'raan', text:'Cat folk of Robert\'s world. Drifted from Catfolk.', level:0},
  undeadcat:{cat:'races', sub:'peoples', name:'Undead Catr\'raan', text:'The grave-kept cat folk. Drifted from Undead Catfolk.', level:0},
  gahlyn:{cat:'races', sub:'peoples', name:'Gahlyn', text:'Playable goblin-kin, including techmancers. Drifted from Goblin.', level:0},
  prestidigitation:{cat:'spells', sub:'transmutation', name:'Prestidigitation', text:'A cantrip of small shows. Flavor, not a fireball.', school:'transmutation', level:0},
  skeleton:{cat:'bestiary', sub:'beasts', name:'Humaen skeleton', text:'Bones with a sword. It does not breathe.', level:1},
  zombie:{cat:'bestiary', sub:'beasts', name:'Humaen zombie', text:'Slow undead. It keeps coming.', level:1},
  grayooze:{cat:'bestiary', sub:'beasts', name:'Gray ooze', text:'The Undercroft boss. Acid, and no armor to speak of.', level:3},
  monitor:{cat:'bestiary', sub:'beasts', name:'Monitor lizard', text:'A big reptile of warm coasts and swamps.', level:2},
  firebeetle:{cat:'bestiary', sub:'beasts', name:'Giant fire beetle', text:'A glowing vermin. The glands burn.', level:1},
  ghoul:{cat:'bestiary', sub:'beasts', name:'Ghoul', text:'Hungry undead. It paralyzes with a touch.', level:2},
  wight:{cat:'bestiary', sub:'beasts', name:'Wight', text:'A grave lord. Its blow drains.', level:3},
  shadow:{cat:'bestiary', sub:'beasts', name:'Shadow', text:'A patch of dark that hates the light.', level:3},
  mummy:{cat:'bestiary', sub:'beasts', name:'Mummy', text:'Wrapped dead. Despair walks with it.', level:5},
  wraith:{cat:'bestiary', sub:'beasts', name:'Wraith', text:'Incorporeal undead. A crypt\'s last keeper.', level:5},
  boar:{cat:'bestiary', sub:'beasts', name:'Boar', text:'A charging animal. It does not turn.', level:2},
  blackbear:{cat:'bestiary', sub:'beasts', name:'Black bear', text:'A cave bear, smaller than its dire kin.', level:2},
  direwolf:{cat:'bestiary', sub:'beasts', name:'Dire wolf', text:'A wolf the size of a pony.', level:3},
  owlbear:{cat:'bestiary', sub:'beasts', name:'Owlbear', text:'Beak, claws, and no interest in talk.', level:4},
  stirge:{cat:'bestiary', sub:'beasts', name:'Stirge', text:'A flying pest that drinks blood.', level:1},
  spider:{cat:'bestiary', sub:'beasts', name:'Monstrous spider', text:'Webs and a venomous bite.', level:2},
  shambler:{cat:'bestiary', sub:'beasts', name:'Shambling mound', text:'A heap of rotting plants that walks.', level:6},
  tendriculos:{cat:'bestiary', sub:'beasts', name:'Tendriculos', text:'A plant with a mouth. It swallows.', level:6},
  goblin:{cat:'bestiary', sub:'beasts', name:'Gahlyn', text:'Small, numerous, and fond of ambush. Drifted from Goblin.', level:1},
  hobgoblin:{cat:'bestiary', sub:'beasts', name:'Hob\'gahlyn', text:'A drilled gahlyn-kin. It keeps formation.', level:2},
  bugbear:{cat:'bestiary', sub:'beasts', name:'Bugr\'bar', text:'A lurking gahlyn-kin, bigger than it looks.', level:3},
  worg:{cat:'bestiary', sub:'beasts', name:'Worg', text:'A wicked wolf that serves goblinoids.', level:2},
  hobcaptain:{cat:'bestiary', sub:'beasts', name:'Hob\'gahlyn Captain', text:'The warren\'s officer.', level:4},
  centipede:{cat:'bestiary', sub:'beasts', name:'Monstrous centipede', text:'A venomous vermin of damp stone.', level:1},
  gelcube:{cat:'bestiary', sub:'beasts', name:'Gelatinous cube', text:'A clear ooze that fills a corridor.', level:3},
  ochrejelly:{cat:'bestiary', sub:'beasts', name:'Ochre jelly', text:'A splitting ooze. It eats metal and flesh.', level:4},
  blackpudding:{cat:'bestiary', sub:'beasts', name:'Black pudding', text:'The sewer\'s worst ooze. Acid all the way down.', level:6},
  hellhound:{cat:'bestiary', sub:'beasts', name:'Hell hound', text:'A fire-breathing hound of the depths.', level:3},
  magmin:{cat:'bestiary', sub:'beasts', name:'Magmin', text:'A small elemental of magma.', level:3},
  azer:{cat:'bestiary', sub:'beasts', name:'Azer', text:'A dwarf-like elemental of brass and flame.', level:2},
  salamander:{cat:'bestiary', sub:'beasts', name:'Salamander', text:'Snake-bodied, and hot enough to forge.', level:6},
  fireelem:{cat:'bestiary', sub:'beasts', name:'Fire elemental', text:'Living flame. The heart of a furnace.', level:6},
  troll:{cat:'bestiary', sub:'beasts', name:'Troll', text:'A large giant. It regenerates unless the wound was fire or acid. One hides under a normal bridge and climbs out if you come close. Rarely a small bridge is the troll.', level:5}
};
function fresh(){ return {seen:{}}; }
function discover(book, id){
  book=book||fresh();
  if(!book.seen) book.seen={};
  if(PAGES[id]) book.seen[id]=1;
  return book;
}
function list(book, cat){
  book=book||fresh();
  return Object.keys(PAGES).filter(id=>{
    const p=PAGES[id];
    if(cat&&p.cat!==cat) return false;
    return !!(book.seen&&book.seen[id]);
  }).map(id=>Object.assign({id}, PAGES[id]));
}
function hidden(book){
  book=book||fresh();
  return Object.keys(PAGES).filter(id=>!(book.seen&&book.seen[id])).length;
}
root.CODEX={CATS, PAGES, fresh, discover, list, hidden, star:['connected','roleplay']};
if(typeof module!=='undefined'&&module.exports) module.exports=root.CODEX;
})(typeof window!=='undefined'?window:globalThis);
