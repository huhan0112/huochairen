// Original full-size ink masters. Coordinates are relative to the sole, y down.
// The three views share a skeleton, but have separate hands, baggage and hems.
import style from '../art/portable/style.json' with {type:'json'};
export function master(c,id,view,armed=false){
  const P=style.palette,front=view==='front',right=view==='right',dx=front?0:right?3:-3;
  const resident=style.residents[id],boss=id==='wind',merchant=id==='merchant';
  const {coat,trim,tier}=resident||{coat:'dark',trim:'cloth',tier:'wind'};
  // The export pipeline must not silently turn a spirit or a new ID into a person.
  if(!resident&&!boss)throw Error('Unknown human master: '+id);
  const choose=(fr,r,l)=>front?fr:right?r:l;
  c.save();c.lineJoin='round';c.lineCap='round';
  function path(d,fill,width=1.6,ink='ink'){
    if(fill&&!P[fill]||!P[ink])throw Error('Unknown ink in '+id);
    const p=new Path2D(d);
    if(fill){c.fillStyle=P[fill];c.fill(p)}
    if(width){c.strokeStyle=P[ink];c.lineWidth=width;c.stroke(p)}
  }
  const line=(d,w=1,col)=>path(d,null,w,col);
  const disk=(x,y,r,col='ink')=>{if(!P[col])throw Error('Unknown ink in '+id);c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=P[col];c.fill()};
  if(boss){
    line(front?'M9 -51L22 -111':'M-13 -48L-23 -108',2.3);
    path(front?'M22 -108 Q39 -104 48 -111 L44 -105 52 -106 Q40 -94 18 -92Z':'M-23 -106 Q-43 -105 -52 -115 L-46 -104 -56 -105 Q-47 -90 -20 -91Z','fold');
    path(front?'M19 -91Q35 -91 45 -99L39 -91 44 -92Q35 -84 17 -86Z':'M-20 -89Q-35 -91 -47 -96L-39 -89 -43 -90Q-30 -81 -19 -85Z','red',0);
  }
  if(boss){
    line(front?'M-5 -47L-17 -26 -22 -3 -27 -2':'M-3 -48L-10 -24 -19 -4 -15 -2',4.6,'far');
    line(front?'M5 -47L15 -27 20 -3 25 -2':'M5 -47L18 -32 21 -4 27 -2',5);
  }
  if(merchant){
    path(front?'M-20 -77L16 -76 15 -47 -18 -46Z':right?'M-28 -76L-9 -79 -5 -48 -24 -44Z':'M9 -78L28 -74 26 -47 5 -48Z','bamboo');
    path(front?'M-21 -81L19 -80 20 -73 -22 -74Z':right?'M-30 -81L-9 -84 -7 -76 -29 -73Z':'M7 -84L30 -79 29 -72 8 -76Z','cloth');
    line(front?'M-15 -80L-14 -48 M14 -80L12 -49':right?'M-26 -65L-9 -68 M-25 -57L-8 -60 M-21 -81L-17 -47':'M10 -68L27 -65 M9 -60L26 -57 M19 -81L17 -48',1.15,'tea');
  }
  if(id==='wanderer'){
    // Sealed dispatch case, carried high so the cap clears the shoulder.
    path(choose('M-20 -93L-11 -95 9 -43 1 -40Z','M-26 -91L-17 -94 -5 -44 -15 -42Z','M15 -94L25 -90 15 -43 6 -45Z'),'bamboo');
    line(choose('M-20 -89L-11 -92','M-25 -87L-16 -89','M15 -90L24 -86'),4,'fold');
  }else if(id==='healer'){
    c.save();c.translate(choose(-14,-19,18),-68);c.rotate(choose(-.15,-.21,.17));
    path('M-8 1Q-18 -11 -14 -21Q-4 -19 -4 -7Q-5 -23 3 -26L2 -9Q9 -20 14 -19L6 -1Z','jade');
    path('M-12 -5Q0 -2 12 -6L8 21Q0 25 -8 20Z','cloth');line('M-10 1L10 0M-8 10L9 9',1.2,'tea');c.restore();
  }else if(id==='renegade'&&!armed){
    line(choose('M-20 -96Q-48 -62 -19 -23','M-11 -97Q-45 -69 -19 -21','M13 -96Q46 -70 20 -22'),3.6);
    line(choose('M-20 -96L-19 -23','M-11 -97L-19 -21','M13 -96L20 -22'),1.1,'tea');
  }else if(id==='disciple'&&!armed){
    line(choose('M18 -90L-19 -24','M-19 -91L-11 -24','M20 -90L12 -23'),4.5);
    line(choose('M7 -81L20 -74','M-24 -77L-10 -79','M10 -79L25 -77'),3,'bamboo');
  }
  const offset=front?0:right?2:-2;
  line(front?'M-10 -73L-17 -58 -13 -46':right?'M5 -71L13 -58 6 -46':'M-6 -73L-13 -59 -8 -47',4.3,'far');
  const garment=front?'M-4 -81L-13 -75 -11 -64 -15 -40 -5 -38 -3 -42 -3 -38 13 -40 10 -63 13 -75 4 -80Z':right?'M-3 -81L-10 -75 -11 -57 -15 -40 -8 -39 -6 -45 -6 -39 9 -42 10 -70 6 -78Z':'M-5 -80L-10 -72 -9 -58 -12 -41 3 -39 6 -44 6 -40 13 -39 9 -62 10 -74 3 -80Z';
  path(garment,coat);
  path('M-10 -61L7 -65 -6 -59 -10 -49 -5 -52 -11 -43Z',coat==='paper'?'cloth':'jade',0);
  path(front?'M-5 -80L3 -71 -8 -55 -2 -72 -8 -78 M6 -80L10 -76 -2 -65Z':right?'M2 -80L8 -72 -3 -57 4 -72 -2 -78Z':'M-2 -81L-8 -73 5 -56 -4 -72 2 -78Z',trim,.95);
  path('M-11 -58L10 -60 11 -56 -11 -54Z',boss?'fold':'tea',1);
  if(merchant)line(right?'M-7 -76Q5 -70 7 -57':'M7 -76Q-5 -70 -7 -57',2,'cloth');
  if(boss){
    path('M-5 -79L-19 -77 -24 -65 -13 -68 -8 -66 0 -72 8 -67 20 -66 16 -76 6 -80Z','jade');
    line('M-20 -69L-12 -72 -6 -70 M7 -71L16 -69',1,'paper');
    path('M-10 -56L-20 -38 -13 -37 -2 -49 10 -36 18 -38 10 -56Z','dark');
  }
  // Silhouette anchors survive the 40px field view. Each identity gets one large contour feature.
  if(id==='villager'){
    path(front?'M-14 -53Q-29 -53 -31 -42L-24 -31 -10 -35Z':right?'M8 -52Q23 -53 27 -42L20 -29 8 -34Z':'M-9 -52Q-25 -53 -28 -42L-20 -30 -8 -35Z','cloth');
  }else if(id==='merchant'){
    path(front?'M-25 -73L-31 -55 -25 -42 -17 -48 -14 -72Z':right?'M-19 -71L-35 -59 -29 -42 -14 -50 -7 -68Z':'M22 -72L35 -57 28 -42 13 -50 7 -68Z','bamboo');
  }else if(id==='wanderer'){
    path(choose('M-25 -99L-34 -82 -24 -35 -15 -39 -17 -85Z','M-28 -97L-39 -80 -22 -35 -13 -39 -20 -83Z','M24 -97L37 -80 22 -35 13 -39 18 -83Z'),'bamboo');
  }else if(id==='healer'){
    path(front?'M-26 -56L-36 -45 -30 -25 -18 -31 -13 -48Z':right?'M-18 -55L-34 -44 -29 -25 -15 -31 -8 -47Z':'M23 -55L35 -44 29 -25 15 -31 8 -47Z','jade');
  }else if(id==='wounded'){
    line(choose('M-22 -82L-31 -24','M-27 -79L-36 -23','M18 -80L28 -23'),4,'tea');
    path(front?'M-24 -28L-34 -16 -24 -11 -15 -24Z':right?'M-29 -27L-39 -15 -27 -10 -18 -23Z':'M21 -27L32 -15 22 -10 13 -23Z','paper');
  }else if(id==='hermit'){
    line(choose('M25 -5L28 -103','M20 -3L26 -101','M-22 -3L-28 -101'),4.4,'tea');
    path(front?'M-14 -60L-29 -43 -20 -27 -8 -36Z':right?'M-12 -57L-29 -42 -21 -27 -8 -35Z':'M14 -57L29 -42 21 -27 8 -35Z','paper');
  }else if(id==='broker'){
    path(front?'M15 -57L29 -51 27 -23 12 -28Z':right?'M11 -56L28 -48 26 -22 10 -28Z':'M-14 -56L-29 -48 -26 -22 -10 -28Z','cloth');
  }else if(id==='disciple'){
    line(choose('M22 -96L-26 -25','M-19 -97L-31 -25','M25 -96L33 -24'),5,'dark');
    line(choose('M20 -95L-24 -26','M-18 -95L-29 -26','M24 -95L31 -25'),1.1,'cloth');
  }else if(id==='outlaw'){
    path(front?'M-22 -57L-34 -49 -29 -27 -14 -33Z':right?'M-14 -56L-33 -46 -28 -26 -12 -32Z':'M19 -56L33 -46 27 -26 12 -32Z','fold');
  }else if(id==='renegade'){
    line(choose('M-25 -99Q-41 -60 -23 -22','M-16 -100Q-43 -63 -21 -23','M19 -99Q42 -62 23 -22'),4.1,'jade');
    line(choose('M-25 -98L-23 -22','M-16 -98L-21 -23','M19 -98L23 -22'),1.1,'tea');
  }
  const arm=front?'M10 -72L18 -61 14 -48':right?'M-4 -72L-7 -58 8 -51':'M5 -71L7 -58 -9 -52';
  if(!armed)line(arm,4.4);
  path(front?'M8 -76L14 -74 20 -62 14 -59 11 -65Z':right?'M-6 -76Q-13 -69 -11 -58 L-3 -60 0 -74Z':'M5 -76L0 -73 4 -59 12 -58Q13 -71 5 -76Z',coat);
  const hand=front?[14,-48]:right?[8,-51]:[-9,-52];if(!armed)disk(...hand,2.9);
  if(merchant){
    line(front?'M16 -53L22 -2':right?'M10 -58L23 -3':'M-10 -58L-22 -3',2.6);
    path(front?'M16 -44L12 -20 23 -13 25 -21Z':right?'M12 -46L11 -22 22 -14 23 -22Z':'M-13 -44L-23 -23 -22 -14 -11 -20Z','cloth',1.4);
  }else if(id==='villager'){
    path(front?'M-14 -55Q-25 -59 -23 -49L-27 -39 -17 -37 -11 -44Z':right?'M8 -51Q21 -54 22 -45L18 -35 9 -36 4 -44Z':'M-9 -52Q-25 -54 -22 -43L-17 -35 -7 -37 -4 -45Z','cloth');
    line(front?'M-24 -49L-14 -46':right?'M9 -47L20 -44':'M-19 -48L-8 -45',2.2,'fold');
  }else if(boss){
    line(front?'M15 -8L14 -104':'M-34 -33L43 -70',3.6);
    path(front?'M14 -122L10 -104 15 -99 18 -105Z':'M62 -80L40 -73 38 -67 45 -67Z','paper');
  }else if(id==='wounded'){
    line('M-10 -72L6 -57L11 -64',4.5,'paper');line('M-5 -69L0 -65',2,'fold');
    path(choose('M12 -47L17 -48 21 -1 16 -9Z','M8 -51L13 -52 22 -1 17 -7Z','M-13 -53L-8 -51 -17 -6 -21 -1Z'),'paper');
    line(choose('M6 -44L22 -46','M4 -47L19 -50','M-18 -51L-3 -48'),3);
  }else if(id==='hermit'){
    line(choose('M18 -1L14 -82Q12 -90 21 -86','M21 -1L9 -78Q7 -91 17 -88','M-20 -2L-10 -79Q-7 -89 -18 -86'),3.8);
    path('M-10 -54L-20 -25 -7 -29 -4 -35 -5 -29 14 -30 9 -55Z','paper');
  }else if(id==='broker'){
    c.save();c.translate(hand[0],hand[1]-5);c.rotate(right?.28:-.25);
    path('M-9 -12L9 -12 9 10 -9 10Z','cloth');line('M-4 -11L-4 9',1);line('M-1 -6L6 -6',2.1,'fold');c.restore();
  }else if(id==='outlaw'&&!armed){
    path(choose('M13 -47L18 -49 34 -22 26 -25Z','M8 -49L10 -55 39 -32 26 -36Z','M-9 -49L-12 -55 -38 -33 -24 -36Z'),'paper');
  }else if(id==='wanderer'){
    path(choose('M-7 -81L6 -80 16 -70 -17 -68Z','M-9 -83L9 -79 15 -72 -23 -67Z','M-7 -79L9 -82 22 -68 -14 -71Z'),'jade');
    line(choose('M-10 -77L11 -54','M-11 -76L7 -55','M10 -75L-8 -55'),2.5,'cloth');
  }
  if(armed){
    path(right?'M-11 -60L11 -58 11 -53 -8 -55 -24 -42 -20 -54Z':'M-11 -58L11 -60 21 -53 29 -49 21 -48 23 -43 8 -55 -11 -53Z','red',1.2);
  }
  c.translate(offset,0);
  const headScale=100/style.roles[tier].heads/20.8;
  c.translate(0,-100);c.scale(headScale,headScale);c.translate(0,100);
  disk(0,-89,10.4);
  if(front||!right)path('M-8 -91L-2 -89 -4 -88Z','paper',0);
  if(front||right)path('M2 -89L8 -91 5 -88Z','paper',0);
  if(merchant){
    path(front?'M-20 -92Q-3 -112 4 -105L21 -93Q4 -97 -20 -92Z':right?'M-19 -96Q-4 -109 2 -106L20 -90Q2 -96 -19 -96Z':'M-20 -90L-3 -106Q2 -109 20 -96Q-3 -96 -20 -90Z','cloth');
    line(`M0 -105L${dx+8} -95 M-1 -105L${dx-8} -95`,.98,'tea');
  }else if(id==='broker'){
    path('M-13 -91L-10 -104 9 -105 13 -91Z','dark');line('M-12 -94L12 -95',2.6,'cloth');
  }else if(id==='hermit'){
    path('M-11 -95Q-7 -105 3 -102L13 -95 4 -97 -4 -93Z','paper');
    path(choose('M-9 -86L0 -82 10 -86 4 -70 2 -74 0 -66Z','M-2 -84L10 -87 8 -67 4 -73 3 -69Z','M-10 -87L2 -83 -4 -70 -5 -74 -9 -66Z'),'paper');
  }else if(id==='outlaw'||id==='wounded'){
    path(choose('M-12 -94L10 -97 11 -92 -11 -89 -23 -82 -18 -91Z','M11 -95L-11 -92 -30 -99 -23 -91 -28 -88 -9 -87 11 -91Z','M-11 -94L10 -91 29 -97 22 -91 26 -86 11 -86 -11 -90Z'),id==='outlaw'?'fold':'paper');
  }else if(id==='renegade'){
    path(choose('M-11 -93L-18 -85 -13 -102 3 -108 15 -99 18 -85 8 -92Z','M-17 -83L-13 -102 0 -106 14 -94 2 -95 -6 -90Z','M18 -82L14 -101 0 -106 -15 -94 -4 -95 7 -90Z'),'jade');
  }else if(id==='disciple'){
    disk(-dx,-103,5);line('M-9 -99L9 -100',2.2,'paper');
    path(choose('M-2 -102Q-26 -103 -15 -79L-10 -85 -11 -97Z','M-4 -102Q-22 -107 -25 -77L-18 -82 -16 -94Z','M6 -102Q24 -105 26 -77L19 -81 16 -94Z'),'ink');
  }else if(id==='wanderer'){
    path(choose('M-15 -94L-9 -104 6 -105 16 -95Z','M-18 -94L-10 -104 3 -104 17 -92Z','M-15 -93L-4 -105 11 -103 17 -95Z'),'far');
  }else if(resident){
    disk(-dx-2,-101,4.5);line(`M${-dx-7} -98L${3-dx} -99`,2,'fold');
    path('M-9 -95Q-2 -104 7 -96L10 -92Q-1 -97 -9 -94Z','jade',.9);
  }else if(boss){
    path('M-13 -93Q-9 -105 0 -105Q10 -105 13 -93L4 -95 -3 -94Z','jade');
    path('M-2 -104Q-18 -119 -32 -109L-22 -110 -27 -106Q-14 -111 -1 -101Z','paper');
    path('M-9 -83Q-4 -79 9 -82L6 -77 -9 -78Z','fold',1);
  }
  c.restore();
}
