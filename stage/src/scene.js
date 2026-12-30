import { Scene, PerspectiveCamera, Vector3, WebGLRenderer } from "three";
import { Rig } from "./rig.js";
import { Wardrobe } from "./atlas.js";
import { Basketballs } from "./basketball.js";
import { PETS, smooth } from "./program.js";
import { pose, reach } from "./choreography.js";

const { min, max } = Math;
// Same long lens, reference floor and proportions as native/actor.js.
const UNIT=60, LENS=1100/UNIT;

export class Theatre {
  constructor(canvas) {
    this.renderer = new WebGLRenderer({canvas, alpha:true, antialias:true, powerPreference:"low-power"});
    this.renderer.setClearColor(0,0);
    this.scene = new Scene();
    this.camera = new PerspectiveCamera(35,1,6,3000);
    this.actors=[];
    this.wardrobe=new Wardrobe();
    this.balls = new Basketballs(this.scene,PETS.length);
    this.camera.position.set(0,98,1100);
    this.camera.updateMatrixWorld();
    this.resize(760,420);
  }

  // The logical stage and the drawing surface have different bounds. Artists
  // can travel above and in front of the apron without clipping the WebGL pass.
  resize(width, height, scale=1, apron=1) {
    if (!width || !height) return;
    this.width = width; this.height = height; this.apron = apron;
    const pixels = min(scale, 1950/(width*apron), 1460/(height*apron));
    this.renderer.setSize(Math.round(width*apron*pixels),Math.round(height*apron*pixels),false);
    this.camera.fov = Math.atan(2.055*apron/LENS)*360/Math.PI;
    this.camera.aspect = width/height;
    this.camera.updateProjectionMatrix();
  }

  screen(pos) {
    const v = pos.clone().project(this.camera);
    return {x:(1+v.x)*this.width*this.apron/2, y:(1-v.y)*this.height*this.apron/2};
  }

  render({index=0, id="kemu3", bar=0, time=0, group=false, pounce=0, lift=0}) {
    const items = [];
    const ratio = this.width/this.height;
    const leap = smooth((pounce-.16)/.26)*smooth((.86-pounce)/.30);
    const blast = max(leap, lift*(1+.42*(1-lift)));
    const shadows = id==="shadow";
    const unit = min(1,ratio/(shadows&&!group ? 1.56 : 1.03));
    for(const rig of this.actors) rig.mesh.visible=false;
    this.balls.reset();

    const add = (i, x, y, z, size, lead, delay=0, heading=0) => {
      const pet = PETS[i];
      const movement = pose(id,bar-delay,pet.id);
      if (lead) reach(movement,pounce);
      let rig=this.actors[items.length];
      if(!rig) {
        rig=new Rig(true);
        this.actors.push(rig);
        this.scene.add(rig.mesh);
      }
      const scale=size*LENS/(LENS-z);
      const heightPx=scale*this.renderer.domElement.height/this.apron;
      const {mesh}=rig;
      rig.detail=heightPx<150?.48:heightPx<265?.72:1;
      rig.bind(pet.id,this.wardrobe.get(pet.id));
      rig.material.uniforms.tint.value.set(delay<0?.82:1,delay?.91:1,delay>0?.78:1);
      const local=rig.pose(movement,id,time-.2*delay);
      mesh.visible=true;
      mesh.scale.setScalar(size);
      mesh.position.set(x*UNIT+55*size*movement.x,y*UNIT+55*size*movement.y,z*UNIT+55*size*movement.z);
      mesh.rotation.y=heading;
      mesh.updateMatrixWorld();
      const world=v=>v.applyMatrix4(mesh.matrixWorld);
      const joints={head:world(local.head),hips:world(local.hips),
        feet:local.feet.map(world),hands:local.hands.map(world)};
      if(local.trace) joints.contact=world(local.trace.target);
      if(local.glint) joints.glint={...local.glint,corner:world(local.glint.corner)};
      if(local.ball) {
        joints.ball=world(local.ball);
        joints.ballFloor=joints.ball.clone().setY(y*UNIT);
        this.balls.add(movement.ball,joints.ball,52*size,heading);
      }
      items.push({i,lead,joints,movement,center:this.screen(joints.hips),
        floor:this.screen(new Vector3(mesh.position.x,y*UNIT,mesh.position.z)),scale});
    };
    if(group) {
      const gap = min(1.63,ratio*.97), size = gap*.308;
      const others = PETS.map((_,i) => i).filter(i=>i!==index);
      for (let j=0;j<6;j++) {
        const back = j<4;
        const spot = back?j-1.5:(j===4?-1:1);
        const pos = spot*gap*(back?1.07:1.03);
        add(others[j],pos,back ? 1.32 : -.07,back ? -.68 : .05,
          size*(back?.88:1.04),false,0,-spot*.09);
      }
      if (shadows) for(const d of [-1,1]) add(index,d*gap*.52,.09,-.04,size*.76,false,.065*d);
      add(index,0,-.105-.40*blast,.36+7.12*blast,size*1.12+.53*blast,true);
    } else {
      if(shadows) for(const d of [-1,1]) add(index,d*min(1.92,ratio*1.03)*(1+.21*blast),.04,-.72,
        .81*unit,false,d*.086,-d*.13);
      const fit = min(1,ratio/1.28);
      add(index,0,(1-unit)*.94-.25*leap,blast*8.36*fit,unit,true);
    }
    this.renderer.render(this.scene,this.camera);
    return items;
  }
  dispose() {
    for(const rig of this.actors) rig.dispose();
    this.wardrobe.dispose();
    this.balls.dispose();
    this.renderer.dispose();
  }
}
