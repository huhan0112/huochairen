// Both pages leave the seal intact. Only the existing reply action can
// deliver the letter, and only at a hearth the player has already lit.
function atFire(j,s){
  return j.hasLetter()&&s.kind==='forest'&&j.notes.get(s.id)?.code==='fire';
}
function actions(ask){
  const list=[{id:'reply',label:'把家书交给他',note:'交付家书'}];
  if(ask)list.push({id:'read_knot',label:'问问这个线圈',note:'不拆信'});
  list.push({id:'cancel',label:'先收回家书',note:'可再来交信'});
  return list;
}

export function letterScene(j,s,hasHerb){
  if(!atFire(j,s))return null;
  const trust=j.standing.get(s.zone)||0;
  return {
    title:trust<0?'「且慢，隔着火给我瞧瞧。」':trust>0?'「是你呀，快来挨着火坐。」':'「咦，这棵斜松……」',
    body:'行脚人认出了信封上的画。「芦花原捎来的吧？我闺女画松树，十回有九回是歪的。」',
    actions:actions(true),
    aside:hasHerb?'鸢线末端的小圈，钩住了行囊口的枫露草。':'鸢线末端留着个小圈，里头缠了一丝芦花。'
  };
}

function memory(j){
  // Recall the last related encounter, even when it was in another region.
  let line='火光透过线圈，恰好落在他的小指上。';
  for(const {kind,code} of j.notes.values()){
    if(kind==='villager'&&code==='home')line='你摸到那半枚双鱼扣，想起青石桥上缺了半截尾巴的鱼。';
    if(kind==='injured'&&code==='aid')line='你想起服了药的剑客。他答应小徒弟，天黑前要把木雀带回窝。';
    if(kind==='injured'&&code==='bind')line='你想起替剑客裹伤时，特意留在布边的那只木雀。';
  }
  return line;
}

export function letterClue(j,s,hasHerb){
  if(!atFire(j,s))return null;
  const trust=j.standing.get(s.zone)||0;
  return {
    title:hasHerb?'你把线圈从枫露草上轻轻摘下。':'你拈去线圈里的芦花。',
    body:(trust<0?'他隔着火堆勾了勾小指。':trust>0?'他凑近了，伸出小指比了比。':'他弯起小指。')+
      '「我只教她打活扣。她偏要多留个圈儿，说爹的手冻僵了，小指一勾也能解开。」',
    actions:actions(false),
    aside:memory(j)
  };
}
