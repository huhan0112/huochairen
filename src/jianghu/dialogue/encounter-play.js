import {playback} from './playback.js';
import {receipt} from '../receipts.js';

// Dialogue scripts provide the shots and the words. Only enabled actions from
// the current Meeting can be submitted. A revisit never enters the choice node.
export function encounterPlay(script,meeting,send,seen){
  const {model,j,id}=meeting,again=model.phase==='result';
  const story={};
  function line(row,next){
    return {...row,person:row.pose,shot:({npc:'merchant',point:'player',offer:'hand'})[row.shot]||row.shot,next};
  }
  function sequence(prefix,rows,then){
    rows.forEach((row,i)=>{story[prefix+i]=line(row,i+1<rows.length?prefix+(i+1):then)});
    return rows.length?prefix+0:then;
  }
  const answers=()=>meeting.actions.map(a=>{
    const option=script.choices[a.id];
    const note=a.id==='aid'&&a.disabled?'枫露草不足':option?.note||a.note;
    return [option?.label||a.label,a.id,false,!!a.disabled,note];
  });
  function conclusion(value,rows){
    const last=rows[rows.length-1]||script.intro[0];
    story.out={...line(last,'end'),text:'',who:''};
    story.end={...story.out,end:true,shot:'wide',aside:value.aside,choices:answers()};
    return sequence('response',rows,'out');
  }
  let initial='opening';
  if(again){
    initial=conclusion(model,script.revisit[j.notes.get(id).code]||[]);
  }else{
    const start=sequence('intro',script.intro,'question');
    story.opening={...story[start],text:'',who:'',next:start};
    story.question={who:script.questionWho||script.who,text:script.question,person:'idle',shot:'pair',choices:answers()};
  }
  function result(){
    const code=j.notes.get(id).code,r=receipt(code),d=j.social.get(id);
    const parts=[r.detail];
    if(d){
      const delta=d.after-d.before;
      parts.push(model.place+'乡评 '+(delta>0?'＋'+delta:delta<0?'－'+(-delta):'不变'));
    }
    return [meeting.model.title,(again?'前事　·　':'')+parts.join('　·　')];
  }
  function select(action,enter){
    if(!meeting.actions.some(a=>a.id===action&&!a.disabled))return;
    send(action,value=>{
      if(value.phase!=='result'||meeting.retry)return;
      const choice=script.choices[j.notes.get(id)?.code];
      if(choice)enter(conclusion(value,choice.lines));
    });
  }
  return playback({story,select,seen,result,initial,place:model.place,watch:()=>false});
}
