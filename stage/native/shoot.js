// Offline only. The installed pet is a WebP; playback has no WebGL dependency.
import {pose} from "../src/choreography.js";
import {loveAccents,closingHearts,tapGlint,eyeGlint} from "../src/lights.js";
import {PETS,MOVE,lerp,TAU,smooth} from "../src/program.js";
import {cuts} from "../src/registrations.js";
import {Actor} from "./actor.js";
import {width as W,height as H,phases,slots,drag} from "./score.mjs";
const {min,max,sin,cos,abs}=Math;
function surface(w=W,h=H) {
  const cv=document.createElement("canvas");
  cv.width=w; cv.height=h;
  const g=cv.getContext("2d",{willReadFrequently:true});
  g.imageSmoothingQuality="high";
  return g;
}
function transfer(from,to,t) {
  for(const key in from) {
    if(key==="beat") continue; // Never rewind the blink clock during a crossfade.
    const x=from[key],y=to[key];
    if(typeof x==="number" && typeof y==="number"){
      from[key]=(key==="roll"||key==="phase"||key==="yaw")?
        x+t*Math.atan2(sin(y-x),cos(y-x)):lerp(x,y,t);
    } else if(x && typeof x==="object") transfer(x,y,t);
    else if(t>.5 && typeof y!=="undefined") from[key]=y;
  }
}
function scan(g, threshold=32) {
  const {width:w,height:h}=g.canvas;
  const buf=g.getImageData(0,0,w,h).data;
  let x0=w,y0=h,x1=0,y1=0,n=0;
  for(let y=0,i=3;y<h;y++) for(let x=0;x<w;x++,i+=4) {
    if (buf[i]<threshold) continue;
    n++; x0=min(x0,x); y0=min(y0,y); x1=max(x+1,x1); y1=y+1;
  }
  if(!n) throw Error("Empty render");
  return {x0,y0,x1,y1,w:x1-x0,h:y1-y0,n};
}
function spark(g,x,y,size,angle,color) {
  g.save();g.translate(x,y);g.rotate(angle);g.scale(size,size);
  g.fillStyle=color;
  g.beginPath();g.moveTo(0,-1.2);
  for(let k=0;k<4;k++){
    g.quadraticCurveTo(.14,-.14,1.2,0);
    g.rotate(TAU/4);
  }
  g.fill();g.restore();
}
function accents(g,{id,bar,effect,lift,at},hands,feet,head) {
  const beat=(4*bar)%1, n=Math.floor(bar*4)%2;
  const pop=1-smooth(beat);
  g.save();g.lineCap="round";
  if(["slide","stomp","jump"].includes(effect)) {
    g.strokeStyle="#fff2a3";g.lineWidth=1.85;g.globalAlpha=pop*.88;
    g.beginPath();g.ellipse(max(30,min(162,feet[n].x)),197,12+beat*15,3+beat*3,0,0,TAU);g.stroke();
  }
  for(let j=0;j<2;j++) {
    const d=j*2-1,pt=hands[j];
    const color=j===0?"#ffd076":"#80edff";
    if(effect==="zap"||effect==="laser") {
      g.globalAlpha=effect==="zap"?pop:.92;
      const endX=d<0?6:186, endY=max(10,min(H-10,pt.y+sin(bar*TAU*2)*d*37));
      const beam=g.createLinearGradient(pt.x,pt.y,endX,endY);
      beam.addColorStop(0,color);beam.addColorStop(1,color+"00");
      g.strokeStyle=beam;g.lineWidth=2;g.beginPath();g.moveTo(pt.x,pt.y);
      if(effect==="zap")for(let k=1;k<5;k++) g.lineTo(lerp(pt.x,endX,k/5),lerp(pt.y,endY,k/5)+(-1)**k*4);
      g.lineTo(endX,endY);g.stroke();
    }
    if(["swing","heart","spin","punch"].includes(effect)){
      for(let m=0;m<2;m++) {
        const phase=(bar*2+m*.5)%1;
        g.globalAlpha=(1-phase)*.94;
        const x=pt.x+d*(16+phase*19), y=pt.y-5-22*phase;
        if(x<9||x>183||y<9||y>199)continue;
        if(effect==="heart") {
          g.save();g.translate(x,y);g.rotate(.3*d);g.beginPath();g.moveTo(0,4);
          g.bezierCurveTo(-10,-3,-4,-7,0,-3);g.bezierCurveTo(4,-7,10,-3,0,4);
          g.fillStyle="#ff7b92";g.fill();g.restore();
        } else spark(g,x,y,4.6-phase,phase*1.5,color);
      }
    }
  }
  if(lift>.05) {
    g.globalAlpha=lift;
    for(let j=0;j<17;j++) {
      const a=TAU*j/17+at*.0002;
      const x=head.x+cos(a)*(73+16*lift),y=head.y+sin(a)*64;
      if(x<8||x>184||y<8||y>200) continue;
      spark(g,x,y,3.6,a,["#ffe89e","#ff8994","#79edff"][j%3]);
    }
  }
  g.restore();
}
// Draw behind the untouched original pose so the wrists always occlude the
// glints. The angle follows the six photographed hand positions.
function originalFX(g,index,row,col) {
  if(row!==7 && row!==8 && row!==4) return;
  g.save();g.lineCap="round";
  if(row===7) {
    const cx=index===1?86:96,cy=[109,106,113,107,114,114,112][index];
    for(let j=0;j<2;j++){
      const a=col*TAU/6+Math.PI*j+.42;
      const color=j?"#ff8eaf":"#5adace";
      g.strokeStyle=color;g.lineWidth=2.1;g.globalAlpha=.84;
      g.beginPath();g.ellipse(cx,cy,55,34,0,a-1.56,a);g.stroke();
      g.strokeStyle="#ffe491";g.lineWidth=1.45;
      g.beginPath();g.ellipse(cx,cy,63,38,0,a-1.04,a-.3);g.stroke();
      spark(g,cx+56*cos(a),cy+35*sin(a),5,a,color);
      spark(g,cx+64*cos(a-.5),cy+40*sin(a-.5),3,-a,"#ffc96d");
    }
  } else if(row===8 && col%3!==0) {
    const x=(col<3 ? 1:-1)*[1,1,-1,-1,1,1,-1][index];
    const y=187;
    g.strokeStyle="#ffc34d";g.lineWidth=2.15;
    g.beginPath();g.ellipse(96+42*x,y,24,6,-.15*x,0,TAU);g.stroke();
    spark(g,96+68*x,y-10,4,.28,"#ffb242");
  } else if(row===4 && (col===2||col===3)) {
    for(let k=0;k<12;k++){
      const a=k*TAU/12+.21*col;
      spark(g,W/2+82*cos(a),H/2+89*sin(a),k%2?3:6,a,["#ffdc79","#8ee7e1","#ff90a9"][k%3]);
    }
  }
  g.restore();
}
export function studio() {
  const actor=new Actor();
  const raw=surface(768,736),out=surface(),matte=surface();
  let art,who;
  function frame(index,state) {
    if(who!==PETS[index].id) throw Error("Crossed textures");
    out.clearRect(0,0,W,H);matte.clearRect(0,0,W,H);
    if(state.original){
      const [row,col]=state.original;
      originalFX(out,index,row,col);
      out.drawImage(art,col*W,row*H,W,H,0,0,W,H);
      if(row===0 && col===5) {
        const [x,y]=cuts[who].eyes[1];
        eyeGlint(out,{x,y},{side:1,age:.07},60);
      }
      return {cell:out.canvas,bounds:scan(out,64)};
    }
    const {id,bar,transition,next,lift}=state;
    let ball;
    function paint(delay,offset,scale) {
      const p=pose(id,bar+delay,who);
      if(transition>0)transfer(p,pose(next,0,who),transition);
      const f=actor.animate(p,state);
      raw.clearRect(0,0,768,736);raw.drawImage(f.canvas,0,0);
      const bounds=scan(raw,60);
      if(bounds.x0<=1||bounds.y0<=1||bounds.x1>=767||bounds.y1>=735) throw Error("overscan "+id);
      const real=min((W-10)/bounds.w,(H-11)/bounds.h,scale*(.455+.144*lift));
      let x=W*.5+offset-real*lerp(384,(bounds.x0+bounds.x1)*.5,lift);
      let y=198-real*564;
      x=max(4-bounds.x0*real,min(x,W-4-bounds.x1*real));
      y=max(5-bounds.y0*real,min(y,H-5-bounds.y1*real));
      const map=pt=>({x:x+pt.x*real,y:y+pt.y*real});
      const love=id==="love-options";
      if(love) loveAccents(out,bar*4,W/2,H*.5,54,true);
      if(f.ball) ball=map(f.ball);
      else if(delay===0&&!f.contact&&(!love||closingHearts(bar)))
        accents(out,state,f.hands.map(map),f.feet.map(map),map(f.center));
      if(f.contact) tapGlint(out,map(f.contact),7,p.trace);
      out.save();
      out.globalAlpha=delay===0?1:.76;
      out.drawImage(raw.canvas,x,y,768*real,736*real);out.restore();
      if(f.glint && delay===0) {
        const eye=map(f.glint.corner);
        const margin=f.glint.side>0?W-eye.x:eye.x;
        const unit=min(real*120,(eye.y-4)/.72,(margin-4)/.8);
        if(unit>0) eyeGlint(out,eye,f.glint,unit);
      }
      matte.drawImage(raw.canvas,x,y,768*real,736*real);
    }
    if(id==="shadow"){
      paint(-.086,-60,.48); paint(.086,60,.48);
    }
    paint(0,0,id==="shadow"?.71:1);
    const bounds=scan(matte,64);
    if(ball) bounds.ball=ball;
    if(bounds.x0<2||bounds.y0<2||bounds.x1>190||bounds.y1>206) throw Error("guard "+id);
    return {cell:out.canvas,bounds};
  }
  function atlas(index,source) {
    art=source; who=PETS[index].id;
    actor.bind(who,source);
    const grid=surface(8*W,17*H);
    for(let row=0;row<17;row++){
      for(let col=0;col<slots[row];col++){
        if(drag.has(row)){
          const [id,bars]=drag.get(row);
          const bar=bars[col],move=MOVE.get(id);
          const pose=frame(index,{id,bar,at:bar*240000/move.bpm,lift:0,effect:move.effect});
          grid.drawImage(pose.cell,col*W,row*H);
          continue;
        }
        const r=row;
        const c=r===9||r===10?col:row===0?0:phases[r][col];
        if(row===7||row===8||row===4) {
          grid.save();grid.translate(col*W,row*H);
          originalFX(grid,index,row,c);
          grid.restore();
        }
        grid.drawImage(source,c*W,r*H,W,H,col*W,row*H,W,H);
      }
    }
    return grid.canvas;
  }
  return {frame,atlas};
}
