// Shared model proportions approved on Yan's travelling spear study.
// Spatial retarget only. Never scale the simulation clock, a hit radius,
// weapon data or root speed when fitting a new silhouette.
export const LEG=1.37,UPPER_SCALE=1.13,HEAD=10.35;
export const HEAD_SCALE=HEAD/13.4;
export const THIGH=25*LEG,SHIN=26*LEG;
export const TORSO_RISE=(49-3.2)*(LEG-1)+33*(UPPER_SCALE-1);
