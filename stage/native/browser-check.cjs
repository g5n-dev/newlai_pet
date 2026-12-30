// Test the installed files in the same animated CSS background layout as the
// native pet. The independent headless browser receives only local pet bytes.
const {chromium}=require("playwright");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const {homedir}=require("node:os");
const {createHash}=require("node:crypto");
const assert=require("node:assert/strict");
const root=process.argv[2] || join(process.env.CODEX_HOME || join(homedir(),".codex"),"pets");
const key=data=>createHash("sha256").update(data).digest("hex");

// Take one screenshot of the painted CSS grid per sample. On a software
// renderer a separate page.screenshot for each tile repaints the whole grid.
async function captureGrid(page) {
  const png=await page.screenshot({animations:"allow"});
  return page.evaluate(async data=>{
    const image=new Image();
    image.src="data:image/png;base64,"+data;
    await image.decode();
    const canvas=document.createElement("canvas");
    canvas.width=112;
    canvas.height=121;
    const ctx=canvas.getContext("2d");
    return [...document.querySelectorAll("section")].map(section=>
      [...section.children].map(cell=>{
        const {x,y,width,height}=cell.getBoundingClientRect();
        if(width!==canvas.width||height!==canvas.height)throw new Error("bad tile size");
        ctx.drawImage(image,x,y,width,height,0,0,width,height);
        return canvas.toDataURL().split(",")[1];
      })
    );
  },png.toString("base64"));
}

(async()=>{
  const {PETS}=await import("../src/program.js");
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
  try{
    const page=await browser.newPage({viewport:{width:920,height:304},deviceScaleFactor:1});
    await page.setContent('<!doctype html><style>body{margin:0;display:flex;gap:16px}section{display:grid;gap:4px}.cell{background-size:800% 1700%;background-repeat:no-repeat;width:112px;height:121px}</style>');
    for(const pet of PETS){
      const id="niulai-"+pet.id+"-encore-v2";
      const dir=join(root,id);
      const meta=JSON.parse(readFileSync(join(dir,"pet.json")));
      assert.equal(meta.id,id);assert.equal(meta.spriteVersionNumber,3);
      assert.equal(meta.spritesheetPath,"spritesheet.webp");
      const url="data:image/webp;base64,"+readFileSync(join(dir,"spritesheet.webp")).toString("base64");
      await page.evaluate(async url=>{
        const image=new Image();image.src=url;await image.decode();
        if(image.naturalWidth!==1536||image.naturalHeight!==3536)throw new Error("bad dimensions");
        let s=document.createElement("section");
        s.append(...[0,9].map(row=>{
          const box=document.createElement("div");
          box.className="cell";
          box.style.backgroundPosition="0% "+(row/16*100)+"%";
          box.style.backgroundImage="url("+url+")";
          return box;
        }));
        document.body.append(s);
      },url);
    }
    const shots=PETS.map(()=>new Set()),eyes=PETS.map(()=>new Set());
    for(let j=0;j<10;j++) {
      await page.evaluate(j=>{
        for(const box of document.querySelectorAll("section>.cell:first-child"))
          box.style.backgroundPosition=(j%4)/7*100+"% 0%";
      },j);
      // The six opening frames last 225 ms each. Allow extra samples for
      // delayed decodes on busy runners, still requiring three distinct poses.
      if(j) await page.waitForTimeout(230);
      const tiles=await captureGrid(page);
      assert.equal(tiles.length,PETS.length);
      for(let i=0;i<PETS.length;i++) {
        const [img,gaze]=tiles[i].map(data=>Buffer.from(data,"base64"));
        assert(img.byteLength>1800&&gaze.byteLength>1800,"missing body "+PETS[i].name);
        shots[i].add(key(img));eyes[i].add(key(gaze));
      }
      if(j>=5&&shots.every(frames=>frames.size>=3))break;
    }
    for(let i=0;i<PETS.length;i++){
      assert(shots[i].size>=3,"animation not advancing "+PETS[i].name);
      assert.equal(eyes[i].size,1,"gaze cell mutated");
      console.log(PETS[i].name,shots[i].size,"distinct CSS snapshots; gaze unchanged");
    }
  } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
