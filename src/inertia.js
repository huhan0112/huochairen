import {RAD,PI,clamp,mix,ease,keyframe,sin,cos} from './math.js';

// Phase offsets are measured on the authored, unwrapped joint curves. No
// frame-to-frame spring integration: the same sub-tick pose feeds the grip,
// sword segment, wind and contact sweep, even at 250% attack speed.
export const WEIGHT={
  weight:{load:1,lag:.052,brake:1,stop:1.18,push:1.13,carry:1.18},
  flow:{load:.56,lag:.033,brake:.63,stop:1.02,push:1,carry:1},
  speed:{load:.31,lag:.021,brake:.4,stop:.91,push:.91,carry:.91}
};
export const massOf=w=>WEIGHT[w.art]||WEIGHT.flow;
// Charged cuts reuse the raised part of 破岳. Keep the shoulder extension,
// elbow, drive and heel on the same authored beat as the retimed blade.
export function formPhase(cut,t){
  if(!cut.charged)return t;
  const [a,b]=cut.active;
  return t<a?.24+.27*t/a:t<b?.51+.16*(t-a)/(b-a):.67+.33*(t-b)/(1-b);
}
export function swingFrame(p,ac,t){
  const cut=ac.cut,keys=cut.keys,weight=massOf(p.weapon);
  const phaseTime=formPhase(cut,t);
  const q=keyframe(keys,t);
  const load=weight.load*(cut.twin?.65:cut.thrust?.63:1);
  // Keep quick cuts short and compress the load at maximum haste. Lead from
  // the planted hip, then the shoulder, with the tip last to reverse.
  const rate=ac.rate||1;
  // The second hand locks the axes together at full extension. Allow
  // trailing on the lift, then constrain it as the wrists meet the target.
  const brace=cut.brace?ease(phaseTime,.37,.48)*ease(phaseTime,.69,.54):0;
  const lag=weight.lag*(cut.twin?.49:cut.turn?.66:1)*(1-.96*brace)/Math.pow(rate,.35);
  const [begin,end]=cut.active;
  const opening=ease(t,0,begin*.65),settle=ease(t,1,cut.chain-.035);
  const stretch=opening*settle;
  const past=keyframe(keys,t-lag*stretch);
  const hip=keyframe(keys,t+lag*.62*stretch);
  const phase=ease(t,begin-.06,begin+.10)*ease(t,end+.07,end-.13);
  const restraint=stretch*(1-.39*phase);
  q[0]=mix(q[0],hip[0],.91);q[1]=mix(q[1],hip[1],.43);
  q[4]+=clamp((past[4]-q[4])*.35,-8,8);
  q[6]+=clamp((past[6]-q[6])*.25,-4,4);
  const drag=clamp((past[7]-q[7])*(.66+.34*restraint),-17,17);
  const pitch=clamp((past[8]-q[8])*(cut.brace?.69:.55),-11,11);
  q[7]+=drag;q[8]+=pitch;
  // Counter-load before release. The stance widens and sinks into the
  // leading foot; the physical root remains under player control.
  const windup=ease(t,0,begin*.76)*ease(t,begin+.15,begin);
  const sink=ease(t,end-.23,end-.042)*ease(t,.98,end+.055);
  const planted=1-.69*p.run;
  q[2]+=load*(-5.7*windup+3.5*sink)*planted;
  q[3]+=load*(5.6*windup+4*sink)*planted;
  q[10]+=load*(-2.96*windup+2.3*sink)*planted;
  // Momentum from the last part of the attack survives the end of the
  // damage window. Brake once, with a small counter-swing before chaining.
  const u=clamp((t-end+.075)/(1-end+.075));
  if(u>0&&u<1){
    const follow=sin(u*PI*1.57)*ease(u,1,.58)*weight.brake;
    const sense=keyframe(keys,end-.18),late=keyframe(keys,end-.015);
    const yaw=clamp((late[7]-sense[7])*.241,-16,16);
    const vertical=clamp((late[8]-sense[8])*.24,-11,11);
    q[7]+=follow*yaw;q[4]+=follow*yaw*.31;
    q[8]+=follow*vertical;
    q[6]-=follow*(cut.brace?2.2:1.4);
    q[1]+=follow*yaw*.23;
  }
  if(p.weapon.art==='weight'&&cut.drop){
    // The heel drives just before full extension. Keep the body over the
    // front knee after the contact window, even on a miss.
    const drive=ease(phaseTime,.22,.47)*ease(phaseTime,.85,.62);
    const settle=ease(phaseTime,.53,.71)*ease(phaseTime,.98,.78);
    q[2]+=2.15*drive;q[3]+=2.7*settle;q[10]+=drive*1.75;
    q[8]-=4.2*settle;q[6]-=settle*1.86;
    // Resolve the finish after the live edge has passed. A shield kicks
    // the grip back under the chin. On a miss both arms have to lift the
    // point out of a lower, wider arc. Flesh preserves the authored draw.
    const brake=ease(t,end-.012,end+.084)*ease(t,.984,end+.11);
    if(ac.shield){
      q[2]-=8*brake;q[3]-=5*brake;q[5]-=7.5*brake;
      q[6]+=10*brake;q[7]+=23*brake;q[8]+=28*brake;q[10]-=6*brake;
    }else if(!ac.confirmed){
      q[1]-=8*brake;q[2]+=4*brake;q[3]+=7.8*brake;
      q[6]-=6.6*brake;q[7]-=(cut.brace?5:16)*brake;q[8]-=7*brake;
    }
  }else if(p.weapon.art==='speed'&&cut.twin){
    // The returning point leads the wrist during the unarmed crossover.
    const turn=ease(t,.369,.458)*ease(t,.558,.461);
    q[5]-=5.2*turn;q[7]-=11.4*turn;q[8]+=9*turn;
    q[1]+=5*turn;q[3]-=2*turn;
  }else if(p.weapon.art==='flow'&&!cut.turn){
    const step=p.run*ease(t,0,begin*.87)*ease(t,end,begin);
    q[0]-=3.3*step;q[3]+=1.78*step;q[1]-=step*1.6;
  }
  return q;
}
export function impactTime(w,cut){
  const duration=cut.hitstop*massOf(w).stop;
  if(w.art==='weight')return clamp(duration,.058,.086);
  if(w.art==='speed')return clamp(duration,.016,.026);
  return clamp(duration,.028,.042);
}
export function resistance(c,ac,p){
  const hit=ac.contact;
  const u=clamp((p.clock-hit.at)*Math.sqrt(ac.rate||1)/hit.span);
  const v=sin(u*PI*1.46)*ease(u,1,.37)*hit.amount;
  c.reach-=4.65*v;c.handZ+=2.05*v;c.drop+=1.68*v;
  c.sword-=hit.sense*RAD*(hit.amount>.9?10.4:5.5)*v;
  c.pitch+=(hit.lift?.038:.115)*v;
  c.leanX-=cos(hit.a)*3.21*v;c.leanY-=sin(hit.a)*3.21*v;
}
export function resist(p,ac,amount,a,reduced){
  // A cut can cleave a crowd, but the wrist only absorbs one impulse.
  const value=amount*(reduced?.55:1);
  if(ac.contact){
    if(value>ac.contact.amount){ac.contact.amount=value;ac.contact.a=a}
    return;
  }
  const k=massOf(p.weapon),s=ac.prev?.tip,t=p.pose.edge.tip;
  const dx=s?s[0]-p.x:0,dy=s?s[1]-p.y:0;
  ac.contact={at:p.clock,amount:value,a,
    sense:Math.sign(dx*t[1]-dy*t[0]),lift:!!ac.cut.lift,span:.079+.049*k.load};
}
