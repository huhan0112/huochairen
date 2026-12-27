import {CATALOGUE} from './catalogue.js';
import {owned,HERB} from './seal/loot.js';
import {kit} from './equipment.js';
import {SWORDS} from './weapons.js';

// The grid is a view, never a second copy of the save's ownership ledger.
// A worn piece is one of the copies already in the pile. The three permanent
// weapons are choices, not drops and not part of the six-piece set.
export function inventory({book,gear=[],series=[],sword=0,items=[]}={}){
  const all=[];
  if(book)for(const x of CATALOGUE){
    const count=owned(book,x);
    if(count>0)all.push({...x,kind:'gear',count,fresh:book.unseen.has(x.id),
      worn:gear[x.i]===x.q&&(series[x.i]??0)===x.series});
  }
  const steel=all.some(e=>e.i===5&&e.worn);
  const active=Number.isInteger(sword)&&SWORDS[sword]?sword:0;
  SWORDS.forEach(({id,name},s)=>{
    all.push({id:'weapon-'+id,kind:'weapon',i:5,q:-1,s,name,count:1,worn:!steel&&s===active});
  });

  // Optional supplies use their own stable catalogue IDs, independent of
  // translated display names. Never seed the real bag with example supplies.
  const supplies=new Map();
  if(book?.herbs)items=[...items,{...HERB,count:book.herbs}];
  for(const row of items){
    if(!row||row.id==null||row.id===''||!row.name||!Number.isSafeInteger(row.count)||row.count<1)continue;
    const q=Number.isInteger(row.q)&&row.q>=0&&row.q<=3?row.q:-1;
    const id='item-'+encodeURIComponent(row.id)+(q<0?'':':'+q);
    const stack=supplies.get(id);
    if(stack)stack.count+=row.count;
    else supplies.set(id,{...row,id,kind:'item',i:-1,q,worn:false});
  }
  return all.concat([...supplies.values()]);
}

const slotIndex=e=>e.i<0?kit.length:e.i;
const bySlot=(a,b)=>slotIndex(a)-slotIndex(b)||b.q-a.q||(a.s??0)-(b.s??0)||
  (a.id<b.id?-1:a.id>b.id?1:0);
const byRank=(a,b)=>b.q-a.q||bySlot(a,b);
const byCount=(a,b)=>b.count-a.count||bySlot(a,b);

// Classify by wearable slot: a dropped steel sword and the permanent weapons
// all appear under 武器, but only the former has a quality and set bonuses.
export function bagPage(all,{filter='all',order='slot',page=0,size=30,slot=-1,series=-1}={}){
  const rows=all.filter(e=>{
    if(series>=0&&e.series!==series)return false;
    if(slot>=0&&e.i!==slot)return false;
    if(filter==='weapon')return e.i===5;
    if(filter==='gear')return e.kind==='gear'&&e.i!==5;
    if(filter==='item')return e.kind==='item';
    return true;
  });
  rows.sort(order==='rank'?byRank:order==='count'?byCount:bySlot);
  const total=rows.length;
  if(!Number.isSafeInteger(size)||size<1)size=30;
  const pages=Math.max(1,Math.ceil(total/size));
  page=Number.isSafeInteger(page)?Math.min(pages-1,Math.max(0,page)):0;
  return {items:rows.slice(page*size,(page+1)*size),page,pages,total,count:rows.reduce((n,row)=>n+row.count,0)};
}
