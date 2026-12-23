import {Game,NEUTRAL} from '../src/game.js';
import {STEP} from '../src/math.js';
import {spawn} from '../src/spirits.js';
import {BY_ID} from '../src/weapons.js';
import alea from 'alea';
// Distribution over sustained strokes against fixed-position test silhouettes.
// Each form in a chain participates in one ordered pair with its predecessor.
const rows=[];Math.random=alea('sword-freq');
for(let w=0;w<3;w++)for(const m of ['still','back','flat','side','line','elite','pack']){
  const g=new Game({quiet:true}),p=g.p;g.land.stream=()=>{};g.land.tree.clear();g.land.animals=[];
  const a=m==='back'?Math.PI:m==='side'?Math.PI/2:0;
  const move=['back','side','flat'].includes(m);
  const input={...NEUTRAL,mx:move?Math.cos(a):0,my:move?Math.sin(a):0,aim:0,fire:true,sword:w};
  const foes=[];
  for(let i=0;i<(m==='line'||m==='pack'?4:m==='elite'?1:0);i++){
   const e=spawn(g,0,0,m==='elite'?2:0,true);e.hp=1e8;foes.push(e)
  }
  const list=[],tally={};
  let repeat=0;
  for(let i=0;list.length<75&&i<13000;i++){
   for(let j=0;j<foes.length;j++){foes[j].x=p.x+(m==='pack'&&j%2?-1:1)*111;foes[j].y=p.y+(j-1)*16}
   const old=p.action;g.tick(STEP,input);
   if(p.action&&p.action!==old){
     let id=p.action.cut.id;
     if(list.slice(-9).some((v,j,l)=>j>0&&v===id&&l[j-1]===list.at(-1)))repeat++;
     list.push(id);tally[id]=(tally[id]||0)+1;
   }
  }
  rows.push({sword:p.weapon.id,scenario:m,count:list.length,distinct:Object.keys(tally).length,
    repeatedPairsInLastNine:repeat,tally,first18:list.slice(0,18).map(id=>BY_ID[id].name)});
}
console.log(JSON.stringify(rows,null,2));
