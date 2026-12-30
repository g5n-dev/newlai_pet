import {
  BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute,
  InstancedBufferAttribute, InstancedMesh, Matrix4, ShaderMaterial, SphereGeometry,
  Vector3, Vector4,
} from "three";

// Object-space nap, warm key, cool rim, and four contact occluders per dancer.
// The short tufts are geometry so the fleece breaks the silhouette even in close-up.
const vertexShader = `
attribute vec4 finish;
attribute float nap;
varying vec3 vNormal, vLocal, vPosition, vTint;
varying vec4 vFinish;
varying float vFiber;
void main() {
  vec3 pos = position;
  vFiber = 0.;
  #ifdef FIBERS
    pos += normal * nap * finish.x;
    vFiber = nap;
  #endif
  // A continuous tapered curl, with the end bending back over the crown.
  if (finish.y>5.5) {
    float u = .5+.5*pos.y;
    pos.xz *= 1.22-u*.85;
    pos.x += (1.25*sin(2.3*u)-u*.99)*sign(finish.z);
  }
  vec4 world = instanceMatrix * vec4(pos,1.);
  mat3 basis = mat3(instanceMatrix);
  vec3 inv = vec3(dot(basis[0],basis[0]), dot(basis[1],basis[1]), dot(basis[2],basis[2]));
  vNormal = normalize(basis * (normal / max(vec3(.00001), inv)));
  vPosition = world.xyz;
  vLocal = position;
  vTint = instanceColor;
  vFinish = finish;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const fragmentShader = `
varying vec3 vNormal, vLocal, vPosition, vTint;
varying vec4 vFinish;
varying float vFiber;
uniform vec4 occluder[36];

float hash(vec3 p) {
  p = fract(p * vec3(.1031,.11369,.13787));
  p += dot(p, p.yzx + 19.19);
  return fract((p.x+p.y)*p.z);
}
float fuzz(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(
    mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),
    f.z);
}
float spot(vec2 coord, vec2 center, vec2 radius) {
  return smoothstep(.94,1.03,length((coord-center)/radius));
}
float shadeBy(vec4 ob, vec3 n) {
  vec3 ray = ob.xyz - vPosition;
  float d2 = max(dot(ray,ray),.0001);
  float r = ob.w * inversesqrt(d2);
  return min(.92,r*r)*smoothstep(-.30,.93,dot(n,ray*inversesqrt(d2)));
}
void main() {
  vec3 n = normalize(vNormal), local = vLocal;
  vec3 base = vTint;
  float fur = vFinish.x;
  float pattern = vFinish.y;
  float sheen = vFinish.z;
  vec3 V = normalize(cameraPosition-vPosition);
  vec3 key = normalize(vec3(-.60,.87,.70));
  float fibers = 0.;
  if (fur > .0) {
    vec3 q = local*vec3(67.,31.,61.);
    float coarse = fuzz(q*.39);
    float detail = fuzz(q + 1.35*coarse);
    fibers = detail*.53+coarse*.47-.5;
    base *= 1.+fibers*.36+vFiber*.07;
    local.xy += .082*fibers;
  }
  vec3 ink = vec3(.14,.112,.13), milk = vec3(.995,.96,.905);
  float eyeGleam = 0.;
  if(pattern < -.5) {
    // The iris, lids and sewn catchlight share one curved surface. Vertical
    // movement is clipped to the aperture even during a half-closed blink.
    vec2 q = local.xy;
    float edge = .028;
    float lid = -fur-1. + .075*q.x*q.x;
    vec2 uv = q-vec2(sheen,.07*lid-.015);
    float r = length(uv);
    vec3 eye = mix(vec3(.36,.185,.10),vec3(.998,.966,.88),smoothstep(.632,.68,r));
    eye = mix(vec3(.065,.036,.053),eye,smoothstep(.456,.505,r));
    eye *= .88+.12*smoothstep(.0,.33,lid-q.y);
    float aperture = smoothstep(.02,.02+edge,lid-q.y)*smoothstep(-.96,-.86,q.y);
    float seam = 1.-smoothstep(.04,.095,abs(lid-q.y));
    base = mix(mix(base,vec3(.126,.063,.037),.8*seam),eye,aperture);
    eyeGleam = aperture * (1.-smoothstep(.09,.15,length(uv-vec2(-.17,.19)))+
                         .64*(1.-smoothstep(.04,.084,length(uv-vec2(.15,-.155)))));
    sheen = .07*aperture;
  } else if(pattern>5.5) {
    sheen = .045;
  } else if (pattern > 0.) {
    vec2 q = local.xy;
    if (pattern < 1.5) {
      // Asymmetric hook, with the bridge of the nose kept white underneath.
      float hook = min(spot(q,vec2(-.365,.28),vec2(.49,.51)),
                       spot(q,vec2(-.076,.04),vec2(.22,.40)));
      float dotEye = spot(q,vec2(.49,.08),vec2(.23,.27));
      base = mix(base,ink,1.-min(hook,dotEye));
    } else if (pattern < 2.5) {
      float darkPatch = min(spot(q,vec2(.78,-.40),vec2(.45,.54)),
                        spot(q,vec2(-.81,.78),vec2(.48,.48)));
      base = mix(ink,base,darkPatch);
    } else if (pattern < 3.5) {
      float bridge = spot(q,vec2(.01,-.215),vec2(.20,.57));
      float cheeks = spot(q,vec2(.0,-.71),vec2(.68,.38));
      base = mix(milk,base,min(bridge,cheeks));
    } else if (pattern < 4.5) {
      float belly = min(spot(q,vec2(.03,-.12),vec2(.66,.65)),
                        spot(q,vec2(-.04,.54),vec2(.32,.47)));
      base = mix(base,milk,(1.-belly)*smoothstep(.08,.27,local.z));
    } else if (pattern < 5.5) {
      base = mix(milk,base,smoothstep(-.59,-.53,q.y));
    }
  }
  float diff = dot(n,key);
  float rim = pow(1.-max(.0,dot(n,V)),2.8);
  float wrap = smoothstep(-.95,1.,diff);
  vec3 lit = base * (vec3(.428,.332,.37) + vec3(.717,.705,.652)*wrap);
  lit += vec3(.12,.124,.24) * pow(max(0.,dot(n,normalize(vec3(.91,.2,.1)))),3.);
  lit += vec3(1.,.72,.48)*pow(max(.0,dot(n,normalize(vec3(.44,.87,-.43)))),4.)*.46;
  lit += vec3(.82,.80,1.)*rim*(.065+max(0.,fur)*.17);
  lit += vec3(.96,.78,.68)*pow(max(.0,dot(n,normalize(V+key))),17.)*.094;
  int ix = int(vFinish.w+.1)*4;
  float shadow = shadeBy(occluder[ix],n) + shadeBy(occluder[ix+1],n)
               + shadeBy(occluder[ix+2],n) + shadeBy(occluder[ix+3],n);
  lit *= max(.36,1.-.54*shadow);
  lit += vec3(1.,.94,.87)*pow(max(.0,dot(n,normalize(V+key))),55.)*max(sheen,0.);
  if(sheen<-.5) lit = base;
  lit += vec3(1.0,.985,.93)*eyeGleam;
  float ghost = fract(vFinish.w+.01);
  if (ghost>.15) {
    vec3 halo = ghost<.38 ? vec3(.27,.83,1.) : vec3(1.,.44,.81);
    lit = mix(lit,halo,.21+.5*rim);
  }
  gl_FragColor = vec4(lit, 1.);
}`;

function tuftGeometry(count) {
  let seed = 7107;
  function rand() { seed = (1664525*seed+1013904223)>>>0; return seed/4294967296; }
  const vertices = [], normals = [], lengths = [];
  const up = new Vector3(0,1,0), side = new Vector3(), down = new Vector3();
  for (let i=0; i<count; ++i) {
    const y = (i+.5)*2/count - 1;
    const a = 2.39996323*i+rand()*.025, r = Math.sqrt(1-y*y);
    const n = new Vector3(Math.sin(a)*r, y, Math.cos(a)*r);
    side.crossVectors(n,up).normalize();
    down.crossVectors(n,side);
    const start = n.clone().multiplyScalar(.997);
    const w = .009+rand()*.009;
    const tip = start.clone().addScaledVector(down,.017+.035*rand()).addScaledVector(side,(rand()-.5)*.052);
    const normal = n.clone().addScaledVector(side,.7*(rand()-.5)).normalize();
    for (const p of [start.clone().addScaledVector(side,-w),start.clone().addScaledVector(side,w),tip]) {
      vertices.push(p.x,p.y,p.z); normals.push(normal.x,normal.y,normal.z);
    }
    lengths.push(0,0,.015+.046*rand());
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position",new Float32BufferAttribute(vertices,3));
  geometry.setAttribute("normal",new Float32BufferAttribute(normals,3));
  geometry.setAttribute("nap",new Float32BufferAttribute(lengths,1));
  return geometry;
}

// A constant number of draw calls even for a seven-calf formation.
function batch(scene, geometry, count, material) {
  const stack = new InstancedMesh(geometry,material,count);
  const attrs = new InstancedBufferAttribute(new Float32Array(count*4),4);
  geometry.setAttribute("finish",attrs);
  stack.frustumCulled = false;
  stack.setColorAt(0,new Color());
  stack.instanceMatrix.setUsage(DynamicDrawUsage);
  stack.instanceColor.setUsage(DynamicDrawUsage);
  attrs.setUsage(DynamicDrawUsage);
  stack.count = 0;
  scene.add(stack);
  return stack;
}
const colors = new Map();
const color = rgb => {
  if (!colors.has(rgb)) colors.set(rgb,new Color(rgb).convertLinearToSRGB());
  return colors.get(rgb);
};
export class Fleece {
  constructor(scene) {
    this.occluders = Array.from({length:36}, () => new Vector4());
    const uniforms = {occluder:{value:this.occluders}};
    const makeMaterial = defines => new ShaderMaterial({vertexShader,fragmentShader,uniforms,defines});
    const fabric = makeMaterial({});
    const fibers = makeMaterial({FIBERS:1});
    const level = (large,small,fluff,fine) => ({
      large:batch(scene,new SphereGeometry(1,...large),256,fabric),
      small:batch(scene,new SphereGeometry(1,...small),2100,fabric),
      fluff:fluff ? batch(scene,tuftGeometry(fluff),180,fibers) : null,
      fine:fine ? batch(scene,tuftGeometry(fine),760,fibers) : null,
    });
    this.close = level([40,28],[18,13],5000,880);
    this.middle = level([24,16],[11,8],680,96);
    this.far = level([16,12],[8,6],0,0);
    this.batches = [this.close,this.middle,this.far].flatMap(Object.values).filter(Boolean);
    this.detail = this.close;
    this.m = new Matrix4();
    this.actor = 0;
  }
  reset() {
    for (const batch of this.batches) batch.count = 0;
  }
  // A distant tuft projects to a fraction of a pixel. Keep the procedural
  // coat colour at every size and reserve dense geometry for close-ups.
  resolution(pixelsPerMetre) {
    this.detail = pixelsPerMetre<46 ? this.far : pixelsPerMetre<92 ? this.middle : this.close;
  }
  piece(at, quaternion, scale, rgb, fur=0, pattern=0, gloss=0) {
    this.m.compose(at,quaternion,scale);
    const major = Math.max(scale.x,scale.y,scale.z)>.345 && Math.min(scale.x,scale.y,scale.z)>.165;
    const {large,small,fluff,fine} = this.detail;
    this.write(major ? large : small, rgb, fur, pattern, gloss);
    if (fur>.12 && fluff) this.write(major ? fluff : fine, rgb, fur, pattern, gloss);
  }
  write(batch, rgb, fur, pattern, gloss) {
    const i = batch.count++;
    if (i>=batch.instanceMatrix.count) throw new RangeError("舞台实例数超过上限");
    batch.setMatrixAt(i,this.m);
    batch.setColorAt(i,color(rgb));
    batch.geometry.attributes.finish.setXYZW(i,fur,pattern,gloss,this.actor);
  }
  flush() {
    for (const b of this.batches) {
      b.visible = b.count>0;
      if (!b.visible) continue;
      b.instanceMatrix.needsUpdate = b.instanceColor.needsUpdate = b.geometry.attributes.finish.needsUpdate = true;
    }
  }
  dispose() {
    for(const material of new Set(this.batches.map(b=>b.material))) material.dispose();
    for (const batch of this.batches) {
      batch.geometry.dispose();
      batch.dispose();
    }
  }
}
