// A hand mounts at the guard. A long hilt adds a second grip below it,
// whereas paired sabres use one independent mount on each wrist.
export const SWORDS = [
  { id:'stream', art:'flow', name:'青溪', length:91, width:6.1, guard:11, grip:19,
    speed:1, power:1, wind:24, curve:0, color:'#167876', edge:'#73fff1', steel:'#d6f7ef',
    spine:'#387c83', hilt:'#142933', trim:'#ffc067', tassel:'#d93422', profile:'jian' },
  { id:'sun', art:'weight', name:'落日', twoHanded:true,gripGap:14, length:128, width:15, guard:17, grip:33,
    speed:.68, power:1.52, wind:30, curve:0, color:'#993117', edge:'#ffbc43', steel:'#bd8256',
    spine:'#33222c', hilt:'#37212a', trim:'#ffd891', tassel:'#ffb944', profile:'heavy' },
  { id:'moon', art:'speed', name:'寒月', dual:true, length:76, width:6.2, guard:8, grip:16,
    speed:1.18, power:.90, wind:23, curve:5.8, color:'#295aa0', edge:'#b6daff', steel:'#ecf3ff',
    spine:'#5053a3', hilt:'#222449', trim:'#faf3bc', tassel:'#5158d5', profile:'saber' }
];
// Time, pelvis rotation, chest rotation, torso lean, drop, arm heading,
// reach, hand height from shoulder, blade yaw, blade pitch, counter-arm reach,
// stance shift. Angles in degrees. Unwrapped headings retain the turn direction.
export const CUTS=[
  {id:'cut',name:'截流',dur:.344,active:[.18,.64],chain:.82,damage:1.13,hitstop:.032,
   kick:235, advance:27, keys:[
    [0,   3,  16,  5, 3,  45,21,-17, 55,   6, 12,-2],
    [.16, 23, 48, -2, 8,  85,24,  1, 118, 22, 18,-5],
    [.31,  4, 10,  9, 6,  43,32, -2,  76, 12,  6, 1],
    [.43,-24,-41, 18, 7, -10,36, -7,   2, -6,-21, 9],
    [.60,-35,-73, 22,12, -55,30,-11, -99,-16,-27,12],
    [.73,-32,-70, 16,10, -61,26,-14,-132,-20,-22, 9],
    [1,  -15,-35,  8, 4, -38,20,-20, -82,-12, -4, 2]
  ]},
  {id:'rise',lift:true,tone:1.05,name:'挑月',dur:.357,active:[.16,.65],chain:.82,damage:1.18,hitstop:.035,
   kick:275, advance:30, keys:[
    [0,  -28,-64,17, 9,-54,25,-12,-128,-16,-18, 7],
    [.15,-29,-64,14,18,-52,25,-17,-104,-19,-14, 3],
    [.31,-22,-57,17,15,-25,31,-14, -53,-17,-14, 6],
    [.43, -8,-25,20, 8,  4,36, -6,  -4,  2, -9,10],
    [.59, 17, 16, 7, 1, 35,29, 16,  58, 49,  8, 4],
    [.73, 25, 41,-2, 1, 66,21, 23, 104, 63, 17, 1],
    [1,   12, 21, 8, 5, 55,20, -6,  71, 15, 12, 0]
  ]},
  {id:'thrust',name:'穿云',dur:.328,active:[.26,.65],chain:.86,damage:1.62,hitstop:.042,
   thrust:true,kick:388, advance:66, keys:[
    [0,  28, 44, 4, 2, 77,24,  9,113, 30, 13,  4],
    [.23,26, 27,-3,12,119,15, -9,  4, -1, 25, -7],
    [.30,14,  2, 8,10, 56,19, -7,  0, -3, 16, -1],
    [.47,-41,-69,26,16,  0,38, -3, -1, -4,-29, 15],
    [.59,-44,-72,25,16, -3,38, -4, -2, -5,-32, 15],
    [.77,-25,-41,15,10, 14,19,-11,  8,  2,-14,  5],
    [1,  -10,-12, 7, 4, 34,18,-19, 29,  6,  1,  1]
  ]},
  {id:'wheel',name:'回澜',dur:.55,active:[.2,.79],chain:.93,damage:2.1,hitstop:.058,
   turn:true,kick:480, advance:49, keys:[
    [0, -21,-35,14, 9, 15,19,-12,   7,  0,-12, 5],
    [.15,39, 60, 6,15, 96,22,-13, 146,-12, 18,-5],
    [.23,32, 21,11,17, 66,29,-14, 124,-16, 12,-3],
    [.36,-51,-52,17,12,-17,37,-10,  10, -4,-26, 8],
    [.49,-151,-158,14,5,-120,36,-3,-96,  6,-23, 9],
    [.62,-254,-259,10,4,-222,37,-2,-201, 7,-18, 6],
    [.76,-360,-381,19,15,-354,36,-7,-346,-8,-24,12],
    [.86,-389,-424,23,18,-405,30,-12,-446,-13,-28,11],
    [1,-368,-379,9,5,-351,21,-17,-346, -2,  2, 1]
  ]},
  // A return cut unwinds the shoulder with a nearly level point.
  {id:'return',name:'断水',dur:.337,active:[.155,.665],chain:.82,damage:1.17,hitstop:.031,
   tone:1.09,kick:238,advance:22,keys:[
    [0,  -27,-60,14, 8,-52,26,-12,-117, -9,-20, 6],
    [.14,-36,-77, 8,10,-71,25, -8,-142, -6,-27, 0],
    [.29,-21,-53,15, 8,-35,33, -3, -77, -3,-24, 5],
    [.42,  8,-12,17, 7,  5,37, -4,   7, -1,-21, 8],
    [.57, 34, 42,10, 6, 57,34, -5,  98,  1, 19, 4],
    [.72, 42, 64, 3, 8, 85,26, -9, 145,  3, 21,-1],
    [1,   12, 15, 6, 5, 56,22,-15,  70,  7, 13, 0]
  ]},
  // A tall one-handed shoulder cut. Wrist trails the high elbow before
  // snapping down into a long diagonal follow-through, front leg loaded.
  {id:'fall',name:'落星',dur:.411,active:[.23,.70],chain:.86,damage:1.83,hitstop:.048,
   strong:true,drop:true,tone:1.07,kick:358,advance:42,keys:[
    [0,   18, 25, 5, 5, 51,23,  3,  83, 24, 14, 1],
    [.17, 23, 39,-5, 2, 74,18, 25, 109, 58, 25,-5],
    [.26, 12, 13,-2, 0, 48,18, 31,  82, 74, 18,-2],
    [.37, -8,-22, 9, 4, 12,31, 17,  35, 49, -5, 6],
    [.49,-26,-56,22,11,-10,36, -6,   0,  3,-26,12],
    [.61,-34,-68,25,16,-32,30,-19, -44,-21,-31,14],
    [.73,-32,-61,19,14,-48,22,-18, -86,-19,-27,10],
    [1,   -8,-26, 7, 5,-18,20,-12, -48, -3,-11, 0]
  ]},
  // Cut below the waist from a low outside guard. Fast, short recovery.
  {id:'skim',name:'掠影',dur:.325,active:[.135,.66],chain:.81,damage:1.09,hitstop:.025,
   low:true,tone:1.21,kick:197,advance:36,keys:[
    [0,    9, 19,10, 8, 52,20,-15, 69,-14,  9,  0],
    [.13, 31, 51, 7,16, 92,25,-16,132,-13, 24, -3],
    [.28,  6,  9,20,19, 42,31,-15, 68,-11,-10,  3],
    [.39,-24,-47,25,17, -9,34,-12,  0,-12,-23, 12],
    [.56,-44,-78,26,13,-65,28, -5,-99,  3,-32, 16],
    [.71,-39,-78,21,10,-73,26,  1,-133,13,-27, 12],
    [1,  -15,-39, 9, 5,-32,20, -8,-72,  7, -8,  3]
  ]},
  // The back step comes from player input, never a forced reverse lunge.
  {id:'retreat',name:'归燕',dur:.36,active:[.17,.69],chain:.84,damage:1.29,hitstop:.032,
   counter:true,tone:1.14,kick:314,advance:9,keys:[
    [0,  -13,-35, 6, 5,-13,21,-11,-55,  4,-15,  0],
    [.16,-26,-62,-4,10,-39,21,  3,-97, 28, -6, -6],
    [.26,-32,-72,-8,11,-31,24,  7,-79, 27, -7, -8],
    [.44,-20,-42, 5,10, -4,37, -3, -4,  1,-28,  0],
    [.56,  9,  8,-2, 7, 44,32, -7, 72,-13,-16, -4],
    [.71, 29, 39,-8, 7, 81,26,-11,134,-19,  5,-10],
    [.83, 24, 24,-5, 6, 67,22,-15,106,-10,  7, -8],
    [1,    7, -8, 3, 5, 25,20,-11, 36,  8,-11, -2]
  ]},
  // Two separate edges and two damage windows, with a real non-striking
  // interval for the wrist to circle up outside the target.
  {id:'cross',name:'双飞',dur:.507,active:[.13,.795],chain:.91,damage:1.01,hitstop:.021,
   twin:[.411,.508],tone:1.18,kick:181,advance:24,keys:[
    [0,  -24,-41,10, 8,-32,22, -6,-65, 12,-14,  2],
    [.12,-27,-63, 5, 4,-48,24, 12,-80, 39,-21, -2],
    [.255,-8,-22,14, 7,  2,35, -3,  0,  3,-24,  7],
    [.39, 18, 29, 6,11, 53,29,-14, 77,-17,  7,  3],
    [.46, 26, 51, 0, 8, 86,23, -2,115,  4, 20,  0],
    [.525,25, 38,-2, 4, 66,23, 12, 89, 35, 17, -3],
    [.66,-12,-32,17, 8, -5,37, -3,  0,  2,-19,  8],
    [.79,-36,-64,21,13,-46,28,-16,-86,-17,-26, 11],
    [.89,-31,-57,17,10,-54,24,-12,-107,-9,-21,  7],
    [1,   -7,-27, 6, 6,-31,21,-15,-45,  1,-10,  1]
  ]},
  // Extra column is the support-hand grip weight. The off hand is solved
  // against the actual pommel for every blade length and facing direction.
  {id:'break',name:'破岳',dur:.554,active:[.30,.725],chain:.9,damage:2.58,hitstop:.073,
   strong:true,drop:true,brace:true,tone:.79,kick:526,advance:51,keys:[
    [0,    6, -6,  3, 7, 33,19,-10, 43,  9,  2, 0,0],
    [.12, 12,  5, -2,12, 17,19,  6, 27, 48, 17,-3,.86],
    [.24, 17, 14, -7, 4, -5,13, 30, 16, 96, 19,-6,1],
    [.33,  9,  5, -5, 1,-16,12, 34,  5,108, 22,-5,1],
    [.425,-2,-10,  9, 5,-10,25, 24,  3, 77, 22, 3,1],
    [.51,-15,-32, 21,11, -7,35,  3,  0, 24, 21,12,1],
    [.59,-23,-38, 26,20, -9,32,-14, -5,-16, 17,16,1],
    [.67,-25,-40, 26,21,-11,30,-17, -7,-19, 16,16,1],
    [.79,-21,-35, 22,16,-15,24,-14,-11,-12, 12,10,.93],
    [.92,-12,-24, 13, 9, -1,21,-11, -1,  6, -1, 6,.24],
    [1,   -6,-19,  6, 5, 17,20,-15, 17, 18,-11, 0,0]
  ]}
];
export const DASH_CUT = { ...CUTS[2], id:'dash',name:'惊鸿', dur:.30, active:[.12,.67], chain:.84,
   dash:true, damage:2.05, advance:85, hitstop:.044,
   keys:[
    [0, 26,22,24,18,111,23,-15,  79,-9,19,-2],
    [.15,1,-19,27,17,35,24,-11,  19,-8, 0, 4],
    [.32,-46,-72,32,19, 1,38, -3, 0,-2,-31,17],
    [.60,-43,-68,28,17, 0,37, -5,-3,-4,-31,15],
    [.80,-27,-50,18,12,12,23, -9, 0,-3,-20, 8],
    [1, -9,-10,9,5,36,18,-18,34, 2,  2, 1]
  ]};
// A roll exits almost at ground level. Swing out on the sword side, not
// from the opposite shoulder as in the standard rising cut.
export const ROLL_CUT={id:'roll',name:'燕返',dur:.366,damage:1.57,advance:45,
  lift:true,tone:1.16,kick:315,hitstop:.037,active:[.125,.68],chain:.83,keys:[
    [0,  17, 24,16,21, 69,21,-17, 69, -6, 12, 0],
    [.13,21, 31,18,20, 67,27,-19, 99,-12,  5, 1],
    [.26, 2,  7,22,18, 41,31,-15, 61,-12,-11, 6],
    [.41,-25,-32,22,11, -7,37, -7,  2,  1,-23,11],
    [.56,-37,-68,14, 3,-41,30, 15,-54, 38,-27,10],
    [.71,-33,-59, 2, 2,-60,23, 24,-92, 50,-16, 6],
    [.86,-19,-34, 5, 4,-36,22,  7,-61, 24, -9, 4],
    [1,   -6,-21, 8, 6,-10,21, -8,-21,  7, -4, 0]
  ]};
export const FORMS=[...CUTS,DASH_CUT,ROLL_CUT];
export const BY_ID=Object.fromEntries(FORMS.map(c=>[c.id,c]));
