// The bank belongs to the streamed landscape. Inspecting a landmark only
// reads the current receipt, it never enters a room or advances the tide.
export function bankStops(g){
  const gate=g.passage?.gate;
  if(!gate||g.saga?.visit||Math.abs(gate.x-g.p.x)>2600||Math.abs(gate.y-g.p.y)>2600)return [];
  const stage=g.passage.stage;
  const rows=[
    ['bridge','断桥',-260,147,'三段桥纹都被刮走了，铜屑散在渡卫的盾沿。','铜片拼出的浪纹还嵌在木板上。断桥通了，通向江心的水路也露了出来。',1],
    ['eye','江心潮眼',269,162,'两股逆流拧在一起，桥下传来小孩子的脚步声。','两颗凝潮珠在水底一明一暗，潮眼已经稳了。旧码头下有一口倒扣的钟。',2],
    ['dock','旧码头',-76,361,'一条船缆从石阶下伸出来，紧紧系在那口沉钟上。','空船已经靠岸。船板上的小脚印，正好排成那一夜的渡客名册。',3]
  ];
  if(stage>=3)rows.push(['keeper','守钟人',172,390,'','我数了一百七十二个人，怎么也凑不齐。直到钟响，才想起把自己也算上。'+
    (stage===3?'三样东西带在身上，修为蓄满后在行囊里鸣钟开脉。':'江迟在沉钟镇等着。那半截白缨，是断风崖的燕回留下的。'),3,'hermit']);
  return rows.map(([id,who,x,y,before,after,limit,actor])=>({id:'bank.'+id,kind:'resident',role:'shore',zone:'hills',
    x:gate.x+x,y:gate.y+y,who,actor:actor||'',label:'沉钟渡',idle:stage>=limit?after:before}));
}
