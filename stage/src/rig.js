import {
  BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Euler,
  LinearFilter, Mesh, Quaternion, ShaderMaterial, Vector2, Vector3,
} from "three";
import {cuts,closedEdge} from "./registrations.js";
import {eyeFrame} from "./blink.js";
import {lerp, smooth, TAU} from "./program.js";

const {cos,sin,min,max,sqrt,hypot,PI,abs}=Math;
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const rot=(x,y,z)=>new Quaternion().setFromEuler(new Euler(x,y,z,"YXZ"));
const blend=(a,b,v)=>a.clone().lerp(b,v);
const map=(center,q)=> (x,y,z)=>vec(x,y,z).applyQuaternion(q).add(center);
const clamp=(x,a,b)=>min(b,max(a,x));
function line(knots,x,i=1) {
  for(let j=1;j<knots.length;j++) {
    const a=knots[j-1],b=knots[j];
    if(x<=b[0]) return lerp(a[i],b[i],clamp((x-a[0])/(b[0]-a[0]),0,1));
  }
  return knots.at(-1)[i];
}
export function hinge(a,b,pole,length) {
  const axis=b.clone().sub(a);
  const span=axis.length();
  axis.normalize();
  const side=pole.clone().addScaledVector(axis,-axis.dot(pole)).normalize();
  const offset=sqrt(max(0,length*length-span*span*.25));
  return blend(a,b,.5).addScaledVector(side,offset);
}

// One draw call for a posed frame. The mesh uses a projective texture of the
// actor's actual RGBA cells. No substitute face, generated fur, or generic hoof.
// Atlas cell IDs are row * 8 + column. The portable stage packs the same
// cells in one row, while the offline renderer binds the original full sheet.
export const CELLS=[0,4,6,24,27,42,57];
export class Rig {
  constructor(compact=false) {
    this.compact=compact;
    this.detail=1;
    this.geometry=new BufferGeometry();
    for(const [key,n] of [["position",3],["source",2],["tone",2]]) {
      const attr=new BufferAttribute(new Float32Array(11000*n),n);
      attr.setUsage(DynamicDrawUsage);
      this.geometry.setAttribute(key,attr);
      this[key]=attr;
    }
    this.indices=new BufferAttribute(new Uint16Array(66000),1).setUsage(DynamicDrawUsage);
    this.geometry.setIndex(this.indices);
    this.material=new ShaderMaterial({
      uniforms:{
        atlas:{value:null},
        dimensions:{value:compact ? new Vector2(CELLS.length*192,208) : new Vector2(1536,2288)},
        tint:{value:new Vector3(1,1,1)}
      },side:DoubleSide,transparent:true,premultipliedAlpha:true,forceSinglePass:true,
      vertexShader:`
        uniform vec2 dimensions;
        attribute vec2 source, tone;
        varying vec2 tex, value;
        void main() {
          tex=source.x<0. ? source/vec2(1536.,2288.) : source/dimensions;
          value=tone;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D atlas;
        uniform vec3 tint;
        varying vec2 tex, value;
        void main(){
          vec4 c=texture2D(atlas,tex);
          if(tex.x<0.) c=mix(vec4(.955,.974,.69,1.),vec4(.1,.57,.15,1.),tex.y);
          // Only the palm projects in front of the cuff. Keep the original
          // black ear, wool and sleeve out of the hand's source rectangle.
          if(value.x<0.){
            vec3 rgb=c.rgb/max(c.a,.001);
            if(rgb.b<.24||rgb.b<.63*rgb.g||rgb.g<.32||rgb.r<rgb.b+.015) discard;
          }
          if(c.a<.11||value.y<.04) discard;
          gl_FragColor=vec4(c.rgb*tint*abs(value.x),c.a)*value.y;
        }`
    });
    this.mesh=new Mesh(this.geometry,this.material);
    this.mesh.frustumCulled=false;
  }
  // The caller owns the texture so echoes can share one GPU upload.
  bind(id,tex) {
    this.reg=cuts[id];
    if(!this.reg) throw Error(id);
    tex.flipY=false;
    tex.premultiplyAlpha=true;
    tex.magFilter=tex.minFilter=LinearFilter;
    tex.generateMipmaps=false;
    if(!tex.version) tex.needsUpdate=true;
    this.material.uniforms.atlas.value=tex;
  }
  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
  begin() { this.n=this.i=0; }
  cell(row,col) {
    if(this.compact) {
      col=CELLS.indexOf(8*row+col);
      if(col<0) throw Error("Missing source cell");
      row=0;
    }
    this.u0=192*col;this.v0=208*row;
  }
  vertex(point,u,v,light=1,opacity=1) {
    this.position.setXYZ(this.n,point.x,point.y,point.z);
    this.source.setXY(this.n,this.u0+u,this.v0+v);
    this.tone.setXY(this.n,light,opacity);
    this.n++;
  }
  surface(cols,rows,sample,preserveRows=false) {
    // Fewer samples in a distant formation, with each elbow and knee ring
    // retained so a bend never folds onto a neighbouring joint.
    if(this.detail<1) {
      cols=2*Math.max(4,Math.round(cols*this.detail/2));
      if(!preserveRows) rows=Math.max(7,Math.round(rows*this.detail));
    }
    const start=this.n;
    for(let y=0;y<=rows;y++) {
      for(let x=0;x<=cols;x++) {
        sample(x/cols,y/rows);
        if(!x||!y)continue;
        const p=start+(y-1)*(cols+1)+x-1;
        const a=this.indices.array;
        a[this.i++]=p; a[this.i++]=p+1; a[this.i++]=p+1+cols;
        a[this.i++]=p+1; a[this.i++]=p+2+cols; a[this.i++]=p+1+cols;
      }
    }
  }
  pose(p,id,seconds) {
    const reg=this.reg,g=this;
    const [cx,hipY]=reg.hip,[faceX,faceY]=reg.face;
    const floor=reg.leg[4];
    const center=vec(p.sway*56,floor-hipY-p.dip*50,0);
    const hip=map(center,rot(0,p.hip,-p.sway*.36+(p.hike||0)));
    const spine=map(center,rot(p.lean*.76,p.yaw*.84,p.roll*.9));
    const body=p.chest?(x,y,z)=>{
      const at=spine(x,y,z);
      const pulse=48*p.chest*smooth(y/33)*smooth((80-y)/25);
      at.z+=pulse;at.y+=.37*pulse;
      return at;
    }:spine;
    const c=body(faceX-cx,hipY-faceY-1,p.neck*38+14);
    if(p.trace) {
      // Counterbalance the waist instead of adding its entire displacement
      // to the head. The nose follows the beat over a small arc.
      const {weight,side,along,air}=p.trace;
      c.x=lerp(c.x,faceX-cx+side*(4.6*(.5-along)-1.6*(1-air))+center.x*.28,weight);
      c.y=lerp(c.y,floor-faceY-2.4-2.1*(1-air),weight);
    }
    c.z=max(c.z,25+p.neck*11);
    g.begin();
    const planted=id==="love-options"||id==="shoulder";
    const feet=planted ? stance(g,reg,p,hip,body) :
      p.feet.map((f,j)=>leg(g,reg,hip,p,f,2*j-1));
    torso(g,reg,body,planted);
    neck(g,reg,body,c);
    const arms=p.arms.map((h,j)=>solveArm(reg,body,p,h,2*j-1,id));
    const trace=p.trace && traceArm(reg,arms,p.trace,body);
    coatShadow(g,arms,reg,c);
    const glint=head(g,reg,p,c,seconds,id);
    // Lay down both sleeves before the feathered edges of either paw.
    // Otherwise the near paw writes depth in a translucent pixel before
    // the far arm has a chance to supply the coat underneath.
    for(const a of arms) if(a.extended) openArm(g,reg,a);
    for(const a of arms) if(!a.extended) arm(g,reg,a);
    for(const a of arms) if(!a.extended) paw(g,reg,a.d,a.h,a.wrist,id);
    const hands=arms.map(a=>a.wrist);
    g.end();
    const ball=p.ball && vec(p.ball.x,p.ball.y,p.ball.z).multiplyScalar(52);
    return {head:c,hips:center,feet,hands,ball,trace,arms,glint};
  }
  end() {
    if(this.n>this.position.count||this.i>this.indices.count) throw Error("geometry budget");
    for(const a of [this.position,this.source,this.tone,this.indices]){
      a.clearUpdateRanges();a.addUpdateRange(0,a===this.indices?this.i:this.n*a.itemSize);
      a.needsUpdate=true;
    }
    this.geometry.setDrawRange(0,this.i);
  }
}

// Project the chin and both sleeves down onto the fur. A soft, local
// shadow is especially important for a white arm on a white chest.
function coatShadow(g,arms,reg,head) {
  const segments=[];
  for(const {start,elbow,wrist} of arms) {
    for(const [a,b,r] of [[start,elbow,9.1],[elbow,wrist,8.4]]) {
      const dz=b.z-a.z,dx=b.x-a.x+.14*dz,dy=b.y-a.y-.29*dz;
      segments.push({a,dx,dy,dz,inv:1/max(1,dx*dx+dy*dy),radius:r*reg.hand});
    }
  }
  for(let i=0;i<g.n;i++) {
    const y=g.position.getY(i),z=g.position.getZ(i);
    if(z<0||y<head.y-105) continue;
    const x=g.position.getX(i);
    let amount=.16*smooth((y-head.y+reg.face[3]+14)/14)*
      smooth((reg.face[2]+5-abs(head.x-x))/18);
    for(const {a,dx,dy,dz,inv,radius} of segments) {
      const u=x-a.x+.14*(z-a.z),v=y-a.y-.29*(z-a.z);
      const t=clamp((u*dx+v*dy)*inv,0,1);
      const depth=a.z+t*dz-z;
      if(depth<-5) continue;
      const dist=hypot(u-dx*t,v-dy*t);
      const penumbra=4+max(0,depth)*.14;
      amount=max(amount,.265*smooth((depth+5)/12)*smooth((radius+penumbra-dist)/penumbra));
    }
    g.tone.setX(i,g.tone.getX(i)*(1-amount));
  }
}

function head(g,reg,p,c,clock,id) {
  let [x,y,w,h,top]=reg.face;
  const {closed:blink,age,side}=eyeFrame(p,id,clock);
  // The ears and eyelids switch to the real closed-eye frame as one piece.
  g.cell(0,blink?4:0);
  const q=rot(.43*p.nod+.22*p.lean, .55*p.look+.10*p.yaw, p.tilt+.33*p.roll);
  const at=map(c,q);
  g.surface(67,42,(s,t)=>{
    const u=24+s*144, v=lerp(top-2,line(blink?closedEdge.get(reg):reg.jaw,u)+.8,t);
    const dx=u-x,dy=y-v;
    const r=(dx/w)**2+(dy/h)**2;
    const depth=18*sqrt(max(.012,1-r*.81))+6*max(0,1-(dx/21)**2-((dy+14)/12)**2);
    const light=.995+.008*dx/w*p.look;
    const opacity=smooth((1-t)/.034);
    const point=at(dx,dy,depth-12);
    // The bottom of the muzzle projects forward, even where the spherical
    // cheek curves back into the neck. Keep its original outline in front
    // of the raised shoulder without raising or enlarging the whole head.
    if(reg===cuts["bw-blank"] && p.trace) {
      const chin=smooth((v-43)/15)*smooth((u-53)/11)*smooth((118-u)/12);
      point.z+=chin*p.trace.weight*max(0,c.z+14-point.z);
    }
    g.vertex(point,u,v,light,opacity);
  });
  if(side) {
    const [u,v]=reg.eyes[(side+1)/2];
    return {age,side,corner:at(u-x,y-v,2)};
  }
}
function neck(g,reg,body,c) {
  // A short, textured neck bridges the two independent pivots at large yaw.
  // It is behind the jaw and inside the shoulders in an upright frame.
  const y=reg.hip[1]-reg.neck[1]-12;
  const start=body(0,y-6,-6);
  const end=c.clone().add(vec(0,-14,-34));
  const x=reg.hip[0];
  g.cell(...(reg.bodyCell||[0,6]));
  limb(g,start,blend(start,end,.54),end,t=>lerp(11,8,t),(v,s)=>[x+8*s,reg.neck[1]+21-12*v]);
}

function torso(g,reg,body,planted) {
  if(planted && reg===cuts["bw-blank"]) return; // One uninterrupted coat in stance().
  const [cx,cy]=reg.hip;
  g.cell(...(reg.bodyCell||[0,6]));
  const shell=reg.belly;
  g.surface(48,planted?20:36,(s,t)=>{
    const y=lerp(shell[0][0],planted?123:shell.at(-1)[0],t);
    const left=line(shell,y,1),right=line(shell,y,2);
    const a=TAU*s-PI;
    const u=lerp(left,right,.5+.5*sin(a));
    const join=planted?smooth((y-97)/23):0;
    const taper=planted?1-.12*smooth((y-115)/7):1;
    const x=lerp(u-cx,reg.stance[3]*sin(a),join)*taper;
    const z=lerp((right-left)*.415,reg.stance[3]*.77,join)*cos(a);
    const shade=(.95+.053*max(0,cos(a)))*(.85+.15*smooth((t-.09)/.25));
    // The raised arm crosses the left side of this particular source
    // cell. Use the clear strip of wool directly below the chin there.
    const clear=reg===cuts["bw-blank"]?smooth((108-y)/14):0;
    const coatU=lerp(u,92+(u-cx)*.39,clear);
    const coatV=lerp(y,105+(y-90)*.22,clear);
    g.vertex(body(x,cy-y,z),coatU,coatV,shade,planted?smooth((123-y)/3):1);
  });
}

// For little in-place steps, rig the continuous coat from the raised-paw
// frame. Both legs share the hip surface. Each knee then follows its own
// ankle and toe pivot, preserving the original fur, stance and hoof outlines.
function stance(g,reg,p,hip,body) {
  const [cx,sole,gap,width]=reg.stance;
  const [,cy]=reg.hip;
  const tall=reg.leg[4]-cy;
  const legs=p.feet.map((f,j)=>{
    const d=2*j-1,x=d*gap;
    const heel=vec(x+(f.x-.28*d)*55,f.lift*58,f.z*49);
    const ankle=map(heel,rot(f.toe*.76,(f.yaw-d*.12)*.64,f.roll*.83));
    const root=hip(x*.79,0,0);
    const knee=hinge(root,heel,vec(d*.09+f.knee,-.07,1),tall*.51);
    const bend=knee.sub(blend(root,heel,.5)).multiplyScalar(.46);
    return {x,heel,ankle,bend};
  });
  g.cell(3,3);
  const full=reg===cuts["bw-blank"];
  const first=full?reg.belly[0][0]:119;
  g.surface(52,full?66:41,(s,t)=>{
    const x=(2*s-1)*48,y=lerp(first,sole+2,t);
    const leg=legs[x<0?0:1],dx=x-leg.x;
    const trunk=1-smooth((y-122)/(cy-122)),step=smooth((y-cy+3)/(sole-cy-9));
    const w=full&&y<120 ? (line(reg.belly,y,2)-line(reg.belly,y,1))*.5 : width;
    const belly=w*.77*sqrt(max(.015,1-(x/(w+4*(1-trunk)))**2));
    const radius=reg.leg[6]+3,shin=radius*sqrt(max(.01,1-(dx/radius)**2));
    const z=lerp(belly,shin,step);
    const joint=blend(hip(x,cy-y,z),body(x,cy-y,z),trunk);
    const at=joint.lerp(leg.ankle(dx,sole-y,z),step);
    at.addScaledVector(leg.bend,4*step*(1-step));
    // Pin the bottom edge of the texels around the toes to the actual
    // contact plane. The two-pixel sampling margin must not sink below it.
    if(step===1) at.y=max(leg.heel.y,at.y);
    const top=full?smooth((111-y)/12):0;
    const shade=(1-.035*(x/width)*p.yaw)*(1-.05*top);
    const alpha=full?lerp(1,smooth((w+1-abs(x))/2.4),smooth((119-y)/5)):1;
    const edge=full&&y<107?line(reg.chestEdge,y):0;
    g.vertex(at,edge+abs(cx+x-edge),full?max(75,y):y,shade,alpha);
  });
  return legs.map(({heel})=>heel.clone().add(vec(0,0,5)));
}

// A continuous circular cross-section swept around a two-bone IK chain.
// The original coat runs from the shoulder to the wrist and from hip to hoof.
function limb(g,a,knee,b,radius,sample) {
  const rings=[];
  const d1=knee.clone().sub(a).normalize(), d2=b.clone().sub(knee).normalize();
  const first=blend(a,knee,.68), last=blend(knee,b,.32);
  rings.push([a.clone().addScaledVector(d1,-radius(0)*.85),d1,.02,0]);
  rings.push([a.clone().addScaledVector(d1,-radius(0)*.6),d1,.72,0]);
  rings.push([a,d1,1,0]);
  rings.push([blend(a,knee,.36),d1,1,.18]);
  for(let j=0;j<=5;j++){
    const t=j/5;
    rings.push([blend(blend(first,knee,t),blend(knee,last,t),t),blend(d1,d2,t).normalize(),1.02,.34+.32*t]);
  }
  rings.push([blend(knee,b,.71),d2,1,.855],[b,d2,1,1],[b.clone().addScaledVector(d2,radius(1)*.44),d2,.8,1],[b.clone().addScaledVector(d2,radius(1)*.71),d2,.04,1]);
  // Parallel transport keeps a forearm from flipping when it aims at the camera.
  let x=vec(0,0,1).cross(d1).normalize();
  if(x.lengthSq()<.1) x=vec(1);
  for(const item of rings) {
    const n=item[1];
    x=x.clone().addScaledVector(n,-x.dot(n)).normalize();
    const z=n.clone().cross(x).normalize();
    item.push(x,z);
  }
  g.surface(20,rings.length-1,(s,t)=>{
    const [center,axis,k,v,right,out]=rings[Math.round(t*(rings.length-1))];
    const angle=s*TAU,dx=sin(angle),dz=cos(angle);
    const normal=right.clone().multiplyScalar(dx).addScaledVector(out,dz);
    const pos=center.clone().addScaledVector(normal,radius(v)*k);
    const [u,y]=sample(v,dx);
    const shade=.92+.088*normal.z-.084*normal.x+.085*normal.y;
    g.vertex(pos,u,y,shade);
  },true);
}
function leg(g,reg,root,p,f,d) {
  g.cell(0,6);
  const [uA,uB,yA,yB,floor,rA,rB]=reg.leg;
  const [toeX,toeY,tw,th]=reg.foot;
  const len=floor-reg.hip[1], dx=reg.legGap;
  const start=root(d*dx,1,0);
  const fx=f.x*dx/.28;
  const toe=rot(f.toe*.76,f.yaw*.64,f.roll*.83);
  // Support of the rotated hoof ellipsoid along the floor normal. A heel
  // roll changes the ankle height without making the planted toe float.
  const up=vec(0,1,0).applyQuaternion(toe.clone().invert());
  const lift=hypot(up.x*tw,up.y*th,up.z*tw*.9)-th;
  const end=vec(fx, floor-yB+lift+f.lift*58, f.z*49);
  const knee=hinge(start,end,vec(f.knee*1.6+d*.18,-.07,1),(len-floor+yB)*.515);
  limb(g,start,knee,end,t=>lerp(rA,rB,t)*(.99+.035*sin(PI*t)),(v,across)=>{
    const u=lerp(uA,uB,v)+across*lerp(rA,rB,v)*.85;
    return [u,lerp(yA,yB-1,v)];
  });
  const shoe=map(vec(fx,th+lift+f.lift*58,f.z*49+5),toe);
  g.surface(28,14,(s,t)=>{
    const a=TAU*s;
    const lat=(t-.5)*PI;
    const x=sin(a)*cos(lat)*tw, y=sin(lat)*th, z=cos(a)*cos(lat)*(tw*.9);
    g.vertex(shoe(x,y,z),toeX-d*.935*x,toeY-.932*y,1+.08*sin(lat));
  });
  return vec(fx,f.lift*58,f.z*49+5);
}
const palmRotation=(d,h)=>rot(h.pitch*.49,-.12*d,h.roll);
function pawSize(reg,closed,soft) {
  const size=reg.hand*(closed?.95:.92);
  if(!soft) return size;
  if(!closed) return size*.94;
  const [ax,ay,bx,by]=reg.fist;
  return min(size,18.8/hypot(ax-bx,ay-by));
}
function knuckles(reg,d,h) {
  const [ax,ay,bx,by]=reg.fist;
  const length=hypot(ax-bx,ay-by)*pawSize(reg,true,true);
  return vec(0,.91*length,3).applyQuaternion(palmRotation(d,h)).add(vec(0,0,5));
}

// A rounded pointing paw with the index extended and the other digits
// folded. Sample the centre of this calf's raised palm for each surface.
function point(g,reg,d,palm) {
  const [x0,y0,x1,y1]=reg.raised;
  const u=lerp(x0,x1,.36),v=lerp(y0,y1,.36),scale=reg.hand;
  g.cell(3,3);
  const part=(cx,cy,cz,w,h,depth)=>{
    g.surface(14,10,(s,t)=>{
      const a=s*TAU,b=(t-.5)*PI;
      const nx=sin(a)*cos(b),ny=sin(b),nz=cos(a)*cos(b);
      const x=cx+w*nx,y=cy+h*ny,z=cz+depth*nz;
      const shade=.88+.12*nz+.057*ny-.045*nx;
      g.vertex(palm(d*x*scale*.84,y*scale*.79,z),u+nx*3+ny*1.1,v-ny*3,shade);
    });
  };
  part(0,5,2,8.1,8.8,5.5);
  for(let i=0;i<3;i++) part(-.8+3.3*i,9.6-i*.7,4.7,2.65,4.1,3.3);
  part(-5.9,4.2,5,3.2,5,3.3);
  part(-4,14,3,3.29,6.5,3.15);
}

function paw(g,reg,d,hand,wrist,poseID) {
  const closed=hand.grip==="fist"||hand.open<.42;
  const [x0,y0,x1,y1,r,row=closed?0:3,col=closed?0:3]=closed?reg.fist:reg.raised;
  const height=hypot(x1-x0,y1-y0), nx=(x1-x0)/height,ny=(y1-y0)/height;
  const mirror=closed && row===0?-d:d;
  const q=palmRotation(d,hand);
  const palm=map(wrist.clone().add(vec(0,0,5)),q);
  if(poseID==="love-options"&&hand.grip==="point") return point(g,reg,d,palm);
  const size=pawSize(reg,closed,poseID==="love-options");
  g.cell(row,col);
  g.surface(18,18,(s,t)=>{
    const x=(2*s-1)*r*1.09;
    const y=(t*1.20-.09)*height;
    const u=x0+y*nx-x*ny, v=y0+y*ny+x*nx;
    const shape=sqrt(max(.0,1-(x/r)**2-((t-.46)/.68)**2));
    let alpha=closed?smooth((shape-.08)/.39)*smooth(t/.29):smooth(t/.13)*smooth((1-t)/.08);
    if(reg===cuts["bw-blank"]&&!closed) alpha*=smooth((v+.83*u-160)/3);
    g.vertex(palm(x*mirror*size,y*size,2+shape*2.7),u,v,-1,alpha);
  });
  if(poseID!=="leek" || d<0) return;
  // A stem held between the palm and the curled fingers.
  g.cell(0,0);
  for(const n of [-1,0,1]) g.surface(12,18,(s,t)=>{
    const a=s*TAU;
    const r=3.4*(1-.5*t);
    const x=n*12*smooth((t-.37)/.63)+r*sin(a),z=-3.1+r*cos(a);
    g.vertex(palm(x,t*(76-10*abs(n))-10,z),-1536,2288*smooth((t-.14)/.75),.86+.15*cos(a));
  });
}
function solveArm(reg,body,p,h,d,id) {
  const [l,y]=reg.shoulder;
  const start=body(d*l,reg.hip[1]-y+38*d*p.shrug,id==="shoulder"?11:3);
  const wrist=body(h.x*52,reg.hip[1]-y-10+h.y*49,h.z*51+9);
  if(abs(wrist.x-start.x+d*l)<36 && h.z>0) wrist.z=max(wrist.z,34);
  if(wrist.y>=start.y+8 && abs(wrist.x)<34) wrist.z=max(wrist.z,47);
  const grip=p.ball?.grips[(d+1)/2];
  if(grip?.weight) wrist.lerp(vec(grip.x,grip.y,grip.z).multiplyScalar(52),grip.weight);
  if(id==="shoulder") {
    const delta=wrist.clone().sub(start);
    const limit=min(49,45*reg.hand);
    if(delta.length()>limit) wrist.copy(start).add(delta.setLength(limit));
  }
  if(p.ball?.scale) {
    // A hand travelling from a grip to its follow-through can cut the
    // sphere during interpolation even if both endpoints are outside.
    const ball=vec(p.ball.x,p.ball.y,p.ball.z).multiplyScalar(52);
    const clearance=52*(p.ball.radius+.105)*p.ball.scale;
    const away=wrist.clone().sub(ball);
    if(away.length()<clearance) wrist.copy(ball).add(away.setLength(clearance));
  }
  const soft=id==="love-options";
  if(soft) {
    // Respect the coat's actual shoulder-to-cuff length. Even the high
    // gestures keep a bent elbow, with the wrist turned towards the ear.
    const [ax,ay,,,cx,cy]=reg.arm;
    const span=hypot(cx-ax,cy-ay);
    const delta=wrist.clone().sub(start);
    const limit=min(41,span*.94);
    if(delta.length()>limit) wrist.copy(start).add(delta.setLength(limit));
  }
  const pole=body(d*38,-38,13).sub(body(0,0,0));
  const elbow=hinge(start,wrist,pole,soft?21.4:24.6);
  if(h.z>=0) elbow.z=max(elbow.z,abs(elbow.x)<34?21:8);
  return {start,elbow,wrist,h,d};
}

// The straight arm points towards the camera, so the projected sleeve stays
// short. The other paw starts on its own side and comes across on a higher,
// closer path. Keep the two elbows apart even on the mirror and release.
function traceArm(reg,arms,{side,weight,cross,along,air},body) {
  const a=arms[side<0?0:1], b=arms[side<0?1:0];
  const cx=(a.start.x+b.start.x)*.5,cy=(a.start.y+b.start.y)*.5;
  const reach=reg.shoulder[0]*.78;
  // Keep the lead paw level through the entire draw. Only a little of
  // the chest movement reaches this arm. Most of its length is in depth.
  const baseX=.52*cx,rest=reg.leg[4]-reg.shoulder[1];
  const level=rest-4+.28*(cy-rest);
  // The outside of the shoulder travels with the ribcage. The wrist
  // compensates for that rotation to keep the leading hand nearly still.
  const socket=body(side*reach,reg.hip[1]-reg.shoulder[1]-3,16);
  const origin=vec(lerp(baseX+side*reach,socket.x,.4),level,lerp(19,socket.z,.31));
  const end=vec(baseX+side*(reach+28.5),level+.55+.72*(1-air),37);
  a.start.lerp(origin,weight);
  a.wrist.lerp(end,weight);
  a.elbow.lerp(blend(origin,end,.5),weight);
  if(weight>.13 && a.h.grip==="spread") {
    a.extended=weight;
    // Turn the palm out as the elbow opens. Never aim it downwards
    // during the short approach to the horizontal pose.
    const rise=.23*abs(a.wrist.x-a.start.x);
    a.wrist.y=max(a.wrist.y,a.start.y-rise);
    a.elbow.copy(blend(a.start,a.wrist,.5));
  }
  const drawWeight=weight*cross;
  b.start.lerp(vec(cx-side*16,cy+1,16),drawWeight);
  const offset=knuckles(reg,b.d,b.h);
  const travel=lerp(11.5,-20,along);
  const draw=vec(cx*.63+side*travel,level+2.85+air*2.4,lerp(50,39,along));
  b.wrist.lerp(draw,drawWeight);
  const fold=blend(b.start,draw,.52).add(vec(-side*lerp(4,12,along),-6-along*2,6));
  b.elbow.lerp(fold,drawWeight);
  const tip=b.wrist.clone().add(offset);
  return {target:tip,start:a.start,elbow:a.elbow,end:a.wrist};
}

// The open hand and its sleeve come from the same wave, all the way to
// the fingertips. Follow the shoulder on a single axis so the elbow cannot
// buckle when the waist turns away. Keep the paw spread towards the lens.
function openArm(g,reg,{start,wrist,d,extended}) {
  const right=reg===cuts["bw-blank"]&&d<0;
  const [x0,y0,r0,x1,y1,r1,tip]=right?reg.rightArm:reg.stretch;
  const axis=wrist.clone().sub(start),span=hypot(axis.x,axis.y);
  const up=vec(-d*axis.y,d*axis.x,0).normalize();
  const out=vec(d*axis.x,d*axis.y,0).normalize();
  g.cell(right?5:3,right?2:0);
  // Map the rounded shoulder all the way into the coat, including the
  // inside edge of the black patch. The upper contour rises into the neck
  // independently of the straight forearm, just as in the open-paw cell.
  const seam=right?.6:.46;
  g.surface(24,48,(s,t)=>{
      const k=lerp(-seam,(tip-x0)/(x1-x0),t),f=clamp(k,0,1);
      const u=lerp(x0,x1,right?k:max(0,k)),v=lerp(y0,y1,f);
      const beyond=max(0,(k-1)*abs(x1-x0));
      const shoulder=smooth((.66-k)/.82);
      const crown=sqrt(max(0,1-(min(k,0)/seam)**2));
      const radius=(lerp(r0,r1,f)+1.9*shoulder)*crown;
      const edge=smooth((k-.81)/.16);
      const y=(2*s-1)*lerp(radius+1,21,edge);
      const z=radius*sqrt(max(.012,1-(y/max(radius,1))**2));
      const at=start.clone().addScaledVector(axis,f)
        .addScaledVector(out,d*(min(k,0)*min(span,28)+lerp(.49,.92,extended)*beyond))
        .addScaledVector(up,y+2.9*shoulder);
      at.z+=lerp(z,6+1.5*cos(y*.11)+beyond*.65*(1-extended),edge);
      let alpha=lerp(smooth((radius+.55-abs(y))/1.55),1,edge);
      alpha*=smooth((k+seam)/(right?.26:seam+.14));
      if(reg===cuts.dozy && u<154) alpha*=smooth((v-y-92)/2);
      const light=.945+.055*z/r0+.045*y/r0;
      const coat=right ? max(v-y,68+max(0,u-69)*.58) : v-y;
      g.vertex(at,u,coat,light,alpha);
  });
}

// A round sleeve with a spherical outside bend. On the inside of the elbow,
// both sections stop at their common bisector. Sweeping two full tubes
// through this corner makes one cuff poke back out through the other.
function sleeve(g,a,elbow,b,radius,sample) {
  const d1=elbow.clone().sub(a),d2=b.clone().sub(elbow);
  const len1=d1.length(),len2=d2.length();
  d1.normalize();d2.normalize();
  const axis=d1.clone().cross(d2);
  const theta=Math.atan2(axis.length(),d1.dot(d2));
  axis.normalize();
  const inward=axis.clone().cross(d1);
  const right=vec(1).addScaledVector(d1,-d1.x);
  if(right.lengthSq()<1e-4) right.copy(vec(0,1).cross(d1));
  right.normalize();
  const front=d1.clone().cross(right);
  const roll=new Quaternion().setFromAxisAngle(axis,theta);
  const turn=Array.from({length:7},(_,i)=>new Quaternion().setFromAxisAngle(axis,theta*i/6));
  const trim=min(radius(.5)*Math.tan(theta/2),min(len1,len2)*.88);
  // A forearm pointing at the lens can have grazing normals all the
  // way around. Fade only at the outside of the projected silhouette,
  // including the overlapping end caps when the elbow is foreshortened.
  const cover=(from,to,t0)=>{
    const dx=to.x-from.x,dy=to.y-from.y,inv=1/max(1e-5,dx*dx+dy*dy);
    return pt=>{
      const x=pt.x-from.x,y=pt.y-from.y;
      const t=clamp((x*dx+y*dy)*inv,0,1);
      return radius(t0+t*.5)-sqrt((x-t*dx)**2+(y-t*dy)**2);
    };
  };
  const upper=cover(a,elbow,0),lower=cover(elbow,b,.5);
  const samples=new Map();
  g.surface(20,16,(s,t)=>{
    const i=Math.round(16*t);
    if(!samples.has(s)) {
      const side=sin(TAU*s),out=cos(TAU*s);
      const n=right.clone().multiplyScalar(side).addScaledVector(front,out);
      const k=max(0,n.dot(inward));
      samples.set(s,{n,k,side,last:n.clone().applyQuaternion(roll)});
    }
    const {n,k,side,last}=samples.get(s);
    let normal,pt,v,size=1;
    if(i<5) {
      v=[0,0,0,.14,.31][i];
      const q=[-.86,-.62,0,0,0][i]*radius(0);
      size=[.025,.72,1,1,1][i];
      normal=n;
      pt=a.clone().addScaledVector(d1,q+2*v*(len1-k*trim));
    } else if(i<=11) {
      const fraction=(i-5)/6;
      v=.5;
      normal=n.clone().applyQuaternion(turn[i-5]);
      pt=elbow.clone();
      if(k>0) {
        // The inner rings meet at the same seam. Do not let the radius
        // overrun the shorter bone when the paw is folded to the chest.
        const first=n.clone().multiplyScalar(radius(v)).addScaledVector(d1,-k*trim);
        const second=last.clone().multiplyScalar(radius(v)).addScaledVector(d2,k*trim);
        pt.add(first.lerp(second,fraction));
        size=0;
      }
    } else {
      v=[.69,.86,1,1,1][i-12];
      const q=[0,0,0,.48,.74][i-12]*radius(1);
      size=[1,1,1,.81,.03][i-12];
      normal=last;
      pt=b.clone().addScaledVector(d2,q-2*(1-v)*(len2-k*trim));
    }
    // Continue the coat through the bend. Reusing a single line of texels
    // on all seven rings made the elbow look like a polished white ball.
    pt.addScaledVector(normal,radius(v)*size);
    const weave=v+.125*clamp((i-8)/3,-1,1)*smooth(1-abs(v-.5)*2);
    const [u,y]=sample(weave,side,pt);
    // Include the end caps in the surface normal used for shading.
    if(i<2 || i>14) {
      const q=i<2?d1:d2;
      normal=normal.clone().multiplyScalar(size).addScaledVector(q,(i<2?-1:1)*sqrt(1-size*size));
    }
    const shade=.886+.114*normal.z-.033*normal.x+.064*normal.y;
    const opacity=smooth((max(upper(pt),lower(pt))+.18)/1.63);
    g.vertex(pt,u,y,shade,opacity);
  },true);
}

function arm(g,reg,{start,elbow,wrist,d}) {
  g.cell(0,6);
  const [ax,ay,bx,by,cx,cy,r]=reg.sample||reg.arm;
  sleeve(g,start,elbow,wrist,t=>lerp(9.4,7.85,t)*reg.hand,(t,x,pt)=>{
    // Its black right shoulder is visible above the cuff in the resting
    // and flower cells, even when the forearms cross.
    if(reg===cuts["bw-blank"]) {
      if(d<0) {
        const elbowU=clamp(52+(pt.x-elbow.x)*.66,47,56);
        const elbowV=clamp(93-(pt.y-elbow.y)*.68,87,98);
        const mix=smooth((t-.23)/.29);
        return [lerp(64+x*3.4,elbowU,mix),lerp(76,elbowV,mix)];
      }
      return [clamp(80+.83*(pt.x-elbow.x),60,95),clamp(123-.82*(pt.y-elbow.y),109,141)];
    }
    const u=t<.5?lerp(ax,bx,t*2):lerp(bx,cx,t*2-1);
    return [u+.82*r*x,lerp(ay,cy,t)];
  });
}
