/* The door under the star chart. It stays shut until three full dungeon
   clears. The sealed guild order names the word "kindling". */
(function(root){
'use strict';
function open(S){ return !!(S&&(S.clears|0)>=3); }
function heard(text){ return /\bkindling\b/i.test(String(text||'')); }
function prompt(S){
  if(open(S)) return '🚪 Door under the star chart (open)';
  return '🚪 Door under the star chart (sealed until three clears)';
}
function tryOpen(S, text){
  if(open(S)) return {ok:true, line:'The door under the star chart opens. Kindling was the word, and three clears were the count.'};
  if(heard(text)) return {ok:false, line:'The seal holds. Three dungeon clears still have to be counted.'};
  return {ok:false, line:'A shut door under the star chart. The old order said it opens after three clears.'};
}
root.KINDLING={open, heard, prompt, tryOpen};
if(typeof module!=='undefined'&&module.exports) module.exports=root.KINDLING;
})(typeof window!=='undefined'?window:globalThis);
