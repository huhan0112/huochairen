// The JSON index is also the runtime source for the field sheets and portraits.
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {join,relative,basename,extname} from 'node:path';
import {portraits} from '../src/jianghu/hero-portrait.js';
import {artBook} from './field-art.mjs';

export async function packageArt(dir,bundle){
  const save=async (name,data)=>{
    const target=join(dir,name);
    await mkdir(join(target,'..'),{recursive:true});await writeFile(target,data);
  };
  const images=[],story={},book=await artBook();
  function register(url,group,data){
    const size=extname(url)==='.png'?[data.readUInt32BE(16),data.readUInt32BE(20)]:null;
    images.push({url,group,size,bytes:data.length});
  }
  for(const file of bundle.outputFiles){
    const url=relative(dir,file.path).replaceAll('\\','/');
    if(url==='game.js')continue;
    await save(url,file.contents);
    const name=basename(url),group=/^(wind|forge)-/.test(name)?name.split('-')[0]:/^(valley-|brush-)/.test(name)?'gallery':'field';
    register(url,group,Buffer.from(file.contents));
  }
  const urls=[];
  for(const {path,src} of book.textures){
    const url='assets/jianghu/'+path;urls.push(url);register(url,path.split('/')[0],src);await save(url,src);
  }
  for(const f of Object.values(book.frames)){
    f.frameCount=1;f.durationMs=0;f.layer??=f.sheet;f.name??=f.id;
  }
  const files={land:'river.png'};
  for(const [key,p] of Object.entries(portraits))files['hero_'+key]='hero/'+p.file;
  for(const [key,path] of Object.entries(files)){
    const src=await readFile('art/jianghu/portraits/'+path),url='assets/story/'+path;
    await save(url,src);story[key]=url;register(url,'story',src);
  }
  const portable=JSON.parse(await readFile('art/portable/manifest.json','utf8'));
  const cast=images.find(i=>basename(i.url).startsWith('cast-'));
  portable.texture=basename(cast.url);
  for(const data of [portable.style,portable.rig,portable.realmVisuals,...portable.actions])await copyFile('art/portable/'+data,join(dir,'assets',data));
  await save('assets/manifest.json',JSON.stringify(portable,null,2));
  const manifest={version:1,origin:'top-left',units:'pixels',duration:'milliseconds; zero = hold until state changes',portable:'assets/manifest.json',images,story,book:{frames:book.frames,urls}};
  await save('manifest.json',JSON.stringify(manifest));
  console.log(`Pack: ${images.length} files, ${Object.keys(book.frames).length} field frames, ${Object.keys(portable.frames).length} cast plates`);
}

export const bootstrap=`
(async()=>{
  const root=document.getElementById('inkbound-loading'),status=root.querySelector('.loading-status');
  const button=root.querySelector('button');
  try{
    const response=await fetch('./manifest.json',{cache:'no-cache'});
    if(!response.ok)throw Error('manifest '+response.status);
    const pack=await response.json();
    if(pack.version!==1||!pack.book?.urls?.length||!pack.story?.land)throw Error('invalid pack');
    window.INK_JIANGHU=pack.book;window.INK_STORY=pack.story;
    const script=document.createElement('script');script.src='./game.js';
    await new Promise((resolve,reject)=>{script.onload=resolve;script.onerror=reject;document.head.append(script)});
  }catch(e){
    status.textContent=location.protocol==='file:'?'素材包需使用本地服务，离线请打开 Inkbound.html':'素材清单或程序未能载入';
    button.hidden=false;button.onclick=()=>location.reload();console.error(e);
  }
})();`;
