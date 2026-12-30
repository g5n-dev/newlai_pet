import {PerspectiveCamera, Scene, Texture, Vector3, WebGLRenderer} from "three";
import {Rig} from "../src/rig.js";
import {Basketballs} from "../src/basketball.js";

// Render exactly the same calf as the live theatre, at double cell
// resolution with generous overscan before the final 192 × 208 placement.
export class Actor {
  constructor() {
    const canvas=document.createElement("canvas");
    this.render=new WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"low-power"});
    this.render.setClearColor(0,0);
    this.render.setSize(768,736,false);
    this.scene=new Scene();
    this.camera=new PerspectiveCamera(2*Math.atan(184/1100)*180/Math.PI,384/368,6,3000);
    this.camera.position.set(0,98,1100);this.camera.updateMatrixWorld();
    this.rig=new Rig();
    this.scene.add(this.rig.mesh);
    this.balls=new Basketballs(this.rig.mesh);
  }
  bind(id,img) {
    this.texture?.dispose();
    this.texture=new Texture(img);
    this.rig.bind(id,this.texture);
  }
  animate(p,state,heading=0) {
    const {mesh}=this.rig;
    const {head,hips,feet,hands,ball,trace,glint}=this.rig.pose(p,state.id,state.at/1000);
    mesh.position.set(55*p.x,p.y*55,p.z*55);
    mesh.rotation.y=heading;
    this.balls.reset();
    if(ball) this.balls.add(p.ball,ball,52);
    this.render.render(this.scene,this.camera);
    const project=v=>{
      const u=v.clone().applyMatrix4(mesh.matrixWorld).project(this.camera);
      return {x:384*(1+u.x),y:368*(1-u.y)};
    };
    return {canvas:this.render.domElement,feet:feet.map(project),hands:hands.map(project),ball:ball&&project(ball),
      glint:glint&&{...glint,corner:project(glint.corner)},
      contact:trace&&project(trace.target),center:project(head),floor:project(new Vector3()),hip:project(hips)};
  }
}
