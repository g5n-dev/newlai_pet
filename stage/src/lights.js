import { TAU, clip, fract, smooth } from "./program.js";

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
function heart(g,x,y,s,angle) {
  g.save(); g.translate(x,y); g.rotate(angle); g.scale(s,s);
  g.beginPath(); g.moveTo(0,1); g.bezierCurveTo(-2,-.51,-.65,-1.44,0,-.54);
  g.bezierCurveTo(.65,-1.44,2,-.51,0,1); g.fillStyle="#ff7083"; g.fill();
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
    if(!effects || !actor.lead) continue;
    const focus=scene.screen(actor.joints.head);
    const hands=actor.joints.hands.map(p=>scene.screen(p));
    const feet=actor.joints.feet.map(p=>scene.screen(p));
    const w=height*actor.scale/4.11;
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
          front.globalAlpha=.82*(1-b);
          if(effect==="heart") heart(front,px,py,6+4*b,d*b*.4);
          else sparkle(front,px,py,max(2,w*(.065-.018*j)),a,color);
        }
        front.globalAlpha=1;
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
