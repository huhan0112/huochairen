import {proj} from '../../math.js';
import {drawInkFigure,mapYanPose} from '../ink-figure.js';
export function paintYan(c,q,options={}){
  drawInkFigure(c,mapYanPose(q,proj),'wind',{
    facing:q.flow==null?undefined:Math.sign(q.flow)||1,
    banner:options.cloth!==false&&{pin:proj(q.pin),signal:q.signal,torn:q.torn},
    showRig:!!options.bones
  });
}
