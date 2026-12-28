import {CAMERA_LIFT,STEP} from '../math.js';
import {cloth,poseAt} from '../rig.js';
import {EventPanel} from './event-panel.js';
import {Ledger} from './ledger.js';
import {Meeting} from './meetings.js';
import {StoryScreen} from './dialogue/screen.js';
import {REGIONS,GUARDS,STORIES,TITLES,regionName,title,symbol,appearance} from './routes.js';
import {fieldHints} from './world-art.js';
import {ChronicleMeeting,chronicleHistory} from '../chronicle/meeting.js';
import {journalGuide} from '../chronicle/guide.js';
import {resourceGuide} from '../chronicle/resources.js';
import {hudGoal} from '../mainline.js';
import {table} from '../chronicle/script.js';
import {pinErrand} from './settlements.js';

const prologueAction=(id,label,note='')=>({id,label,note});

function scenarios(){
  const out=[];
  const add=(id,s,detail)=>out.push({...s,id,name:title(s),detail,icon:symbol(s)});
  for(const kind of ['road','doctor','injured','trade','villager','challenge','raid','rare']){
    const s={kind,zone:'field',...(kind==='raid'?{variant:'b',rank:1,tier:4}:{})};
    add(kind,s,STORIES[kind][2]+' · '+(kind==='raid'?'交涉或破阵':kind==='road'?'留意目击提示':'相逢'));
  }
  for(const zone of REGIONS){
    const s={kind:zone,zone};add('story_'+zone,s,regionName(zone)+' · 山野小景');
  }
  for(const zone of REGIONS)for(const variant of ['a','b']){
    const s={kind:'guard',zone,variant,rank:1,tier:variant==='a'?3:4};
    add(appearance(s),s,regionName(zone)+' · '+GUARDS[zone][2]+' · '+(variant==='a'?'甲':'乙'));
  }
  for(let i=1;i<=5;i++)add('wild_'+i,{kind:'wild',zone:'field',tier:i,bonus:i===4},
    i===4?'越阶开花 · '+TITLES[5]:'野外宝箱 · '+TITLES[i]);
  for(const kind of ['cache','cave'])add(kind,{kind,zone:'hills',tier:3},'隐藏宝藏 · 已发现');
  return out;
}
const tours=scenarios();
// Event conversations freeze enemies and the encounter clocks. Witnesses
// still look around. Ledger, pause, hidden tab and battle freeze both.
export class JourneyUI{
  constructor({game,save,flush,toast,battle,inspect,resource,sound,draw,cross,images,blocked=()=>false}){
    Object.assign(this,{game,save,flush,toast,battle,inspect,resource,sound,draw,cross});
    this.panel=new EventPanel({choose:id=>this.choose(id),blocked,reduced:()=>!!game()?.fx.reduced});
    this.story=new StoryScreen({images,sound,blocked,send:(id,after)=>this.choose(id,after)});
    this.ledger=new Ledger({close:()=>this.close(),track:id=>this.track(id),visit:id=>this.visit(id),
      resource:id=>{this.close();this.resource(id)}});
    this.current=null;this.ignoreClickUntil=0;
  }
  get active(){return this.story.active||this.panel.active||this.ledger.active}
  key(e){
    if(this.prologueActive&&!this.panel.paused&&e.code==='KeyL'){e.preventDefault();if(!e.repeat)this.choose('read');return}
    if(this.story.active)this.story.key(e);
    else if(this.panel.active)this.panel.key(e);
    else if(this.ledger.active)this.ledger.key(e);
  }
  openLedger(demoPage=false){
    const g=this.game();
    if(!g?.jianghu||g.p.down)return;
    this.flush();this.sound.pause(true);
    const model=g.jianghu.ledger(g);
    model.goals=g.jianghu.nextGoals(g);
    if(g.saga){
      model.history=[...chronicleHistory(g),...model.history];
      model.story=journalGuide(g);
      model.resources=resourceGuide(g,model.pages);
    }
    model.settlements=g.jianghu.settlements?.(g)||[];
    if(g.jianghu.demo)model.demo=tours;
    this.ledger.show(model);
    if(demoPage&&model.demo)this.ledger.open(4);
  }
  // The first page of a formal scroll gets one short, skippable scene.
  // It establishes the red line, the first witness and the only
  // immediate objective without mutating saga progress.
  openPrologue(after=()=>{}){
    const g=this.game();
    if(!g?.saga||g.tutorial?.flags?.prologue)return after();
    this.close();
    this.prologueAfter=after;this.prologueActive=true;
    this.flush();this.sound.pause(true);
    this.panel.show({
      phase:'talk',event:'卷首引子 · 纸鸢初渡',title:'一根线先落在驿门',
      body:'\u98ce\u628a\u65e7\u7eb8\u9e22\u62d6\u8fc7\u5c71\u53e3\u3002\u4f55\u4e03\u8ffd\u4e86\u4e09\u8d9f\uff0c\u53ea\u6361\u56de\u534a\u622a\u7ea2\u7ebf\u3002\n\n\u7ebf\u5934\u5728\u4f60\u811a\u8fb9\u4e00\u98a4\u3002\u6709\u4eba\u9694\u7740\u5c71\u6cb3\u6572\u95e8\u3002',
      place:'第一卷　／　断鸢驿',who:'驿门外的红线',icon:'item-10',seal:'卷首',
      aside:'断鸢驿　·　找何七，接住他手里的断线。',
      chronicle:true,prologue:true,reduced:g.fx.reduced,
      actions:[prologueAction('begin','去找何七',g.touchControls?'左侧摇杆移动 · 靠近点交谈':'WASD 行走 · 靠近按 F'),prologueAction('read','翻开手册',g.touchControls?'查看本卷主线':'L 查看本卷主线')]
    });
  }
  close(){
    if(this.story.active){this.story.hide();this.ignoreClickUntil=performance.now()+220}
    if(this.panel.active){this.panel.hide();this.ignoreClickUntil=performance.now()+220}
    if(this.ledger.active)this.ledger.hide();
    this.current?.close();this.current=null;
    this.flush();this.sound.pause(document.hidden||!document.hasFocus());this.draw();
  }
  track(id){
    const g=this.game(),j=g.jianghu;
    if(g.p.down||g.ended)return;
    if(id.startsWith('visit:')){
      const pin=pinErrand(g,table.get(id.slice(6)));
      this.close();if(pin)this.toast('故人回访 · '+pin.name);
      return;
    }
    if(id==='purpose')id='quest';
    if(id==='quest'||id==='errand'){
      if(id==='quest'){j.tracked=null;j.towns.pinned=null;g.passage.pin('')}
      this.close();
      if(id==='quest'){
        const goal=hudGoal(g);
        this.toast([goal.step,goal.direction].filter(Boolean).join(' · '));
      }else this.toast('已指引委托地点 · T 可切回主线');
      return;
    }
    if(j.demo&&j.returnSite?.id===id&&j.visit?.id!==id&&j.returnReady(j.returnSite))return this.visit(id);
    const s=j.track(id);
    this.close();this.toast(s?'循路前往 · '+(s.name||title(s)):'已收起江湖指路');
  }
  // This route exists only in a slotless gallery tour. Real scrolls always
  // generate sites from their own coordinates, including secret rolls.
  visit(id){
    const g=this.game(),j=g?.jianghu,entry=tours.find(s=>s.id===id);
    if(!j?.demo||!entry||g.p.down||g.ended)return false;
    const located=REGIONS.includes(entry.kind)||entry.kind==='guard';
    const s=(located?j.tourLocation(g,entry):null)??{...entry,x:-214,y:38};
    if(s.kind==='cave'||s.kind==='cache')s.revealedAt=g.time;
    j.visit=s;j.tracked=null;j.bloom=j.activity=j.lamps=null;
    // The fire can be lit before the letter is found. Preserve either route
    // across tour visits, but still let the player replay the herb choice.
    const keep=s.kind==='forest'||s.kind==='field'&&(j.stage(s)||j.notes.get(s.id)?.code==='letter');
    if(!keep){
      j.notes.delete(s.id);j.clears.delete(s.id);j.progress.delete(s.id);
      j.chests.delete(s.id);j.social.delete(s.id);j.pendingWishes.delete(s.id);
    }
    j.watchTime=0;j.dirty=true;
    const p=g.p,dx=s.kind==='hills'?-160:s.kind==='bamboo'?0:0,dy=s.kind==='bamboo'?160:0;
    Object.assign(p,{x:s.x+dx,y:s.y+dy+75,vx:0,vy:0,kx:0,ky:0,a:-Math.PI/2,action:null,feet:null,silk:null});
    if(s.kind==='road'){p.x=s.x+70;p.y=s.y}
    g.land.stream(p.x,p.y,g.cam.halfW,g.cam.halfH);g.land.separate(p,12);
    const echo=s.kind==='field'&&j.notes.get(s.id)?.code==='letter'&&j.notes.has('letter:reply');
    if(echo){
      j.collect(g);
      const paper=j.points.find(v=>v.site===s&&v.part==='remember');
      if(paper){p.x=paper.x;p.y=paper.y+12;g.land.separate(p,12)}
    }
    if(j.returnReady(s)||keep&&j.stage(s))j.tracked=s;
    g.cam.x=p.x;g.cam.y=p.y-CAMERA_LIFT;g.fx.particles.length=0;g.fx.trails.length=0;g.fx.ghosts.length=0;
    p.pose=poseAt(p);cloth(p,STEP);g.started=false;j.refresh(g);
    this.close();
    this.toast(echo?'断鸢家书 · 按 F 读回音':title(s)+' · F 交互，L 可另选一处');
    return true;
  }
  interact(){
    if(this.active)return true;
    const g=this.game(),j=g.jianghu;
    if(!j)return false;
    j.refresh(g);if(!j.focus)return false;
    this.flush();this.sound.pause(true);
    this.current=j.focus.site.kind==='resident'?new ChronicleMeeting(g,j.focus,this.save):new Meeting(g,j.focus,this.save);
    this.scan=0;
    if(this.story.show(this.current))this.sound.pause(document.hidden||!document.hasFocus());
    else this.panel.show(this.current.model);
    this.draw();
    return true;
  }
  choose(id,after){
    if(this.prologueActive){
      if(id!=='begin'&&id!=='read'&&id!=='cancel')return;
      const g=this.game();
      if(g?.tutorial)g.tutorial.flags.prologue=true;
      this.prologueActive=false;this.close();
      this.save?.('tutorial/prologue');
      const next=this.prologueAfter||(()=>{});
      this.prologueAfter=null;next(id==='read');
      return;
    }
    const current=this.current;
    if(!current||this.save.blocked?.())return;
    const value=current.choose(id);
    if(this.current.retry&&this.save.hold){
      this.story.release();
      this.save.hold('江湖见闻 · '+value.event,
        ()=>{if(this.current===current)this.choose('retry',after)},
        ()=>{if(this.current===current)this.close()});
      return;
    }
    if(value?.battle){this.close();this.battle(value.battle);return}
    if(value?.reward){this.close();this.inspect(value.reward);return}
    if(value?.visit&&this.visit(value.visit))return;
    if(value?.cross){this.close();this.cross(value.cross);return}
    if(value?.closed){this.close();return}
    if(this.story.active&&after){after(value);this.story.draw(true);return}
    if(this.story.active)this.story.hide();
    this.panel.show(value);this.draw();
  }
  update(dt){
    if(this.panel.active)this.panel.update(dt);
    if(!this.current||this.panel.paused||this.story.paused||this.save.blocked?.()||document.hidden||!document.hasFocus())return;
    if(this.story.active)this.story.play.update(dt);
    const j=this.current.j;
    if(this.current.phase==='result'){
      if(j.bloom){
        j.bloom.elapsed=(j.bloom.elapsed||0)+dt;
        if(j.bloom.elapsed>=1.52)j.bloom=null;
      }
      return;
    }
    j.watchTime+=dt;this.scan=(this.scan||0)+dt;
    if(this.scan<.08)return;
    this.scan=0;
    if(this.current.s.kind!=='road')j.people=j.npcs();
    if(this.current.refresh()){
      if(this.story.active)this.story.play.refresh();
      else this.panel.show(this.current.model);
    }
  }
  paint(c,g,r){if(!this.active)fieldHints(c,g,r)}
}
