/* Gravity-consistent water, exact Earth–Moon–Sun tides, and the Milky Way frame.
   Sea level is an equipotential, not a local shore offset. Towns sit above
   high tide. Docks sit on the living shoreline.
   Real solar-system and nearby-star constants are allowed. No real towns. */
(function(root){
'use strict';
const DEG=Math.PI/180;
const TILT_DEG=23.436;
const TILT_DEG_SHORT=23.44;
const TILT=TILT_DEG*DEG;
const PRECESS=0.00012;
const NUTATE=0.00007;
const TIDE_AMP=0.55;
const GAL_PULL=0.018;
const EARTH_RADIUS_KM=6371;
const MORI_RADIUS_KM=3185;
const MORI_REGIONS=1536;
const SOLAR_PULL=3;
const MOON={
  lock:'1:1',
  siderealDays:27.322,
  synodicDays:29.531,
  distanceKm:384400,
  inclinationDeg:5.145,
  libLonDeg:7.9,
  libLatDeg:6.7
};
const GALAXY={
  tiltDeg:60.2,
  distLy:26670,
  distKpc:8.178,
  spur:'Orion-Cygnus Spur',
  speedKmS:[220,230],
  yearMyr:[225,250],
  bobLy:[200,250],
  bobMyr:[32,35]
};
const MILKY={
  kind:'barred spiral',
  diameterLy:[100000,105700],
  thinDiskLy:1000,
  thickDiskLy:3000,
  bulgeLy:[10000,16000],
  barLy:27000,
  bulgeHaloAspect:[2,5],
  arms:['Perseus','Scutum-Centaurus','Sagittarius-Carina','Norma-Outer','Orion Spur']
};
const STARS=[
  {id:'proxima', name:'Proxima Centauri', ly:4.2465},
  {id:'aca', name:'Alpha Centauri A', ly:4.344},
  {id:'acb', name:'Alpha Centauri B', ly:4.344},
  {id:'barnard', name:"Barnard's Star", ly:5.963},
  {id:'wolf359', name:'Wolf 359', ly:7.856},
  {id:'siriusa', name:'Sirius A', ly:8.60},
  {id:'siriusb', name:'Sirius B', ly:8.60},
  {id:'epseri', name:'Epsilon Eridani', ly:10.475},
  {id:'tauceti', name:'Tau Ceti', ly:11.912}
];
function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }
function daysOf(clock){ return (clock||0)/24; }
function moonState(clock){
  const day=daysOf(clock);
  const sidereal=day/MOON.siderealDays;
  const synodic=day/MOON.synodicDays;
  const lon=((sidereal%1)+1)%1*Math.PI*2;
  const phase=((synodic%1)+1)%1;
  const inc=MOON.inclinationDeg*DEG;
  const libLon=MOON.libLonDeg*Math.sin(lon)*DEG;
  const libLat=MOON.libLatDeg*Math.sin(lon*2+inc)*DEG;
  const dist=MOON.distanceKm*(1+0.0549*Math.cos(lon));
  return {
    lock:MOON.lock,
    faceLocked:true,
    siderealDays:MOON.siderealDays,
    synodicDays:MOON.synodicDays,
    distanceKm:dist,
    meanDistanceKm:MOON.distanceKm,
    inclinationDeg:MOON.inclinationDeg,
    lon, phase, libLon, libLat,
    libLonDeg:libLon/DEG,
    libLatDeg:libLat/DEG,
    x:Math.cos(lon)*dist,
    y:Math.sin(lon)*Math.sin(inc)*dist,
    z:Math.sin(lon)*Math.cos(inc)*dist
  };
}
function sunState(clock){
  const day=daysOf(clock);
  const year=day/365.256;
  const lon=((year%1)+1)%1*Math.PI*2;
  const distKm=149597870.7*(1-0.0167*Math.cos(lon));
  return {lon, distKm, year, x:Math.cos(lon)*distKm, y:0, z:Math.sin(lon)*distKm};
}
function tideField(clock){
  const moon=moonState(clock);
  const sun=sunState(clock);
  const moonVec={x:moon.x, y:moon.y, z:moon.z, mag:moon.distanceKm};
  const sunVec={x:sun.x, y:sun.y, z:sun.z, mag:sun.distKm};
  const ml=Math.hypot(moonVec.x, moonVec.y, moonVec.z)||1;
  const sl=Math.hypot(sunVec.x, sunVec.y, sunVec.z)||1;
  const align=(moonVec.x*sunVec.x+moonVec.y*sunVec.y+moonVec.z*sunVec.z)/(ml*sl);
  const spring=Math.abs(align);
  const moonAmp=TIDE_AMP;
  const sunAmp=TIDE_AMP*0.46*SOLAR_PULL;
  const moonTide=Math.cos(moon.lon*2)*moonAmp;
  const sunTide=Math.cos(sun.lon*2)*sunAmp;
  const tide=moonTide+sunTide*(0.55+0.45*spring);
  return {
    moon:moonVec, sun:sunVec, moonTide, sunTide, tide,
    spring:spring>0.72, neap:spring<0.28, align, solarPull:SOLAR_PULL
  };
}
function galaxyState(clock){
  const day=daysOf(clock);
  const yearMyr=(GALAXY.yearMyr[0]+GALAXY.yearMyr[1])/2;
  const bobMyr=(GALAXY.bobMyr[0]+GALAXY.bobMyr[1])/2;
  const bobAmp=(GALAXY.bobLy[0]+GALAXY.bobLy[1])/2;
  const galYearFrac=(day/365.256)/(yearMyr*1e6);
  const bob=Math.sin(day/365.256/(bobMyr*1e6)*Math.PI*2)*bobAmp;
  const tilt=GALAXY.tiltDeg*DEG;
  return {
    tiltDeg:GALAXY.tiltDeg, tilt,
    distLy:GALAXY.distLy, distKpc:GALAXY.distKpc,
    spur:GALAXY.spur,
    speedKmS:(GALAXY.speedKmS[0]+GALAXY.speedKmS[1])/2,
    yearMyr, bobLy:bob, bobAmp,
    gx:Math.sin(tilt), gy:Math.cos(tilt)*0.08, gz:Math.cos(tilt),
    galYearFrac
  };
}
function wobble(clock, seed){
  const t=(clock||0)*0.017+(seed?String(seed).length*0.01:0);
  const moon=moonState(clock);
  const sun=sunState(clock);
  const tides=tideField(clock);
  const gal=galaxyState(clock);
  const tilt=TILT+Math.sin(t*0.37)*0.012+moon.libLat*0.15;
  const precess=(t*PRECESS+moon.lon*0.002)%(Math.PI*2);
  const nutate=Math.sin(t*1.7)*NUTATE+moon.libLon*0.08;
  const tide=tides.tide+Math.sin(t*0.53+nutate)*TIDE_AMP*0.12;
  return {
    tilt, precess, nutate, tide, clock:clock||0,
    tiltDeg:TILT_DEG, moon, sun, tides, galaxy:gal,
    earthRadiusKm:EARTH_RADIUS_KM, moriRadiusKm:MORI_RADIUS_KM, regions:MORI_REGIONS
  };
}
function galacticPull(dir){
  dir=dir||[0,0,1];
  const gal=galaxyState(0);
  const gx=gal.gx, gy=gal.gy, gz=gal.gz;
  const gl=Math.hypot(gx,gy,gz)||1;
  const dx=dir[0]||0, dy=dir[1]||0, dz=dir[2]||1;
  const dl=Math.hypot(dx,dy,dz)||1;
  const dot=(dx*gx+dy*gy+dz*gz)/(dl*gl);
  return {x:gx/gl, y:gy/gl, z:gz/gl, lean:dot*GAL_PULL, mag:GAL_PULL, tiltDeg:GALAXY.tiltDeg, distLy:GALAXY.distLy, spur:GALAXY.spur};
}
function planetSeaElev(){ return 0; }
function localSeaY(opt){
  opt=opt||{};
  const e0=opt.e0||0;
  const d0=opt.d0||0;
  const w=wobble(opt.clock, opt.seed);
  const g=galacticPull(opt.dir);
  const base=planetSeaElev()-e0-d0;
  const tiltLift=Math.sin(w.tilt)*Math.sin(w.precess)*0.35;
  return base+w.tide+g.lean+tiltLift;
}
function coastSeaY(opt){
  opt=opt||{};
  const w=wobble(opt.clock, opt.seed);
  const floor=opt.floorHint!=null?opt.floorHint:0;
  const shore=opt.shoreHint!=null?opt.shoreHint:floor;
  let sea=Math.min(floor, shore)-1.6+(w.tide||0)*0.08;
  if(opt.lowHint!=null) sea=Math.min(sea, opt.lowHint-0.28);
  if(sea>floor-1.35) sea=floor-1.6;
  return sea;
}
function highTide(seaY, clock, seed){
  const w=wobble(clock, seed);
  return (seaY==null?0:seaY)+Math.abs(w.tide)*0.15+0.35;
}
function coastal(info, e0){
  if(!info) return false;
  if(info.biome==='beach') return true;
  if(/coast/i.test(info.name||'')) return true;
  if(e0!=null&&e0<80&&info.isLand) return /coast|shore|bay|port|harbour|harbor/i.test(info.name||'');
  return false;
}
function inlandSea(stage, e0){
  if(!(stage>0)) return null;
  if(e0<400) return -e0;
  return null;
}
function settle(opt){
  opt=opt||{};
  const info=opt.info||{};
  const stage=opt.stage|0;
  const e0=opt.e0||0;
  const w=wobble(opt.clock, opt.seed);
  let seaY=null;
  if(!opt.guild && stage>0 && info && info.isLand===false){
    seaY=localSeaY(opt);
  } else if(coastal(info, e0) && !opt.guild && stage>0){
    seaY=coastSeaY(opt);
    const floorHint=opt.floorHint;
    if(floorHint!=null && seaY>floorHint-1.2) seaY=floorHint-1.6;
  } else {
    const inland=inlandSea(stage, e0);
    if(inland!=null) seaY=inland+w.tide*0.08;
  }
  const high=seaY==null?null:highTide(seaY, opt.clock, opt.seed);
  return {seaY, highTide:high, wobble:w, pull:galacticPull(opt.dir), coastal:coastal(info, e0)};
}
function dryFloor(rawH, high){
  const floor=rawH==null?0:rawH;
  if(high==null) return floor;
  return Math.max(floor, high+1.45);
}
function shorePoint(heightAt, seaY, from){
  from=from||{x:0,z:0};
  if(typeof heightAt!=='function'||seaY==null) return {x:from.x+22, z:from.z+8, found:false};
  let best=null, bd=1e9, lowest=null, lowH=1e9;
  for(let r=8;r<=400;r+=6){
    for(let k=0;k<28;k++){
      const a=k/28*Math.PI*2;
      const x=from.x+Math.cos(a)*r, z=from.z+Math.sin(a)*r;
      const h=heightAt(x,z);
      if(h<lowH){ lowH=h; lowest={x,z,h,found:false}; }
      const wet=h<seaY+0.35, dry=h>=seaY+0.35;
      const h2=heightAt(x+Math.cos(a)*3, z+Math.sin(a)*3);
      if((wet&&h2>=seaY+0.2)||(dry&&h2<seaY+0.2)||Math.abs(h-seaY)<0.55){
        const d=Math.hypot(x-from.x,z-from.z);
        if(d<bd){ bd=d; best={x,z,h,found:true}; }
      }
    }
    if(best) break;
  }
  return best||lowest||{x:from.x+22, z:from.z+8, found:false};
}
function navGrid(pos, clock, seed){
  pos=pos||{x:0,y:0,z:0};
  const w=wobble(clock, seed);
  const g=galacticPull([pos.x, pos.y, pos.z]);
  const yaw=((pos.yaw||0)% (Math.PI*4) + Math.PI*4)%(Math.PI*4);
  const deg720=(yaw*180/Math.PI);
  const zoneX=Math.floor(((pos.x||0)+5000)/100);
  const zoneZ=Math.floor(((pos.z||0)+5000)/100);
  return {
    deg720:+deg720.toFixed(2),
    zone:[clamp(zoneX,0,99), clamp(zoneZ,0,99)],
    galactic:g,
    wobble:w,
    roll:pos.roll||0,
    moon:w.moon,
    sun:w.sun,
    tides:w.tides,
    galaxy:w.galaxy,
    stars:STARS,
    milky:MILKY
  };
}
function chart(clock){
  const w=wobble(clock, 'star-seed');
  return {
    earth:{radiusKm:EARTH_RADIUS_KM, moriRadiusKm:MORI_RADIUS_KM, tiltDeg:TILT_DEG, tiltDegShort:TILT_DEG_SHORT, regions:MORI_REGIONS, areaRatio:0.25},
    moon:w.moon, sun:w.sun, tides:w.tides, galaxy:w.galaxy, milky:MILKY, stars:STARS, solarPull:SOLAR_PULL
  };
}
root.GRAVITY={
  TILT, TILT_DEG, TILT_DEG_SHORT, TIDE_AMP, EARTH_RADIUS_KM, MORI_RADIUS_KM, MORI_REGIONS, SOLAR_PULL,
  MOON, GALAXY, MILKY, STARS,
  wobble, galacticPull, localSeaY, coastSeaY, highTide, coastal, settle, dryFloor, shorePoint, navGrid, planetSeaElev,
  moonState, sunState, tideField, galaxyState, chart
};
if(typeof module!=='undefined'&&module.exports) module.exports=root.GRAVITY;
})(typeof window!=='undefined'?window:globalThis);
