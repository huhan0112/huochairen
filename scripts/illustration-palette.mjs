import fs from 'node:fs';
import {inflateSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import policy from '../art/portable/color-policy.json' with {type:'json'};

function paeth(a,b,c){
  const p=a+b-c,x=Math.abs(p-a),y=Math.abs(p-b),z=Math.abs(p-c);
  return x<=y&&x<=z?a:y<=z?b:c;
}
// Only the non-interlaced 8-bit RGB/RGBA source plates are supported.
// Fail closed if an artist changes the encoding or a scanline is malformed.
export function goldRatio(file){
  const data=fs.readFileSync(file),chunks=[];
  if(data.toString('hex',0,8)!=='89504e470d0a1a0a')throw Error(`Not a PNG: ${file}`);
  const width=data.readUInt32BE(16),height=data.readUInt32BE(20),channels=data[25]===6?4:3;
  if(data[24]!==8||![2,6].includes(data[25])||data[28]!==0)throw Error(`Unsupported PNG: ${file}`);
  for(let p=8;p<data.length;){
    const n=data.readUInt32BE(p),type=data.toString('ascii',p+4,p+8);
    if(type==='IDAT')chunks.push(data.subarray(p+8,p+8+n));
    if(type==='IEND')break;
    p+=n+12;
  }
  const stride=width*channels,raw=inflateSync(Buffer.concat(chunks));
  if(raw.length!==height*(stride+1))throw Error(`Invalid size: ${file}`);
  let previous=Buffer.alloc(stride),gold=0,visible=0;
  for(let y=0;y<height;y++){
    const start=y*(stride+1),filter=raw[start],row=raw.subarray(start+1,start+1+stride);
    if(filter>4)throw Error(`Invalid row filter: ${file}`);
    for(let x=0;x<stride;x++){
      const left=x>=channels?row[x-channels]:0,up=previous[x],corner=x>=channels?previous[x-channels]:0;
      row[x]+=filter===0?0:filter===1?left:filter===2?up:filter===3?(left+up)>>1:paeth(left,up,corner);
    }
    for(let x=0;x<stride;x+=channels){
      if(channels===4&&row[x+3]<16)continue;
      const r=row[x],g=row[x+1],b=row[x+2];
      visible++;
      if(r>=130&&g>=75&&b<=155&&r>=g&&g>b*1.18)gold++;
    }
    previous=row;
  }
  if(!visible)throw Error(`Empty plate: ${file}`);
  return gold/visible;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  for(const file of policy.illustrationFiles){
    const ratio=goldRatio(file);
    console.log(file,'goldRatio='+ratio.toFixed(6),'limit='+policy.illustrationAreaLimit);
    if(ratio>policy.illustrationAreaLimit)process.exitCode=1;
  }
}
