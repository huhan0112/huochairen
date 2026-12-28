// One fixed-step clock for field captions, conversations and illustrated scenes.
// It owns neither a timer nor a callback into the journal. Completing a line
// cannot choose an answer, start combat, spend an item or write to a slot.
const segmenter=globalThis.Intl?.Segmenter&&new Intl.Segmenter('zh',{granularity:'grapheme'});
function boundaries(text,pace){
  const offsets=[0],due=[0];
  let elapsed=0;
  const add=letter=>{
    offsets.push(offsets[offsets.length-1]+letter.length);
    due.push(elapsed);
    elapsed+=pace*(/[。！？…\n]/.test(letter)?3.8:/[，、：]/.test(letter)?2.2:/\s/.test(letter)?.45:1);
  };
  if(segmenter)for(const part of segmenter.segment(text))add(part.segment);
  else for(const c of text)add(c);
  return {offsets,due};
}
export class InkLine{
  constructor(text='',pace=.044){
    this.text=text;this.elapsed=0;this.count=0;
    Object.assign(this,boundaries(text,pace));
  }
  get size(){return this.offsets.length-1}
  get done(){return this.count===this.size}
  get shown(){return this.text.slice(0,this.offsets[this.count])}
  get rest(){return this.text.slice(this.offsets[this.count])}
  get ratio(){return this.size?this.count/this.size:1}
  finish(){
    if(this.done)return false;
    this.count=this.size;return true;
  }
  tick(dt,instant=false){
    if(this.done)return false;
    if(instant)return this.finish();
    if(!(dt>0)||!Number.isFinite(dt))return false;
    this.elapsed+=dt;
    const before=this.count;
    while(!this.done&&this.due[this.count+1]<=this.elapsed)this.count++;
    return before!==this.count;
  }
}
// Both spans are laid out from the first frame, so choices never move as a
// sentence wraps. Screen readers can read the whole line immediately.
export function writeLine(element,line){
  const lead=document.createTextNode(line.shown),tail=document.createElement('span');
  tail.style.visibility='hidden';tail.textContent=line.rest;
  element.setAttribute('aria-label',line.text);
  element.replaceChildren(lead,tail);
  return ()=>{
    lead.data=line.shown;tail.textContent=line.rest;
  };
}
