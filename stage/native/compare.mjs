import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {PETS} from "../src/program.js";
import {score} from "./score.mjs";
const {chromium}=createRequire(import.meta.url)("playwright");
const root=fileURLToPath(new URL("../..",import.meta.url));
const target=resolve(process.env.RENDERS || join(root,".pet-runs/direct/normal"));
const output=resolve(process.env.PROOF || join(root,"dist/Pets/原画核对"));
const images=process.argv.includes("--raw")?"": "-sample";
const {tracks,frames}=score(Number(process.env.FPS||10));
const labels=["原待机","摇花手","电摇嘲讽","海草舞","推山舞","Love Options"];
const indices=[null, ...["flower","electric","seaweed","shoulder","love-options"].map(id=>{
  const t=tracks.find(t=>t.id===id);
  if(images===""&&id==="love-options") return frames.findIndex(f=>f.id===id&&f.bar===.75);
  return id==="shoulder"?t.first:t.first+Math.floor((t.endFrame-t.first)*.32);
})];
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
try{
  const p=await browser.newPage({viewport:{width:1116,height:920}});
  const files=await Promise.all(PETS.map(async pet=>{
    const supplied=await readFile(join(root,"pets/niulai-"+pet.id+"-encore-v2/spritesheet.webp"));
    const pics=["data:image/webp;base64,"+supplied.toString("base64")];
    for(const j of indices.slice(1)){
      let data=await readFile(join(target,pet.id+images,String(j).padStart(5,"0")+".png"));
      pics.push("data:image/png;base64,"+data.toString("base64"));
    }
    return pics;
  }));
  const proof=await p.evaluate(async({files,names,labels})=>{
    const cv=document.createElement("canvas");
    cv.width=1370;cv.height=138+195*labels.length;
    const g=cv.getContext("2d");
    g.fillStyle="#fbf5ec";g.fillRect(0,0,cv.width,cv.height);
    g.fillStyle="#432d28";g.font="bold 30px PingFang SC, sans-serif";
    g.fillText("牛来牧场  ·  七只小牛动作对照",38,53);
    g.font="18px PingFang SC, sans-serif";g.textAlign="right";g.fillStyle="#945a3c";
    g.fillText("同一列 · 同一只小牛",1338,50);
    g.font="bold 19px PingFang SC, sans-serif";
    g.textAlign="center";
    const x=i=>i*173+210;
    names.forEach((name,i)=>{g.fillStyle="#55382d";g.fillText(name,x(i),105)});
    for(let row=0;row<labels.length;row++) {
      const y=120+195*row;
      g.fillStyle=row?"#fffdf8":"#f4e6d1";
      g.beginPath();g.roundRect(18,y,1334,185,20);g.fill();
      g.fillStyle=row?"#9f5430":"#65473a";
      g.fillText(labels[row],78,y+98,106);
      for(let col=0;col<7;col++) {
        const pic=new Image();pic.src=files[col][row];await pic.decode();
        g.imageSmoothingQuality="high";
        g.drawImage(pic,0,0,192,208,x(col)-80,y+4,160,173.33);
      }
    }
    return cv.toDataURL().split(",")[1];
  },{files,names:PETS.map(p=>p.name),labels});
  await mkdir(output,{recursive:true});
  await writeFile(join(output,"七只原角色对照.png"),Buffer.from(proof,"base64"));
} finally {await browser.close()}
