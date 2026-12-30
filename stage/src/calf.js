import { Euler, Quaternion, Vector3 } from "three";
import { clip } from "./program.js";

const { abs, cos, max, sin, sqrt } = Math;
const v = (x=0, y=0, z=0) => new Vector3(x,y,z);
const rot = (x=0,y=0,z=0) => new Quaternion().setFromEuler(new Euler(x,y,z,"YXZ"));
const vertical = v(0,1,0), both = [-1,1];
const tint = (rgb,k) => [16,8,0].reduce((sum,b) => sum+(Math.min(255,Math.round((rgb>>b&255)*k))<<b),0);

// The bends are analytic two-link IK. A pole chooses the outside of each
// elbow and the forward-facing side of each knee, including across the chest.
export function hinge(a, b, pole, length) {
  const axis = b.clone().sub(a);
  const distance = axis.length();
  axis.normalize();
  const r = sqrt(max(.004*length*length,length*length-distance*distance*.25));
  const away = pole.clone().addScaledVector(axis,-pole.dot(axis)).normalize();
  return a.clone().lerp(b,.5).addScaledVector(away,r);
}

class Frame {
  constructor(draw, center, q, unit = 1) {
    this.draw = draw;
    this.center = center;
    this.q = q;
    this.unit = unit;
  }
  at(x,y,z) { return v(x,y,z).multiplyScalar(this.unit).applyQuaternion(this.q).add(this.center); }
  local(pos, angles = [], size = 1) {
    return new Frame(this.draw,this.at(...pos),this.q.clone().multiply(rot(...angles)),this.unit*size);
  }
  ball(point, shape, color, fur=0, angles=[], pattern=0, gloss=0) {
    this.draw.piece(this.at(...point),angles.length ? this.q.clone().multiply(rot(...angles)) : this.q,
      v(...shape).multiplyScalar(this.unit),color,fur,pattern,gloss);
  }
  segment(a,b,r,color,fur=0,pattern=0,overlap=.57) {
    const dir = b.clone().sub(a);
    const l = dir.length();
    const orientation = new Quaternion().setFromUnitVectors(vertical,dir.normalize());
    this.draw.piece(a.clone().lerp(b,.5),orientation,v(r*this.unit,l/2+overlap*r*this.unit,r*this.unit),
      color,fur,pattern);
  }
  curve(points, radius, color, fur=0) {
    const pts = points.map(pt => this.at(...pt));
    for (let j=1;j<pts.length;j++) {
      const r = Array.isArray(radius) ? radius[j-1] : radius;
      this.segment(pts[j-1],pts[j],r,color,fur,0,.76);
    }
  }
}

function face(head, pet, p, time) {
  const {id,coat,snout} = pet;
  const high = id==="highland", blank = id==="bw-blank", heart = id==="bw-cool";
  const sleepy = id==="dozy", aloof = id==="interactive", wide = blank || id==="fangkong";
  const tilt = sin(p.phase*2-.68);
  const velvet = high ? .95 : .49;
  const fur = high ? 0xb55827 : coat;
  const noseY = high ? -.233 : -.214;
  head.ball([0,.03,0],[.634,.598,.555],fur,velvet,[],blank?1:heart?3:0);

  const blink = max(p.blink,clip((sin(time*1.82+pet.id.length)-.987)*88));
  const stare = p.gaze || (wide ? -.06 : .67);
  const eyes = .225;

  const closed = wide ? .035 : sleepy ? .53 : high ? .29 : .41;

  for (const d of both) {
    const ear = head.local([d*.5,.155,-.006],[0,-d*.22,d*((sleepy?-.48:.10)+.104*tilt+.04*d*cos(time*6))]);
    ear.ball([.24*d,0,0],[.323,.163,.10],blank?0x211c22:fur,.4);
    ear.ball([.264*d,0,.056],[.25,.11,.073],high ? 0xc47454 : 0xf19387,.20);
    ear.ball([.27*d,-.057,.097],[.178,.05,.032],high ? 0xe09b70 : 0xffb399,.1,[0,0,.13*d]);

    // Rounded, tapered horns sweep outward, especially on the shaggy calf.
    if (high) {
      head.ball([.73*d,.50,-.091],[.159,.422,.146],0xffdda1,.1,[.11,0,-d*.64],6,d);
    } else {
      const horn = head.local([.392*d,.45,-.04],[.16,.08*d,-.23*d],blank?.63:heart?1.13:1);
      horn.ball([.0,.103,0],[.106,.196,.10],0xf6ca86,.09,[],6,d);
    }

    const eye = head.local([d*eyes,.098,.496],[0,.245*d,wide?.03*d:-.095*d]);
    const lidCol = blank||heart?0x281f22:tint(coat,.916);
    const close = closed+(1-closed)*blink;
    const edge = wide ? 1.13-2.1*blink : .66-1.67*close;
    const open = max(.025,1-close);
    const irisX = (stare*.34-.066*d)+.105*sin(p.look);
    eye.ball([0,-.022*close,.01],[.153,wide?.164:.132,.091*(1-.49*blink)],lidCol,-1-edge,[],-1,irisX);
    const browColor = blank||heart?0x201921:high?0x702a17:aloof?0x7a3914:0x9b4e19;
    const brow = eye.local([.0,.198+.022*open-.028*p.smile,.003],[0,0,d*(.035-.19*p.smile)]);
    if(!high && !blank) brow.ball([0,0,0],[wide?.105:.148,wide?.025:aloof?.057:.041,.044],browColor,.25);
  }

  // The lower lip and raised muzzle are separate so a pounce reads in depth.
  const muzzle = head.local([0,noseY,.46],[.02,0,0],high?.92:1);
  muzzle.ball([0,-.104,-.016],[.377,.154,.228],tint(snout,.91),.23);
  muzzle.ball([0,.013,0],[.407,.204,.255],snout,.27);
  for (const d of both) {
    const nostril = muzzle.local([.154*d,.071,.224],[-.28,.28*d,-d*.29]);
    nostril.ball([0,0,-.005],[.06,.046,.022],tint(snout,.72));
    nostril.ball([0,.007,.004],[.041,.032,.021],high ? 0x67301d:0x964840);
  }
  muzzle.curve([[-.29,-.096+.082*p.smile,.144],[-.16,-.113,.207],[0,-.126,.225],
    [.16,-.113,.207],[.29,-.096+.082*p.smile,.144]],.012,high?0x6b341d:0x9c4f49);
  if (heart) {
    const strength = p.heart || 0;
    const mark = muzzle.local([0,.077-.044*strength,.247+.112*strength],[],1+1.82*strength);
    const color = strength>.28?0xe92446:0x22191c;
    for (const d of both) mark.ball([.04*d,0,0],[.061,.108,.043],color,.13,[0,0,-.69*d]);
  }

  // Forelocks are hinged to the forehead, with a small delay after each nod.
  const fore = head.local([0,.50,.16],[.075*tilt,0,.047*tilt]);
  if(high) {
    for (let i=-5;i<=5;i++) {
      const x=i*.094, y=.088-.018*abs(i), length=.365+.084*cos(i*3.3);
      const z=.127+.116*cos(i*.50);
      const curl = fore.local([x,y,z],[.17*tilt,.12*i,.084*i+.05*tilt+.13*cos(i*3)]);
      curl.curve([[0,0,-.13],[-.08,-.10,.022],[.035,-.24,.091],[.024,-length,.1],
        [-.04,-length-.094,.078]],[.11,.099,.071,.03],tint(fur,.87+.17*cos(i*3)),.96);
    }
  } else if (id==="groove" || sleepy) {
    const count = sleepy?3:1;
    for(let j=0;j<count;j++) {
      const curl = fore.local([.20*(j-(count-1)/2),.02,.09],[0,0,tilt*.15+.16*j],sleepy?.81:1);
      curl.curve([[-.12,0,-.07],[-.15,.13,.05],[-.05,.24,.10],[.09,.23,.09],[.14,.14,.12],[.076,.112,.153]],
        [.117,.10,.084,.060,.037],tint(coat,1.08),.44);
    }
  } else if(!heart) {
    for (let i=-1;i<=1;i++) {
      fore.ball([i*.122,.055+.023*i,.033],[.092,aloof?.105:.144,.156],
        coat,.63,[.05,.26,-.78]);
    }
  }
}

function paw(f, h, d, color) {
  const claw = h.grip==="claw";
  const splay = h.grip==="spread" ? 1 : .49;
  const thumb = h.grip==="thumb";
  const pointing = h.grip==="point";
  f.ball([0,0,0],[.135,.139,.118],color,.20);
  for(let i=-1;i<=1;i++) {
    const open = pointing ? Number(i===-d) : thumb ? 0 : h.open;
    const spread = claw ? (.3+.62*open)*i : i*(.20+.22*splay*open);
    if (claw && i===0) continue;
    const finger = f.local([.076*i,.077,-.002],[1.3*(1-open),0,-spread]);
    const len = claw?.122:pointing&&open?.132:.067+(.028+.021*splay)*open-.014*abs(i);
    finger.ball([0,len*.62,.013],[.052,len,.055],color,.10);
  }
  if (!claw) f.ball([-.112*d,thumb?.105:.038,.043],[.062,thumb?.13:.092,.067],color,.14,[.03,0,.55*d]);
}

function leek(palm,reach=0) {
  // The camera exaggerates the open paws on the impact frame. The stalk
  // stays the same length, tilting away from the lens as the wrist extends.
  const blade = palm.local([0,0,-.025],[.22-.68*reach,0,.45*reach],1/(1+.65*reach));
  blade.curve([[0,-.21,0],[0,.115,.003],[0,.48,0]],[.089,.068],0xfff2cc);
  for (let i=-1;i<=1;i++) {
    blade.curve([[0,.39,0],[.08*i,.68,0],[.22*i,.94-.16*abs(i),.071*i]],
      [.068,.059],i===1?0x388849:0x5faf4b);
  }
}

// The support plane of a turned ellipsoid, including the split toes. Pivot
// around that plane rather than lifting the foot by a guessed angle offset.
const heel = [[0,.02,-.023],[.172,.133,.164],0];
const soles = [2,3].map(n => [heel, ...Array.from({length:n},(_,i) => {
  const k = i-(n-1)*.5;
  return [[k*(n===3?.099:.153),-.009,.098],[n===3?.063:.096,.109,.142],.08*k];
})]);
export function soleHeight(parts, toe, roll) {
  const up = vertical.clone().applyQuaternion(rot(toe,0,roll).invert());
  let lowest = 0;
  for (const [[x,y,z],[rx,ry,rz],twist] of parts) {
    const ux = up.x*cos(twist)-up.z*sin(twist);
    const uz = up.z*cos(twist)+up.x*sin(twist);
    const r = Math.hypot(ux*rx,up.y*ry,uz*rz);
    lowest = max(lowest,r-x*up.x-y*up.y-z*up.z);
  }
  return lowest;
}

// Pose the hips and ribcage independently; limbs are solved in world space.
export function calf(draw, pet, p, { x=0, y=0, z=0, unit=1, heading=0, time=0 } = {}) {
  const {id,coat} = pet;
  const slim = id==="fangkong" || id==="bw-blank";
  const long = id==="highland";
  const cool = id==="bw-cool", blank = id==="bw-blank";
  const fur = long?.94:.53;
  const base = new Frame(draw,v(x,y,z),rot(0,heading,0),unit);
  const root = base.local([p.x,p.y,p.z]);
  const hips = root.local([p.sway,.835-p.dip,0],[0,p.hip,-p.sway*.3]);
  const body = root.local([p.sway,.835-p.dip,0],[p.lean,p.yaw,p.roll]);
  const chest = body.local([0,.61,p.chest]);
  const head = root.local([0,0,0],[p.nod+p.lean*.33,p.look,p.tilt+p.roll*.25],slim?.91:1);
  head.center = body.at(0,1.31-(slim?0:.052),p.neck+.045);
  const waist = root.local([p.sway,.835-p.dip,0],[p.lean*.7,p.hip*.46+p.yaw*.54,p.roll*.83]);
  const blocks = draw.occluders, n = 4*Math.floor(draw.actor);
  const occlude = (index,center,r) => blocks[n+index].set(center.x,center.y,center.z,r*unit);
  occlude(0,head.center,.572);
  occlude(1,waist.at(0,.26,0),.428);

  const round = !slim && !cool;
  waist.ball([0,.286,.01],[slim?.394:.487,slim?.612:.618,round?.427:.373],coat,fur,[],blank?2:cool?4:0);
  hips.curve([[.2,.07,-.22],[.46,.02,-.32],[.59,-.09,-.33],[.68,-.01+.13*sin(p.phase*2-1),-.33]],
    [.056,.049,.041],coat,.25);
  hips.ball([.69,-.01+.13*sin(p.phase*2-1),-.33],[.073,.109,.064],tint(coat,.57),.69,[0,0,-.29]);
  const landmarks = {head:head.center, hips:hips.center, hands:[], feet:[]};
  if(p.ball) {
    const {x,y,z}=p.ball;
    landmarks.ball=root.at(x,y,z);
    landmarks.ballFloor=root.at(x,-p.y,z);
  }
  for(let index=0;index<2;index++) {
    const d = index*2-1;
    const f = p.feet[index], h = p.arms[index];
    const thigh = hips.at(d*.212,.008,0);
    const sole = soles[slim ? 1 : 0];
    const contact = soleHeight(sole,f.toe,f.roll);
    const shoe = root.local([f.x,f.lift+contact,f.z],[f.toe,f.yaw,f.roll]);
    const ankle = shoe.at(0,.075,-.036);
    const pole = root.at(d*.34+f.knee*2.5+.45*p.hip,0,.87).sub(root.center);
    const knee = hinge(thigh,ankle,pole,.352*unit);
    const legColor = blank&&d>0?0xf7eadf:coat;
    const legR = slim?.15:.173;
    base.segment(thigh,knee,legR*1.07,legColor,fur,0,.81);
    base.segment(ankle,knee,legR,legColor,fur,cool?5:0,.8);
    for (const [point,shape,twist] of sole)
      shoe.ball(point,shape,pet.feet,twist===0?.21:.18,[0,twist,0]);
    landmarks.feet.push(shoe.center);

    const start = chest.at(.345*d,p.shrug*d,.004);
    const wrist = chest.at(h.x,h.y,h.z);
    const target=p.ball?.grips[index];
    if(target?.weight) wrist.lerp(root.at(target.x,target.y,target.z),target.weight);
    // The fold follows the hand out in a wide swing, and stays lateral when crossed.
    const armPole = chest.at(.94*d,-.68,.18).sub(chest.center);
    const elbow = hinge(start,wrist,armPole,.445*unit);
    const upper = blank?0xfbf1e6:coat;
    base.segment(start,elbow,.139,upper,fur,0,.84);
    base.segment(elbow,wrist,.124,upper,fur,0,.69);
    const glove = root.local([0,0,0],[h.pitch,p.yaw*.42,h.roll],1+.65*(p.reach||0));
    glove.center = wrist;
    paw(glove,h,d,pet.hands);
    if (p.prop==="leek" && d===1) leek(glove,p.reach);
    landmarks.hands.push(wrist);
    occlude(index+2,wrist,.143);
  }
  face(head,pet,p,time);
  return landmarks;
}
