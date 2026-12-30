import {fract, smooth, TAU, PETS} from "./program.js";
import {burst,eyeGlint} from "./lights.js";
import {cuts} from "./registrations.js";

// The local edition is played from the same WebP cells as the installed pets.
// Row 9 continues into row 10. The empty end of row 8 is never displayed.
const sequence = (count, duration, tail=duration) =>
  Array.from({length:count},(_,i)=>i===count-1 ? tail : duration);
export const ORIGINALS = [
  ["review","科目三",8,sequence(6,150,280),"交叉手，左右扫，翻脚换重心。"],
  ["running","摇花手",7,sequence(6,120,220),"两只小手在胸前翻花。"],
  ["jumping","歪头扑屏",4,sequence(5,140,280),"蹲下，扑近，歪歪脑袋再回去。"],
  ["waiting","招牌动作",6,sequence(6,150,260),"问号脸转圈，爱心鼻送心，其他小牛扭胯。"],
  ["waving","潜水摇",3,sequence(4,140,280),"捏住鼻子，左右摆手。"],
  ["failed","跺脚舞",5,sequence(8,140,240),"跺跺小蹄子，气鼓鼓地抱臂。"],
  ["running-left","左滑步",2,sequence(8,120,220),"抬起膝盖，往左滑一下。"],
  ["running-right","右滑步",1,sequence(8,120,220),"换只脚，向右滑。"],
  ["idle","抖耳朵",0,[280,110,110,140,140,320],"耳朵轮流动，悄悄眨个眼。"],
  ["look","十六向注视",9,sequence(16,170),"眼睛从正上方顺时针看一圈。"],
].map(([id,name,row,durations,cue])=>({
  id:"ink-"+id,name,row,durations,cue,length:durations.reduce((total,v)=>total+v,0),
}));
// The fourth entry corresponds to Codex's waiting state on each pet.
export const ORIGINAL = new Map(ORIGINALS.map(track=>[track.id,track]));
const eyesOpen=ORIGINAL.get("ink-idle").durations.slice(0,5).reduce((a,b)=>a+b);

export function frameCell(track,bar) {
  let ms=fract(bar)*track.length;
  let i=0;
  for (;i<track.durations.length-1 && ms>=track.durations[i];i++) ms-=track.durations[i];
  return [i%8, track.row+Math.floor(i/8)];
}

export class OriginalCast {
  constructor(sources,refresh,onError) {
    this.images=[];
    this.sources=sources;
    this.refresh=refresh;
    this.onError=onError;
  }
  image(i) {
    if (!this.images[i]) {
      const bitmap=this.images[i]=new Image();
      bitmap.onload=()=>{
        if(bitmap.naturalWidth!==1536 || bitmap.naturalHeight!==2288) this.onError();
        else this.refresh();
      };
      bitmap.onerror=this.onError;
      bitmap.src=this.sources[i];
    }
    return this.images[i];
  }
  draw(back,front,scene,state) {
    const {width,height,apron}=scene;
    const {index,id,bar,group,desktop,pounce,lift,effects}=state;
    const x=width*apron/2,y=height*apron/2;
    const track=ORIGINAL.get(id);
    const jumping=ORIGINAL.get("ink-jumping");
    const jumpTime=pounce || (track===jumping ? fract(bar) : 0);
    const close=smooth((jumpTime-.115)/.235)*smooth((.82-jumpTime)/.21);
    const accent=Math.max(lift,close);
    const h=Math.min(height,width*1.16);
    let drawn=0;
    for(const ctx of [back,front]) ctx.clearRect(0,0,x*2,y*2);
    if (!desktop) {
      back.fillStyle="#4324505e";
      back.beginPath(); back.ellipse(x,y+.36*h,.43*width,.068*h,0,0,TAU); back.fill();
      back.strokeStyle="#ffdd98bc"; back.lineWidth=1.8; back.stroke();
    }
    const spacing=Math.min(.221*width,.391*h);
    const draw=(i,cx,cy,base,lead=false)=>{
      const bitmap=this.image(i);
      if(bitmap.naturalWidth!==1536 || bitmap.naturalHeight!==2288) return;
      const [col,row]=lead && pounce ? frameCell(jumping,pounce) : frameCell(track,bar);
      // The artwork includes two different hand-drawn close-ups. Bring those
      // cells forward intact. The rest of the cast keeps the original beat.
      const amount=lead ? accent : 0;
      const size=base+(h*1.68-base)*amount;
      back.fillStyle="#220d34"+(amount>.5?"21":"61");
      back.beginPath(); back.ellipse(cx,cy+.432*base,.252*base,.034*base,0,0,TAU); back.fill();
      const top=cy*(1-amount)+y*amount-size*(.50+.021*amount);
      const w=size*192/208;
      front.drawImage(bitmap,col*192,row*208,192,208,cx-w*.5,top,w,size);
      if(effects && row===0 && col===5) {
        const [u,v]=cuts[PETS[i].id].eyes[1];
        const age=(fract(bar)*track.length-eyesOpen)/1000;
        eyeGlint(front,{x:cx+(u-96)*size/208,y:top+v*size/208},{side:1,age},60*size/208);
      }
      drawn++;
    };
    if(group) {
      const rear=this.sources.map((_,i)=>i).filter(i=>i!==index);
      for (let j=0;j<4;j++) draw(rear[j],x+(j-1.5)*spacing,y-.146*h,spacing*1.14);
      for (let j=4;j<6;j++) draw(rear[j],x+(j===4?-1:1)*spacing,y+.181*h,spacing*1.27);
    }
    draw(index,x,y+h*(group?.176:.005),group ? spacing*1.42 : h*.887,true);
    if (effects && accent>.001) {
      const origin={x,y:y-.14*h};
      burst(back,front,origin,h,index,accent,jumpTime);
    }
    return drawn;
  }
  dispose() {
    for(const img of this.images) if(img) img.onload=img.onerror=null;
  }
}
