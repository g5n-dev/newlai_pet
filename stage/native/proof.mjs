// Preview an existing run of the pet frames. Encodes only, no app or player.
import {fileURLToPath} from "node:url";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {execFileSync} from "node:child_process";

const root=fileURLToPath(new URL("../..",import.meta.url));
const target=resolve(process.env.RENDERS || join(root,".pet-runs/direct/normal"));
const output=resolve(process.env.PROOF || join(root,"dist/Pets/原画核对"));
const id=process.argv[2]||"fangkong",which=process.argv[3]||"flower";
const dir=join(target,id);
const {frames,tracks}=JSON.parse(await readFile(join(dir,"animation.json")));
const track=tracks.find(t=>t.id===which);
if(!track) throw new Error("Unknown move "+which);
const intro=process.argv.includes("--intro");
// Include both sides of the tap in the short preview. End the basketball
// preview on the turn, just before the first shoulder hit.
const bars=which==="love-options"?4:2;
const end=intro?frames.findIndex((f,i)=>i>=track.first&&f.bar>=bars):track.endFrame;
if(end<=track.first||end>track.endFrame) throw Error("Missing opening phrase");
const items=frames.slice(track.first,end).map(({ms},i)=>
  "file '"+String(i+track.first).padStart(5,"0")+".png'\noption framerate 100\nduration "+(ms/1000).toFixed(3));
await mkdir(output,{recursive:true});
await writeFile(join(dir,"clip.txt"),items.join("\n")+"\n");
const file=join(output,id+"-"+which+(intro?"-intro":"")+".gif");
execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-y","-f","concat","-safe","0","-i",join(dir,"clip.txt"),
  "-vf","split[a][b];[a]palettegen=max_colors=256:reserve_transparent=1:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:alpha_threshold=90",
  "-fps_mode","vfr","-loop","0","-final_delay",String(Math.round(frames[end-1].ms/10)),file]);
console.log(file);
