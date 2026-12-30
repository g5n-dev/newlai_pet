import { TAU, smooth, lerp, fract, keys, MOVE } from "./program.js";

const { sin, cos, abs, max, min, floor, PI } = Math;
export const hand = (x, y, z, roll = 0, open = .35, grip = "palm", pitch = 0) =>
  ({ x, y, z, roll, open, grip, pitch });
export const foot = (x, lift = 0, z = 0, yaw = 0, roll = 0, toe = 0, knee = 0) =>
  ({ x, lift, z, yaw, roll, toe, knee });

// Cue times are in beats. Each phrase can also be sampled backwards, in
// isolation, or on a different calf without simulating the previous frame.
function phrase(id, bar) {
  const bars = MOVE.get(id).bars, b = 4*bars*fract(bar/bars);
  const ramp = (start,end) => smooth((b-start)/(end-start));
  const accent = (peak,inTime,outTime=inTime) =>
    ramp(peak-inTime,peak)*(1-ramp(peak,peak+outTime));
  return {b,ramp,accent};
}

function mixHand(a,b,t) {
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
  const ball={x:.82,y:.95,z:.55,radius,squash:0,spin:0,scale:1,grips:[]};
  let left=0,right=1,hold=0;
  if(b<4) {
    // Outside bounce, two low crossovers, then a two-handed gather.
    const k=floor(b), u=b-k, t=smooth(u);
    const xs=[.82,.78,-.78,.76,0], peaks=[.95,.87,.80,.87,1.04];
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
    ball.x=.90*set+.67*t;
    ball.y=1.04-.21*load+.68*set+3.82*t-3.26*t*t;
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
  p.sway=.20*cross+.13*release+.21*drive-.14*wind*pivot-.12*push;
  p.dip=.10+play*(.065+.132*bounce)+.22*gather-.09*release+.20*wind-.08*strike+.15*ready;
  p.hip=-.20*cross+.23*release-.46*pivot-.31*drive+.19*push;
  p.yaw=.14*cross+.45*release-.65*pivot-.76*drive+.44*wind*pivot-.22*push;
  p.roll=-.095*cross+.12*release-.06*pivot-.32*drive+.12*wind*pivot;
  p.lean=.14*play+.15*gather-.12*release+.12*wind+.21*push;
  p.shrug=.07*cross+.12*release+.245*drive;
  p.tilt=.1*cross+.11*pivot+.20*drive-.14*release;
  p.look=.39*cross+.5*release+.24*pivot+.21*drive;
  p.nod=.21*play+.08*bounce+.23*gather-.33*release-.11*strike-.12*push;
  p.smile=.21+.36*release+.29*strike;
  p.y=.15*accent(5.12,.42,.47);

  const arms=d=>{
    const dribble=hand(d*(.78-.18*bounce),.28-.34*bounce,.64,d*1.44,.89,"spread",.81);
    const guard=hand(d*.67,-.12+.12*bounce,.52,-d*.59,.86,"spread");
    const field=mixHand(guard,dribble,smooth(.5+.84*d*cross));
    const shoot=d>0 ? hand(.68,.06+.36*release,.62,-.29,.96,"spread",1.15*release)
      : hand(-.05,.12+.12*release,.64,-.47,.88,"spread");
    const tuck=hand(d*.235,-.36+.24*strike,.47+.12*d*pivot,-.55*d,.11,"fist");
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
    const lift=.18*trail+.16*step+.13*tap;
    return foot(d*.41-p.x*.74-.12*drive, lift, .04+.16*d*pivot+.20*d*block,
      d*.25-.44*pivot+.13*cross,d*.16*trail,.36*trail+.38*step+.27*tap+.12*play*max(0,-d*cross),d*.16*bounce);
  };
  return {arms,feet};
}

// BESTie's Love Options, restaged for short arms and split hooves. Let the
// hips lead each change of side; the wrists and gaze catch up off the beat.
export function loveOptions(p,bar) {
  const {b,ramp,accent}=phrase("love-options",bar);
  const a=PI*b/2, step=.5-.5*cos(TAU*b);
  const swing=sin(a), hip=sin(a+.45);
  const tall=ramp(3.54,4.25)*(1-ramp(7.54,8.24));
  const ear=ramp(5.33,6.04)*(1-ramp(7.36,8.03));
  const point=ramp(7.66,8.34)*(1-ramp(11.52,12.17));
  const choose=keys(b/16,[0,0,0,0,0,0,0,0,-1,-1,1,1,0,0,0,0]);
  const frame=ramp(11.64,12.31)*(1-ramp(15.42,16));
  const heart=accent(14,.75,.77), fan=accent(15,.68,.80);
  const tick=accent(4.31,.25,.30)+accent(5.05,.25,.30);
  const wink=accent(6.68,.22,.24)+accent(14.11,.18,.24);
  p.sway=.24*hip+.055*choose;
  p.dip=.07+.115*step+.065*ear-.045*tick;
  p.hip=.40*hip-.11*cos(2*a);
  p.roll=.17*swing-.08*choose+.08*ear;
  p.yaw=-.31*swing+.25*choose-.14*tall;
  p.look=-.20*sin(a-.48)-.26*tall+.46*choose+.25*fan;
  p.tilt=.17*sin(a-.53)-.26*ear+.13*choose-.15*heart;
  p.lean=.06*sin(2*a)+.12*heart-.11*fan;
  p.nod=.05*cos(2*a)-.08*tall+.14*ear+.10*heart;
  p.shrug=.10*sin(a-.57)-.11*tick-.10*tall+.11*choose;
  p.smile=.60+.25*ear+.13*fan;
  p.blink=.94*wink;
  p.heart=.33*heart;

  const arms=d=>{
    // Flick both palms out, then turn them in toward the collar.
    const scoop=.5-.5*cos(PI*(b-.12)), curl=sin(PI*(b-.12));
    const sweep=hand(d*(.81-.56*scoop)-.12*swing,.02+.16*curl+.06*d*hip,
      .40+.24*scoop,d*(-1.24+2.61*scoop),.96,"spread",.54*curl);
    const waist=hand(d*.49,-.42,.26,d*.71,.24,"fist");
    // Measure above the horns, tip the palm twice and curl it behind the ear.
    const high=hand(-.83,1.24+.13*tick+.04*swing,.35,1.13+.41*tick,.96,"spread",.21);
    const listen=hand(-.66,.67+.06*step,.42,.30,.78,"spread",.15);
    const measure=d<0?mixHand(high,listen,ear):waist;
    const stretch=.5+.5*cos(TAU*(b-.32));
    const lead=hand(d*(.65+.26*stretch),.36+.27*stretch,.47+.13*step,-d*(.35+.60*stretch),1,"point");
    const pick=mixHand(waist,lead,smooth(.50+.63*d*choose));
    const cheek=hand(.56*d,.34+.09*d*hip,.56,.38*d,.98,"spread");
    const join=hand(.13*d,.02,.74,.74*d,.78,"palm");
    const flourish=hand(.98*d,.44+.13*d*hip,.35,-d*1.06,1,"spread");
    let h=mixHand(sweep,measure,tall);
    h=mixHand(h,pick,point);
    return mixHand(h,mixHand(mixHand(cheek,join,heart),flourish,fan),frame);
  };
  const feet=d=>{
    // A wide, grounded opening. Draw one toe in, then change feet twice.
    const side=d<0 ? 0:2;
    const touch=accent(5+side,.69,.67)+accent(9+side,.63,.69)+accent(13+side,.63,.68);
    const toe=max(0,-d*hip);
    return foot(d*(.405-.217*touch),.085*touch+.04*step*toe,.035+.19*touch,
      d*(.27-.53*touch),-.12*d*toe,.28*toe+.23*touch,.18*d*hip-.36*d*touch);
  };
  return {arms,feet};
}
