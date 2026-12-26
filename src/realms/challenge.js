import {Duo} from './duo.js';
import {books,nextRoom,settle} from './scrolls.js';
import {canChallenge,persist,effectClocks} from './journey.js';

// The field and the room use separate clocks. Transfer remaining seconds,
// never absolute timestamps or a reference to the field's active attack.
function carry(from,to){
  Object.assign(to.p.cooldown,from.p.cooldown);
  Object.assign(to.p.recharge,from.p.recharge);
  for(const key of effectClocks){
    to[key]=from[key]>from.time?to.time+(from[key]-from.time):0;
  }
}

// One admission lasts until the player leaves. No room selector, drill
// index or external ledger can supply a victory to a formal scroll.
export function admit(field,book,sound){
  const index=books.indexOf(book);
  if(index<0||!canChallenge(field,book))return null;
  const pass=field.passage,progress=pass.volumes[book.id];
  const valid=()=>field.passage===pass&&field.run.level===book.level&&
    pass.volumes[book.id]===progress&&!field.run.choices&&!progress.advanced;
  let current=null,closed=false;
  return {
    book,
    get room(){return nextRoom(progress)},
    start(){
      if(closed||!valid()||this.room>=3||current&&current.status!=='lost')return null;
      const kit=field.travel;
      const g=new Duo(index,this.room,{sound,reduced:field.fx.reduced,
        gear:kit.gear,series:kit.series,travel:{field,run:field.run.snapshot(),kit,
          passage:field.passage,look:field.p.look,sword:kit.sword}});
      g.fx.shakeScale=field.fx.shakeScale;g.feedback.visible=field.feedback.visible;
      carry(field,g);
      current=g;
      return g;
    },
    sync(){
      if(!closed&&current&&!current.p.down&&valid())carry(current,field);
    },
    finish(game,save){
      if(closed||!valid()||!current||game!==current||game.status!=='won'||game.p.down||!Number.isFinite(game.closing)||
         game.foes.some(e=>!e.dead)||game.room!==this.room||game.book!==index)return false;
      this.sync();
      const before=progress.seals;
      if(!settle(progress,game.room)||!persist(pass,()=>save('realm/'+book.id+'/'+game.room),()=>{progress.seals=before}))return false;
      current=null;return true;
    },
    leave(){this.sync();closed=true;current=null}
  };
}
