// Frame coordinates are local to each crop. The last pose already holds the bottle.
export const doctor={
  kind:'doctor',title:'草木回春',who:'采药游医',
  poses:{
    idle:['healer-idle',267,148,775],
    pick:['doctor-1',305,403,775],
    grind:['doctor-2',210,188,776],
    give:['healer-interact',248,168,776]
  },
  prop:'item-2',
  intro:[
    {who:'旁白',text:'游医拨开草叶，摘了两片嫩叶。\n指尖碰到那朵白花，又轻轻让开了。',pose:'pick',shot:'npc'},
    {who:'少侠',text:'这一株开得最好，怎么偏偏留下它？',pose:'pick',shot:'point'},
    {who:'采药游医',text:'留它结籽呀。明年走这条路的人，\n说不准也有磕着碰着的时候。',pose:'idle',shot:'pair'}
  ],
  question:'趁露水没干，劳你帮我捣叶子，我来封瓶，成么？',
  choices:{
    medicine:{
      label:'帮忙研药',note:'获枫露草 1 株',
      lines:[
        {who:'采药游医',text:'瞧，先贴着臼边这么一转……好了，换你来。',pose:'grind',shot:'npc'},
        {who:'旁白',text:'笃，笃。你接过药杵，青汁溅了半袖。\n游医封好青瓷瓶，又从篓里摸出一只小白瓶。',pose:'give',shot:'item',prop:'item-2'},
        {who:'采药游医',text:'白瓶里这株枫露草，给你留着防身。\n若是受了伤，记着别让伤处沾水。',pose:'give',shot:'pair'}
      ]
    }
  },
  revisit:{
    medicine:[
      {who:'采药游医',text:'来，考考你。还认得这味草么？',pose:'idle',shot:'npc'},
      {who:'少侠',text:'闭着眼也闻得出来。\n这一袖子药汁，倒没白溅。',pose:'idle',shot:'pair'}
    ]
  }
};
