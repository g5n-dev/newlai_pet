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
    const tile=(x,y)=>page.screenshot({clip:{x:x*128,y:y*125,width:112,height:121},animations:"allow"});
    for(let j=0;j<6;j++) {
      await page.evaluate(j=>{
        for(const box of document.querySelectorAll("section>.cell:first-child"))
          box.style.backgroundPosition=(j%4)/7*100+"% 0%";
      },j);
      for(let i=0;i<PETS.length;i++) {
        const img=await tile(i,0), gaze=await tile(i,1);
        assert(img.byteLength>1800&&gaze.byteLength>1800,"missing body");
        shots[i].add(key(img));eyes[i].add(key(gaze));
      }
    }
    for(let i=0;i<PETS.length;i++){
      assert(shots[i].size>=3,"animation not advancing "+PETS[i].name);
      assert.equal(eyes[i].size,1,"gaze cell mutated");
      console.log(PETS[i].name,shots[i].size,"distinct CSS snapshots; gaze unchanged");
    }
  } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
