import {drawInkFigure,mapRigPose} from './ink-figure.js';
export function drawSoldier(c,g,e,P){drawInkFigure(c,mapRigPose(e.rig.pose,P),e.role,{time:g.time,flash:e.flash,dead:e.dead});}
