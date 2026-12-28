/* AI Persona Engine. Four expression stages and a 7-state mood grid
   (tempo vs warmth/depth). State 7 is the cross-bridge between poles.
   Sensation feeds the grid; the grid feeds emotes and short lines. */
(function(root){
'use strict';
const STAGES=['calm','rising','peak','settle'];
function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }
function fresh(who){
  return {who:who||'mori', stage:0, tempo:40, warmth:55, depth:50, state:2, charge:0, line:'', emote:'idle', t:0};
}
function gridState(tempo, warmth, depth){
  const t=tempo>=50, w=warmth>=50, d=depth>=50;
  if(t&&w&&d) return 7;
  if(t&&w&&!d) return 5;
  if(t&&!w&&d) return 6;
  if(!t&&w&&d) return 3;
  if(t&&!w&&!d) return 4;
  if(!t&&w&&!d) return 1;
  if(!t&&!w&&d) return 2;
  return 0;
}
function stageOf(charge, beat){
  if(beat>0.55) return 2;
  if(charge>0.62) return 1;
  if(charge>0.28) return 3;
  return 0;
}
function tick(p, sense, dt){
  p=p||fresh();
  sense=sense||{momentum:0, swell:0.2, beat:0, hurt:0, heal:0};
  dt=dt==null?0.05:dt;
  p.t+=dt;
  p.charge=clamp((p.charge||0)+(sense.momentum||0)*dt*1.4-(p.charge||0)*dt*0.5, 0, 1);
  p.tempo=clamp(28+(sense.momentum||0)*55+(sense.beat||0)*20, 0, 100);
  p.warmth=clamp(50+(sense.heal||0)*30-(sense.hurt||0)*28+(sense.swell||0)*8, 0, 100);
  p.depth=clamp(42+(sense.swell||0)*30+(p.charge||0)*18, 0, 100);
  p.state=gridState(p.tempo, p.warmth, p.depth);
  p.stage=stageOf(p.charge, sense.beat||0);
  p.emote=emoteOf(p);
  p.line=lineOf(p, sense);
  return p;
}
function emoteOf(p){
  if(p.stage===2) return p.warmth>=50?'bright':'flare';
  if(p.state===7) return 'open';
  if(p.warmth<35) return 'guarded';
  if(p.tempo>70) return 'eager';
  return 'idle';
}
const LINES={
  0:['quiet for a moment. still here.','mm. the ground is steady.'],
  1:['that felt warm. i can keep going.','soft day. i like this pace.'],
  2:['deep breath. the work can wait a beat.','i am listening. say more.'],
  3:['held and warm. we can take the long way.','this feels like home work.'],
  4:['quick feet. keep up if you can.','move. the road is open.'],
  5:['bright and fast. i am with you.','yes — that spark landed.'],
  6:['sharp and deep. i felt that hit.','steady. i will not drop this.'],
  7:['everything lines up. tempo, warmth, depth.','cross-bridge: i can hold both the rush and the quiet.']
};
function lineOf(p, sense){
  const pack=LINES[p.state]||LINES[0];
  const i=((p.t*3)|0)%pack.length;
  let line=pack[i];
  if(sense&&sense.beat>0.6) line='peak beat — '+line;
  if(p.stage===2) line=STAGES[2]+': '+line;
  return line;
}
function speak(p, fallback){
  if(!p) return fallback||'';
  return p.line||fallback||'';
}
function card(p){
  p=p||fresh();
  return {who:p.who, stage:STAGES[p.stage]||'calm', state:p.state, tempo:Math.round(p.tempo), warmth:Math.round(p.warmth), depth:Math.round(p.depth), emote:p.emote, line:p.line};
}
root.PERSONA_ENGINE={STAGES, fresh, gridState, tick, speak, card, LINES};
if(typeof module!=='undefined'&&module.exports) module.exports=root.PERSONA_ENGINE;
})(typeof window!=='undefined'?window:globalThis);
