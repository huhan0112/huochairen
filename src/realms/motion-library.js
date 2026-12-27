import data from '../../art/portable/actions.json' with {type:'json'};
import rig from '../../art/portable/rig.json' with {type:'json'};
export const {rest,motion,kit,beats,easing}=data;
export const {toolLength}=rig;
export const dualGrip=new Set(rig.dualGrip);
export function clipFor(e,m){
  if(m.clip)return m.clip;
  if(m.finisher)return m.sweep?'wheel':'return';
  if(m.kind==='hammer')return ['pound','leap','cross','suspend'][m.n];
  if(m.kind==='rush')return e.role==='shield'?'bash':e.role==='saber'?'slice':'drive';
  if(m.kind==='sweep')return e.role==='saber'?'reverse':e.role==='forge'?'handle':'wheel';
  return {bow:'draw',hook:'chain',coal:'toss'}[e.role]||'pierce';
}

export function previewBeat(role,clip){
  return {
    guard:{pierce:['line',.18,.43],lift:['line',.18,.43]},
    hook:{wheel:['sweep',.22,.48]},
    pike:{wheel:['sweep',.18,.36],lift:['line',.18,.45]},
    shield:{bash:['rush',.29,.45],upper:['sweep',.19,.49]}
  }[role]?.[clip]||beats[clip];
}
