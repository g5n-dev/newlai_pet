// Record the two longer routines off the player clock. Frame numbers drive
// the same theatre and lighting as the offline stage, even on software WebGL.
import {build} from "esbuild";
import {chromium} from "playwright";
import {execFileSync} from "node:child_process";
import {mkdir,mkdtemp,readFile,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {MOVE,SECTIONS} from "./src/program.js";

const root=fileURLToPath(new URL("../",import.meta.url));
const out=resolve(process.env.PROOF||join(root,"dist/Pets/原画核对"));
const width=1280,height=720,fps=30;
const program=[
  {id:"shoulder",pet:"highland",credit:"铁山靠",color:"#ffd277"},
  {id:"love-options",pet:"bw-blank",credit:"BESTie",color:"#fdaed4"},
].map(part=>{
  const {bars,bpm}=MOVE.get(part.id);
  return {...part,sections:SECTIONS[part.id],frames:Math.round(fps*bars*240/bpm)};
});
const lights=await build({entryPoints:[join(root,"stage/src/lights.js")],
  globalName:"Lights",format:"iife",bundle:true,write:false});
const bg=await readFile(join(root,"gallery/festival.webp"));
await mkdir(out,{recursive:true});
const dir=await mkdtemp(join(tmpdir(),"niulai-preview-"));
const image=i=>join(dir,String(i).padStart(4,"0")+".jpg");

async function record() {
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const page=await browser.newPage({viewport:{width,height},reducedMotion:"reduce"});
    await page.context().setOffline(true);
    await page.addScriptTag({path:join(root,"gallery/live.js")});
    await page.addScriptTag({content:lights.outputFiles[0].text});
    await page.evaluate(async({width:w,height:h,background})=>{
      const canvas=()=>Object.assign(document.createElement("canvas"),{width:w,height:h});
      const gl=canvas(),scene=new Niulai.Theatre(gl);
      scene.resize(w,h);
      const back=canvas().getContext("2d"),front=canvas().getContext("2d");
      const ctx=canvas().getContext("2d"),g=canvas().getContext("2d");
      const img=new Image();
      img.src=background;
      await img.decode();
      const sc=Math.max(w/img.width,h/img.height),dw=img.width*sc,dh=img.height*sc;
      g.drawImage(img,(w-dw)/2,(h-dh)/2,dw,dh);
      const grad=g.createLinearGradient(0,0,0,h);
      grad.addColorStop(0,"#1516365a");grad.addColorStop(.36,"#15163600");
      grad.addColorStop(.68,"#27194130");grad.addColorStop(1,"#311f43ba");
      g.fillStyle=grad;g.fillRect(0,0,w,h);
      await document.fonts.load('bold 28px "Noto Sans CJK SC"');
      function rect(x,y,width,height,c,r) {
        ctx.beginPath();ctx.roundRect(x,y,width,height,r);ctx.fillStyle=c;ctx.fill();
      }
      function label(x,y,text,px,weight,color) {
        ctx.fillStyle=color;
        ctx.font=weight+' '+px+'px "Noto Sans CJK SC",sans-serif';
        ctx.textBaseline="middle";
        ctx.fillText(text,x,y);
      }
      window.shot=({id,pet,credit,color,sections,frames},j)=>{
        const index=Niulai.PETS.findIndex(p=>p.id===pet);
        const m=Niulai.MOVE.get(id),bar=j*m.bars/frames,time=bar*240/m.bpm;
        const state={id,index,bar,time,group:false,pounce:0,lift:0,desktop:false,effects:true,effect:m.effect};
        Lights.lightStage(back,front,scene,scene.render(state),state);
        for(const layer of [g.canvas,back.canvas,gl,front.canvas]) ctx.drawImage(layer,0,0);
        rect(34,34,287,106,"#18122bc2",24);
        rect(57,58,6,59,color,3);
        label(81,68,m.name,30,700,"#fffaf6");
        label(82,103,credit+"    /    "+Niulai.PETS[index].name,19,500,color);
        rect(w-255,34,221,52,"#18122bbd",26);
        label(w-234,60,sections[Math.floor(j*sections.length/frames)],21,650,color);
        for(let k=0;k<4;k++){
          const on=k===Math.floor(bar*4)%4;
          const half=on?6+2*Math.max(0,1-(bar*4%1)*1.8):5;
          rect(w-120+k*17,60-half,12,2*half,on?color:"#ffffff48",half);
        }
        return ctx.canvas.toDataURL("image/jpeg",.975).split(",")[1];
      };
    },{width,height,background:"data:image/webp;base64,"+bg.toString("base64")});
    let i=0;
    for(const part of program) {
      for(let j=0;j<part.frames;j++) {
        const jpeg=await page.evaluate(([part,j])=>window.shot(part,j),[part,j]);
        await writeFile(image(i++),Buffer.from(jpeg,"base64"));
      }
      console.log(part.id,part.frames,"frames");
    }
  } finally {await browser.close();}
}
function encode(file,start,length,crf) {
  execFileSync("ffmpeg",["-y","-v","error","-framerate",String(fps),"-start_number",String(start),
    "-i",join(dir,"%04d.jpg"),"-frames:v",String(length),"-c:v","libx264","-threads","2",
    "-crf",String(crf),"-preset","fast","-pix_fmt","yuv420p","-movflags","+faststart","-an",
    join(out,file)],{stdio:"inherit"});
}
try {
  await record();
  const [push,love]=program;
  encode("NewLai-Blank-Rhythm.mp4",push.frames,Math.round(fps*16*60/MOVE.get(love.id).bpm),15);
  encode("NewLai-Stage.mp4",0,push.frames+love.frames,17);
} finally {await rm(dir,{recursive:true,force:true});}
