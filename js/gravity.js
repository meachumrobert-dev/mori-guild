/* Gravity-consistent water, galactic-center pull, and planetary wobble.
   Sea level is an equipotential, not a local shore offset. Towns sit above
   high tide. Docks sit on the living shoreline. */
(function(root){
'use strict';
const TILT=23.44*Math.PI/180;
const PRECESS=0.00012;
const NUTATE=0.00007;
const TIDE_AMP=0.55;
const GAL_PULL=0.018;
function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }
function wobble(clock, seed){
  const t=(clock||0)*0.017+(seed?String(seed).length*0.01:0);
  const tilt=TILT+Math.sin(t*0.37)*0.012;
  const precess=(t*PRECESS)%(Math.PI*2);
  const nutate=Math.sin(t*1.7)*NUTATE;
  const tide=Math.sin(t*2.1+precess)*TIDE_AMP+Math.sin(t*0.53+nutate)*TIDE_AMP*0.35;
  return {tilt, precess, nutate, tide, clock:clock||0};
}
function galacticPull(dir){
  dir=dir||[0,0,1];
  const gx=0.18, gy=0.04, gz=0.98;
  const gl=Math.hypot(gx,gy,gz)||1;
  const dx=dir[0]||0, dy=dir[1]||0, dz=dir[2]||1;
  const dl=Math.hypot(dx,dy,dz)||1;
  const dot=(dx*gx+dy*gy+dz*gz)/(dl*gl);
  return {x:gx/gl, y:gy/gl, z:gz/gl, lean:dot*GAL_PULL, mag:GAL_PULL};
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
    seaY=localSeaY(opt);
    if(opt.shoreHint!=null && seaY>opt.shoreHint-0.2) seaY=Math.min(seaY, opt.shoreHint-1.6);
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
  let best=null, bd=1e9;
  for(let r=8;r<=90;r+=4){
    for(let k=0;k<24;k++){
      const a=k/24*Math.PI*2;
      const x=from.x+Math.cos(a)*r, z=from.z+Math.sin(a)*r;
      const h=heightAt(x,z);
      const wet=h<seaY+0.35, dry=h>=seaY+0.35;
      const h2=heightAt(x+Math.cos(a)*3, z+Math.sin(a)*3);
      if((wet&&h2>=seaY+0.2)||(dry&&h2<seaY+0.2)||Math.abs(h-seaY)<0.55){
        const d=Math.hypot(x-from.x,z-from.z);
        if(d<bd){ bd=d; best={x,z,h,found:true}; }
      }
    }
    if(best) break;
  }
  return best||{x:from.x+22, z:from.z+8, found:false};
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
    roll:pos.roll||0
  };
}
root.GRAVITY={TILT, TIDE_AMP, wobble, galacticPull, localSeaY, highTide, coastal, settle, dryFloor, shorePoint, navGrid, planetSeaElev};
if(typeof module!=='undefined'&&module.exports) module.exports=root.GRAVITY;
})(typeof window!=='undefined'?window:globalThis);
