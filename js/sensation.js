/* Internal force and sensation. Mechanical feeling only: momentum,
   a dynamic floor, harmonic swell, and peak micro-beats from impact,
   exertion, weather, healing, and pressure. The persona layer reads this. */
(function(root){
'use strict';
function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }
function fresh(){
  return {momentum:0, floor:0.2, swell:0, beat:0, load:0, weather:0, hurt:0, heal:0, t:0};
}
function tick(state, input, dt){
  state=state||fresh();
  input=input||{};
  dt=dt==null?0.05:dt;
  const impact=clamp(input.impact||0, 0, 1);
  const exertion=clamp(input.exertion||0, 0, 1);
  const weather=clamp(input.weather||0, 0, 1);
  const heal=clamp(input.heal||0, 0, 1);
  const pressure=clamp(input.pressure||0, 0, 1);
  state.t+=dt;
  const drive=impact*1.4+exertion*0.8+pressure*0.5+weather*0.35;
  state.momentum=clamp(state.momentum+drive*dt*1.8-state.momentum*dt*0.65, 0, 1);
  state.floor=clamp(0.18+state.momentum*0.35+weather*0.12, 0.12, 0.85);
  const harm=Math.sin(state.t*2.2)*0.5+0.5;
  state.swell=clamp(state.floor+harm*state.momentum*0.4+heal*0.15, 0, 1);
  const peak=impact>0.55||(state.momentum>0.72&&harm>0.82);
  state.beat=peak?clamp(0.6+impact*0.4, 0, 1):Math.max(0, state.beat-dt*1.6);
  state.load=clamp(exertion*0.6+pressure*0.4, 0, 1);
  state.weather=weather;
  state.hurt=clamp(state.hurt+impact*0.5-heal*0.4-dt*0.08, 0, 1);
  state.heal=heal;
  return state;
}
function snapshot(state){
  state=state||fresh();
  return {momentum:+state.momentum.toFixed(3), floor:+state.floor.toFixed(3), swell:+state.swell.toFixed(3), beat:+state.beat.toFixed(3), load:+state.load.toFixed(3), hurt:+state.hurt.toFixed(3)};
}
root.SENSATION={fresh, tick, snapshot};
if(typeof module!=='undefined'&&module.exports) module.exports=root.SENSATION;
})(typeof window!=='undefined'?window:globalThis);
