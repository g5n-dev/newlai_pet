import {build} from "esbuild";
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {PETS} from "../src/program.js";
import {score} from "./score.mjs";
const {chromium}=createRequire(import.meta.url)("playwright");
const root=fileURLToPath(new URL("../..",import.meta.url));
const target=resolve(process.env.RENDERS || join(root,".pet-runs/direct/normal"));
const pick=process.argv.slice(2).filter(s=>!s.startsWith("--"));
const selected=PETS.map((p,i)=>({...p,index:i})).filter(p=>!pick.length||pick.includes(p.id));
const small=process.argv.includes("--sample");
if(pick.some(k=>!PETS.some(p=>p.id===k))) throw new Error("Unknown identity");
const {frames,tracks,durationMs}=score(Number(process.env.FPS||10));
const bundle=await build({entryPoints:[join(root,"stage/native/shoot.js")],format:"iife",globalName:"Art",bundle:true,write:false});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
try{
  const page=await browser.newPage({viewport:{width:500,height:500},reducedMotion:"reduce"});
  page.on("pageerror",console.error);
  await page.setContent("<!DOCTYPE html><meta charset=utf-8>");
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  await page.evaluate(()=>{window.studio=Art.studio()});
  await mkdir(target,{recursive:true});
  const picks=small?tracks.flatMap(t=>[t.first,t.first+Math.floor((t.endFrame-t.first)*.32),t.first+Math.floor((t.endFrame-t.first)*.78)]):frames.map((_,i)=>i);
  for(const {id,index} of selected) {
    const out=join(target,id+(small?"-sample":""));
    await mkdir(out,{recursive:true});
    const original=await readFile(join(root,"pets/niulai-"+id+"-encore-v2/spritesheet.webp"));
    const originalURL="data:image/webp;base64,"+original.toString("base64");
    const base=await page.evaluate(async({index,originalURL})=>{
      const img=new Image();img.src=originalURL;await img.decode();
      return studio.atlas(index,img).toDataURL().split(",")[1];
    },{index,originalURL});
    await writeFile(join(out,"base.png"),Buffer.from(base,"base64"));
    const metrics=[];
    const begin=performance.now();
    for(let i=0;i<picks.length;i+=16) {
      const shots=await page.evaluate(({index,takes})=>takes.map(t=>{
        const f=studio.frame(index,t);
        return {body:f.bounds,pcm:f.cell.toDataURL("image/png").split(",")[1]};
      }),{index,takes:picks.slice(i,i+16).map(j=>frames[j])});
      await Promise.all(shots.map(({pcm,body},k)=>{
        const num=picks[i+k];
        metrics.push({num,...body});
        return writeFile(join(out,String(num).padStart(5,"0")+".png"),Buffer.from(pcm,"base64"));
      }));
      if(i%160===0) console.log(id,metrics.length,"/",picks.length, Math.round(performance.now()-begin)+"ms");
    }
    await writeFile(join(out,"animation.json"),JSON.stringify({id,index,frames,tracks,durationMs,metrics}));
    if(!small)await writeFile(join(out,"timing.txt"),frames.map(f=>f.ms+" "+Number(!!f.original)).join("\n")+"\n");
    console.log(id,"done",metrics.length,"shots",durationMs+"ms",Math.round(performance.now()-begin)+"ms");
  }
}finally{await browser.close()}
