import { TAU, smooth, lerp, keys, MOVE } from "./program.js";

const { sin, cos, abs, max, min, floor, PI } = Math;
export const hand = (x, y, z, roll = 0, open = .35, grip = "palm", pitch = 0) =>
  ({ x, y, z, roll, open, grip, pitch });
export const foot = (x, lift = 0, z = 0, yaw = 0, roll = 0, toe = 0, knee = 0) =>
  ({ x, lift, z, yaw, roll, toe, knee });

// Cue times are in beats. Each phrase can also be sampled backwards, in
// isolation, or on a different calf without simulating the previous frame.
export function phrase(id, bar) {
  const bars = MOVE.get(id).bars, b = 4*((bar%bars+bars)%bars);
  const ramp = (start,end) => smooth((b-start)/(end-start));
  const accent = (peak,inTime,outTime=inTime) =>
    ramp(peak-inTime,peak)*(1-ramp(peak,peak+outTime));
  return {b,ramp,accent};
}

export function mixHand(a,b,t) {
  const h = {...a};
  for(const key of ["x","y","z","roll","open","pitch"]) h[key]=lerp(a[key],b[key],t);
  if(t>.5) h.grip=b.grip;
  return h;
}

// The ball and its two contact targets are relative to the floor. Both rigs
// apply the contact *after* turning the chest and before solving the elbows.
function basketball(b) {
  if(b>=6.4 && b<=15) return null;
  const radius=.275;
  const ball={x:.82,y:1.20,z:.55,radius,squash:0,spin:0,scale:1,grips:[]};
  let left=0,right=1,hold=0;
  if(b<4) {
    // Outside bounce, two low crossovers, then a two-handed gather.
    const k=floor(b), u=b-k, t=smooth(u);
    const xs=[.82,.78,-.78,.76,0], peaks=[1.20,1.13,1.09,1.13,1.39];
    const depth=[.55,.65,.69,.67,.77];
    const travel=min(u,1-u)*2;
    const from=k+(u>=.5?1:0);
    ball.squash=.105*smooth((travel-.77)/.23);
    ball.x=lerp(xs[k],xs[k+1],lerp(u,t,.45))+(k===0?.13*sin(PI*u)**2:0);
    ball.z=lerp(depth[k],depth[k+1],t)+.075*sin(PI*u)**2;
    ball.y=lerp(peaks[from],radius*(1-ball.squash),travel*travel);
    ball.spin=(b*.75+(ball.x-.82)*.48)*TAU;
    const touch=1-smooth((travel-.30)/.64);
    left=(from===2 || from===4)?touch:0;
    right=from===2?0:touch;
    hold=smooth((b-3.48)/.41);
  } else if(b<6.4) {
    // Dip with the ball tucked in, release on the way up. Follow the
    // outgoing arc until it recedes behind the side of the stage.
    const set=smooth((b-4.31)/.69), load=sin(PI*min(1,(b-4)/.85))**2;
    const t=max(0,(b-5)/1.4);
    ball.x=.60*set+.85*t;
    ball.y=1.39-.125*load+.45*set+3.82*t-3.26*t*t;
    ball.z=.77-.11*load+.05*set-1.22*t*t;
    ball.spin=TAU*(3-.82*.48+.26*set+1.55*t);
    ball.scale=1-smooth((t-.52)/.48);
    hold=1;
    left=1-smooth((b-4.80)/.34);
    right=1-smooth((b-5.1)/.32);
  } else {
    // A return pass lands in the same hand that starts the next phrase.
    const u=b-15;
    ball.scale=smooth(u/.32);
    ball.x+=.65*(1-smooth(u));
    ball.y+=.58*(1-smooth(u));
    ball.z-=.72*(1-smooth(u));
    ball.spin=TAU*(smooth(u)-1);
    right=smooth((u-.08)/.45);
  }
  for(const d of [-1,1]) {
    const angle=b>15 ? -1.96*(1-smooth((b-15.55)/.42))
      : hold*(d<0?1.72:1.47+1.21*smooth((b-4.39)/.62));
    // Centre of the paw stays one palm radius outside the ball.
    const span=radius+.105+hold*.32*max(0,b-5.06);
    ball.grips.push({
      x:ball.x+d*span*sin(angle), y:ball.y+span*cos(angle), z:ball.z-.035,
      weight:d<0?left:right,
    });
  }
  return ball;
}

export function shoulder(p,bar) {
  const {b,ramp,accent}=phrase("shoulder",bar);
  const play=1-ramp(3.8,4.55)+ramp(15,16);
  const cross=keys(b/16,[.85,.78,-1,.90,0,0,0,0,0,0,0,0,0,0,0,0]);
  const bounce=.5-.5*cos(TAU*b);
  const gather=accent(4.42,.64,.55), release=accent(5.24,.84,1.36);
  const turn=ramp(5.55,6.9)*(1-ramp(9.15,10));
  const reverse=ramp(9.55,10.55)*(1-ramp(11.22,12));
  const wind=accent(7.45,.72,.46)+.76*accent(10.48,.5,.47);
  const drive=accent(8,.42,.58)+.74*accent(9,.36,.53)-accent(11,.40,.68);
  const strike=abs(drive);
  const block=ramp(11.45,12.03)*(1-ramp(14.37,15.41));
  const push=accent(12.5,.42,.51)+accent(14,.49,.79);
  const ready=accent(12,.52,.5)+accent(13.37,.52,.48);
  const pivot=turn-reverse;
  p.ball=basketball(b);
  p.x=.11*drive+.09*push;
  p.sway=.14*cross+.09*release+.13*drive-.09*wind*pivot-.09*push;
  p.dip=.05+play*(.085+.093*bounce)+.145*gather-.055*release+.12*wind-.038*strike+.085*ready;
  p.hip=-.16*cross+.16*release-.26*pivot-.18*drive+.13*push;
  p.yaw=.14*cross+.30*release-.38*pivot-.43*drive+.27*wind*pivot-.14*push;
  p.roll=-.08*cross+.10*release-.05*pivot-.18*drive+.09*wind*pivot;
  p.lean=.14*play+.15*gather-.12*release+.12*wind+.21*push;
  p.shrug=.07*cross+.10*release+.16*drive;
  p.tilt=.075*cross+.08*pivot+.13*drive-.11*release;
  p.look=.39*cross+.5*release+.24*pivot+.21*drive;
  p.nod=.21*play+.08*bounce+.23*gather-.33*release-.11*strike-.12*push;
  p.smile=.21+.36*release+.29*strike;
  p.y=.15*accent(5.12,.42,.47);

  const arms=d=>{
    const dribble=hand(d*(.80-.19*bounce),.15-.65*bounce,.69,d*(1.48+.27*bounce),.92,"spread",1.12);
    const guard=hand(d*.67,-.12+.12*bounce,.52,-d*.59,.86,"spread");
    const active=.5-ramp(1.36,1.84)+ramp(2.36,2.84);
    const chase=lerp(smooth(.5+.84*d*cross),smooth(.5+d*active),.65*bounce*play);
    const field=mixHand(guard,dribble,chase);
    const shoot=d>0 ? hand(.68,.06+.36*release,.62,-.29,.96,"spread",1.15*release)
      : hand(-.05,.12+.12*release,.64,-.47,.88,"spread");
    const tuck=hand(d*.36,-.36+.24*strike,.47+.12*d*pivot,-.55*d,.11,"fist");
    const extend=hand(d*(.32+.29*push),-.03+.12*push,.49+.45*push,-d*(.83-.68*push),1,"spread");
    let h=mixHand(field,shoot,ramp(3.45,4.47));
    h=mixHand(h,tuck,ramp(5.51,6.91));
    h=mixHand(h,extend,block);
    return mixHand(h,field,ramp(14.63,15.82));
  };
  const feet=d=>{
    const step=d<0 ? accent(6.36,.55,.51)+accent(11.54,.41,.46) : accent(9.97,.51,.5);
    const trail=max(0,-d*drive);
    const tap=d>0 ? accent(12.04,.42,.4) : accent(13.45,.4,.44);
    const lift=.08*trail+.08*step+.07*tap;
    return foot(d*.34-p.x*.84-.045*drive, lift, .04+.105*d*pivot+.13*d*block,
      d*.19-.29*pivot+.08*cross,d*.10*trail,.21*trail+.24*step+.22*tap+.1*play*max(0,-d*cross),d*.11*bounce);
  };
  return {arms,feet};
}
