// Shared story illustrations. All anchors are in the original transparent PNGs.
// A scene positions the eyes for a close shot, or the soles for a full shot.
export const portraits={
  stand:{file:'stand.png',eyes:[582,235],feet:[530,1520]},
  point:{file:'point.png',eyes:[709,295],tip:[1353,787]},
  offer:{file:'offer.png',eyes:[678,251],palm:[1302,550]}
};

// Draw the prop between the thumb and fingertips. The caller supplies the item
// and its size, with (0, 0) at the base of the item. An empty palm is valid.
export function drawPortrait(c,images,pose,x,y,scale,{anchor='eyes',prop}={}){
  const frame=portraits[pose],img=images['hero_'+pose],[ax,ay]=frame[anchor];
  c.save();c.translate(x,y);c.scale(scale,scale);c.translate(-ax,-ay);
  c.drawImage(img,0,0);
  if(prop&&frame.palm){
    c.save();c.translate(...frame.palm);prop(c);c.restore();
    c.beginPath();c.moveTo(1205,540);
    c.bezierCurveTo(1230,495,1271,516,1300,545);
    c.bezierCurveTo(1339,545,1368,512,1399,517);
    c.lineTo(1417,527);c.lineTo(1417,578);c.lineTo(1205,578);c.closePath();
    c.clip();c.drawImage(img,0,0);
  }
  c.restore();
}
