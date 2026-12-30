import {
  BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Euler,
  LinearFilter, Mesh, PerspectiveCamera, Quaternion, Scene, ShaderMaterial, Texture, Vector3, WebGLRenderer,
} from "three";
import {cuts,closedEdge} from "./registrations.js";
import {Basketballs} from "../src/basketball.js";
import {lerp, smooth, TAU} from "../src/program.js";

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
function joint(a,b,pole,length) {
  const axis=b.clone().sub(a);
  const span=axis.length();
  axis.normalize();
  const side=pole.clone().addScaledVector(axis,-axis.dot(pole)).normalize();
  const offset=sqrt(max(0,length*length-span*span*.25));
  return blend(a,b,.5).addScaledVector(side,offset);
}

// One draw call for a posed frame. The mesh uses a projective texture of the
// actor's actual RGBA cells. No substitute face, generated fur, or generic hoof.
class Skin {
  constructor() {
    this.geometry=new BufferGeometry();
    for(const [key,n] of [["position",3],["source",2],["tone",2]]) {
      const attr=new BufferAttribute(new Float32Array(45000*n),n);
      attr.setUsage(DynamicDrawUsage);
      this.geometry.setAttribute(key,attr);
      this[key]=attr;
    }
    this.indices=new BufferAttribute(new Uint16Array(260000),1).setUsage(DynamicDrawUsage);
    this.geometry.setIndex(this.indices);
    this.material=new ShaderMaterial({
      uniforms:{atlas:{value:null}},side:DoubleSide,transparent:true,premultipliedAlpha:true,
      vertexShader:`
        attribute vec2 source, tone;
        varying vec2 tex, value;
        void main() {
          tex=source/vec2(1536.,2288.);
          value=tone;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D atlas;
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
          gl_FragColor=vec4(c.rgb*abs(value.x),c.a)*value.y;
        }`
    });
    this.mesh=new Mesh(this.geometry,this.material);
    this.mesh.frustumCulled=false;
  }
  load(image) {
    const tex=new Texture(image);
    tex.flipY=false;
    tex.premultiplyAlpha=true;
    tex.magFilter=tex.minFilter=LinearFilter;
    tex.generateMipmaps=false;tex.needsUpdate=true;
    this.material.uniforms.atlas.value?.dispose();
    this.material.uniforms.atlas.value=tex;
  }
  begin() { this.n=this.i=0; }
  cell(row,col) {this.u0=192*col;this.v0=208*row;}
  vertex(point,u,v,light=1,opacity=1) {
    this.position.setXYZ(this.n,point.x,point.y,point.z);
    this.source.setXY(this.n,this.u0+u,this.v0+v);
    this.tone.setXY(this.n,light,opacity);
    this.n++;
  }
  surface(cols,rows,sample) {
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
  end() {
    if(this.n>this.position.count||this.i>this.indices.count) throw Error("geometry budget");
    for(const a of [this.position,this.source,this.tone,this.indices]){
      a.clearUpdateRanges();a.addUpdateRange(0,a===this.indices?this.i:this.n*a.itemSize);
      a.needsUpdate=true;
    }
    this.geometry.setDrawRange(0,this.i);
  }
}

function head(g,reg,p,c,clock) {
  let [x,y,w,h,top]=reg.face;
  const blink=p.blink>.56 || cos(TAU*(clock*.245+.15))>.997;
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
    const opacity=t<.984?1:smooth((1-t)/.016);
    g.vertex(at(dx,dy,depth-12),u,v,light,opacity);
  });
}
function neck(g,reg,body,c) {
  // A short, textured neck bridges the two independent pivots at large yaw.
  // It is behind the jaw and inside the shoulders in an upright frame.
  const y=reg.hip[1]-reg.neck[1]-12;
  const start=body(0,y,0);
  const end=c.clone().add(vec(0,-14,-26));
  const x=reg.hip[0];
  g.cell(...(reg.bodyCell||[0,6]));
  limb(g,start,blend(start,end,.54),end,t=>lerp(14,8,t),(v,s)=>[x+10*s,reg.neck[1]+21-12*v]);
}

function torso(g,reg,body) {
  const [cx,cy]=reg.hip;
  g.cell(...(reg.bodyCell||[0,6]));
  const shell=reg.belly;
  g.surface(48,36,(s,t)=>{
    const y=lerp(shell[0][0],shell.at(-1)[0],t);
    const left=line(shell,y,1),right=line(shell,y,2);
    const a=TAU*s-PI;
    const x=lerp(left,right,.5+.5*sin(a));
    const z=(right-left)*.415*cos(a);
    const shade=(.95+.053*max(0,cos(a)))*(.85+.15*smooth((t-.09)/.25));
    g.vertex(body(x-cx,cy-y,z),x,y,shade);
  });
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
  });
}
function leg(g,reg,root,p,f,d) {
  g.cell(0,6);
  const [uA,uB,yA,yB,floor,rA,rB]=reg.leg;
  const [toeX,toeY,tw,th]=reg.foot;
  const len=floor-reg.hip[1], dx=reg.legGap;
  const start=root(d*dx,1,0);
  const fx=f.x*dx/.28;
  const toe=rot(f.toe*.76,f.yaw*.64,f.roll*.83);
  const lift=abs(sin(f.roll*.83))*tw*.7 + abs(sin(f.toe))*.55*th;
  const end=vec(fx, floor-yB+lift+f.lift*58, f.z*49);
  const knee=joint(start,end,vec(f.knee*1.6+d*.18,-.07,1),(len-floor+yB)*.515);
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
  return end;
}
function paw(g,reg,d,hand,wrist,poseID) {
  const closed=hand.grip==="fist"||hand.open<.42;
  const [x0,y0,x1,y1,r,row=closed?0:3,col=closed?0:3]=closed?reg.fist:reg.raised;
  const height=hypot(x1-x0,y1-y0), nx=(x1-x0)/height,ny=(y1-y0)/height;
  const mirror=closed && row===0?-d:d;
  const direction=hand.roll;
  const q=rot(hand.pitch*.49,-.12*d,direction);
  const palm=map(wrist.clone().add(vec(0,0,5)),q);
  const size=reg.hand*(closed?.95:.92);
  g.cell(row,col);
  g.surface(18,18,(s,t)=>{
    const x=(2*s-1)*r*1.09;
    const y=(t*1.20-.09)*height;
    const u=x0+y*nx-x*ny, v=y0+y*ny+x*nx;
    const shape=sqrt(max(.0,1-(x/r)**2-((t-.46)/.68)**2));
    let alpha=closed?smooth((shape-.02)/.31):smooth(t/.13)*smooth((1-t)/.08);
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
function arm(g,reg,body,p,h,d,id) {
  const [l,y]=reg.shoulder;
  const start=body(d*l,reg.hip[1]-y+38*d*p.shrug,3);
  const wrist=body(h.x*52,reg.hip[1]-y-10+h.y*49,h.z*51+9);
  if(abs(wrist.x-start.x+d*l)<36 && h.z>0) wrist.z=max(wrist.z,34);
  if(wrist.y>=start.y+8 && abs(wrist.x)<34) wrist.z=max(wrist.z,47);
  const grip=p.ball?.grips[(d+1)/2];
  if(grip?.weight) wrist.lerp(vec(grip.x,grip.y,grip.z).multiplyScalar(52),grip.weight);
  const pole=body(d*38,-38,13).sub(body(0,0,0));
  const elbow=joint(start,wrist,pole,24.6);
  if(h.z>=0) elbow.z=max(elbow.z,abs(elbow.x)<34?21:8);
  g.cell(0,6);
  const [ax,ay,bx,by,cx,cy,r]=reg.sample||reg.arm;
  limb(g,start,elbow,wrist,t=>lerp(9.4,7.85,t)*reg.hand,(t,x)=>{
    const u=t<.5?lerp(ax,bx,t*2):lerp(bx,cx,t*2-1);
    return [u+.82*r*x,lerp(ay,cy,t)];
  });
  paw(g,reg,d,h,wrist,id);
  return wrist;
}
export class Actor {
  constructor() {
    const canvas=document.createElement("canvas");
    this.render=new WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"low-power"});
    this.render.setClearColor(0,0);
    this.render.setSize(768,736,false);
    this.scene=new Scene();
    this.camera=new PerspectiveCamera(2*Math.atan(184/1100)*180/PI,384/368,.1,1600);
    this.camera.position.set(0,98,1100);this.camera.updateMatrixWorld();
    this.skin=new Skin();
    this.scene.add(this.skin.mesh);
    this.balls=new Basketballs(this.skin.mesh);
  }
  bind(id,img) {
    this.id=id;
    this.reg=cuts[id];
    if(!this.reg) throw Error(id);
    this.skin.load(img);
  }
  animate(p,state,heading=0) {
    const reg=this.reg,g=this.skin;
    const [cx,hipY]=reg.hip,[faceX,faceY]=reg.face;
    const floor=reg.leg[4];
    const center=vec(p.sway*56,floor-hipY-p.dip*50,0);
    const hip=map(center,rot(0,p.hip,-p.sway*.36));
    const body=map(center,rot(p.lean*.76,p.yaw*.84,p.roll*.9));
    const c=body(faceX-cx,hipY-faceY-1,p.neck*38+14);
    c.z=max(c.z,25+p.neck*11);
    g.begin();
    const feet=p.feet.map((f,j)=>leg(g,reg,hip,p,f,2*j-1));
    torso(g,reg,body);
    neck(g,reg,body,c);
    head(g,reg,p,c,state.at/1000);
    const hands=p.arms.map((h,j)=>arm(g,reg,body,p,h,2*j-1,state.id));
    g.end();
    g.mesh.position.set(55*p.x,p.y*55,p.z*55);
    g.mesh.rotation.y=heading;
    this.balls.reset();
    let ball;
    if(p.ball){
      const {x,y,z}=p.ball;
      ball=vec(x,y,z).multiplyScalar(52);
      this.balls.add(p.ball,ball,52);
    }
    this.render.render(this.scene,this.camera);
    const project=v=>{
      const u=v.clone().applyMatrix4(g.mesh.matrixWorld).project(this.camera);
      return {x:384*(1+u.x),y:368*(1-u.y)};
    };
    return {canvas:this.render.domElement,feet:feet.map(project),hands:hands.map(project),ball:ball&&project(ball),
      center:project(c),floor:project(vec()),hip:project(center)};
  }
}
