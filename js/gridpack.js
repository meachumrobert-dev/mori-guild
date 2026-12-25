/* Tiled Morton / Z-order layout, coprime diagonal stride 7, and a 2-bit
   filter tag (row, column, diagonal, Morton). Used as a small seedworld
   chunk helper. Unpacked arrays stay valid so old saves still load. */
(function(root){
'use strict';
const STRIDE=7;
function morton2(x, y){
  let n=0;
  for(let i=0;i<16;i++){
    n|=((x>>i)&1)<<(2*i);
    n|=((y>>i)&1)<<(2*i+1);
  }
  return n>>>0;
}
function unmorton2(n){
  let x=0, y=0;
  for(let i=0;i<16;i++){
    x|=((n>>(2*i))&1)<<i;
    y|=((n>>(2*i+1))&1)<<i;
  }
  return [x,y];
}
function diagonalIndex(x, y, w){
  return ((x+y*STRIDE)%(w*STRIDE)+w*STRIDE)%(w*STRIDE);
}
function layout(grid, w, h, mode){
  w=w||grid[0].length; h=h||grid.length;
  const out=new Array(w*h);
  if(mode==='row'){ for(let y=0;y<h;y++) for(let x=0;x<w;x++) out[y*w+x]=grid[y][x]; }
  else if(mode==='col'){ for(let x=0;x<w;x++) for(let y=0;y<h;y++) out[x*h+y]=grid[y][x]; }
  else if(mode==='diag'){
    const seen=new Array(w*h);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      let i=(x+y*STRIDE)%(w*h);
      while(seen[i]!=null) i=(i+1)%(w*h);
      seen[i]=grid[y][x];
    }
    for(let i=0;i<out.length;i++) out[i]=seen[i];
  } else {
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) out[morton2(x,y)%(w*h)]=grid[y][x];
  }
  return out;
}
function delta(arr){
  const out=arr.slice();
  for(let i=arr.length-1;i>0;i--) out[i]=arr[i]-arr[i-1];
  return out;
}
function undelta(arr){
  const out=arr.slice();
  for(let i=1;i<out.length;i++) out[i]=out[i]+out[i-1];
  return out;
}
function score(arr){
  let s=0;
  for(let i=1;i<arr.length;i++) s+=Math.abs(arr[i]-arr[i-1]);
  return s;
}
function pack(grid){
  const h=grid.length, w=grid[0].length;
  const modes=['row','col','diag','morton'];
  let best=null;
  modes.forEach((mode, tag)=>{
    const laid=layout(grid, w, h, mode);
    const d=delta(laid);
    const sc=score(d);
    if(!best||sc<best.score) best={tag, mode, score:sc, data:d, w, h};
  });
  return best;
}
function unpack(rec){
  if(!rec) return [];
  if(Array.isArray(rec)&&Array.isArray(rec[0])) return rec;
  const w=rec.w, h=rec.h, raw=undelta(rec.data||[]);
  const grid=[]; for(let y=0;y<h;y++) grid.push(new Array(w));
  const mode=rec.mode||['row','col','diag','morton'][rec.tag|0]||'row';
  if(mode==='row'){ for(let y=0;y<h;y++) for(let x=0;x<w;x++) grid[y][x]=raw[y*w+x]; }
  else if(mode==='col'){ for(let x=0;x<w;x++) for(let y=0;y<h;y++) grid[y][x]=raw[x*h+y]; }
  else if(mode==='diag'){
    const seen=raw;
    const used=new Array(w*h);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      let i=(x+y*STRIDE)%(w*h);
      while(used[i]) i=(i+1)%(w*h);
      used[i]=1; grid[y][x]=seen[i];
    }
  } else {
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) grid[y][x]=raw[morton2(x,y)%(w*h)];
  }
  return grid;
}
root.GRIDPACK={STRIDE, morton2, unmorton2, diagonalIndex, layout, delta, undelta, pack, unpack};
if(typeof module!=='undefined'&&module.exports) module.exports=root.GRIDPACK;
})(typeof window!=='undefined'?window:globalThis);
