import {mkdir,readFile,writeFile,stat,rename} from "node:fs/promises";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
import {PETS,MOVES} from "../src/program.js";
import {score,drag,directions} from "./score.mjs";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../..",import.meta.url));
const work=resolve(process.env.NATIVE_BUILD||join(root,".pet-runs/direct"));
const renders=resolve(process.env.RENDERS||join(work,"normal"));
const dest=join(work,"verified");
await mkdir(dest,{recursive:true});
// Starting palettes for the extended chorus. Small steps near the
// size limit keep the ball channels and the original fur shading intact.
const limits={fangkong:102,"bw-blank":204,"bw-cool":175,highland:69,dozy:78,groove:103,interactive:103};
const {frames,tracks,durationMs}=score();
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const only=process.argv.slice(2);
const selected=PETS.filter(p=>!only.length||only.includes(p.id));
if(!selected.length) throw Error("No pets selected");
for(const pet of selected){
  const {id}=pet;
  const dir=join(renders,id), folder=join(dest,id);
  const plan=JSON.parse(await readFile(join(dir,"animation.json")));
  assert.equal(id,plan.id);
  assert.deepEqual(plan.frames,frames);
  assert.deepEqual(plan.tracks,tracks);
  assert.equal(plan.durationMs,durationMs);
  assert.equal(plan.metrics.length,frames.length);
  assert.deepEqual(tracks.map(t=>t.id),MOVES.map(m=>m.id));
  await mkdir(folder,{recursive:true});
  const out=join(folder,"spritesheet.next.webp");
  let palette=limits[id],originals=id==="fangkong";
  for(;;){
    execFileSync(join(work,"pack"),[dir,out,String(palette),...(originals?["retain-original"]:[])],{stdio:"inherit"});
    const bytes=(await stat(out)).size;
    if(bytes<10000000)break;
    if(palette>64)palette=Math.max(64,palette-(bytes<10080000?3:bytes<10250000?6:12));
    else if(originals){originals=false;palette=limits[id];}
    else throw Error("Over size target "+id);
  }
  const decoded=execFileSync(join(work,"check"),[dir,out],{encoding:"utf8",stdio:["ignore","pipe","inherit"]});
  const rows=decoded.trim().split("\n").map(line=>{
    const [n,t,key,max,second,third,edge,rms,x,y]=line.split(" ");
    return {n:+n,t:+t,key,max:+max,second:+second,third:+third,edge:+edge,rms:+rms,x:+x,y:+y};
  });
  assert.equal(rows.length,frames.length);
  const stats=tracks.map(t=>{
    const block=rows.slice(t.first,t.endFrame),distinct=new Set(block.map(f=>f.key)).size;
    assert.ok(distinct>=6,t.id+" has insufficient changes");
    return {...t,distinct,sequence:hash(block.map(f=>f.key).join("-"))};
  });
  assert.equal(new Set(stats.map(t=>t.sequence)).size,MOVES.length);
  const edges=[],components=[];
  rows.forEach((r,i)=>{
    assert.equal(r.n,i);assert.equal(r.t,frames[i].at+frames[i].ms);
    assert.ok(r.rms<9,"Encoding error at "+i);
    const source=frames[i].original;
    if(!source&&r.edge) edges.push([i,r.edge,frames[i].id]);
    if(!source&&frames[i].id!=="shadow"&&r.second>300) {
      const {ball}=plan.metrics[i];
      const airborne=frames[i].id==="shoulder" && ball && r.second<700 &&
        Math.hypot(r.x-ball.x,r.y-ball.y)<3 && r.third<=300;
      if(!airborne) components.push([i,r.second,frames[i].id]);
    }
  });
  const sprite=await readFile(out);
  const source=await readFile(join(root,"pets","niulai-"+id+"-encore-v2","spritesheet.webp"));
  const report={id,palette,originals,version:3,width:1536,height:3536,sourceHash:hash(source),
    sha256:hash(sprite),bytes:sprite.length,frames:frames.length,durationMs,tracks:stats,
    columnsIdentical:true,rowsStatic:true,distinct:new Set(rows.map(r=>r.key)).size,
    maxRMS:Math.max(...rows.map(r=>r.rms)),edges,components,
    directions:[...drag].map(([row,[id]])=>({row,angle:directions.get(row),id}))};
  console.log(id,report.distinct,"unique",edges.length,"edge contacts",components.length,"components");
  assert.deepEqual(edges,[],id+" has clipped frames");
  assert.deepEqual(components,[],id+" has disconnected body parts");
  await writeFile(join(folder,"frames.tsv"),decoded);
  await writeFile(join(folder,"report.json"),JSON.stringify(report,null,2)+"\n");
  await rename(out,join(folder,"spritesheet.webp"));
}
