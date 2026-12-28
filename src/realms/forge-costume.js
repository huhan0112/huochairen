import {drawInkFigure,mapRigPose} from './ink-figure.js';
export function drawForge(c,g,e,P){drawInkFigure(c,mapRigPose(e.rig.pose,P),'forge',{facing:Math.cos(e.rig.a)>=0?1:-1,flash:e.flash});}
