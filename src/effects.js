import {cos,sin,PI,TAU,rand,pick,exp,clamp,max,min,hypot} from './math.js';

const PALETTES={
  rock:['#234346','#66746b','#102e3b','#cfb681','#eee8ca'],
  earth:['#3a342a','#846743','#ceaa6f','#42413b'],
  tree:['#432e21','#9a6134','#d3a156','#314d3e','#4b6739'],
  maple:['#8a240f','#f65924','#cf2711','#ee9f3f'],
  gold:['#ed8f16','#edc34a','#ffdc6d','#a67616'],
  leaf:['#315542','#748636','#a5ae58','#4d7360'],
  lily:['#d03820','#ef6c32','#8a3926','#477e56'],
  plume:['#fff4cf','#d59a38','#dfbc79','#ffecab'],
  shade:['#0b2126','#191720','#292735','#703333','#d83f20'],
  animal:['#715339','#e7c696','#fff9e8','#c89b63']
};
const fieldLimits={flashes:27,rings:55,stains:165,ghosts:10};
// Game also checks the particle count before drawing from the shared RNG.
// Keep the simulation queue independent of scene-specific display limits.
const particleLimit=510;

function age(list,dt){
  let last=0;
  for(const e of list){
    e.life-=dt;
    if(e.life<=0)continue;
    list[last++]=e;
  }
  if(last!==list.length)list.length=last;
}

function advanceParticles(list,dt){
  if(!list.length)return;
  const spark=exp(-2.3*dt),leaf=exp(-2.7*dt),air=exp(-1.9*dt),ground=exp(-13*dt);
  let last=0;
  for(const e of list){
    e.life-=dt;
    if(e.life<=0)continue;
    e.x+=e.vx*dt;e.y+=e.vy*dt;e.z+=e.vz*dt;
    e.vz-=e.g*dt;e.rot+=e.spin*dt;
    let decay=e.kind==='spark'?spark:e.kind==='leaf'?leaf:air;
    if(e.z<0){
      e.z=0;e.vz*=-.24;decay=ground;e.spin*=.62;
    }
    e.vx*=decay;e.vy*=decay;
    list[last++]=e;
  }
  if(last!==list.length)list.length=last;
}

export class Effects {
  constructor(){
    this.particles=[];this.rings=[];this.flashes=[];this.stains=[];this.ghosts=[];this.trails=[];
    this.shake=0;this.shakeA=0;this.shakeScale=1;this.light=0;
    this.limits=fieldLimits;this.reduced=false;
  }
  get reduced(){return this._reduced}
  set reduced(value){
    this._reduced=!!value;
    if(!this.budgets)return;
    this.limits=this._reduced?this.budgets.reduced:this.budgets.normal;
    if(this._reduced)this.shake=this.light=0;
    // Keep the newest impacts when switching modes during a fight.
    for(const key in this.limits){
      const list=this[key],excess=list.length-this.limits[key];
      if(excess>0)list.splice(0,excess);
    }
  }
  push(list,v,limit){
    if(list.length>=limit)list.shift();
    list.push(v);
  }
  particle(kind,x,y,z,vx,vy,vz,g,color,size,life){
    this.push(this.particles,{kind,x,y,z,vx,vy,vz,g,color,size,life,max:life,
      rot:rand(-PI,PI),spin:rand(-14,14)},this.reduced?195:particleLimit);
  }
  flash(x,y,z,r,a,color,life=.125) {
    this.push(this.flashes,{x,y,z,r,a,color,life,max:life},this.limits.flashes);
  }
  shakeAt(a,n){
    if(this.reduced)return;
    if(n>this.shake)this.shakeA=a;
    this.shake=min(7.5,max(this.shake,n));
  }
  ring(x,y,z,r,col,dur,tilt=0){
    this.push(this.rings,{x,y,z,r,col,life:dur,max:dur,tilt},this.limits.rings);
  }
  stain(x,y,size,col,life=4,typ='ink'){
    this.push(this.stains,{x,y,size,col,life,max:life,typ,a:rand(-PI,PI),s:Math.random()},this.limits.stains);
  }
  impact(e,who,pt,a,strong,kill){
    const [x,y,z]=pt;
    const leaf=e.mat==='leaf',enemy=e.mat==='shade',stone=e.mat==='rock'||e.mat==='earth';
    const colors=PALETTES[e.kind]||PALETTES[e.mat];
    const blades=who.weapon, mult=this.reduced?.42:1;
    const heavyStone=stone&&(blades.art==='weight'||strong);
    const amount=stone?Math.ceil((heavyStone?5+Math.floor(Math.random()*4):2+Math.floor(Math.random()*3))*mult):
      Math.ceil((leaf?7:kill?12:strong?7:2)*mult);
    for(let i=0;i<amount;i++){
      const ang=stone?a+rand(-1.00,1.00):a+rand(-1.55,1.55)+(Math.random()<.23?PI:0);
      const v=rand(47,kill?330:230);
      const type=enemy?'ink':leaf||e.mat==='tree'&&i%2?'leaf':stone?'grit':'shard';
      this.particle(type,x+rand(-7,7),y+rand(-7,7),z+rand(-4,5),cos(ang)*v,sin(ang)*v,
        rand(22,kill?276:186),type==='leaf'?498:889,pick(colors),rand(1.25,enemy?6:4.6),rand(.19,.57));
    }
    if(e.mat==='tree'){
      const n=(kill?16:strong?5:1)*mult;
      for(let i=0;i<n;i++){
        const dx=rand(-.34,.34)*e.w,dy=rand(-.24,.24)*e.w;
        const h=rand(.53,.87)*e.h;
        this.particle('leaf',e.x+dx,e.y+dy,h,-31+cos(a)*rand(24,148)+dx*.5,
          sin(a)*rand(32,97)+dy*.3,rand(-92,28),218,pick(colors),rand(1.9,4.75),rand(.69,1.34));
      }
    }
    if(!leaf){
      if(!this.reduced||!stone)this.flash(x,y,z,this.reduced?23:stone?29:kill||strong?68:36,a+rand(-.4,.4),stone?'#ffbe48':blades.edge);
      if((kill||strong)&&!stone&&!this.reduced)this.ring(x,y,z,kill?58:43,'#ffffec',.165,.6);
      for(let i=0;i<(stone?0:kill||strong?5:e.mat==='tree'?1:2)*mult;i++){
        const ang=a+rand(-1.85,1.85)+(i%3===0?PI:0), s=rand(126,622);
        this.particle('spark',x,y,z,cos(ang)*s,sin(ang)*s,rand(-95,215),325,
          i%2?'#fffde2':stone?'#ffbf44':blades.edge,rand(.9,2.5),rand(.085,.268));
      }
      this.shakeAt(a,(kill&&strong?5.6:strong?3.8:stone?2.2:1.7)*(blades.art==='weight'?1.23:blades.art==='speed'?.69:1));
      if(!this.reduced&&!stone)this.light=max(this.light,kill||strong?.9:.55);
    }else if(Math.random()<.6)this.flash(x,y,z,16,a,blades.edge,.078);
    if(kill){
      if(enemy){
        if(e.elite&&!this.reduced&&!(this.inkRest>0)){
          this.inkRest=.5;
          for(let i=0;i<16;i++){
            const d=i*2.4,v=rand(56,154);
            this.particle('ink',e.x,e.y,e.r+13,cos(d)*v,sin(d)*v,rand(10,135),328,
              pick(colors),rand(2,6),rand(.26,.48));
          }
        }
        this.stain(e.x,e.y,e.r*1.6,'#0d252a',4.2);
        for(let i=0;i<8*mult;i++)this.stain(e.x+rand(-37,37),e.y+rand(-32,32),rand(2,8),'#11252a',rand(1.9,3.9));
        for(let i=0;i<4*mult;i++)this.particle('shard',x,y,z,rand(-192,192),rand(-145,145),rand(91,260),781,'#fff1d4',rand(2.5,5),.38);
      }else if(leaf)this.stain(e.x,e.y,15,'#66703a',2.6,'cut');
      else if(e.mat==='tree'||stone){
        this.stain(e.x,e.y,e.r*1.14,'#574e34',9,'dust');
        for(let j=0;j<8*mult;j++)this.stain(e.x+rand(-e.r,e.r),e.y+rand(-e.r,e.r),rand(2,9),pick(colors),rand(5,11),'chip');
      }
    }
  }
  // A two-handed finish vents the wind where the live tip skims the paper.
  // This is a ground accent, not an extra hitbox or source of experience.
  landing(x,y,a,w,wet){
    this.ring(x,y,0,wet?73:45,wet?'#e8fffc':w.edge,.22);
    if(this.reduced)return;
    this.flash(x,y,5,38,a,w.edge,.095);
    if(wet)this.ring(x,y,0,39,'#ffffff',.34);
    else this.stain(x,y,26,'#203c3c',.72);
    const count=min(16,particleLimit-this.particles.length);
    for(let j=0;j<count;j++){
      const angle=a+(j%2?-1:1)*rand(.65,2.3),speed=rand(74,291);
      const col=wet?'#e2fffe':j%3===0?w.edge:j%3===1?'#21363a':'#bc9f66';
      this.particle(wet||j%3===0?'spark':j%3===1?'ink':'grit',x,y,3,speed*cos(angle),speed*sin(angle),
        rand(33,195),593,col,rand(1.2,3.45),rand(.13,.34));
    }
  }
  ghost(p,life) {
    if(this.reduced)return;
    this.push(this.ghosts,{x:p.x,y:p.y,pose:p.pose,weapon:p.weapon,life,max:life,
        look:p.look,style:p.style,parts:p.parts,outfit:p.outfit,fabric:p.fabric,
        dir:p.action?.dir,dash:p.action?.kind==='dash'},this.limits.ghosts);
  }
  kick(x,y,a,dash,wet){
    if(wet)this.ring(x,y,0,dash?56:30,'#effff4',.52);
    for(let i=0;i<(this.reduced?2:dash?12:4);i++){
      const b=a+PI+rand(-1,1),s=rand(21,dash?256:73);
      this.particle(wet?'spark':dash?'ink':'dust',x+rand(-3,3),y+rand(-3,3),3,s*cos(b),s*sin(b),
        rand(18,100),369,wet?'#edfffb':dash?'#173c3d':'#a19b7d',rand(1,4),rand(.147,.335));
    }
  }
  update(dt) {
    if(this.inkRest>0)this.inkRest-=dt;
    this.shake*=exp(-22*dt);this.light*=exp(-15*dt);
    if(this.reduced)this.shake=0;
    age(this.flashes,dt);age(this.ghosts,dt);
    advanceParticles(this.particles,dt);
    age(this.rings,dt);age(this.stains,dt);
    for(let j=this.trails.length-1;j>=0;j--){
      const t=this.trails[j];
      t.age+=dt;
      while(t.path.length && t.age-t.path[0].time>t.life)t.path.shift();
      if(!t.path.length&&t.age>t.life)this.trails.splice(j,1);
    }
  }
}
