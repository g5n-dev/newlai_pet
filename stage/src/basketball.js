import {
  DynamicDrawUsage, Euler, InstancedMesh, Matrix4, ShaderMaterial, SphereGeometry,
} from "three";

// Orange panels and recessed channels rotate in object space. A single
// instanced draw covers both a solo and an entire seven-pet formation.
const vertexShader = `
  varying vec3 local, facing;
  void main(){
    local = position;
    facing = normalize(mat3(modelViewMatrix * instanceMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
  }`;
const fragmentShader = `
  varying vec3 local, facing;
  void main(){
    vec3 p=normalize(local), n=normalize(facing);
    float line=min(min(abs(p.x),abs(p.y)),abs(abs(p.x)-.52-.42*p.y*p.y));
    float aa=clamp(fwidth(line)*.55,.012,.08);
    float panel=smoothstep(.043-aa,.043+aa,line);
    vec3 orange=mix(vec3(.95,.30,.061),vec3(1.,.49,.096),smoothstep(-.5,.6,p.x*p.y));
    vec3 color=mix(vec3(.16,.065,.045),orange,panel);
    float light=dot(n,normalize(vec3(-.54,.77,.61)));
    color*=.55+.59*smoothstep(-.7,.94,light);
    color+=vec3(.20,.15,.08)*pow(1.-max(0.,n.z),3.);
    color+=vec3(.36,.28,.19)*pow(max(0.,dot(n,normalize(vec3(-.3,.48,.86)))),24.);
    gl_FragColor=vec4(color,1.);
  }`;

export class Basketballs {
  constructor(scene,capacity=1) {
    const material=new ShaderMaterial({vertexShader,fragmentShader});
    this.mesh=new InstancedMesh(new SphereGeometry(1,32,24),material,capacity);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled=false;
    this.reset();
    scene.add(this.mesh);
  }
  reset() { this.mesh.count=0; }
  add(ball,center,unit,heading=0) {
    if(ball.scale<.001) return;
    const r=unit*ball.radius*ball.scale;
    const side=r/Math.sqrt(1-ball.squash);
    // Compress along the floor normal regardless of the current spin.
    const angles=new Euler(.19,heading+.35*Math.sin(ball.spin),ball.spin+.45,"YXZ");
    const matrix=new Matrix4().makeScale(side,r*(1-ball.squash),side)
      .multiply(new Matrix4().makeRotationFromEuler(angles)).setPosition(center);
    this.mesh.setMatrixAt(this.mesh.count++,matrix);
    this.mesh.instanceMatrix.needsUpdate=true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
