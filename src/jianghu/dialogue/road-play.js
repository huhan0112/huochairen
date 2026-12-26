import {receipt} from '../receipts.js';
import {story as script,reunions} from './road-story.js';
import {playback} from './playback.js';

// Only the Meeting can turn an intention into a receipt. In particular the
// confirmation may return another warning, or finish much later after a retry.
export function roadPlay(meeting,send,seen){
  const {j,id,model}=meeting;
  const again=model.phase==='result';
  const actions=()=>meeting.actions.filter(a=>!a.disabled);
  const available=action=>actions().some(a=>a.id===action);
  const replies=()=>actions().map(a=>[a.label,a.id]);
  const story={...script,
    question:{...script.question,choices:[]},
    decide:{...script.decide,sight:true},
    risk:{...script.risk,choices:[['收手','cancel'],['确认私取','take',true]],
      aside:'以确认时的视线为准。收手后可以回来。'},
    end:{...script.end,choices:[['继续赶路','cancel']]}
  };
  function question(){
    const [look,child,leave]=script.question.choices;
    story.question.choices=[...(available('consider')?[look,child]:[]),
      ...(available('ask')?[['向商人问路','ask']]:[]),leave];
  }
  function ending(value){
    story.end={...script.end,choices:replies(),aside:value.aside,outcome:j.notes.get(id)?.code};
  }
  if(again){
    ending(model);
    const reunion=reunions[story.end.outcome];
    if(reunion){
      story.reunion=reunion.first;story.answer=reunion.answer;
      story.end.choices.splice(-1,0,[reunion.label,'reunion']);
    }
  }else question();
  function result(code){
    if(code==='leave')return ['萍水相逢','遗囊仍在原处。'];
    const d=j.social.get(id),r=receipt(code);
    if(again)return [model.title,'前事　·　'+r.detail];
    const delta=d?d.after-d.before:0;
    const change=delta>0?'＋'+delta:delta<0?'－'+(-delta):'不变';
    return [meeting.model.title,[r.herbs?'枫露草 ＋'+r.herbs:'',d?model.place+'乡评 '+change:''].filter(Boolean).join('　 ·　 ')];
  }
  function select(key,enter){
    if(key==='leave'){enter(key);return}
    if(key==='reunion'&&again){
      // A local conversation only. Return to the very same immutable receipt.
      ending(model);enter('reunion');return;
    }
    const action=({point:'consider',child:'consider',give:'returned'})[key]||key;
    if(!available(action))return;
    send(action,value=>{
      if(action==='ask'){
        story.directions={who:'行脚商人',person:'idle',shot:'merchant',text:value.body,
          aside:value.aside,choices:replies()};
        enter('directions');
      }else if(action==='resume'){
        question();enter('question');
      }else if(action==='consider'&&value.phase==='choice'){
        story.decide.choices=script.decide.choices.filter(([,next])=>
          available(({give:'returned',leave:'cancel'})[next]||next));
        enter(key);
      }else if(value.phase==='warning'){
        // A changed sight line invalidates the press without logging a theft.
        enter(action==='risk'?'risk':null);
      }else if(value.phase==='result'&&j.done(meeting.s)){
        ending(value);
        const code=j.notes.get(id).code;
        enter(code==='returned'?'give':code);
      }
    });
  }
  return playback({story,select,seen,result,place:model.place,initial:again?'end':'opening',
    watch:()=>meeting.witness==='watched'});
}
