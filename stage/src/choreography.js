import { TAU, smooth, lerp, fract, keys, pulse, flight } from "./program.js";

const { sin, cos, abs, max } = Math;
// Positions use a right-handed stage in metres (x right, y up, z toward you).
// Arms are targets relative to chest, feet describe ground contacts. The rig
// solves elbows and knees separately, so a planted foot stays on the floor.
const hand = (x, y, z, roll = 0, open = .35, grip = "palm", pitch = 0) =>
  ({ x, y, z, roll, open, grip, pitch });
const foot = (x, lift = 0, z = 0, yaw = 0, roll = 0, toe = 0, knee = 0) =>
  ({ x, lift, z, yaw, roll, toe, knee });

export function pose(id, bar, who = "fangkong") {
  const t = fract(bar), a = t * TAU;
  const s = sin(a), c = cos(a), s2 = sin(2*a), c2 = cos(2*a);
  const s4 = sin(4*a), c4 = cos(4*a);
  const hit = (1+c4)/2;
  const groove = (1-c2)/2;
  const snap = Math.tanh(s * 3);
  const k = (...v) => keys(t, v);
  const tap = (b, w = .08) => pulse(t, b, w);
  const p = {
    x: 0, y: 0, z: 0, sway: .06*s, dip: .07*hit, hip: 0, chest: 0,
    lean: 0, yaw: 0, roll: 0, neck: 0, nod: .055*hit, look: .12*s,
    tilt: .065*s, shrug: 0, gaze: 0, smile: .1, blink: 0,
    arms: [], feet: [], phase: a, prop: null,
  };
  let arms = d => hand(.61*d, -.54, .26, -.5*d, .35);
  let feet = d => foot(.28*d, 0, .04, d*.15);
  switch (id) {
    case "kemu3": {
      const w = k(0, -.84, -1, -.65, 0, .84, 1, .65);
      p.sway = .24*w;
      p.dip = .08 + .15*hit + .04*groove;
      p.hip = -.24*w;
      p.yaw = .35*w;
      p.roll = -.16*w;
      p.look = .34*w;
      p.tilt = .10*w;
      p.shrug = .06*s2;
      arms = d => {
        const crossed = 1 - abs(w);
        return hand(.61*w - d*.18*crossed + d*.075*groove, .07 + .22*d*w + .10*s4,
          .63 + d*.12*c, -1.4*w + .8*d, .94, "point");
      };
      feet = d => {
        const flip = max(0, -d*w), twist = max(0, -s2);
        return foot(d*(.24 + flip*(.18+.14*twist)), .035*flip,
          .05 + flip*(.22+.14*twist), d*(.26 - .88*flip), d*.82*flip,
          flip*(.22+.43*twist), -d*.46*flip);
      };
      break;
    }
    case "flower":
      p.sway = .09*s; p.yaw = .15*s; p.tilt = -.12*s;
      p.nod = -.035 + .06*c2; p.shrug = .05*s2;
      arms = d => hand(.105*s + d*.147*c2, -.005 + d*.15*s2, .69 + d*.077*sin(a*2+.45),
        2*a - d*Math.PI/2, .99, "spread", .47*d*s2);
      break;
    case "qinghai":
      p.sway = .27*s; p.dip = .10+.12*hit; p.hip = .43*s; p.roll = .22*s;
      p.yaw = -.62*s; p.look = -.32*sin(a-.3); p.tilt = -.29*s; p.shrug = .12*c;
      arms = d => hand(.7*d + .38*sin(a-.45), .1 + .56*d*sin(a-.58) - .12*c4,
        .40+.21*d*c, -.92*d + .48*s2, .8);
      feet = d => foot(.39*d, .11*max(0, -d*s), .04, d*.36, 0, .28*max(0, -d*s));
      break;
    case "xian": {
      const lock = keys(t, [-1,-1,0,1,1,1,0,-1], .57);
      const punch = keys(t, [0,1,0,.55,0,1,0,.55], .42);
      p.sway = .16*lock; p.yaw = -.34*lock; p.lean = .11*punch;
      p.dip = .16*hit; p.look = -.46*lock; p.tilt = -.08*lock;
      arms = d => hand(.43*d + .21*lock, .16 + .3*d*lock - .25*punch,
        .33 + .54*punch, d*(1.57-1.57*punch), 0, "fist");
      break;
    }
    case "electric":
      p.sway = .095*s2; p.dip = .40*hit; p.hip = .23*s2; p.lean = .25*hit;
      p.nod = -.26*hit; p.shrug = .1*s4; p.gaze = .7; p.smile = .56;
      arms = d => hand(d*(.86+.17*hit), -.39+.54*hit, .24+.17*hit,
        -d*(1.1+.5*hit), 1, "spread", 1.12);
      feet = d => foot(.48*d, 0, .04, d*.6, 0, 0, d*.28*hit);
      break;
    case "sad":
      p.sway = .17*s; p.dip = .1+.15*groove; p.lean = .25+.11*s;
      p.nod = .32+.12*s2; p.tilt = .25*s; p.blink = .78+.21*hit; p.smile = -.7;
      arms = d => {
        const wipe = smooth(.5-.68*d*s);
        return hand(d*(.55 - wipe*(.27+.06*s4)), -.6+1.09*wipe, .28+.44*wipe,
          -.9*d, .15, "fist");
      };
      feet = d => foot(d*.18, 0, d*.06, -.27*d);
      break;
    case "farewell": {
      const release = k(0,0,.04,.95,1,1,.77,.1);
      p.yaw = -.52*release; p.look = .57*release; p.lean = .12*(1-release);
      p.sway = -.15*release; p.tilt = .11*c; p.smile = -.38;
      arms = d => hand(d*(.08+.78*release), .06 + release*(d>0 ? .41+.09*s4 : -.48),
        .68-.32*release, d*(.56+release*(.6*s4-.9)), .8, "spread");
      feet = d => foot(d*(.19+.13*release), 0, d*.2*release, d*.13-.44*release);
      break;
    }
    case "happy": {
      const j = flight(t*2);
      p.y = .39*j; p.dip = .24*(1-j); p.roll = -.12*s; p.smile = .9;
      p.tilt = -.21*s; p.blink = .94*tap(.03);
      arms = d => hand(d*(1.06*j-.15), -.18+.96*j, .60-.35*j, -.68*d, 1, "spread");
      feet = d => foot(d*(.26+.24*j), .12*j, -.22*j, d*.35, d*.38*j, .6*j);
      break;
    }
    case "caucasus":
      p.x = .24*s; p.yaw = .46*s; p.look = .36*s; p.dip = .10*hit;
      p.y = .105*flight(t*4); p.nod = -.13;
      arms = d => {
        const side = smooth(.5+.73*d*s);
        return hand(d*(1.37*side-.11), .03+.065*side, .56-.54*side, -d*1.55, .65);
      };
      feet = d => foot(.15*d + .18*s2, .21*max(0,-d*s2), d*.29*c2, .22*d, 0, .39+.35*d*c2);
      break;
    case "tipsy":
      p.x = .34*s; p.sway = .13*sin(a+.67); p.dip = .12+.13*groove;
      p.roll = -.51*sin(a+.4); p.lean = .19*c; p.tilt = -.39*sin(a-.55);
      p.look = -.27*c; p.blink = .35; p.smile = .56;
      arms = d => hand(.87*d + .23*sin(a-.8), -.15+.40*d*c, .28+.16*s2, -d*1.8, .83);
      feet = d => foot(.29*d-.17*s, .22*max(0,d*c), .26*d*c, .38*d+.31*s);
      break;
    case "laser":
      p.sway = .13*s2; p.dip = .12*hit; p.hip = .24*s2;
      p.look = .5*snap; p.tilt = -.12*s2; p.yaw = .21*snap;
      arms = d => hand(.63*d + .21*snap, .16+.63*d*snap*c2, .45-.12*d*snap,
        -d*1.55+.9*snap*c2, .9, "point");
      break;
    case "shadow":
      p.sway = .31*s; p.dip = .17+.11*c2; p.hip = .47*s; p.yaw = -.46*s;
      p.look = -.31*c; p.roll = .14*s; p.tilt = .20*sin(a-.4);
      arms = d => hand(.37*d+.55*sin(a-.63), .06+.23*d*c2, .59+.22*d*cos(a-.63),
        1.7*sin(a-1), .79);
      feet = d => foot(.36*d, .07*max(0,-d*s), d*.05, d*.16+.3*s);
      break;
    case "shoulder": {
      const drive = tap(.285,.13), load = tap(.115,.105), bump = tap(.685,.14);
      const shove = drive+.86*bump;
      p.x = .33*shove-.14*load; p.sway = .17*shove;
      p.yaw = -.65-.85*shove+.43*load; p.hip = -.39-.32*shove;
      p.roll = -.13-.40*shove; p.shrug = .24*shove;
      p.dip = .13+.19*load-.09*shove; p.tilt = .15+.19*shove; p.look = .17+.28*shove;
      arms = d => hand(.22*d, -.36+.19*shove, .45+.13*d, -.55*d, .1, "fist");
      feet = d => foot(.38*d-.27*shove, .14*max(0,-d)*shove, .15*d, -.34+.16*d);
      break;
    }
    case "seaweed":
      p.sway = .23*s; p.hip = .3*s; p.roll = .28*sin(a-.6); p.tilt = .19*sin(a-1.2);
      p.shrug = .1*c; p.dip = .14*groove;
      arms = d => hand(d*.84+.32*sin(a-1.64), .95+.16*d*sin(a-.87),
        .49+.09*d*c, -.94*sin(a-2.03)-d*.2, 1, "spread");
      feet = d => foot(.38*d, 0, 0, .29*d);
      break;
    case "horse": {
      const j = flight(t*4), whip = smooth(-2*s);
      p.y = .21*j; p.dip = .11+.13*(1-j); p.sway = .10*s2;
      p.nod = .12*hit; p.tilt = .1*s;
      arms = d => {
        if (d<0) return hand(.12, -.16+.19*hit, .66, -1.26, .07, "fist");
        return hand(lerp(-.12,.79+.235*c4,whip), lerp(-.14+.19*hit,.91+.21*s4,whip),
          lerp(.54,.49,whip), 1.27-whip*1.55, .07, "fist");
      };
      feet = d => foot(.39*d, j*max(0,d*s2)*.15, .09+.18*d*s2, d*.46, 0, .22*j, .19*d);
      break;
    }
    case "shuffle":
      p.x = .18*s; p.yaw = .69*snap; p.hip = p.yaw; p.look = .42*snap;
      p.y = .07*flight(4*t); p.lean = .16; p.dip = .1*hit;
      arms = d => hand(d*.5, -.33+.3*d*s2, .17+d*.5*s2, -.48*d, .12, "fist");
      feet = d => {
        const knee = max(0,-d*s2);
        return foot(.2*d+.33*d*c2*snap, .47*knee, .04+.43*d*c2,
          .22*d+.65*snap, 0, .64*knee, .18*snap*knee);
      };
      break;
    case "butterfly":
      p.dip = .11+.13*hit; p.nod = .04-.1*c2; p.sway = .12*s;
      arms = d => hand(d*(.77+.37*s2), .08+.47*sin(a*2-.38), .26-.17*s2,
        -d*(.9+.64*s2), 1, "spread");
      feet = d => foot(d*(.31+.12*c2), .075*max(0,d*s2), .05,
        d*(.09+.87*s2), -.17*d*s2, .24*c2, d*.34*s2);
      break;
    case "shimmy":
      p.shrug = .20*s4; p.yaw = .20*c4; p.sway = .035*s; p.dip = .055*groove;
      p.look = 0; p.tilt = 0; p.nod = 0; p.gaze = .9; p.smile = 0;
      arms = d => hand(.53*d, -.51+.19*d*s4, .18-.16*d*c4, -.51*d, .18);
      break;
    case "leek":
      p.prop = "leek"; p.roll = -.11*s2; p.sway = .14*s; p.nod = .16*c2;
      p.tilt = -.17*s2; p.look = .38*s2; p.smile = .6;
      arms = d => d<0 ? hand(-.44,-.47,.24,.85,.17,"fist") :
        hand(.49+.36*s2,.04+.29*c2,.83,-1.27*sin(2*a-.2),.04,"fist");
      break;
    case "crab":
      p.x = -.52*c; p.sway = .05*s4; p.dip = .27+.12*hit;
      p.roll = -.11*s2; p.look = .39*snap; p.smile = .45;
      arms = d => hand(d*(.88+.12*d*s2), .29+.18*d*s2, .32, -.51*d,
        (1+sin(4*a+.5*d))/2, "claw");
      feet = d => foot(d*.44+.18*d*s2, .17*max(0,d*c2), 0, d*.54, 0, 0, .25*d);
      break;
    case "chick": {
      const flaps = .5-.5*cos(6*a);
      p.dip = .12+.105*flaps; p.y = .07*flight(t*6); p.lean = .16;
      p.nod = .23*flaps; p.neck = .13*flaps; p.sway = .15*s2; p.smile = .44;
      arms = d => hand(d*(.37+.31*flaps), -.39+.34*flaps, .24-.24*flaps, 2.2*d, .14);
      feet = d => foot(.23*d, .23*max(0,d*s2), .12*d*c2, d*.1, 0, .34);
      break;
    }
    case "axe": {
      const chop = keys(t,[0,0,1,1,0,0,1,1],.27);
      p.sway = .25*c; p.yaw = .62*c; p.roll = -.28*c; p.look = .41*c;
      p.dip = .24*chop; p.lean = .26*chop; p.shrug = -.12*c;
      arms = d => hand(.61*c+.085*d, .49-.95*chop+.06*d, .64+.05*d, .78*c, .34);
      feet = d => foot(d*.42, 0, .09*d, d*.31+.22*c);
      break;
    }
    case "cement": {
      const stamp = tap(.25)+tap(.75);
      p.sway = .21*s; p.dip = .12+.29*stamp; p.lean = .18+.23*stamp;
      p.nod = .17*stamp; p.yaw = -.34*c; p.tilt = -.19*s;
      arms = d => hand(.25*d+.45*s2, -.31-.35*stamp, .51+.31*c2, 2.3*d, .1, "fist");
      feet = d => foot(.44*d,.42*max(0,d*c)**2,.17*max(0,d*c),d*.4,0,.29*max(0,d*c));
      break;
    }
    case "island":
      p.x = .52*s; p.sway = -.09*s2; p.roll = -.12*c; p.hip = .12*c;
      p.dip = .13*hit; p.yaw = .46*c; p.look = -.31*c;
      arms = d => hand(.67*c+.24*d, -.10+.26*d*s2, .54+.22*c4, -1.6*c, .95, "spread");
      feet = d => foot(.24*d+.12*s4, .14*max(0,d*c4), .06*d, .21*c);
      break;
    case "rely": {
      const cheek = smooth(.61-.58*c);
      p.hip = .49*s; p.roll = -.17*s; p.sway = .23*s; p.dip = .11+.12*groove;
      p.tilt = -.29*s; p.smile = .47; p.blink = .8*tap(.48);
      arms = d => hand(.46*d-.14*s, -.27+.65*cheek, .48+.07*cheek,
        d*(.83-.98*cheek), .96, "spread");
      feet = d => foot(.24*d,.15*max(0,d*s2),.24*d*s,.08*d+.18*s);
      break;
    }
    case "xuka": {
      const j = keys(t,[1,-1,1,1,-1,1,-1,-1],.22);
      p.sway = .24*j; p.hip = .39*j; p.roll = .15*j; p.tilt = -.12*j;
      p.dip = .17*hit; p.lean = -.11*hit;
      arms = d => hand(.67*d, .24+.07*d*j, .43, -.21*d, .89, "thumb");
      feet = d => foot(.36*d, .12*max(0,-d*j), .05, .3*d, 0, .12*max(0,-d*j));
      break;
    }
    case "daze":
      p.sway = .13*sin(a-.33); p.dip = .12+.05*c2; p.look = .41*sin(a-.81);
      p.tilt = -.14*s; p.gaze = .4; p.nod = .02;
      arms = d => {
        const reach = .5-.5*d*c;
        return hand(d*(.58-.37*reach)+.29*s2*reach, -.45+.53*reach,
          .29+.57*reach, -1.65*sin(2*a+.55), .65,"palm",1.06*reach);
      };
      break;
    case "shrimp": {
      const curl = k(.98,1,.13,.24,.93,1,0,.08);
      p.dip = .36*curl; p.lean = .66*curl-.08; p.nod = .37*curl; p.y = .16*(1-curl);
      p.blink = .85*curl; p.smile = .5*(1-curl);
      arms = d => hand(d*(.99-.87*curl), .34-.86*curl,.23+.34*curl,
        d*(1.4*curl-1.37), 1-curl, "palm",1-curl);
      feet = d => foot(d*(.44-.21*curl), .08*(1-curl), .06, .37*d);
      break;
    }
    case "taxi": {
      const hail = smooth(.72-.73*c);
      p.sway = -.28*hail; p.roll = .24*hail; p.look = -.71*hail; p.tilt = .14*hail;
      p.neck = .14*hail; p.dip = .06+.11*hit; p.yaw = -.36*hail;
      arms = d => d<0 ?
        hand(-.64-.29*hail+.12*s4*hail,-.36+1.04*hail,.4,.71*hail+.64*s4*hail,.98,"spread") :
        hand(.45,-.43,.23,.71,.32);
      feet = d => foot(.32*d,0,.05-.14*d*hail,d*.16-.44*hail);
      break;
    }
    case "flat": {
      const flat = keys(t,[0,0,0,1,.86,.98,.27,0],.26);
      p.sway = -.25*flat; p.dip = .09+.29*flat; p.roll = .44*flat;
      p.tilt = -.24*flat; p.nod = .15*flat; p.blink = tap(.36); p.yaw = .32*s2;
      arms = d => hand(.34*d,.22*d*s2-.07,.72,-1.25*d+.65*s2,0,"fist");
      feet = d => foot(.33*d, d>0 ? .22*flat : 0,.04,.09*d,-.28*flat,0,-.20*flat);
      break;
    }
    case "jiatong":
      p.sway = .24*s2; p.roll = .17*s2; p.dip = .13*hit; p.hip = .41*s2;
      p.look = .20*s; p.nod = .13*c2;
      arms = d => {
        const wave = smooth(.5+d*s*1.72);
        return hand(d*(.39+.35*wave)+.31*s2*wave, -.49+(.66+.24*c2)*wave,
          -.36+.95*wave, d*(1-1.5*wave)+.82*s2, .23+.72*wave,"spread");
      };
      break;
    case "guoma": {
      const knock = keys(t,[1,-1,1,0,-1,1,-1,0],.45);
      p.sway = .15*c2; p.hip = -.32*knock; p.dip = .16*hit; p.chest = .11*c4;
      p.shrug = .14*knock; p.yaw = .34*knock; p.look = -.18*knock; p.nod = .14*hit;
      arms = d => hand(.33*d-.11*knock, .05+.24*d*knock, .58+.22*d*knock,
        .82*d+.48*knock, .04, "fist");
      break;
    }
    default: throw new RangeError("未知舞步 " + id);
  }
  // The same downbeat, with different weight and secondary motion per calf.
  if (who === "dozy") { p.nod += .11; p.blink = max(p.blink,.52*tap(.74,.16)); }
  if (who === "groove") { p.hip += .19*s2; p.sway += .06*s2; }
  if (who === "bw-blank") p.tilt += .18+.07*s;
  if (who === "fangkong") p.nod -= .09;
  if (who === "highland") { p.dip *= 1.09; p.nod += .08*c2; }
  if (who === "interactive") p.gaze = .86;
  p.arms = [-1,1].map(arms);
  p.feet = [-1,1].map(feet);
  return p;
}

// A pounce is an additive pose, not a different dance. Keep the running
// clock and footwork intact, tuck both ankles, reach forward, absorb the landing.
export function reach(p, progress) {
  if (progress <= 0 || progress >= 1) return p;
  const jump = flight(progress, .18, .83);
  const tuck = pulse(progress,.13,.13) + .72*pulse(progress,.845,.155);
  const near = smooth((progress-.16)/.24) * smooth((.845-progress)/.27);
  p.dip = p.dip*(1-near) + .3*tuck;
  // Fold the dance's own jump into the launch, so two simultaneous leaps
  // never push the horns through the outer edge of the transparent surface.
  p.y = p.y*(1-.89*near)+.47*jump;
  p.x *= 1-.5*near;
  p.sway *= 1-.46*near;
  p.lean = lerp(p.lean,.45,near);
  p.nod = lerp(p.nod,-.04,near);
  p.neck += .13*near;
  p.tilt = lerp(p.tilt,.21*cos(TAU*progress),near);
  p.yaw *= 1-near; p.look *= 1-near; p.roll *= 1-near;
  p.smile = lerp(p.smile,.85,near);
  p.heart = near;
  p.reach = near;
  p.blink = max(p.blink,.72*tuck);
  p.arms.forEach((h,i) => {
    const d = 2*i-1;
    const out = hand(d*.79,.22+.11*d*sin(TAU*progress),.99,-d*.67,1,"spread");
    // A flower hand can be several rotations past zero when the pounce begins.
    // Maintain its orientation across the loop point as the palm turns out.
    const turn = out.roll-h.roll;
    h.roll += Math.atan2(sin(turn),cos(turn))*near;
    for (const key of ["x","y","z","open","pitch"]) h[key] = lerp(h[key],out[key],near);
    if (near>.3) h.grip = "spread";
    p.feet[i].z -= .24*near;
    p.feet[i].lift += .12*near;
    p.feet[i].toe += .45*near;
  });
  return p;
}
