import {drawInkFigure,mapRigPose} from './ink-figure.js';
export function drawForge(c,g,e,P){drawInkFigure(c,mapRigPose(e.rig.pose,P),'forge',{time:g.time,flash:e.flash,dead:e.dead});}
