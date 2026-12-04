/* Starter town. One square, the hall, the elder, stalls, workshops,
   fields outside the palisade, and streets the same width as the road. */
(function(root){
'use strict';
if(typeof require==='function'&&!root.CURVES){ try{ require('./curves.js'); }catch(e){} }
function width(){ return root.ROADS&&root.ROADS.HALF?root.ROADS.HALF*2:2.9; }
function guild(){
  const F=20, w=width(), C=root.CURVES;
  const plaza=C?C.plaza(0,-2,6):{shape:'circle', x:0, z:-2, r:6};
  const spokes=[[0, 22, 0, -2],[26, 0, 2, -2],[-26, 0, -2, -2],[0, -26, 0, -2]];
  const ringRoad=C?C.segments(C.arc(0,-2,10, 0.35, Math.PI*1.7, 10)):[];
  const gateAng=[Math.PI/2, 0, Math.PI, -Math.PI/2];
  return {
    width:w,
    square:Object.assign({w:12, d:12, role:'square'}, plaza),
    hall:{x:0, z:-12, role:'hall', name:'Guild hall'},
    elder:{x:-9, z:-4, w:4.2, d:3.4, role:'elder', name:"Elder's house"},
    stalls:[
      {x:8, z:-3, role:'market', name:'Market stall'},
      {x:-8, z:2, role:'market', name:'Herb stall'}
    ],
    workshops:[
      {x:9, z:9, role:'workshop', name:'Forge'},
      {x:-6, z:6, role:'workshop', name:'Alchemy'},
      {x:13, z:-11, role:'workshop', name:'Item bench'}
    ],
    farms:[
      {x:0, z:36, w:12, d:7, role:'farm', crop:'sun-grain', edge:C?C.fieldEdge(12,7,1.4):null},
      {x:34, z:6, w:9, d:6, role:'farm', crop:'hearth-greens', edge:C?C.fieldEdge(9,6,1.2):null},
      {x:-34, z:6, w:9, d:6, role:'farm', crop:'sun-grain', edge:C?C.fieldEdge(9,6,1.2):null}
    ],
    streets:spokes.concat(ringRoad),
    gates:[
      {x:0, z:F, dir:'north'},
      {x:F, z:0, dir:'east'},
      {x:-F, z:0, dir:'west'},
      {x:0, z:-F, dir:'south'}
    ],
    watches:[Math.PI/4, 3*Math.PI/4, 5*Math.PI/4, 7*Math.PI/4].map(a=>({x:Math.cos(a)*F, z:Math.sin(a)*F, shape:'round'})),
    choke:{x:0, z:F, dir:'north'},
    wall:{half:F, gates:4, shape:'ring', r:F, segments:C?C.ringWall(0,0,F,28,gateAng,0.16):[]}
  };
}
function check(plan){
  plan=plan||guild();
  const w=width();
  const roadsOk=Math.abs(plan.width-w)<0.05&&plan.streets.length>=4;
  const farmsOut=plan.farms.every(f=>Math.hypot(f.x,f.z)>plan.wall.half+4);
  const gate=plan.gates.some(g=>g.x===plan.choke.x&&g.z===plan.choke.z);
  const ok=roadsOk&&farmsOut&&gate&&plan.hall&&plan.elder&&plan.square&&plan.stalls.length>=2&&plan.workshops.length>=2&&plan.watches.length>=4&&plan.gates.length===4;
  return {ok, roadsOk, farmsOut, width:plan.width, roadWidth:w};
}
root.TOWNPLAN={width, guild, check};
if(typeof module!=='undefined'&&module.exports) module.exports=root.TOWNPLAN;
})(typeof window!=='undefined'?window:globalThis);
