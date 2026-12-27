// Optional return visits are anchored to earlier answers. Their location is
// always a resident's ordinary street position, even after a chapter ends.
export const visits=[
  ['pineLamp','side3','pine.child','灯底的剑穗',
    '那位哥哥走不动，还要我把灯往枫下村那头照。我捡到这截剑穗，你帮我带给陆伯好不好？',
    '把剑穗系在灯上','灯穗打着旋，照出两个缝在一起的「陆」字。'],
  ['pineLetter','pineLamp','maple.keeper','两截旧木',
    '这剑是我拿他家门板削的。断了也好，正缺一根拐杖。把这两截木头带给他。',
    '替他捎回拐杖','陆伯把一把糖塞在杖头。「给提灯的那个小的。」'],
  ['pineWalk','pineLetter','pine.injured','再走三步',
    '原来他还留着另一半门板。劳你扶一把，我想亲手把这包糖交给孩子。',
    '陪他走到茶棚','他走到第三步才发觉，你早就松了手。茶棚多了一把靠在桌边的木杖。'],
  ['bellSong','side6','bell.boat','船歌的下句',
    '那位旅客把船歌只唱了一半。下句的拍子，得去问镇中敲铃的奚九。',
    '记下船桨的拍子','一长两短。江迟用桨柄又敲了一遍，像有人在门外等。'],
  ['bellChime','bellSong','bell.smith','一长两短',
    '我把唱不出的半句铸进了这只小铃。把它给那位怕黑的旅客，叫他试着敲一下。',
    '带走那半句','小铃在袖中轻轻响了。渡工的船桨，隔了整条街还在和它打拍子。'],
  ['bellHome','bellChime','bell.traveller','有人应门',
    '我想起来了。每次我爹打鱼回来，总在门上敲这三下。现在轮到我等他了。',
    '把小铃挂上船头','一长两短。旧码头所有的灯，都朝水面歪了一下。'],
  ['forgeMark','side9','forge.guard','没有署名的器物',
    '学徒打的第一件东西忘了落款。我刻坏过几把刀，掌柜那里还收着试手的铜片。',
    '替学徒借块铜片','守卫在掌心比了个小小的「火」字。'],
  ['forgeStamp','forgeMark','forge.trader','留一处不磨',
    '学徒来过，问我怎么磨掉那块锤疤。我说别磨。隔着十年，他还能一眼认出自己头一锤。',
    '把锤疤拓成印','掌柜把印倒过来。歪歪斜斜的一点，竟像一簇小火。'],
  ['forgeSign','forgeStamp','forge.apprentice','第一块招牌',
    '师父说我这一锤太轻。我倒想让它留在街上，等他哪天出炉，看看是谁开了第一家铺子。',
    '挂起小火招牌','工坊门前的招牌晃了两下。守卫第一个来，托他补一把旧刀。']
];

// Let the earlier answer change what the next person actually says. The
// branch converges without charging a key item or adding a second payout.
export function visitLine(n,log){
  switch(n.id){
    case 'pineLamp':if(log.get('side3'))return '哥哥怕陆伯担心，只肯报平安。我把剑穗藏在灯底，你把灯送去，别当面拆穿他。';break;
    case 'pineLetter':if(log.get('side3'))return '平安就好。我没看见什么断剑。山路滑，你把这根拐杖捎回去，别说是我给的。';break;
    case 'pineWalk':if(log.has('side2'))return (log.get('side2')?'路过的药客替我换了药。':'游医拿新补好的药篓给我送了药。')+'有了这根杖，我自己也能走到茶棚了。';break;
    case 'bellSong':if(log.get('side6'))return '你给他的灯照得见岸，照不见家。听听这船桨的拍子，奚九知道它的下半句。';break;
    case 'bellHome':if(log.has('side7'))return '摆渡商人说，烦心事留在船上。可这铃声我得带着。一长两短，是我爹回来敲门的声音。';break;
    case 'forgeMark':return log.get('side9')?'学徒的炉钩上刻有名字，可冷炉街还没人认他的手艺。帮他去工坊掌柜那儿讨块做招牌的铜片吧。':'那只铜铃已经送去渡口，学徒才想起没留名字。去工坊问掌柜借块铜片，我教他做块招牌。';
    case 'forgeStamp':if(log.get('side8')===1)return '小兽又来窝里睡了，肚子底下还压着学徒试手的铜片。你看，这一点锤疤多像一簇小火。';break;
  }
  return n.line;
}

export function streetReply(g,id){
  if(g.saga.visit)return '';
  const l=g.saga.log,done=k=>l.has(k),p=g.passage,j=g.jianghu;
  const fire=()=>Array.from(j.notes.values()).some(n=>n.code==='fire');
  const w=p.volumes.wind,f=p.volumes.forge;
  switch(id){
    case 'post.runner':
      if(done('wayfarer'))return '今早第一趟信就送到了。何七把那只旧纸鸢挂在门上，说再也用不着它替人赶路了。';
      if(done('spool'))return '那匣子里的歪松，我在芦花原见过。你去的时候，替我看看牵线的孩子还在不在。';break;
    case 'reed.seeker':
      if(j.notes.has('letter:reply'))return '爹信上多画了一个人。你看，那个人像不像你？';break;
    case 'pine.guide':
      if(done('pineWalk'))return '剑客刚从我身边走过，说要把能走路的喜信捎去枫下村。';
      if(done('wayfarer'))return '歪松底下的小路又接上了。你循着叶背的铜锈去，枫下村的陆伯认得。';
      if(fire())return '松火亮了，营地里的人终于能看清你捎来的那幅画了。';break;
    case 'pine.healer':
      if(done('pineWalk'))return '这条街他已经能走两个来回了。下次来拿药，大概该轮到我请他帮忙。';
      if(done('side3'))return '伤口好包，那两截断剑却怎么也拼不好。提灯的孩子往他那里跑了三趟。';break;
    case 'pine.tea':
      if(done('pineWalk'))return '那位剑客今儿没叫人扶。瞧，拐杖还靠在我桌旁。';
      if(fire())return '游医从新点的松火里借了一块炭，正好够再温一壶茶。';break;
    case 'pine.child':
      if(done('pineWalk'))return '陆伯的糖一半给了我，一半我又还给了那位哥哥。你看，他站起来啦！';
      if(done('side4'))return l.get('side4')?'茶炉挪到路口了。天黑以后，我把灯也往那边挪。':'掌柜留着第三盏茶。我在盏底看见一座没有钟的楼。';break;
    case 'pine.wood':
      if(done('side2'))return l.get('side2')?'游医把草药分给过客，我也把干枝分给了茶棚。':'多亏你补好了药篓，游医腾出手给剑客换了药。';
      if(fire())return '营地有了火，我今晚就把柴背到茶棚去。';break;
    case 'maple.keeper':
      if(done('mapleSeal'))return '树根里那一声不孤单了。江底的钟在答它。去沉钟镇找奚九，他知道钟是怎么沉下去的。';
      if(g.travel.book.total)return '听见了么？半声在树根，半声在沉钟渡。等你循完三处叶脉，我再把钟里的话交给你。';break;
    case 'bell.smith':
      if(w.seals===7)return '燕回守的是船上没路引的那些人。将印的风声传回来了，你听，连我的小铃都认得那阵风。';
      if(done('ferryman'))return '江迟从渡簿里拈出半截白缨。断风崖上的背旗，就缺那半截穗子。';
      if(p.stage>=3)return '桥纹、潮眼、钟舌都在了。'+(p.done?'快去找渡工江迟，船已经靠上岸了。':'还缺一声心跳。修为蓄满后，在行囊里鸣钟开脉。');break;
    case 'bell.boat':
      if(done('windSeal'))return l.get('windSeal')?'背旗系在渡绳上，今夜不用再问谁先上船。':'燕回把路让出来了。炉桥若能再开，我们就把船开到天亮。';
      if(done('bellHome'))return '铃一响，那位旅客就笑了。他现在比我还会唱船歌。';
      if(p.stage===3)return '最后一班船还差一个活人来应声。三物都齐了，先在行囊里鸣钟开脉。';
      if(l.get('side1')===1)return '驿里送来的那条麻绳，昨夜救了两个人。';break;
    case 'bell.trader':
      if(done('bellHome'))return '船头那只铃一响，客人的烦心事就轻了。今夜的船钱算我请。';break;
    case 'bell.watch':
      if(done('side7'))return l.get('side7')?'商人总算找到了听他诉苦的人，船也轻了一截。':'商人学会了打活扣，说是从你的红线故事里听来的。';
      if(p.stage>=2)return '两颗珠把潮眼定住了。江面一静，旧码头下的人声就听得分明。';
      if(p.stage===1)return '桥板接上了。两股逆流还在拽它，先去江心稳住潮眼。';break;
    case 'wind.flag':
      if(done('windSeal'))return '旗尾悄悄转向炉桥镇。风里有一声极轻的锤响。';
      if(w.seals===7&&!w.advanced)return '燕回在旗背留字。「三件信物已齐。修为蓄满，先在行囊引气，再回来听我说完。」';break;
    case 'forge.smith':
      if(done('join'))return '冷炉街的灯都亮了。五个地方一齐托我捎话，山河城的闻迟还在等你。';
      if(f.seals===7&&!f.advanced)return '炉心还烫，别急着落锤。等你在行囊破境听风，我再把风印和炉心合在一处。';
      if(done('windSeal'))return '风印搁在砧上一响，师父便在里面回了三锤。先夺火砂，再开泉闸。';break;
    case 'forge.guard':
      if(done('forgeSign'))return '小火招牌已经挂上。我拿旧刀去补，学徒分文不收。';
      if(done('join'))return '这条路从今天起不收路引。阿砧叫我把守门的锁都熔了铸铃。';break;
    case 'forge.trader':
      if(done('forgeSign'))return '学徒把锤疤刻在招牌上了。我得给那一小簇火留个好位置。';break;
    case 'forge.wife':
      if(f.seals===7)return '铸阙托人把空饭盒送了出来。头一次，他还在盒底留了一句「明天多做一份」。';
      if(done('side8'))return l.get('side8')?'仓后那只小兽有了窝，搬运工天天跟我讨剩饭。':'仓窗补好了，守卫总算能吃上一顿热饭了。';break;
  }
  return '';
}
