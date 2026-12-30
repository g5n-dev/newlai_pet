import {TAU,smooth,lerp,keys} from "./program.js";
import {hand,foot,phrase,mixHand} from "./phrases.js";

const {abs,sin,cos,PI,max,min}=Math;
// The calf faces the viewer. Its right arm is on the left of the screen.
// Times are zero-based beats. One pickup and one answer precede the chorus.
const R=-1,L=1;
const palm=(x,y,z,roll,pitch=0)=>hand(x,y,z,roll,1,"spread",pitch);
const point=(x,y,z,roll)=>hand(x,y,z,roll,1,"point");
const waist=d=>hand(.50*d,-.28,.31,d*.62,.24,"fist");
const chest=d=>hand(.312*d,-.13,.61,d*.94,.32,"fist",.23);
const collar=d=>hand(.32*d,.01,.57,d*.86,.32,"fist");
const cheek=d=>palm(.53*d,.27,.54,d*.50);
const open=d=>palm(.62*d,.04,.41,-1.05*d,.48);
const fan=d=>palm(.74*d,.32,.30,-.87*d);
const high=d=>palm(.79*d,.79,.32,1.24*d,.30);
const low=d=>palm(.56*d,-.36,.30,-2.4*d);
const crown=d=>palm(.67*d,.72,.30,.51*d);
const heart=d=>hand(.324*d,-.11,.65,.49*d,.82);
const out=d=>point(.74*d,.32,.43,-1.16*d);
const lift=d=>point(.67*d,.64,.39,-.39*d);
const listen=d=>palm(.72*d,.54,.36,-.23*d);
const toss=d=>palm(.69*d,.39,.39,-1.64*d,.50);
const reach=d=>palm(.64*d,-.29,.49,-1.52*d,.40);
const flick=d=>palm(.58*d,-.07,.45,-1.93*d,.63);
const wrist=d=>hand(.33*d,.01,.59,1.86*d,.34,"fist",.19);
const dip=d=>palm(d*.36,-.43,.47,d*2.75);
const frame=d=>point(.50*d,.28,.58,d*.61);

// Hand paths are authored on the beat and the offbeat. Passing a single
// shape means both paws. Overlapping reach and recovery keep each gesture
// legible even with the short forearms of the original artwork.
const track=[];
function cue(beat,right,left=right) {
  track.push([beat,typeof right==="function"?right(R):right,typeof left==="function"?left(L):left]);
}
for(const [start,d] of [[0,R],[8,L]]) {
  const side=(t,a,b)=>d===R?cue(start+t,a,b):cue(start+t,b,a);
  side(0,collar,waist);
  side(.58,palm(d*.51,-.16,.49,-d*1.21),hand(-d*.48,.03,.49,-d*1.35,.34,"fist"));
  side(1.26,reach,wrist);
  side(3.1,reach,wrist);
  side(4.75,reach,wrist);
  side(5.35,flick,collar);
  side(6,open,waist);
  side(6.65,cheek,waist);
  side(7.28,collar,chest);
}
cue(16,chest);
cue(16.56,palm(-.70,.12,.56,.48),palm(.70,.12,.56,-.48));
cue(17,crown);
cue(17.6,fan);
cue(18,open);
for(const b of [18,20,22]) {
  cue(b+.42,flick);
  cue(b+1,chest);
  cue(b+1.44,collar);
  cue(b+2,open);
}
cue(24.5,low,open);
cue(25,open,chest);
cue(25.55,collar,open);
cue(26,chest,flick);
cue(26.5,open,low);
cue(27,flick,chest);
cue(27.55,collar);
cue(28,waist,lift);
cue(28.72,waist,out);
cue(29.36,waist,cheek);
cue(30,open,collar);
cue(31,chest);
cue(31.5,toss,waist);
// Suggest the overhead flicks next to the ear, within the calf's reach.
cue(32,high,waist);
cue(32.48,palm(-.70,.90,.34,-1.19,.65),waist);
cue(33,high,waist);
cue(33.46,palm(-.74,.87,.31,-1.13,.51),waist);
cue(34,palm(-.79,.69,.34,-.63),waist);
cue(34.64,listen,waist);
cue(35.6,listen,chest);
cue(36,cheek,chest);
cue(36.6,open,collar);
cue(37,out,waist);
cue(37.65,frame,waist);
cue(38,collar,open);
cue(39,waist,out);
cue(39.45,waist,frame);
// Drop into bent knees, pressure through the opposite heel, then rise.
cue(40,chest);
cue(41,dip);
cue(41.66,low);
cue(42,chest,low);
cue(42.6,low,chest);
cue(43,dip);
cue(44,waist);
cue(44.7,open,waist);
cue(45,flick,open);
cue(45.52,collar,flick);
cue(46,chest);
cue(46.5,open);
cue(47,collar);
cue(47.48,cheek);
cue(48,fan);
cue(48.58,toss,waist);
cue(49,high,waist);
cue(49.55,open,chest);
cue(50,waist,toss);
cue(51,waist,high);
cue(51.49,chest,open);
cue(52,collar);
cue(52.55,palm(-.31,.12,.66,-.46),palm(.32,-.32,.54,.46));
cue(53,cheek);
cue(53.57,crown);
cue(54,fan);
cue(55,open);
cue(55.57,low);
// Turn through the hips, look back, step across and unwind.
cue(56,waist,open);
cue(57,waist,reach);
cue(57.63,waist,flick);
cue(58,low,collar);
cue(58.61,dip);
cue(59,waist,cheek);
cue(59.5,collar,frame);
cue(60,open,waist);
cue(61,reach,waist);
cue(61.6,flick,waist);
cue(62,collar,low);
cue(62.62,dip);
cue(63,cheek,waist);
cue(63.5,frame,collar);
cue(64,lift,waist);
cue(64.64,out,waist);
cue(65,frame,chest);
cue(65.56,open,chest);
cue(66,waist,lift);
cue(66.64,waist,out);
cue(67,chest,frame);
cue(67.55,chest,open);
cue(68,collar);
cue(68.54,low);
cue(69,frame);
cue(70,crown);
cue(70.66,fan);
cue(71,open);
cue(71.56,waist);
cue(72,waist,listen);
cue(72.62,chest,cheek);
cue(73,open,frame);
cue(73.65,toss,collar);
cue(74,cheek);
cue(74.66,collar);
cue(75,heart);
cue(75.75,heart);
cue(76.5,fan);
cue(77,open);
cue(77.52,low);
cue(78,listen,waist);
cue(79,cheek,waist);
cue(80,collar,waist);

function handsAt(b,trace) {
  const j=track.findIndex(([at])=>at>b);
  const from=track[j-1],to=track[j],t=smooth((b-from[0])/(to[0]-from[0]));
  return d=>{
    const k=d===R?1:2;
    const a=from[k],z=to[k];
    const h=mixHand(a,z,t);
    // Avoid a reverse full revolution when a palm rolls past ±π.
    h.roll=a.roll+t*Math.atan2(sin(z.roll-a.roll),cos(z.roll-a.roll));
    if(trace) {
      const {side,weight,along,air}=trace;
      const roll=d===side ? -PI/2+.023*(1-air) : 1.91-.18*along-.21*air;
      h.roll=lerp(h.roll,d*roll,weight);
    }
    return h;
  };
}

// Side, depth and turnout only change while a hoof is off the floor.
// Each row is a landing beat, x (out from centre), depth, turnout and lift.
const steps=[
  [[0,.28,.04,.18,0],[1.35,.46,.12,.44,.18],[7.1,.19,.2,-.28,.14],
   [14.4,.41,.04,.34,.16],[17,.45,.04,.28,.08],[24.9,.15,.23,-.25,.18],
   [26.1,.41,.03,.23,.14],[29,.10,.25,-.3,.13],[31.8,.44,.04,.24,.17],
   [35.8,.20,.22,-.3,.16],[36.95,.48,.03,.35,.13],[39.3,.26,.17,-.28,.12],
   [40.6,.44,.11,.33,.15],[45.5,.36,.03,.19,.14],[48,.06,.22,-.44,.16],
   [49.4,.39,.07,.31,.17],[52.5,.19,.22,-.21,.16],[54,.41,.05,.18,.17],
   [56.2,.13,-.19,-.52,.23],[57.8,-.05,.20,-.38,.2],[59.5,.43,.15,.42,.22],
   [62.6,.38,.05,.22,.12],[64.2,.49,.14,.44,.16],[65.6,.13,.22,-.46,.19],
   [67.4,.39,.08,.29,.14],[69.4,.22,.19,-.16,.14],[71,.41,.04,.18,.15],
   [74.3,.18,.15,-.14,.18],[77,.43,.07,.35,.17],[79.6,.28,.04,.18,.15]],
  [[0,.28,.04,.18,0],[5.7,.15,.24,-.31,.12],[9.35,.46,.12,.44,.18],
   [15.1,.19,.2,-.28,.14],[17,.45,.04,.28,.16],[26.9,.15,.23,-.25,.18],
   [28.1,.41,.03,.23,.14],[31.4,.21,.21,-.25,.11],[33.75,.35,.05,.17,.16],
   [37.4,.17,.22,-.29,.11],[39,.45,.04,.32,.18],[43.5,.41,-.02,.34,.12],
   [45,.17,.2,-.31,.18],[46.55,.39,.04,.23,.14],[50,.06,.22,-.44,.16],
   [51.4,.39,.07,.31,.17],[53.45,.19,.18,-.24,.15],[55,.41,.06,.27,.19],
   [58.6,.38,.06,.25,.12],[60.2,.13,-.19,-.52,.23],[61.8,-.05,.20,-.38,.20],
   [63.5,.43,.15,.42,.22],[65.2,.27,.06,.13,.12],[66.4,.49,.14,.44,.16],
   [67.8,.15,.22,-.46,.18],[69,.37,.05,.27,.15],[72.6,.14,.22,-.24,.15],
   [74,.36,.07,.23,.19],[76.5,.44,.04,.34,.15],[78.6,.28,.04,.18,.16]],
];
function stepAt(b,d,weight,trace) {
  const landings=steps[d<0?0:1];
  const i=landings.findIndex(([t])=>t>b);
  const a=i<0?landings.at(-1):landings[i-1],z=i<0?a:landings[i];
  const t=i<0?0:smooth((b-z[0]+.86)/.86),air=sin(PI*t);
  const toe=max(0,-d*weight);
  // A tiny heel lift and a shuffle keep the same stance as the flower roll.
  const shift=(k,rest,amount)=>lerp(rest,lerp(a[k],z[k],t),amount);
  const lift=trace?.lift[d<0?0:1]||0;
  return foot(d*shift(1,.28,.19),max(air*z[4]*.32,.055*lift),shift(2,.04,.26),
    d*shift(3,.12,.20),-d*(.026*toe+.041*air+.018*lift),.06*toe+.13*air+.14*lift,
    d*(.05*weight-.09*air-.11*lift));
}
const shifts=[
  0,-.44,-.74,-.45,-.85,-.57,-.83,-.11,
  0,.44,.74,.45,.85,.57,.83,.11,
  0,.12,-.9,.05,1,.07,-1,-.11,
  .98,.27,-.94,-.20,.8,.94,.23,-.57,
  -.76,-.24,-.78,-.4,.18,-.91,-.14,.86,
  .32,-.33,-.78,.62,.31,-.72,-.43,.59,
  .66,-.82,-.76,.9,.23,-.56,.49,.79,
  .91,.58,.96,.17,-.91,-.58,-.96,-.17,
  -.97,-.51,.84,.64,.28,-.81,-.32,.96,
  -.76,-.27,.81,.23,0,.48,-.44,-.62,
];

export function loveOptions(p,bar) {
  const {b,ramp,accent}=phrase("love-options",bar);
  const window=(a,z,width=.82)=>ramp(a-width,a)*(1-ramp(z,z+width));
  const weight=keys(b/80,shifts), trail=keys((b-.29)/80,shifts);
  const pulse=.5-.5*cos(TAU*b), wave=sin(PI*b/2);
  const sweep=window(17.6,27), tall=window(32,34), ear=window(34.65,35.7);
  const bow=accent(41,1.2,1.05)+accent(43,.76,.94);
  const pivot=window(56,58.62)-window(60,62.62);
  const glance=accent(58.7,.8,.77)-accent(62.7,.8,.77);
  const raise=accent(17,.83,.95)+accent(53.74,.75,1.02)+accent(70,.92,.9);
  const answer=accent(37,.6,1.2)-accent(39,.75,.94)+accent(64.5,.9,.76)-accent(66.5,.9,.76);
  const join=window(75,75.75,.73);
  const touch=b%8, side=b<8?R:L;
  const tap=b<16 ? side*smooth((touch-.04)/.79)*smooth((5.77-touch)/.98):0;
  let contact=0;
  let lead=0,follow=0;
  if(tap) {
    // All directions belong to the calf. First extend R, take L across
    // to R and draw it back towards L. Reverse both roles in the answer.
    // The step, small head accent and hip lift use the same beat envelope.
    const lift=[0,0];
    let along=0;
    for(const [k,part,strength] of [[2,.42,1],[3,.30,.81],[4,.28,1]]) {
      const t=touch-k;
      const hit=smooth(1-Math.abs(t)/.5);
      along+=part*smooth((t+.69)/.69);
      contact+=strength*hit;
      const shoe=k===3?-side:side;
      lift[(shoe+1)/2]+=strength*smooth(1-abs(t+.43)/.43);
    }
    lead=tap*(.5-along-.38*(contact-.5));
    follow=-tap*(contact-.5);
    p.trace={side,weight:abs(tap),cross:smooth((touch-.32)/.91),along,air:1-contact,lift};
    p.hike=-.068*tap*contact;
    p.chest=.058*contact*abs(tap);
  }
  const support=p.trace?lerp(weight,side*(.73-1.46*p.trace.along),abs(tap)):weight;
  p.sway=.096*support+.017*pivot+.112*follow-.037*lead;
  p.dip=lerp(.019+.035*pulse,.019+.052*contact,abs(tap))+.047*bow+.027*abs(glance)-.018*raise;
  p.hip=.119*support-.046*wave+.15*pivot+.33*follow-.10*lead;
  p.yaw=-.121*trail-.070*tap+.47*lead+.34*pivot-.16*answer+.07*sweep*wave;
  p.roll=.073*trail-.043*tap-.09*lead-.07*tap*contact+.056*ear-.066*glance-.04*answer;
  p.lean=.047*sin(PI*b)+.041*contact+.14*bow+.08*join-.06*raise+.085*abs(glance);
  p.shrug=.039*sin(PI*b/2)+.03*sweep*sin(PI*b)-.037*tap-.054*tall+.057*answer;
  p.tilt=.056*trail-.026*tap-.034*follow-.10*ear-.061*join+.073*glance+.06*accent(78.4,.7,.9);
  p.look=.042*trail+.07*lead+.058*follow-.15*tall-.18*answer-.14*glance;
  p.nod=lerp(.026*cos(PI*b),.051*contact,abs(tap))-.05*raise+.06*ear+.054*join+.081*bow-.04*abs(glance);
  p.smile=.57+.24*ear+.16*join;
  p.heart=join*.43;
  return {arms:handsAt(b,p.trace),feet:d=>stepAt(b,d,weight,p.trace)};
}
