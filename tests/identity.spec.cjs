// Compare the published offline theatre against the native renderer with
// the full source sheet. Neither screenshot depends on the other texture.
"use strict";
const {chromium}=require("playwright");
const {buildSync}=require("esbuild");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");

const root=path.resolve(__dirname,"..");
async function main() {
  const fixture=buildSync({
    stdin:{contents:'export {Actor} from "./stage/native/actor.js"; export {pose} from "./stage/src/choreography.js";',resolveDir:root},
    format:"iife",globalName:"Reference",bundle:true,write:false,
  });
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const page=await browser.newPage();
    await page.context().setOffline(true);
    await page.addScriptTag({path:path.join(root,"gallery/live.js")});
    await page.addScriptTag({content:fixture.outputFiles[0].text});
    const ids=await page.evaluate(()=>{
      window.actor=new Reference.Actor();
      window.stage=new Niulai.Theatre(document.createElement("canvas"));
      stage.resize(768,736);
      stage.camera.fov=actor.camera.fov;
      stage.camera.updateProjectionMatrix();
      return Niulai.PETS.map(p=>p.id);
    });
    assert.equal(ids.length,7);
    for(const [index,id] of ids.entries()) {
      const file=path.join(root,"pets","niulai-"+id+"-encore-v2","spritesheet.webp");
      const uri="data:image/webp;base64,"+readFileSync(file).toString("base64");
      const result=await page.evaluate(async({index,id,uri})=>{
        const img=new Image();img.src=uri;await img.decode();
        actor.bind(id,img);
        const pixels=renderer=>{
          const gl=renderer.getContext(),out=new Uint8Array(768*736*4);
          gl.readPixels(0,0,768,736,gl.RGBA,gl.UNSIGNED_BYTE,out);
          if(gl.getError()!==gl.NO_ERROR) throw Error("Unable to read pixels");
          return out;
        };
        // Work on an unlit frame. At this scale a detached paw has
        // hundreds of solid pixels, even after antialiasing the fur.
        const width=768, count=width*736;
        const mask=new Uint8Array(count), todo=new Uint32Array(count);
        function checkSilhouette(rgba,move,beat) {
          for(let i=0;i<count;i++) mask[i]=rgba[4*i+3]>=96;
          let bodies=0;
          for(let i=0;i<count;i++) {
            if(!mask[i]) continue;
            mask[i]=0; todo[0]=i;
            let length=1;
            for(let j=0;j<length;j++) {
              const base=todo[j],x=base%width;
              for(let row=base-width;row<=base+width;row+=width) {
                for(let k=row-(x>0);k<=row+(x<width-1);k++) {
                  if(!mask[k]) continue;
                  mask[k]=0;todo[length++]=k;
                }
              }
            }
            if(length>400) bodies++;
          }
          if(bodies!==1) throw Error(id+" "+move+" "+beat+" has "+bodies+" disconnected parts");
        }
        // Compare with a separate head-only draw. The two renderers share
        // joint geometry and could otherwise agree on a clipped muzzle.
        function checkShoulder(rgba,joints,beat) {
          const wrist=stage.screen(joints.hands[0]),head=stage.screen(joints.head);
          const rig=stage.actors[0],indices=rig.indices.array.subarray(0,rig.i);
          // The open and closed eye cells are first in the compact atlas.
          const start=indices.findIndex(i=>rig.source.getX(i)<384);
          const length=indices.subarray(start).findIndex(i=>rig.source.getX(i)>=384);
          if(start<0 || length<3) throw Error("Missing head mesh");
          rig.geometry.setDrawRange(start,length);
          stage.renderer.render(stage.scene,stage.camera);
          const face=pixels(stage.renderer);
          rig.geometry.setDrawRange(0,rig.i);
          let checked=0,covered=0;
          for(let y=29;y<82;y++) for(let x=-62;x<=62;x++) {
            const i=4*(Math.round(head.x+x)+(735-Math.round(head.y+y))*width);
            if(face[i+3]<245 || face[i]<112) continue;
            checked++;
            if(Math.max(rgba[i],rgba[i+1],rgba[i+2])<98) covered++;
          }
          if(checked<3000 || covered>3)
            throw Error("Clipped chin at "+beat+": "+covered+"/"+checked);
          if([1,3,4].includes(beat)) {
            let ink=0;
            for(let x=Math.round(wrist.x)+16;x<head.x;x++) {
              const i=4*(x+(735-Math.round(wrist.y))*width);
              if(rgba[i+3]>=192 && Math.max(rgba[i],rgba[i+1],rgba[i+2])<97) ink++;
            }
            if(ink<(beat===1?2:30)) throw Error("Missing shoulder marking at "+beat);
          }
        }
        let worst=0,area=Infinity;
        for(const [move,beat,time] of [
          ["shoulder",2,.7],["shoulder",8,1.1],["shoulder",14,1.3],
          ["love-options",.5,.244],["love-options",1,.5],["love-options",2,.976],
          ["love-options",3,1.5],["love-options",4,1.95],["love-options",5.2,2.54],
          ["love-options",7,3.41],["love-options",7.14,3.48],
          ["love-options",9,4.4],["love-options",11,5.37],["love-options",12,5.85],["love-options",13,6.34],
          ["love-options",15,7.32],["love-options",15.14,7.39],
          ["love-options",17,2],["love-options",17.6,2.2],["love-options",26,2.4],
          ["love-options",39,3.2],["love-options",47.8,3.4],
          ["love-options",56.4,3.6],["love-options",60.4,3.8],
          ["love-options",35.27,2.6],["love-options",75.42,3],
        ]) {
          const bar=beat/4;
          const [{joints}]=stage.render({id:move,index,bar,time});
          const actual=pixels(stage.renderer);
          if(move==="love-options") checkSilhouette(actual,move,beat);
          if(id==="bw-blank" && move==="love-options" && beat<16)
            checkShoulder(actual,joints,beat);
          const native=actor.animate(Reference.pose(move,bar,id),{id:move,at:time*1000});
          if(move==="love-options" && [7,7.14,15,15.14].includes(beat)) {
            const rig=stage.actors[0];
            const first=rig.indices.array.subarray(0,rig.i).find(i=>rig.source.getX(i)<384);
            const closed=rig.source.getX(first)>=192;
            if(closed!==Number.isInteger(beat) || !!joints.glint===closed || !!native.glint===closed)
              throw Error(id+" eye texture and sparkle disagree at "+beat);
            if(!closed) {
              const a=stage.screen(joints.glint.corner),b=native.glint.corner;
              if(Math.hypot(a.x-b.x,a.y-b.y)>.01) throw Error(id+" eye corner drift at "+beat);
            }
          }
          const expected=pixels(actor.render);
          let visible=0,err=0;
          for(let i=0;i<actual.length;i+=4) {
            if(!actual[i+3]&&!expected[i+3]) continue;
            visible++;
            for(let c=0;c<4;c++) err+=(actual[i+c]-expected[i+c])**2;
          }
          area=Math.min(area,visible);
          worst=Math.max(worst,Math.sqrt(err/(visible*4)));
        }
        return {area,worst};
      },{index,id,uri});
      console.log(id,result);
      assert.ok(result.area>20000&&result.worst<3,"Theatre identity drift: "+id);
    }
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
