// Bake alpha plates with no stage, label or ground shadow. Output is engine independent.
import {build} from './bundle.mjs';
import {createRequire} from 'node:module';
import {writeFile,readFile} from 'node:fs/promises';
import {artBook} from './field-art.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE||'playwright-core');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
try{
  const page=await browser.newPage();
  page.on('console',m=>console.log(m.text()));
  const {textures,frames}=await artBook();
  const originals=['villager-idle','merchant-idle'].map(key=>{
    const f=frames[key];return {...f,src:'data:image/png;base64,'+textures[f.image].src.toString('base64')};
  });
  const concept='data:image/png;base64,'+await readFile('art/style-guide/concept.png','base64');
  const {books}=JSON.parse(await readFile('art/portable/realm-visuals.json','utf8'));
  const portraits={};
  for(const [id,book] of Object.entries(books))portraits[id]='data:image/png;base64,'+await readFile(book.portrait,'base64');
  const bundle=await build({entryPoints:['scripts/style-plate.js'],bundle:true,write:false,format:'iife',globalName:'sheet',loader:{'.png':'dataurl','.jpg':'dataurl','.css':'text','.html':'text','.woff2':'dataurl'}});
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const {image,board,manifest}=await page.evaluate(args=>sheet.render(...args),[originals,concept,portraits]);
  for(const [file,data] of [['portable/cast.png',image],['style-guide/comparison.png',board]])await writeFile('art/'+file,Buffer.from(data.split(',')[1],'base64'));
  await writeFile('art/portable/manifest.json',JSON.stringify(manifest,null,2)+'\n');
}finally{await browser.close()}
