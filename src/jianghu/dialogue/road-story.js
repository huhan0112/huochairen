const m='行脚商人',h='少侠',n='旁白';
const line=(who,text,next,person='idle',gesture='listen',shot='pair')=>({who,text,next,person,gesture,shot});
const pick=(who,text,choices,person='idle',shot='pair')=>({...line(who,text,null,person,'listen',shot),choices});
export const story={
  opening:line('','','search','search','listen','wide'),
  search:line(m,'车轴断了，货也散了……\n怎么偏偏那只钱袋不见了？','call','search'),
  call:line(m,'少侠，劳驾！你来时，可瞧见一只钱袋？\n袋口缝着一根红线。','question'),
  question:pick(m,'我这双眼睛，找了三遍也没找着。',[
    ['看看车轮旁','point'],['钱袋很要紧？','child'],['就此别过','leave']]),
  child:line(m,'里头是闺女今年的束脩。她头一回学针线，\n就为给我缝这道红线，歪歪扭扭缝了半宿。','promise','idle','listen','merchant'),
  promise:line(h,'这钱可不能丢。掌柜的，你瞧，车轮底下——','find','idle','point','player'),
  point:line(h,'别急。那车轮旁，好像压着一截红线。','find','idle','point','player'),
  find:line(n,'风把芦花吹开。旧车辙里，果然藏着一只钱袋。\n袋口的红线，一针长，一针短。','decide','search','nod','item'),
  decide:pick(n,'隔着一架破车，商人还在埋头找寻。',[
    ['归还失主','give'],['悄悄收起','risk'],['原样放下','leave']],'search','item'),
  give:line(h,'拿好。这几针，倒比铜钱好认。','receive','idle','give','hand'),
  receive:line(m,'是它！你瞧，这里还打了个死结。\n我闺女说，这样铜钱就跑不掉了。','thanks','receive','nod','merchant'),
  thanks:line(m,'这包枫露草你带着。往后若再走这条路，\n记得来渡口喝碗热茶。','returned','thanks','nod'),
  returned:{...line(n,'商人把红线在腕上绕了两圈，这才重新背起货架。','out','thanks','farewell'),outcome:'returned'},
  risk:{...pick(n,'你握住钱袋，听见身后有脚步声。',[
    ['收手','decide'],['确认私取','take',true]],'search','risk'),warning:true},
  exposed:{...line('赶路人','哎，货郎！你找的那个钱袋，在那人手里！','out','folk','listen','witness'),outcome:'exposed'},
  kept:{...line(n,'你把钱袋收进怀里。风过芦丛，遮住了最后一点红。','out','search','nod'),outcome:'kept'},
  leave:line(h,'天色不早了。掌柜的，后会有期。','out','search','farewell'),
  out:line('','','end','idle','farewell','wide'),
  end:{...pick('','',[],'idle','wide'),end:true}
};

// These short exchanges are only offered on returning to a recorded site.
// The merchant has no way to identify a thief who went unseen.
export const reunions={
  returned:{
    label:'问起那道红线',
    first:line(h,'掌柜的，这回把钱袋系牢了？','answer'),
    answer:line(m,'牢了。你看，我照着她的样子，也打了个死结。\n等她下了学，叫她猜猜哪个是我打的。','end','receive','nod','merchant')
  },
  kept:{
    label:'问他可曾寻到',
    first:line(h,'掌柜的，还在找那只钱袋？','answer','search'),
    answer:line(m,'嗯。方才瞧见草里一点红，拨开一看，是片枫叶。\n少侠先走吧，我再找一遍。','end','search','listen','maple')
  },
  exposed:{
    label:'听他说完',
    first:line(n,'商人弯下腰，盯着车轮上挂住的那一缕红线。','answer','search'),
    answer:line(m,'那人指给我看了。钱袋是谁拿的，我心里有数。\n那道红线……是我闺女一针一针缝的。','end','search','listen','thread')
  }
};
