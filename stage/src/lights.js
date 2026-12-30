import { TAU, clip, fract, smooth } from "./program.js";
import {glintDuration} from "./blink.js";

const {cos,sin,min,max} = Math;
const palette = ["#ffc768","#80edff","#fd8999","#fff4ca","#caacff"];
function ellipse(g, x, y, a, b) {
  g.beginPath(); g.ellipse(x,y,a,b,0,0,TAU);
}
function sparkle(g, x, y, scale, turn, color) {
  g.save();
  g.translate(x,y);
  g.rotate(turn);
  g.scale(scale,scale);
  g.fillStyle=color;
  g.beginPath();
  g.moveTo(0,-1.22);
  g.quadraticCurveTo(.12,-.12,.88,0);
  g.quadraticCurveTo(.12,.12,0,1.22);
  g.quadraticCurveTo(-.12,.12,-.88,0);
  g.quadraticCurveTo(-.12,-.12,0,-1.22);
  g.fill();
  g.restore();
}
function heart(g,x,y,s,angle,shade) {
  g.save(); g.translate(x,y); g.rotate(angle); g.scale(s,s);
  g.beginPath(); g.moveTo(0,1); g.bezierCurveTo(-2,-.51,-.65,-1.44,0,-.54);
  g.bezierCurveTo(.65,-1.44,2,-.51,0,1); g.fillStyle=shade||"#ff7083"; g.fill();
  if(shade) {
    g.strokeStyle="#ffe2e8";g.lineWidth=.085;g.stroke();
    g.beginPath();g.ellipse(-.57,-.52,.18,.09,-.60,0,TAU);
    g.fillStyle="#fff7e8";g.fill();
  }
  g.restore();
}
function pool(g,x,y,w,h,start,end) {
  g.save(); g.translate(x,y); g.scale(w,h);
  const glow=g.createRadialGradient(0,0,.06,0,0,1);
  glow.addColorStop(0,start);
  glow.addColorStop(1,end);
  g.fillStyle=glow;
  g.fillRect(-1,-1,2,2);
  g.restore();
}

// Catch the light on the newly opened eye, then let a smaller star follow.
// All distances scale with this calf, including a close-up.
export function eyeGlint(g,{x,y},{side,age},unit) {
  const t=age/glintDuration;
  if(t<0 || t>=1) return;
  const lift=smooth(t),flash=smooth((1-t)/.64);
  const px=x+side*(.046+.405*lift)*unit,py=y-(.023+.43*smooth(t/.82))*unit;
  const r=unit*(.111+.026*smooth(t/.13))*(1-.63*lift);
  const tilt=side*(.07+.48*lift);
  g.save();
  g.globalAlpha=flash;
  pool(g,px,py,r*1.54,r*1.47,"#ffe987ba","#ffac3300");
  // A very short ray along the eye line reads even in the 192 px sprite.
  g.save();
  g.translate(px,py);g.rotate(-side*.13);
  g.scale(1.25+1.38*(1-lift),.155);
  sparkle(g,0,0,r,0,"#fff5bb");
  g.restore();
  sparkle(g,px,py,r*1.09,tilt,"#ffbd3d");
  sparkle(g,px,py,r*.84,tilt,"#fff5a3");
  sparkle(g,px,py,r*.59,tilt,"#ffffff");
  const tail=smooth((t-.17)/.23)*smooth((1-t)/.46);
  if(tail>0) {
    const sx=px+side*unit*(.13+.055*lift),sy=py-unit*(.11+.032*lift);
    g.globalAlpha=tail;
    sparkle(g,sx,sy,unit*.072,tilt-.24*side,"#ffdb68");
    sparkle(g,sx,sy,unit*.043,tilt-.24*side,"#fffdf2");
  }
  g.restore();
}

// A small sparkle follows the wrist. Keep the little sweep readable
// without covering the paw or putting a target on the arm.
export function tapGlint(g,{x,y},r,trace) {
  const touch=trace.weight*(1-trace.air);
  if(touch<.01) return;
  g.save();
  g.globalAlpha=touch*.84;
  sparkle(g,x+trace.side*1.14*r,y-.71*r,r*(.23+.14*touch),.2,"#fff6ca");
  g.restore();
}

// Beat and screen direction. The second eight-count mirrors the first.
// Later sprays follow the raised hand, the turns and the final open arms.
const taps=[.78,2,3,4,6.15];
export const sprays=[
  ...taps.map(t=>[t,-1]),...taps.map(t=>[t+8,1]),
  [17,0],[20,1],[22,-1],[25,-1],[28,1],[30,-1],
  [32,-1],[34,-1],[37,-1],[39,1],[41,1],[43,-1],[45,1],
  [48,0],[49,-1],[51,1],[54,0],[57,1],[59,1],[61,-1],[63,-1],
  [64,-1],[66,1],[70,0],[72,1],[74,-1],[76.5,0],[78,-1],
].map(([beat,side])=>({beat,side,duration:beat<16?1.68:1.87}));

export function closingHearts(bar) {
  const beat=4*bar%80;
  return beat>=74 && beat<78;
}

// A soft shower behind the ears, with a few more hearts at the handoff
// and the closing pose. Each heart has its own drift and fall time.
const drops=Array.from({length:10},(_,part)=>{
  const times=part<2 ? [0,1.25,2.75,4.25,5.75,6.55,7.4] :
    part===9 ? [0,1.25,2.5,3.25,4,4.8,5.65,6.55] : [0,2,4,6];
  return times.map((offset,i)=>({
    start:8*part+offset,side:(i+part)%2?-1:1,seed:2.65*i+.8*part,
  }));
}).flat();

function heartShower(g,beat,cx,cy,unit,compact) {
  for(const {start,side,seed} of drops) {
    const t=(beat-start)/(3.54+.42*cos(seed));
    if(t<=0 || t>=1) continue;
    const wind=sin(t*6+seed);
    const lane=1.29+.135*wind+.07*cos(seed)+(compact?0:.16+.16*sin(seed));
    const height=-1.40+.10*sin(seed)+1.36*t+1.12*t*t;
    const size=unit*(.082+.016*cos(seed))*min(1,.6+4*t);
    g.globalAlpha=smooth(t/.12)*smooth((1-t)/.28)*smooth((80-beat)/.7);
    heart(g,cx+side*lane*unit,cy+height*unit,size,.28*wind,
      cos(seed)>0?"#ff6388":"#ff99b4");
  }
}

function flower(g,x,y,r,turn,shade,whole) {
  g.save();g.translate(x,y);g.rotate(turn);g.scale(r,r);
  g.fillStyle=shade;
  g.beginPath();
  for(let j=0;j<(whole?5:1);j++) {
    g.moveTo(0,whole?.04:.85);
    g.bezierCurveTo(-.8,-.55,-.39,-1.23,0,-.86);
    g.bezierCurveTo(.39,-1.23,.8,-.55,0,whole?.04:.85);
    g.rotate(TAU/5);
  }
  g.fill();
  if(whole) {
    ellipse(g,0,0,.245,.245);
    g.fillStyle="#ffae42";g.fill();
  }
  g.restore();
}

// Evaluate the arc from the beat alone so seeking, pausing and native
// playback agree. Keep a shorter throw inside the 192 px desktop cell.
export function loveAccents(g,beat,cx,cy,unit,compact=false) {
  const b=80*fract(beat/80);
  g.save();
  heartShower(g,b,cx,cy,unit,compact);
  for(const {beat:cue,side,duration} of sprays) {
    const age=b-cue+.11;
    if(age<0 || age>2) continue;
    const seed=cue<16?cue%8:cue;
    for(let i=0;i<(compact?4:6);i++) {
      const t=(age-.034*(i%3))/duration;
      if(t<=0 || t>=1) continue;
      const opposite=i%3===2;
      const d=(side||-1)*(opposite? -1:1);
      const whole=i===0 || (!side && opposite && i===2);
      const a=seed*2.3+i*2.4;
      const ease=t*(2-t);
      const radius=1.12+.08*cos(a)+ease*(compact?.31:.61)+.055*sin(7*t+a);
      const y=.06+.32*sin(a)-(.94+.63*cos(a))*t+1.14*t*t;
      const size=(whole?.103:.063)*(.76+.24*sin(a+1))*(.52+.48*smooth(t/.18));
      g.globalAlpha=smooth(t/.09)*smooth((1-t)/.37);
      const shade=whole?"#ffb8ce":["#ff859f","#ffe2a4","#ffe2ef"][i%3];
      flower(g,cx+d*radius*unit,cy+y*unit,size*unit,d*(a+3*t),shade,whole);
    }
  }
  g.restore();
}

// All coordinates are projections of this frame's joints. A manual seek or a
// paused pounce doesn't inherit any points from the previous move or dancer.
export function lightStage(back,front,scene,actors,state) {
  const {time,bar,pounce,lift,effects,desktop,effect} = state;
  const {width,height,apron} = scene;
  const widthPx=width*apron, heightPx=height*apron;
  const x=widthPx/2,y=heightPx/2;
  const u=min(height,width*.73);
  const lead=actors.find(p=>p.lead);
  const accent = max(lift,smooth((pounce-.15)/.22)*smooth((.85-pounce)/.25));
  const beat = fract(bar*4);
  const kick = 1-smooth(beat/.62);
  for(const g of [back,front]) {
    g.clearRect(0,0,widthPx,heightPx);
    g.lineCap="round";
  }
  if (!desktop) {
    if (effects) {
      for (let d of [-1,1]) {
        const origin=x+width*.33*d, aim=x+d*width*.08*sin(time*1.7);
        const ramp=back.createLinearGradient(0,y-height/2,0,y+height*.41);
        ramp.addColorStop(0,d>0?"#ffb49242":"#adc7ff42");
        ramp.addColorStop(1,"#fcfaff04");
        back.fillStyle=ramp;
        back.beginPath();
        back.moveTo(origin-8,y-height/2); back.lineTo(origin+8,y-height/2);
        back.lineTo(aim+u*.24,y+height*.41); back.lineTo(aim-u*.24,y+height*.41);
        back.fill();
      }
    }
    // A softly illuminated circular floor fixes stance and gives the viewer a
    // reference plane to see how far the front hooves have crossed the frame.
    const fy=y+.355*height, r=min(width*.421,height*.75);
    if (state.group) {
      const rowY=actors[0].floor.y;
      const rowW=min(width*.442,height*.76);
      pool(back,x,rowY+.02*height,rowW*1.2,height*.088,"#1a0c39cb","#1a0c3900");
      ellipse(back,x,rowY+.011*height,rowW,height*.057);
      back.fillStyle="#4c3761"; back.fill();
      ellipse(back,x,rowY,rowW,height*.056);
      back.fillStyle="#947cae"; back.fill();
      back.strokeStyle="#ffc484"; back.lineWidth=1.5; back.stroke();
    }
    pool(back,x,fy,r*1.17,.146*height,"#100729d0","#28133a00");
    ellipse(back,x,fy+.016*height,r,height*.082);
    back.fillStyle="#482c61"; back.fill();
    ellipse(back,x,fy,r,.081*height);
    const varnish=back.createLinearGradient(x-r,fy,x+r,fy);
    varnish.addColorStop(0,"#8876a3");
    varnish.addColorStop(.5,"#b896ba");
    varnish.addColorStop(1,"#725b96");
    back.fillStyle=varnish; back.fill();
    back.strokeStyle="#ffc484"; back.lineWidth=1.9; back.stroke();
    ellipse(back,x,fy,r*.934,height*.067);
    back.lineWidth=1.2; back.strokeStyle="#fff1c579"; back.stroke();
    for(let i=1;i<24;i++) {
      const a=i*Math.PI/24;
      ellipse(back,x+r*cos(a),fy+height*(.081*sin(a)+.009),1.7,1.65);
      back.fillStyle=(i%4===Math.floor(bar*4)%4 && effects)?"#fffdce":"#edb47e";
      back.fill();
    }
  }
  for(const actor of actors) {
    const {floor,scale,movement}=actor;
    const size=height*min(scale,.95)/4.11;
    const ty=actor.lead && pounce ? y+height*.36 : floor.y;
    back.globalAlpha=1-.67*clip(movement.y*2);
    pool(back,floor.x,ty,size*.93,size*.152,"#23102f98","#14062800");
    back.globalAlpha=1;
    if(movement.ball) {
      const ball=movement.ball, shadow=scene.screen(actor.joints.ballFloor);
      const contact=1-smooth((ball.y-ball.radius)/1.45);
      const r=size*ball.scale*(.56-.22*contact);
      back.globalAlpha=contact*.78;
      pool(back,shadow.x,shadow.y,r,r*.27,"#211038e8","#21103800");
      back.globalAlpha=1;
      if(effects && ball.squash>.001) {
        ellipse(back,shadow.x,shadow.y,r*1.24,r*.28);
        back.lineWidth=1.8;
        back.strokeStyle="#ffe797";
        back.stroke();
      }
    }
    if(!effects) continue;
    const w=height*actor.scale/4.11;
    const {glint}=actor.joints;
    if(glint) eyeGlint(front,scene.screen(glint.corner),glint,w);
    if(!actor.lead) continue;
    const focus=scene.screen(actor.joints.head);
    const hands=actor.joints.hands.map(p=>scene.screen(p));
    const feet=actor.joints.feet.map(p=>scene.screen(p));
    const love=state.id==="love-options";
    if(love) loveAccents(back,bar*4,floor.x,floor.y-1.79*w,w);
    if(movement.trace) {
      tapGlint(back,scene.screen(actor.joints.contact),.14*w,movement.trace);
      continue;
    }
    // The extra hearts at the wrists mark the closing gesture.
    if(love && !closingHearts(bar)) continue;
    if(effect==="stomp" || effect==="slide" || effect==="jump") {
      const f=feet[Math.floor(bar*4)%2];
      back.globalAlpha=(1-beat)**1.55;
      ellipse(back,f.x,ty,(.15+.70*beat)*w,(.05+.12*beat)*w);
      back.lineWidth=2.5;
      back.strokeStyle="#fff5a6"; back.stroke();
      back.globalAlpha=1;
    }
    hands.forEach((h,i)=>{
      const d=2*i-1;
      const color=palette[i];
      if(effect==="laser" || effect==="zap") {
        const endX=x+d*min(width*.62,height*1.06);
        const endY=h.y+sin(TAU*bar*2+i*Math.PI)*height*.38;
        const beam=back.createLinearGradient(h.x,h.y,endX,endY);
        beam.addColorStop(0,color); beam.addColorStop(1,color+"00");
        back.globalAlpha=effect==="laser"?.69:.82*kick;
        back.strokeStyle=beam; back.lineWidth=2.3;
        back.beginPath();back.moveTo(h.x,h.y);
        if (effect==="zap") {
          for(let j=1;j<7;j++)
            back.lineTo(h.x+(endX-h.x)*j/7,h.y+(endY-h.y)*j/7+sin(j*3.2+1)*w*.12);
        }
        back.lineTo(endX,endY); back.stroke();
        back.globalAlpha=1;
        pool(back,h.x,h.y,w*.39,w*.39,color+"98",color+"00");
      }
      if(effect==="spin" || effect==="heart" || effect==="swing") {
        const swirl=bar*TAU*2;
        for(let j=0;j<3;j++){
          const a=swirl+d*j*.75, b=fract(2*bar+j/3);
          const px=h.x+d*(.23+b*.31+cos(a)*.14)*w;
          const py=h.y+(.27*sin(a)-.53*b)*w;
          const layer=love?back:front;
          layer.globalAlpha=.82*(1-b);
          if(effect==="heart") heart(layer,px,py,6+4*b,d*b*.4);
          else sparkle(front,px,py,max(2,w*(.065-.018*j)),a,color);
        }
        front.globalAlpha=back.globalAlpha=1;
      }
    });
    if (effect==="punch" && !movement.ball && kick>.04) {
      back.globalAlpha=.75*kick;
      for(let j=0;j<5;j++) {
        const a=TAU*(.16*j+.12+bar*.5);
        const r=w*(1.18+beat*.31);
        back.strokeStyle=palette[j];
        back.lineWidth=2.1;
        back.beginPath();
        back.moveTo(focus.x+cos(a)*r,focus.y+sin(a)*r*.74);
        back.lineTo(focus.x+cos(a)*(r+16),focus.y+sin(a)*(r+16)*.74);
        back.stroke();
      }
      back.globalAlpha=1;
    }
  }
  if(!effects) return;
  if (!desktop) {
    for(let i=0;i<14;i++){
      const px=x+sin(i*8.11)*width*.437;
      const py=y+(fract(i*.615+time*.027)-.5)*.82*height;
      back.globalAlpha=.45+.30*sin(time*2.72+i*3.4);
      sparkle(back,px,py,u*.011*(1+.39*cos(i*1.25+time*2)),.24*sin(i+time),i%2?"#ffe4a9":"#f3d8ff");
    }
    back.globalAlpha=1;
  }
  if(accent<=.001) return;

  // Sparks trail behind the palms and fan out from the plane of impact.
  burst(back,front,scene.screen(lead.joints.head),u,lead.i,accent,pounce);
}

export function burst(back,front,origin,u,index,accent,pounce) {
  const wave=clip((pounce-.16)/.72);
  const amount=pounce ? wave : accent;
  back.globalAlpha=accent*.78;
  pool(back,origin.x,origin.y,u*.72,u*.61,"#f7b666ba","#bd71fd00");
  back.globalAlpha=1;
  const radius=(.32+.49*amount)*u;
  for(let j=0;j<28;j++) {
    const a=j*2.39996+.26*amount;
    const r=radius*(.76+.23*sin(j*11.22));
    const px=origin.x+cos(a)*r*1.27, py=origin.y+sin(a)*r*.82+u*.17*amount**2;
    const color=palette[j%5];
    const g=j%5===0?front:back;
    g.globalAlpha=accent*(j%5===0?.98:.84);
    if(j%3===0) {
      if (index===2 && j%2===0) heart(g,px,py,u*(.018+.009*sin(j)),a*.24);
      else sparkle(g,px,py,u*(.015+.013*amount),a,color);
    } else {
      g.lineWidth=u*(j%2?.006:.011);
      g.strokeStyle=color; g.beginPath(); g.moveTo(px,py);
      g.lineTo(px+cos(a)*(.028+.051*amount)*u,py+sin(a)*(.028+.051*amount)*u);g.stroke();
    }
    g.globalAlpha=1;
  }
}
