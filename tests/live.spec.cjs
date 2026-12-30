// Run after scripts/build_gallery.py --portable. Requires Playwright with WebGL2.
"use strict";
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const {pathToFileURL}=require("node:url");
const root=path.resolve(__dirname,"..");
const browserOpts=process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {};
const pets=JSON.parse(fs.readFileSync(path.join(root,"gallery/collection.json")));

async function verifyPixels(page) {
  const result=await page.evaluate(()=>{
    const surface=document.createElement("canvas");
    const model=new Niulai.Theatre(surface);
    model.resize(250,160,1,Niulai.APRON);
    const gl=model.renderer.getContext(), w=surface.width, h=surface.height;
    const data=new Uint8Array(w*h*4);
    let count=0, overflow=0;
    for(const [index] of Niulai.PETS.entries()) for(const {id,bars} of Niulai.MOVES) {
      const poses=[
        [false,0,0,0],[false,.25,0,0],[false,.72,0,0],[true,.11,0,0],
        [false,.275,.48,0],[false,.68,.52,0],[true,.19,.46,0],[false,.08,0,.88],
      ];
      if(bars>1) poses.push(
        [false,1.32,0,0],[true,1.385,0,0],[false,2,0,0],[false,3.5,0,0],
        [false,1.25,.49,0],[false,2,0,.62],
      );
      if(id==="love-options") {
        // All 80 beats plus seven out-of-phase stops and two close-ups.
        for(let beat=0;beat<80;beat++) poses.push([false,beat/4,0,0]);
        for(const beat of [2.5,3.5,11.5,32.5,35.25,53.75,75.5]) poses.push([true,beat/4,0,0]);
        for(const beat of [35,75.4]) poses.push([false,beat/4,0,.62]);
      }
      let normal=0;
      for (const [group,bar,pounce,lift] of poses) {
        const detail=JSON.stringify({index,id,bar,pounce,lift,group});
        const actors=model.render({index,id,bar,pounce,lift,group,time:bar+.4});
        const leads=actors.filter(p=>p.lead);
        if(leads.length!==1 || leads[0].i!==index ||
           actors.length!== (group?7:1)+(id==="shadow"?2:0)) throw Error("cast "+detail);
        if(!pounce && model.balls.mesh.count!==(id==="shoulder" && bar<1.6 ? actors.length:0))
          throw Error("basketball count "+detail);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
        if(gl.getError()!==gl.NO_ERROR) throw Error("WebGL "+detail);
        let solid=0, outside=0, edge=0;
        for(let i=3;i<data.length;i+=4) {
          if(data[i]<120) continue;
          const k=(i-3)/4,x=k%w,y=Math.floor(k/w);
          if(x<2 || y<2 || x>=w-2 || y>=h-2) edge++;
          if(Math.abs(x-w/2)>125 || Math.abs(y-h/2)>80) outside++;
          solid++;
        }
        if(edge>0 || solid<600) throw Error("clipped or empty "+detail);
        if(bar===0) normal=solid;
        if(pounce || lift) {
          if(outside<250 || (!group && id!=="shadow" && solid<normal*1.5))
            throw Error("no visible overshoot "+detail);
          overflow++;
        } else if(outside>100) throw Error("incorrect framing "+detail);
        count++;
      }
    }
    model.dispose();
    return {count,overflow};
  });
  assert.deepEqual(result,{count:231*8+14*6+7*89,overflow:231*4+14*2+7*2});
  console.log("231 combinations:",result.count,"pixel samples, including",result.overflow,"outside the stage");
}

async function verifyDanceEffects(page) {
  const samples=await page.evaluate(()=>{
    const player=room.player;
    const read=(beat,effects=true,id="love-options")=>{
      const move=Niulai.MOVE.get(id);
      player.draw({...player.state,id,index:1,bar:beat/4,time:beat*60/move.bpm,
        pounce:0,lift:0,effect:move.effect,effects,desktop:true});
      const counts={left:0,right:0,hearts:0,drops:0,y:0,ball:player.theatre.balls.mesh.count};
      // Read the transparent backdrop, independent of the face texture.
      const ctx=player.back,{width,height}=ctx.canvas;
      const data=ctx.getImageData(0,0,width,height).data;
      for(let i=0;i<data.length;i+=4) {
        if(data[i+3]<100 || data[i]<250) continue;
        const g=data[i+1],b=data[i+2];
        if(Math.abs(g-184)<4 && Math.abs(b-206)<4)
          counts[i/4%width<width/2?"left":"right"]++;
        if(Math.abs(g-112)<4 && Math.abs(b-131)<4) counts.hearts++;
        if(Math.abs(g-99)<4 && Math.abs(b-136)<4) {
          counts.drops++;
          counts.y+=Math.floor(i/4/width);
        }
      }
      if(counts.drops) counts.y/=counts.drops;
      return counts;
    };
    const shots=[read(3.25),read(11.25),read(3.25,false),read(75),read(155),
      read(2,false,"shoulder"),read(.75),read(2.25),read(2.25,true,"shoulder")];
    // At these beats the only foreground effect is the catchlight. Check
    // the actual transparent layer, including the first frame after a seek.
    const glints=[7,7.14,7.42,7.95,15,15.14,15.42,15.95,7.14,87.14].map((beat,j)=>{
      read(beat,j!==8);
      const ctx=player.front,{width,height}=ctx.canvas;
      const data=ctx.getImageData(0,0,width,height).data;
      let n=0,x=0,y=0;
      for(let i=0;i<data.length;i+=4) {
        if(data[i+3]<130) continue;
        n++;x+=i/4%width;y+=Math.floor(i/4/width);
      }
      return n ? {x:x/n-width/2,y:y/n-height/2} : null;
    });
    player.refresh();
    return {shots,glints};
  });
  const [first,mirror,off,finish,repeat,dribble,high,low,ball]=samples.shots;
  assert.ok(first.left>20 && first.right===0 && first.hearts===0);
  assert.ok(mirror.right>20 && mirror.left===0 && mirror.hearts===0);
  assert.deepEqual(off,{left:0,right:0,hearts:0,drops:0,y:0,ball:0});
  assert.ok(high.drops>20 && low.drops>20 && low.y>high.y+20);
  assert.ok(finish.hearts>20 && repeat.hearts>20);
  assert.equal(dribble.ball,1);
  assert.equal(ball.drops,0);
  const stars=samples.glints;
  for(const i of [0,3,4,7,8]) assert.equal(stars[i],null);
  for(const [j,d] of [[1,1],[5,-1]]) {
    assert.ok(stars[j].x*d>0 && stars[j].y<0);
    assert.ok(stars[j+1].x*d>stars[j].x*d && stars[j+1].y<stars[j].y);
  }
  assert.deepEqual(stars[1],stars[9]);
}

async function checkLayout(page) {
  for(const width of [320,360,375,390,412,532,640,641,768,870,871,960,1024,1081,1440]) {
    await page.setViewportSize({width,height:800});
    const errors=await page.evaluate(()=>{
      const hidden=[...document.querySelectorAll("#live button,#live a")].filter(e=>e.offsetWidth &&
        (e.scrollWidth>e.clientWidth+1 || e.getBoundingClientRect().right>innerWidth+1));
      if(document.documentElement.scrollWidth>innerWidth) return ["page"];
      return hidden.map(b=>b.textContent);
    });
    assert.deepEqual(errors,[],"clipped controls at "+width+": "+errors);
  }
}

async function verifyPlayer(browser,file,{solo=false,portable=false}={}) {
  const page=await browser.newPage({viewport:{width:1240,height:850},reducedMotion:"reduce"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error") errors.push(m.text().slice(0,200));});
  page.on("request",r=>{if(r.url().startsWith("http") ||
    (portable && r.url().startsWith("file:") && !r.url().startsWith(file))) errors.push(r.url().slice(0,180));});
  // A nine-actor pounce is rendered entirely in software on some CI hosts.
  page.setDefaultTimeout(30000);
  try {
    await page.goto(file);
    if(!solo) {
      await page.click("#dance-mode");
      await page.locator(".choose").nth(2).click();
      await page.click('[data-step="waiting"]');
      await page.click("#live-open");
    }
    const rootStage=page.locator(".nl-stage");
    const cmd=key=>page.locator('.nl-room [data-cmd="'+key+'"]').first();
    const view=async()=>page.evaluate(()=>({...((typeof room==="undefined"?liveRoom:room).player.state)}));
    await rootStage.waitFor();
    assert.ok(!(await page.locator(".nl-message").isVisible()),"WebGL2 unavailable");
    assert.equal(new URL(page.url()).hash,"#live/bw-cool/kemu3");
    assert.equal((await view()).paused,true);
    assert.equal((await view()).auto,false);
    assert.equal(await page.locator("[data-move]").count(),33);
    assert.equal(await page.locator("[data-pet]").count(),7);
    for (const [f,total] of [[0,11],[1,10],[2,13],[3,8],[-1,33]]) {
      await page.click('[data-filter="'+f+'"]');
      assert.equal(await page.locator("[data-move]:visible").count(),total);
    }
    await page.click("[data-move=shoulder]");
    assert.equal(new URL(page.url()).hash,"#live/bw-cool/shoulder");
    assert.equal(await page.textContent(".nl-now h2"),"推山舞");
    assert.match(await page.textContent(".nl-cue"),/铁山靠.*运球/);
    const timeline=page.locator(".nl-timeline"),jump=timeline.locator("select");
    assert.equal(await jump.locator("option").count(),4);
    await jump.selectOption({label:"转身顶肩"});
    assert.equal((await view()).bar,2);
    await cmd("next").click();
    assert.equal(new URL(page.url()).hash,"#live/bw-cool/love-options");
    assert.equal(await page.textContent(".nl-now h2"),"Love Options");
    assert.match(await page.textContent(".nl-cue"),/BESTie/);
    assert.equal(await page.locator("[data-move]").count(),33);
    assert.equal(await page.locator('.nl-moves button').filter({hasText:/Love Options/}).count(),1);
    assert.equal(await jump.locator("option").count(),10);
    assert.equal(await jump.inputValue(),"0");
    await jump.selectOption({label:"比高贴耳"});
    assert.equal((await view()).bar,8);
    assert.equal(await timeline.locator("span").textContent(),"33 / 80 拍");
    const slider=timeline.locator("input");
    await slider.fill("3");
    assert.equal(await jump.inputValue(),"0");
    assert.equal((await view()).bar,.75);
    await slider.press("ArrowRight");
    assert.equal((await view()).bar,.8125);
    assert.equal((await view()).paused,true);
    assert.equal((await view()).id,"love-options");
    if(solo) await verifyDanceEffects(page);
    await checkLayout(page);
    await cmd("next").click();
    assert.equal((await view()).id,"seaweed");
    await page.click("[data-move=guoma]");
    await cmd("next").click();
    assert.equal((await view()).id,"kemu3");
    await page.click("[data-move=cement]");
    assert.equal(await timeline.isVisible(),false);
    await checkLayout(page);
    await page.click("[data-move=flower]");
    for(let i=0;i<pets.length;i++) {
      await page.locator("[data-pet]").nth(i).click();
      assert.equal((await view()).index,i);
      assert.ok((await rootStage.getAttribute("aria-label")).includes(pets[i].name));
    }
    await cmd("group").click();
    assert.equal(new URL(page.url()).hash,"#live/interactive/flower/group");
    await page.keyboard.press("ArrowRight");
    assert.equal((await view()).id,"qinghai");
    await cmd("prev").click();
    await page.click('[data-speed="1.5"]');
    assert.equal((await view()).rate,1.5);
    for (const [k,v] of [["mix",true],["effects",false],["auto",true]]) {
      await cmd(k).click(); assert.equal((await view())[k],v);
    }
    await page.click("[data-move=shadow]");
    assert.equal((await view()).mix,false);
    await cmd("full").click();
    assert.equal(await page.locator(".nl-max").count(),1);
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".nl-max").count(),0);
    for(const key of ["p","z"]) {
      const saved=await view();
      await page.keyboard.press(key);
      await page.waitForSelector(".nl-pop");
      assert.equal(await rootStage.evaluate(n=>getComputedStyle(n).overflow),"visible");
      assert.equal(await rootStage.evaluate(n=>getComputedStyle(n).pointerEvents),"none");
      await page.waitForSelector(".nl-pop",{state:"detached"});
      assert.deepEqual(await view(),saved);
    }
    await cmd("group").click();
    await cmd("play").click();
    await page.waitForFunction(()=>(typeof room==="undefined"?liveRoom:room).player.state.bar>.01);
    await cmd("play").click();
    assert.equal((await view()).paused,true);
    if(solo) {
      assert.equal(await page.locator("[data-original]").count(),0);
      await verifyPixels(page);
    } else {
      await page.click("[data-filter='4']");
      assert.equal(await page.locator("[data-original]:visible").count(),10);
      await page.click("[data-original=ink-review]");
      await cmd("group").click();
      const size=await page.evaluate(async()=>{
        const pl=liveRoom.player;
        await Promise.all(Niulai.PETS.map((_,i)=>pl.originals.image(i).decode()));
        const sheets=pl.originals.images;
        const draws=Niulai.ORIGINALS.map(({id}) =>
          pl.originals.draw(pl.back,pl.front,pl.theatre,{...pl.state,id,pounce:0,lift:0,bar:.29}));
        return {sheets:sheets.map(img=>[img.naturalWidth,img.naturalHeight]),draws};
      });
      assert.deepEqual(size.sheets,Array(7).fill([1536,2288]));
      assert.deepEqual(size.draws,Array(10).fill(7));
      await cmd("prev").click(); assert.equal((await view()).id,"ink-look");
      await cmd("next").click(); assert.equal((await view()).id,"ink-review");
      const [download]=await Promise.all([page.waitForEvent("download"),page.click(".nl-download")]);
      assert.equal(download.suggestedFilename(),"niulai-encore-all.zip");
      const expected=fs.readFileSync(path.join(root,"downloads/encore/niulai-encore-all.zip"));
      assert.ok(expected.equals(fs.readFileSync(await download.path())));
      await download.delete();
      await cmd("back").click();
      assert.equal(await page.getAttribute("#dance-mode","aria-pressed"),"true");
      assert.equal(await page.getAttribute('[data-step="waiting"]',"aria-pressed"),"true");
      assert.equal(await page.textContent("#pet-name"),pets[6].name);
      await page.emulateMedia({reducedMotion:"no-preference"});
      await page.waitForTimeout(180);
      assert.ok(new URL(page.url()).hash.startsWith("#"+pets[6].danceId+"/waiting"));
      assert.equal(await page.evaluate(()=>liveRoom.player.request),null);
      await page.evaluate(()=>{location.hash="#live/bw-blank/ink-review/group";});
      await page.waitForSelector('[data-original="ink-review"][aria-pressed="true"]');
      assert.equal((await view()).index,1);
      await page.keyboard.press("Escape");
      assert.ok(await rootStage.isHidden());
    }
    assert.deepEqual(errors,[]);
    console.log(path.basename(file),"OK: offline, sizes, shortcuts, effects, pounce and controls");
  } finally {
    if(errors.length) console.error(errors);
    await page.close();
  }
}

async function verifyTouch(browser,file) {
  const page=await browser.newPage({isMobile:true,hasTouch:true,reducedMotion:"reduce",
    viewport:{width:375,height:750}});
  const errors=[];
  page.setDefaultTimeout(30000);
  page.on("pageerror",e=>errors.push(e.message));
  try {
    await page.goto(file+"#live/highland/kemu3");
    await page.tap("[data-move=guoma]");
    assert.equal(await page.textContent(".nl-now h2"),"果妈摇");
    const rect=await page.locator(".nl-stage").boundingBox();
    assert.ok(rect.y>=0 && rect.y+rect.height<=750,"下方点舞后舞台应回到视野");
    await page.tap(".nl-hit");
    await page.waitForSelector(".nl-pop");
    await page.tap("[data-cmd=full]");
    await page.waitForSelector(".nl-max");
    await page.tap("[data-cmd=backdrop-play]");
    await page.waitForFunction(()=>liveRoom.player.state.bar>0);
    await page.tap("[data-cmd=backdrop-play]");
    await page.tap("[data-cmd=full]");
    await page.tap("[data-filter='4']");
    await page.tap("[data-original=ink-review]");
    await page.tap("[data-cmd=group]");
    assert.equal(new URL(page.url()).hash,"#live/highland/ink-review/group");
    await page.tap("[data-cmd=back]");
    assert.equal(await page.textContent("#pet-name"),"高地卷");
    assert.deepEqual(errors,[]);
    console.log("touch OK: direct link, scroll, jump, fullscreen, playback, original group, exit");
  } finally {await page.close();}
}

(async()=>{
  const browser=await chromium.launch(browserOpts);
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"niulai-live-"));
  const file=name=>pathToFileURL(name).href;
  try {
    await verifyTouch(browser,file(path.join(root,"index.html")));
    await verifyPlayer(browser,file(path.join(root,"index.html")));
    for (const name of ["niulai-stage.html","niulai-gallery.html"]) {
      const target=path.join(tmp,name);
      fs.copyFileSync(path.join(root,"dist",name),target);
      await verifyPlayer(browser,file(target),{portable:true,solo:name==="niulai-stage.html"});
    }
  } finally {
    await browser.close();
    fs.rmSync(tmp,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
