import {readFile} from "node:fs/promises";
import decode,{init} from "@jsquash/webp/decode.js";
import {deflateSync} from "fflate";
import {CELLS} from "./src/rig.js";
import {PETS} from "./src/program.js";

const src=path=>new URL(path,import.meta.url);
// Store only the original texels used by the rig, plus a sampling margin.
// Dimensions stay in cell coordinates, even for a cropped rectangle.
const regions={
  0:[16,0,176,124],   // face and relaxed fist
  4:[16,0,176,112],   // closed eyes and ears
  6:[32,56,156,208],  // coat, sleeves, legs and hooves
  24:[95,64,188,140], // open arm from the original wave
  27:[36,0,192,208],  // raised palm, belly and original stance
  42:[16,55,84,116],  // question-mark calf's own black right shoulder
  57:[64,60,132,132], // curled palm
};
export function strip({data,width,height},id) {
  if(width!==1536||height!==2288) throw Error("Unexpected sheet for "+id);
  const stride=CELLS.length*192*4;
  const out=new Uint8Array(stride*208);
  CELLS.forEach((cell,n)=>{
    if(cell===42 && id!=="bw-blank") return;
    const [left,top,right,bottom]=regions[cell];
    for(let y=top;y<bottom;y++) {
      const offset=((Math.floor(cell/8)*208+y)*width+(cell%8)*192+left)*4;
      out.set(data.subarray(offset,offset+(right-left)*4),y*stride+(192*n+left)*4);
    }
  });
  // Reversible horizontal differencing before DEFLATE. No quantisation.
  for(let i=out.length-1;i>=4;i--) out[i]-=out[i-4];
  return Buffer.from(deflateSync(out,{level:9})).toString("base64");
}

export async function makeAtlases() {
  await init(await WebAssembly.compile(await readFile(src("node_modules/@jsquash/webp/codec/dec/webp_dec.wasm"))));
  const textures={};
  for(const {id} of PETS) {
    const bytes=await readFile(src("../pets/niulai-"+id+"-encore-v2/spritesheet.webp"));
    textures[id]=strip(await decode(bytes),id);
  }
  return textures;
}
