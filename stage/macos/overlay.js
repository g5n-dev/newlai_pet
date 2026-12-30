"use strict";

// Only this local page can talk to the status item. In desktop mode there is
// no stage image, frame, or floor. Keep the entire camera apron transparent.
const post = data => window.webkit.messageHandlers.stage.postMessage(data);
const stage = document.querySelector("main");
let player;

function sendState(s) {
  const {index,id,paused,auto,group,mix,effects,rate}=s;
  post({event:"state",index,id,paused,auto,group,mix,effects,rate});
}

function control({action,update,visible}) {
  if (update) player.set(update);
  if (visible !== undefined) player.show(visible);
  if (action === "jump") player.jump();
  if (action === "close") player.jump(true);
  if (action === "next") player.step(1);
  if (action === "prev") player.step(-1);
  if (action === "check") checkRenderer();
}

async function checkRenderer() {
  // Only the app's own WebGL buffer is inspected. No screen capture required.
  const read = (group,pounce) => {
    const model=player.theatre, gl=model.renderer.getContext();
    const actors=model.render({...player.state,group,pounce,bar:.23,time:.23});
    const w=gl.drawingBufferWidth, h=gl.drawingBufferHeight;
    const pixels=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    let solid=0, outside=0;
    for(let o=3;o<pixels.length;o+=4) {
      if(pixels[o]<96) continue;
      solid++;
      const index=(o-3)/4;
      if (Math.abs(2*(index%w)/w-1)>1/model.apron ||
          Math.abs(2*Math.floor(index/w)/h-1)>1/model.apron) outside++;
    }
    return {solid,outside,w,h,actors:actors.length,error:gl.getError()};
  };
  try {
    player.stop();
    player.resize();
    const normal=read(false,0), leap=read(false,.48), group=read(true,0);
    const cast=await Promise.all(Niulai.PETS.map((_,i)=>player.originals.image(i).decode()));
    // WebKit forbids pixel readback on file-backed canvas images. Check the
    // native decode and the number of sprites drawn for every track instead.
    let original=0;
    for (const {id} of Niulai.ORIGINALS) {
      original+=player.originals.draw(player.back,player.front,player.theatre,
        {...player.state,id,desktop:true,group:true,bar:.23,lift:0,pounce:0});
    }
    // Also exercise the live frame pump while the non-activating panel floats
    // over another app. A static GL draw alone cannot verify that it animates.
    let frames=0,hasPopped=false;
    player.onFrame=(_,pop)=>{frames++;hasPopped ||= pop;};
    player.set({id:"kemu3",paused:false});
    player.jump();
    await new Promise(resolve=>setTimeout(resolve,850));
    const running=frames>4 && hasPopped && player.state.bar>0;
    player.show(false);
    const frozen=player.state.bar;
    await new Promise(resolve=>setTimeout(resolve,100));
    const ok = running && player.state.bar===frozen && cast.length===7 && original===70 &&
      normal.error===0 && leap.error===0 && group.error===0 &&
      group.actors===7 && normal.solid>500 && normal.solid<normal.w*normal.h*.3 &&
      leap.solid>normal.solid*1.5 && leap.outside>100 && leap.outside>normal.outside;
    post({event:"checked",ok,normal,leap,group,original,frames,hasPopped});
  } catch (e) { post({event:"error",reason:String(e)}); }
}

try {
  stage.style.width=stage.style.height=(100/Niulai.APRON)+"%";
  const atlases=Niulai.PETS.map(p=>"niulai-"+p.id+"-encore-v2/spritesheet.webp");
  player=new Niulai.Player(stage,{desktop:true,atlases,onChange:sendState,
    onError:()=>post({event:"error",reason:"无法打开原画图集"})});
  player.set({index:2});
  post({event:"ready",pets:Niulai.PETS.map(p=>p.name),
        moves:Niulai.MOVES.map(({id,name,category})=>({id,category,
          name:id==="shoulder"?"推山舞（铁山靠）":id==="love-options"?"Love Options · BESTie":name})),
        originals:Niulai.ORIGINALS.map(({id,name})=>({id,name})),
        categories:Niulai.STYLES});
} catch(e) { post({event:"error",reason:String(e)}); }
