/* Freeman chain codes. 2D uses 8 directions at 3 bits; 3D uses 26 cube
   neighbors at 5 bits. Paths store turns, not coordinates. Old saves that
   still hold raw point lists keep working: pack is optional. */
(function(root){
'use strict';
function packBits(values, bits, max){
  const out=new Uint8Array(Math.ceil(values.length*bits/8));
  let pos=0;
  for(const v of values){
    if(!Number.isInteger(v)||v<0||v>max) throw new RangeError('bad direction '+v+' (0-'+max+')');
    for(let b=bits-1;b>=0;b--,pos++){
      if((v>>b)&1) out[pos>>3]|=0x80>>(pos&7);
    }
  }
  return out;
}
function unpackBits(bytes, count, bits){
  const out=new Array(count);
  let pos=0;
  for(let i=0;i<count;i++){
    let v=0;
    for(let b=0;b<bits;b++,pos++) v=(v<<1)|((bytes[pos>>3]>>(7-(pos&7)))&1);
    out[i]=v;
  }
  return out;
}
const pack2D=path=>packBits(path, 3, 7);
const unpack2D=(bytes, count)=>unpackBits(bytes, count, 3);
const pack3D=path=>packBits(path, 5, 25);
const unpack3D=(bytes, count)=>unpackBits(bytes, count, 5);
const DIR2D=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
const DIR3D=[];
for(let dz=-1;dz<=1;dz++) for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++)
  if(dx||dy||dz) DIR3D.push([dx,dy,dz]);
function walk(start, path, table){
  const pts=[start.slice()];
  let p=start.slice();
  for(const d of path){ p=p.map((c,i)=>c+table[d][i]); pts.push(p); }
  return pts;
}
function nearest2D(dx, dz){
  if(!dx&&!dz) return 0;
  const a=Math.atan2(dz, dx);
  let best=0, bd=1e9;
  for(let i=0;i<8;i++){
    const da=Math.atan2(DIR2D[i][1], DIR2D[i][0]);
    let d=Math.abs(a-da); if(d>Math.PI) d=2*Math.PI-d;
    if(d<bd){ bd=d; best=i; }
  }
  return best;
}
function encodePath2D(points){
  const codes=[];
  for(let i=1;i<(points||[]).length;i++){
    const a=points[i-1], b=points[i];
    codes.push(nearest2D((b[0]||b.x||0)-(a[0]||a.x||0), (b[1]||b.z||b[2]||0)-(a[1]||a.z||a[2]||0)));
  }
  return {n:codes.length, packed:pack2D(codes), start:points&&points[0]?[(points[0][0]||points[0].x||0),(points[0][1]||points[0].z||0)]: [0,0]};
}
function decodePath2D(rec){
  if(!rec) return [];
  if(Array.isArray(rec)) return rec;
  if(rec.pts) return rec.pts;
  const codes=unpack2D(rec.packed||new Uint8Array(), rec.n|0);
  return walk(rec.start||[0,0], codes, DIR2D);
}
function toB64(u8){ let s=''; for(let i=0;i<u8.length;i++) s+=String.fromCharCode(u8[i]); return btoa(s); }
function fromB64(s){ const b=atob(s||''); const u=new Uint8Array(b.length); for(let i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return u; }
root.DIRPACK={packBits, unpackBits, pack2D, unpack2D, pack3D, unpack3D, DIR2D, DIR3D, walk, nearest2D, encodePath2D, decodePath2D, toB64, fromB64};
if(typeof module!=='undefined'&&module.exports) module.exports=root.DIRPACK;
})(typeof window!=='undefined'?window:globalThis);
