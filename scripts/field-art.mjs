// Compile the original atlas manifests once. No local paths or network
// requests are needed by a player opening the final HTML with file://.
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const base=new URL('../art/jianghu/',import.meta.url);
const groups=['characters','chests','rocks','exploration','events','ui','combat','effect','actors','items'];
const validRect=([x,y,w,h],W,H)=>[x,y,w,h].every(Number.isInteger)&&x>=0&&y>=0&&w>0&&h>0&&x+w<=W&&y+h<=H;
export async function artBook(){
  const frames={},textures=[],files=new Map(),hashes=new Set(),counts={};
  for(const group of groups){
    const root=new URL(group+'/',base);
    const m=JSON.parse(await readFile(new URL(group+'.json',root),'utf8'));
    const rows=[];
    function add(file,entry,shared={}){
      assert.match(file,/^textures\/[^/\\]+\.png$/);
      rows.push({file,frame:{...shared,...entry,group:entry.group||group,sheet:group}});
    }
    if(group==='characters'){
      for(const a of m.characters)for(const f of a.frames)add(a.texture,{...f,id:a.id+'-'+f.state,name:a.name+' · '+f.label},
        {actor:a.id,referenceHeight:a.referenceHeight,portrait:f.state==='idle'?a.portrait:undefined});
    }else if(group==='chests'){
      for(const a of m.chests)for(const f of a.frames)add(a.texture,{...f,id:'chest-'+Number(a.id)+'-'+f.state,name:a.name},
        {tier:a.tier,baseWidth:a.baseWidth,mouth:a.mouthOnOpen});
      const v=m.effect;add(v.texture,{id:'chest-bonus',name:v.name,rect:[0,0,...v.textureSize],pivot:v.pivot,relativeWidth:v.widthToBase});
    }else if(group==='rocks'){
      for(const a of m.regions)for(const f of a.stones)add(a.texture,f,{zone:a.zone,region:a.region});
    }else if(group==='combat'){
      for(const a of m.actors)for(const f of a.frames)add(a.texture,f,{actor:a.id,kind:a.kind,facing:a.facing,
        actorName:a.name,referenceHeight:a.frames[0].bounds[3]-a.frames[0].bounds[1]+1});
    }else{
      for(const f of m.frames)add(f.texture||m.textures.find(t=>t.id===f.textureId).file,f);
    }
    counts[group]=rows.length;
    for(const {file,frame:f} of rows){
      const path=group+'/'+file;
      if(!files.has(path)){
        const src=await readFile(new URL(file,root));
        const hash=createHash('sha256').update(src).digest('hex');
        assert(!hashes.has(hash),'Duplicate sheet: '+path);hashes.add(hash);
        assert.equal(src.toString('hex',0,8),'89504e470d0a1a0a',path);
        const width=src.readUInt32BE(16),height=src.readUInt32BE(20);
        files.set(path,textures.length);textures.push({width,height,path,hash,src});
      }
      f.image=files.get(path);
      const {width,height}=textures[f.image];
      assert(f.id&&!Object.hasOwn(frames,f.id),'Duplicate frame '+f.id);
      assert(validRect(f.rect,width,height),'Out of bounds: '+f.id);
      assert(f.pivot.length===2&&f.pivot.every(Number.isFinite),'Missing pivot: '+f.id);
      if(group==='combat'&&f.parts)for(const r of f.parts)assert(validRect(r,...f.rect.slice(2)),f.id);
      if(group==='events'&&f.parts){
        for(const part of f.parts){
          assert(validRect(part.rect,width,height));frames[part.id]={...part,sheet:group,image:f.image,auxiliary:true};
        }
        delete f.parts;
      }
      delete f.texture;delete f.textureId;
      frames[f.id]=f;
    }
  }
  assert.deepEqual(Object.values(counts),[30,16,30,31,18,14,50,15,15,20]);
  assert.equal(textures.length,55);
  // UI includes 11 semantic icons + four composed panels. Three shared
  // backgrounds and two halves of a barricade are helpers, not new items.
  return {frames,textures,counts};
}
export async function embedBook(handle,book){
  const safe=JSON.stringify(book.frames).replaceAll('<','\\u003c');
  await handle.writeFile('const INK_JIANGHU={frames:'+safe+',urls:[');
  for(const t of book.textures)await handle.writeFile('"data:image/png;base64,'+t.src.toString('base64')+'",');
  await handle.writeFile(']};\n');
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {frames,textures,counts}=await artBook();
  console.log({counts,textures:textures.length,layeredPoses:Object.values(frames).filter(f=>f.parts).length,
    sizeMiB:+(textures.reduce((n,t)=>n+t.src.length,0)/1048576).toFixed(2)});
}
