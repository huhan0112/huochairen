// Yan and the independent portrait keep the original study proportions.
// Spatial retarget only. Never scale the simulation clock, a hit radius,
// weapon data or root speed when fitting a new silhouette.
export const LEG=1.37,UPPER_SCALE=1.13,HEAD=10.35;
export const HEAD_SCALE=HEAD/13.4;
export const THIGH=25*LEG,SHIN=26*LEG;

// The playable hero keeps the same head, torso and shoulder width. Both
// halves of a limb share one scale, including the reach of a two-hand grip.
export const HERO_LEG=1.25,HERO_ARM=1.03;
export const HERO_THIGH=25*HERO_LEG,HERO_SHIN=26*HERO_LEG;
export const TORSO_RISE=(49-3.2)*(HERO_LEG-1)+33*(UPPER_SCALE-1);
