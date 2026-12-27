import {proj} from '../../math.js';
import {drawInkFigure,mapYanPose} from '../ink-figure.js';
export function paintYan(c,q,options={}){drawInkFigure(c,mapYanPose(q,proj),'wind',{time:q.t??q.windTime??0,flash:0,dead:!!q.torn,showRig:!!options.bones});}
