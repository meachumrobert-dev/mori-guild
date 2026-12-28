/* Dungeon themes. The map is about twice the old Undercroft.
   A seed picks the theme, so a new world is a different crawl.
   Monster names follow the D&D 3.5 SRD. The layout is ours. */
(function(root){
'use strict';
function hash(str){ let h=2166136261; const s=String(str==null?'mori':str); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function unit(n){ let a=n|0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }
const THEMES=[
  {id:'crypt', name:'Undead crypt', wall:'#4a4558', floor:'#2a2630', light:'#c9b27a', prop:'bones',
    rooms:['Gate of Bones','Ossuary','Veiled Nave','Priest Hole','Reliquary','Barrow Hall','King\'s Rest','Wraith Stair'],
    bands:[['skeleton','skeleton','zombie'],['ghoul','skeleton','zombie'],['wight','ghoul','shadow'],['wight','shadow','mummy']],
    boss:'wraith'},
  {id:'caves', name:'Beast caves', wall:'#5a5348', floor:'#3a342c', light:'#e0a060', prop:'nest',
    rooms:['Den Mouth','Rat Hollow','Wolf Run','Bear Shelf','Lizard Pool','Dire Bend','Owlbear Lair','The Deep Den'],
    bands:[['direrat','wolf','boar'],['wolf','blackbear','monitor'],['direwolf','boar','blackbear'],['direwolf','owlbear','monitor']],
    boss:'owlbear'},
  {id:'ruins', name:'Overgrown ruins', wall:'#4a5840', floor:'#2e3828', light:'#b6d48a', prop:'moss',
    rooms:['Fallen Gate','Vine Court','Root Cellar','Bird Stair','Moss Nave','Thorn Hall','Mound','Heartroot'],
    bands:[['wolf','stirge','boar'],['stirge','spider','boar'],['shambler','spider','wolf'],['tendriculos','shambler','boar']],
    boss:'shambler'},
  {id:'warren', name:'Goblin warren', wall:'#5a4030', floor:'#3a2a22', light:'#ffb060', prop:'crate',
    rooms:['Sentry Hole','Cook Den','Worg Kennel','Scrap Hall','Hobgoblin Watch','Bugbear Nest','Captain\'s Room','The Deep Warren'],
    bands:[['goblin','goblin','direrat'],['goblin','hobgoblin','worg'],['hobgoblin','bugbear','worg'],['bugbear','hobgoblin','worg']],
    boss:'hobcaptain'},
  {id:'sewers', name:'Vermin sewers', wall:'#3a4038', floor:'#243028', light:'#8fd0a0', prop:'pipe',
    rooms:['Grate','Sluice','Beetle Pipe','Web Cistern','Cube Channel','Jelly Sump','Ooze Well','Pudding Pit'],
    bands:[['direrat','firebeetle','centipede'],['spider','centipede','firebeetle'],['gelcube','spider','ochrejelly'],['ochrejelly','gelcube','spider']],
    boss:'blackpudding'},
  {id:'furnace', name:'Fire depths', wall:'#4a3028', floor:'#2a1814', light:'#ff7a3a', prop:'fire',
    rooms:['Ash Gate','Cinder Hall','Beetle Kiln','Magmin Stair','Hound Run','Azer Forge','Salamander Bend','Elemental Heart'],
    bands:[['firebeetle','magmin','hellhound'],['azer','hellhound','magmin'],['salamander','azer','hellhound'],['salamander','azer','fireelem']],
    boss:'fireelem'}
];
function pick(seed){ return THEMES[hash(String(seed))%THEMES.length].id; }
const BIOME_THEME={desert:'furnace', beach:'sewers', swamp:'sewers', snow:'caves', tundra:'caves', mountain:'caves', taiga:'caves', forest:'ruins', jungle:'warren', grass:'crypt', savanna:'warren', steppe:'warren'};
function pickBiome(seed, biome){
  const base=BIOME_THEME[biome]||pick(seed);
  const alt=THEMES[hash(String(seed)+'|alt')%THEMES.length].id;
  return hash(String(seed)+'|mix')%5===0?alt:base;
}
function roomName(theme, i, roomN){
  const names=(theme&&theme.rooms)||['Room'];
  if(roomN<=1) return names[names.length-1];
  if(i===0) return names[0];
  if(i===roomN-1) return names[names.length-1];
  const idx=Math.max(1, Math.min(names.length-2, Math.round(i*(names.length-1)/(roomN-1))));
  return names[idx]||names[Math.min(i, names.length-1)];
}
function trashBands(theme, party){
  theme=typeof theme==='string'?themeById(theme):(theme||THEMES[0]);
  const bands=theme.bands.map(b=>b.filter(id=>id!==theme.boss));
  const lv=party|0;
  if(lv>=12){
    if(theme.id==='crypt') return [['ghoul','wight','shadow'],['wight','shadow','mummy'],['wight','mummy','shadow'],['mummy','wight','ghoul']];
    if(theme.id==='sewers') return [['spider','ochrejelly','gelcube'],['gelcube','ochrejelly','spider'],['ochrejelly','gelcube','centipede'],['ochrejelly','gelcube','spider']];
    if(theme.id==='warren') return [['hobgoblin','bugbear','worg'],['bugbear','hobgoblin','worg'],['bugbear','worg','hobgoblin'],['bugbear','hobgoblin','worg']];
  }
  return bands.map(b=>b.length?b:theme.bands[0].filter(id=>id!==theme.boss));
}
function themeById(id){ return THEMES.filter(t=>t.id===id)[0]||THEMES[0]; }
function carve(grid,x0,y0,x1,y1){
  const H=grid.length, W=grid[0].length;
  const xa=Math.max(1,Math.min(x0,x1)), xb=Math.min(W-2,Math.max(x0,x1));
  const ya=Math.max(1,Math.min(y0,y1)), yb=Math.min(H-2,Math.max(y0,y1));
  for(let y=ya;y<=yb;y++) for(let x=xa;x<=xb;x++) grid[y][x]=0;
}
function plan(seed, themeId, opt){
  seed=String(seed==null?'mori':seed);
  opt=opt||{};
  const roomN=Math.max(3, Math.min(8, opt.rooms||8));
  const theme=themeById(themeId||pick(seed));
  const Wt=28, Ht=roomN>=8?96:roomN*11+12;
  const grid=[]; for(let y=0;y<Ht;y++) grid.push(new Array(Wt).fill(1));
  const rooms=[];
  let y=Ht-5;
  for(let i=0;i<roomN;i++){
    const wide=i===0||i===roomN-1;
    const w=wide?11:8, h=wide?8:7;
    const x0=(i%2===0)?3:(Wt-3-w);
    const y1=y, y0=Math.max(2, y-h+1);
    rooms.push({x0:x0, y0:y0, x1:x0+w-1, y1:y1, name:roomName(theme, i, roomN)});
    carve(grid,x0,y0,x0+w-1,y1);
    if(i){
      const prev=rooms[i-1];
      const xA=Math.floor((prev.x0+prev.x1)/2);
      const xB=Math.floor((x0+x0+w-1)/2);
      const yMid=Math.floor((prev.y0+y1)/2);
      carve(grid,xA,yMid,xA+1,prev.y0-1);
      carve(grid,Math.min(xA,xB),yMid,Math.max(xA,xB)+1,yMid+1);
      carve(grid,xB,y1+1,xB+1,yMid+1);
    }
    y=y0-4;
  }
  const camps=[];
  [2,5].forEach(i=>{
    if(i>=rooms.length) return;
    const r=rooms[i];
    const left=r.x0<Wt/2;
    const cx=left?r.x1+1:r.x0-3;
    const cy=Math.floor((r.y0+r.y1)/2)-1;
    carve(grid,cx,cy,cx+2,cy+2);
    carve(grid,left?r.x1:cx+2,cy+1,left?cx:r.x0,cy+1);
    camps.push([cx+1, cy+1]);
  });
  const last=rooms.length-1;
  const chests=[{room:1,big:false},{room:3,big:false},{room:5,big:false},{room:6,big:false}].filter(c=>c.room<last).concat([{room:last,big:true}]);
  const encounters=roster(theme, rooms.length, seed);
  return {theme:theme, Wt:Wt, Ht:Ht, grid:grid, rooms:rooms, camps:camps, chests:chests, encounters:encounters};
}
function rollRun(party, salt){
  party=party|0||1;
  salt=String(salt==null?'run':salt);
  const ru=unit(hash(salt+'|rooms')), eu=unit(hash(salt+'|el'));
  if(party<=4) return {rooms:3+Math.floor(ru*3), el:party+Math.floor(eu*2), size:'small'};
  const rooms=5+Math.floor(ru*4);
  return {rooms:rooms, el:party+2+Math.floor(eu*5), size:rooms>=7?'large':'medium'};
}
function roster(theme, n, salt){
  theme=typeof theme==='string'?themeById(theme):(theme||THEMES[0]);
  const rooms=n||8;
  const out=[];
  for(let i=0;i<rooms;i++){
    if(i===rooms-1){ out.push([i,[theme.boss]]); continue; }
    const bands=trashBands(theme, (typeof salt==='object'?0:0));
    const band=bands[hash(String(salt)+'|band|'+i)%bands.length];
    const count=2+(hash(String(salt)+'|n|'+i)%2);
    const list=[];
    for(let k=0;k<count;k++) list.push(band[hash(String(salt)+'|m|'+i+'|'+k)%band.length]);
    out.push([i,list]);
  }
  return out;
}
function legacyRoster(theme, seed){
  theme=typeof theme==='string'?themeById(theme):(theme||THEMES[0]);
  seed=String(seed==null?'mori':seed);
  const rooms=8, out=[];
  for(let i=0;i<rooms;i++){
    if(i===rooms-1){ out.push([i,[theme.boss]]); continue; }
    const band=theme.bands[Math.min(theme.bands.length-1, Math.floor(i*theme.bands.length/(rooms-1)))];
    const n=i>4?3:2;
    const list=[];
    for(let k=0;k<n;k++) list.push(band[hash(seed+'|'+i+'|'+k)%band.length]);
    out.push([i,list]);
  }
  return out;
}
function resumeEncounters(ds, seed, theme){
  if(ds&&ds.roster&&ds.roster.length) return {rooms:ds.rooms||ds.roster.length, encounters:ds.roster, legacy:false, stored:true};
  if(ds&&ds.rooms==null&&!ds.roster) return {rooms:8, encounters:legacyRoster(theme, seed), legacy:true, stored:false};
  return null;
}
function stampRoster(ds, encounters){
  if(!ds||ds.roster) return ds;
  ds.roster=(encounters||[]).map(e=>[e[0], (e[1]||[]).slice()]);
  return ds;
}
function walkable(plan){
  const g=plan.grid, H=g.length, W=g[0].length;
  const seen=[]; for(let y=0;y<H;y++) seen.push(new Array(W).fill(0));
  const start=plan.rooms[0];
  const q=[[Math.floor((start.x0+start.x1)/2), Math.floor((start.y0+start.y1)/2)]];
  seen[q[0][1]][q[0][0]]=1;
  for(let i=0;i<q.length;i++){
    const x=q[i][0], y=q[i][1];
    [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{
      const nx=x+dx, ny=y+dy;
      if(g[ny]&&g[ny][nx]===0&&!seen[ny][nx]){ seen[ny][nx]=1; q.push([nx,ny]); }
    });
  }
  const rooms=plan.rooms.every(r=>seen[Math.floor((r.y0+r.y1)/2)][Math.floor((r.x0+r.x1)/2)]);
  const camps=plan.camps.every(c=>seen[c[1]]&&seen[c[1]][c[0]]);
  return rooms&&camps;
}
root.DUNGEONS={THEMES, pick, pickBiome, themeById, plan, rollRun, roster, legacyRoster, resumeEncounters, stampRoster, walkable, hash, roomName, trashBands};
if(typeof module!=='undefined'&&module.exports) module.exports=root.DUNGEONS;
})(typeof window!=='undefined'?window:globalThis);
