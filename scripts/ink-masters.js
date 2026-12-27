// Original full-size ink masters. Coordinates are relative to the sole, y down.
// The three views share a skeleton, but have separate hands, baggage and hems.
import style from '../art/portable/style.json' with {type:'json'};
export function master(c,id,view){
  const P=style.palette,front=view==='front',right=view==='right',dx=front?0:right?3:-3;
  const merchant=id==='merchant',civil=merchant||id==='villager',boss=id==='wind',elite=id==='elite';
  c.save();c.lineJoin='round';c.lineCap='round';
  function path(d,fill,width=1.6,ink='ink'){
    const p=new Path2D(d);
    if(fill){c.fillStyle=P[fill];c.fill(p)}
    if(width){c.strokeStyle=P[ink];c.lineWidth=width;c.stroke(p)}
  }
  const line=(d,w=1,col)=>path(d,null,w,col);
  const disk=(x,y,r,col='ink')=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=P[col];c.fill()};
  if(boss){
    line(front?'M9 -51L22 -111':'M-13 -48L-23 -108',2.3);
    path(front?'M22 -108 Q39 -104 48 -111 L44 -105 52 -106 Q40 -94 18 -92Z':'M-23 -106 Q-43 -105 -52 -115 L-46 -104 -56 -105 Q-47 -90 -20 -91Z','fold');
    path(front?'M19 -91Q35 -91 45 -99L39 -91 44 -92Q35 -84 17 -86Z':'M-20 -89Q-35 -91 -47 -96L-39 -89 -43 -90Q-30 -81 -19 -85Z','red',0);
  }
  if(!civil){
    line(front?'M-5 -47L-17 -26 -22 -3 -27 -2':'M-3 -48L-10 -24 -19 -4 -15 -2',4.6,'far');
    line(front?'M5 -47L15 -27 20 -3 25 -2':'M5 -47L18 -32 21 -4 27 -2',5);
  }
  if(merchant){
    path(front?'M-20 -77L16 -76 15 -47 -18 -46Z':right?'M-28 -76L-9 -79 -5 -48 -24 -44Z':'M9 -78L28 -74 26 -47 5 -48Z','bamboo');
    path(front?'M-21 -81L19 -80 20 -73 -22 -74Z':right?'M-30 -81L-9 -84 -7 -76 -29 -73Z':'M7 -84L30 -79 29 -72 8 -76Z','cloth');
    line(front?'M-15 -80L-14 -48 M14 -80L12 -49':right?'M-26 -65L-9 -68 M-25 -57L-8 -60 M-21 -81L-17 -47':'M10 -68L27 -65 M9 -60L26 -57 M19 -81L17 -48',1.15,'tea');
  }
  if(elite||id==='knife'){
    path(elite?'M-8 -95 Q-25 -113 -17 -116 Q-20 -109 -4 -102 M7 -94 Q26 -106 21 -117 Q16 -105 4 -103':'M-9 -91Q-19 -97 -20 -105Q-12 -98 -6 -98 M5 -96L17 -105 10 -89','ink');
    path('M-6 -80 Q-23 -78 -30 -60L-24 -64 -27 -53 -19 -57 -21 -40 -12 -46 -15 -29 -5 -38 2 -32 13 -39 19 -32 15 -50 24 -46 20 -59 28 -57 17 -74Z','dark');
  }
  const offset=front?0:right?2:-2;
  line(front?'M-10 -73L-17 -58 -13 -46':right?'M5 -71L13 -58 6 -46':'M-6 -73L-13 -59 -8 -47',4.3,'far');
  const garment=front?'M-4 -81L-13 -75 -11 -64 -15 -40 -5 -38 -3 -42 -3 -38 13 -40 10 -63 13 -75 4 -80Z':right?'M-3 -81L-10 -75 -11 -57 -15 -40 -8 -39 -6 -45 -6 -39 9 -42 10 -70 6 -78Z':'M-5 -80L-10 -72 -9 -58 -12 -41 3 -39 6 -44 6 -40 13 -39 9 -62 10 -74 3 -80Z';
  path(garment,merchant?'jade':civil?'paper':boss?'dark':'far');
  path('M-10 -61L7 -65 -6 -59 -10 -49 -5 -52 -11 -43Z',civil?'cloth':'jade',0);
  path(front?'M-5 -80L3 -71 -8 -55 -2 -72 -8 -78 M6 -80L10 -76 -2 -65Z':right?'M2 -80L8 -72 -3 -57 4 -72 -2 -78Z':'M-2 -81L-8 -73 5 -56 -4 -72 2 -78Z',merchant?'paper':civil?'jade':'cloth',.95);
  path('M-11 -58L10 -60 11 -56 -11 -54Z',civil?'tea':'fold',1);
  if(merchant)line(right?'M-7 -76Q5 -70 7 -57':'M7 -76Q-5 -70 -7 -57',2,'cloth');
  if(boss||elite){
    path('M-5 -79L-19 -77 -24 -65 -13 -68 -8 -66 0 -72 8 -67 20 -66 16 -76 6 -80Z','jade');
    line('M-20 -69L-12 -72 -6 -70 M7 -71L16 -69',1,'paper');
    path('M-10 -56L-20 -38 -13 -37 -2 -49 10 -36 18 -38 10 -56Z','dark');
  }
  const arm=front?'M10 -72L18 -61 14 -48':right?'M-4 -72L-7 -58 8 -51':'M5 -71L7 -58 -9 -52';
  line(arm,4.4);path(front?'M8 -76L14 -74 20 -62 14 -59 11 -65Z':right?'M-6 -76Q-13 -69 -11 -58 L-3 -60 0 -74Z':'M5 -76L0 -73 4 -59 12 -58Q13 -71 5 -76Z',merchant?'jade':civil?'paper':'dark');
  const hand=front?[14,-48]:right?[8,-51]:[-9,-52];disk(...hand,2.9);
  if(merchant){
    line(front?'M16 -53L22 -2':right?'M10 -58L23 -3':'M-10 -58L-22 -3',2.6);
    path(front?'M16 -44L12 -20 23 -13 25 -21Z':right?'M12 -46L11 -22 22 -14 23 -22Z':'M-13 -44L-23 -23 -22 -14 -11 -20Z','cloth',1.4);
  }else if(civil){
    path(front?'M-14 -55Q-25 -59 -23 -49L-27 -39 -17 -37 -11 -44Z':right?'M8 -51Q21 -54 22 -45L18 -35 9 -36 4 -44Z':'M-9 -52Q-25 -54 -22 -43L-17 -35 -7 -37 -4 -45Z','cloth');
    line(front?'M-24 -49L-14 -46':right?'M9 -47L20 -44':'M-19 -48L-8 -45',2.2,'fold');
  }else if(boss){
    line(front?'M15 -8L14 -104':'M-34 -33L43 -70',3.6);
    path(front?'M14 -122L10 -104 15 -99 18 -105Z':'M62 -80L40 -73 38 -67 45 -67Z','paper');
  }else if(elite){
    path('M11 -52L23 -56 31 -45 31 -31 26 -40 25 -28 21 -38 17 -31 14 -42Z M-19 -53L-31 -49 -36 -35 -30 -41 -31 -28 -24 -38 -22 -31 -15 -42Z','ink');
  }else path(front?'M14 -47L20 -48 30 -19 24 -22Z':'M10 -51L13 -55 35 -34 26 -36Z','paper');
  c.translate(offset,0);
  const headScale=100/style.roles[id].heads/20.8;
  c.translate(0,-100);c.scale(headScale,headScale);c.translate(0,100);
  disk(0,-89,10.4);
  if(!civil&&!boss){
    c.save();c.translate(dx,0);path('M-8 -96Q0 -101 9 -95L7 -85 0 -79 -7 -84Z','paper',1.4);
    path('M-7 -93L-1 -89 -4 -88Z M2 -89L8 -93 5 -88Z','ink',.65);line('M0 -97L0 -93 M-2 -85L0 -84 3 -86',1.6,'red');c.restore();
  }else{
    if(front||!right)path('M-8 -91L-2 -89 -4 -88Z','paper',0);
    if(front||right)path('M2 -89L8 -91 5 -88Z','paper',0);
  }
  if(merchant){
    path(front?'M-20 -92Q-3 -112 4 -105L21 -93Q4 -97 -20 -92Z':right?'M-19 -96Q-4 -109 2 -106L20 -90Q2 -96 -19 -96Z':'M-20 -90L-3 -106Q2 -109 20 -96Q-3 -96 -20 -90Z','cloth');
    line(`M0 -105L${dx+8} -95 M-1 -105L${dx-8} -95`,.98,'tea');
  }else if(civil){
    disk(-dx-2,-101,4.5);line(`M${-dx-7} -98L${3-dx} -99`,2,'fold');
    path('M-9 -95Q-2 -104 7 -96L10 -92Q-1 -97 -9 -94Z','jade',.8);
  }else if(boss){
    path('M-13 -93Q-9 -105 0 -105Q10 -105 13 -93L4 -95 -3 -94Z','jade');
    path('M-2 -104Q-18 -119 -32 -109L-22 -110 -27 -106Q-14 -111 -1 -101Z','paper');
    path('M-9 -83Q-4 -79 9 -82L6 -77 -9 -78Z','fold',1);
  }
  c.restore();
}
