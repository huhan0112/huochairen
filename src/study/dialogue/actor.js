import {dressAppearance} from '../../glamour.js';
import {styles} from '../../attire.js';
import {byId,LOOKS} from '../../catalogue.js';
import {SLOTS} from '../../outfit.js';
import {SWORDS} from '../../weapons.js';
import {player} from '../../equipment.js';

export const names=['无装备',...LOOKS.map(([name])=>name)];
export const blades=[...SWORDS,player([false,false,false,false,false,true],0).weapon];
export const slotNames=['头饰','衣甲','护腕','行靴','佩饰','剑饰'];
export const pieceLabel=(i,j)=>i?styles[i].names[j]:'未穿戴';
export const suit=(i,w=0)=>({pieces:Array(6).fill(i),weapon:w,glamour:false});
export function fromScroll(data){
  if(!data||![5,6,7,8].includes(data.schema)||!data.run||!data.world||(data.schema===8&&data.scroll?.mode!=='normal')||data.scroll?.mode==='permadeath')throw Error();
  const kit=data.kit;
  const base=SWORDS.findIndex(s=>s.id===data.sword);
  if(base<0)throw Error();
  if(!kit)return suit(0,base);
  const items=arr=>{
    if(!Array.isArray(arr)||arr.length!==6)throw Error();
    return arr.map((v,i)=>{
      if(v===null)return 0;
      const x=typeof v==='string'&&byId(v);
      if(!x||x.i!==i)throw Error();
      return x.style;
    });
  };
  if(typeof kit.fitted!=='boolean')throw Error();
  const worn=items(kit.worn),shown=kit.glamour?items(kit.glamour):Array(6).fill(0);
  return {pieces:worn.map((v,i)=>shown[i]||(kit.fitted?v:0)),weapon:kit.fitted&&worn[5]?3:base,glamour:!!shown[5]};
}
export function makePlayer(config){
  const p={outfit:{},weapon:blades[config.weapon]};
  p.look=dressAppearance(p,config.pieces.map(s=>s?(s-1)%4:-1),
    config.pieces.map(s=>s?Math.floor((s-1)/4):0));
  p.glamourBlade=!!config.glamour;
  for(let i=0;i<5;i++)if(p.look&(1<<i))p.outfit[SLOTS[i].key]={name:pieceLabel(p.parts[i],i),travel:true};
  return p;
}
