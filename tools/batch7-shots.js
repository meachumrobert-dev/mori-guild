/* Headless Chrome screenshots for Batch 7. SwiftShader, file://, no CDN. */
'use strict';
const path=require('path'), fs=require('fs');
const puppeteer=require('puppeteer-core');
const out=process.env.SHOTS||'/opt/cursor/artifacts';
fs.mkdirSync(out, {recursive:true});

async function shot(page, file){
  const dest=path.join(out, file);
  await page.screenshot({path:dest});
  console.log('wrote', dest);
}

(async()=>{
  const browser=await puppeteer.launch({
    executablePath:process.env.CHROME||'/usr/bin/google-chrome',
    headless:'new',
    args:['--no-sandbox','--disable-gpu','--disable-http-cache','--use-gl=angle','--use-angle=swiftshader']
  });
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror', e=>errors.push(String(e.message||e)));
  page.on('console', m=>{ if(m.type()==='error') errors.push(m.text()); });
  await page.setViewport({width:1280, height:720});

  await page.goto('file://'+path.join(__dirname,'batch7-preview.html')+'?shot=tinker', {waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__ready);
  await new Promise(r=>setTimeout(r, 700));
  await shot(page, 'batch7-gahlyn-tinker.png');

  await page.goto('file://'+path.join(__dirname,'batch7-preview.html')+'?shot=lineup', {waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__ready);
  await new Promise(r=>setTimeout(r, 700));
  await shot(page, 'batch7-race-lineup.png');

  errors.length=0;
  await page.goto('file://'+path.join(__dirname,'../index.html')+'?phone=0&quality=medium', {waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__g&&window.__g.S);
  await page.evaluate(()=>{ const m=document.getElementById('modal'); if(m) m.classList.remove('open'); });
  await new Promise(r=>setTimeout(r, 900));

  await page.evaluate(()=>{
    const g=window.__g, S=g.S, seed=S.seed||'mori';
    if(!S.worlds) S.worlds={};
    if(!S.worlds[seed]) S.worlds[seed]={reg:{}, exp:{}};
    const w=S.worlds[seed];
    for(let i=0;i<g.PL.COUNT;i++){ w.reg[i]=4; w.exp[i]=1; }
    let land=20;
    for(let i=0;i<g.PL.COUNT;i++){ const inf=g.PL.regionInfo(i); if(inf.isLand&&inf.biome==='grass'&&i!==g.guildId){ land=i; break; } }
    g.travelTo(land);
    const A=(window.SEEDWORLD.F&&window.SEEDWORLD.F.A)||{x:0,z:0};
    g.player.pos.set(A.x+10, 0, A.z+16);
    if(g.setCam) g.setCam(0.7, 0.42, 22);
  });
  await new Promise(r=>setTimeout(r, 1800));
  await shot(page, 'batch7-world-roads-pads.png');

  await page.evaluate(()=>{
    const g=window.__g;
    g.travelTo(g.guildId);
    const spots=[];
    g.scene.traverse(o=>{ if(o.name&&/^trade-/.test(o.name)) spots.push(o); });
    if(spots.length){
      const cx=spots.reduce((s,o)=>s+o.position.x,0)/spots.length;
      const cz=spots.reduce((s,o)=>s+o.position.z,0)/spots.length;
      g.player.pos.set(cx, 0, cz+8);
    } else g.player.pos.set(0, 0, 8);
    if(g.setCam) g.setCam(0.15, 0.95, 26);
  });
  await new Promise(r=>setTimeout(r, 1400));
  await shot(page, 'batch7-town-trades-signs.png');

  const coast=await page.evaluate(()=>{
    const PL=window.PLANET;
    for(let i=0;i<PL.COUNT;i++){ const inf=PL.regionInfo(i); if(inf.isLand&&/coast/i.test(inf.name||'')) return i; }
    return 0;
  });
  await page.evaluate((id)=>{
    const g=window.__g;
    g.travelTo(id);
    const d=(window.SEEDWORLD.F&&window.SEEDWORLD.F.dock)||{x:22,z:8};
    g.player.pos.set(d.x-2, 0, d.z-6);
    if(g.setCam) g.setCam(0.3, 0.5, 18);
  }, coast);
  await new Promise(r=>setTimeout(r, 1800));
  await shot(page, 'batch7-docks-walls.png');

  const hard=errors.filter(e=>!/Failed to load resource|net::ERR_FILE_NOT_FOUND/.test(e));
  if(hard.length) console.log('console errors:', hard.slice(0,8).join(' | '));
  else console.log('0 console errors');
  await browser.close();
})().catch(e=>{ console.error(e); process.exit(1); });
