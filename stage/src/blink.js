import {MOVE,fract} from "./program.js";

// Each cue is the middle of a blink, in beats. Keep the two handoffs
// mirrored. A second, free-running blink here would cause a double flash.
const cues=new Map([
  ["love-options",[7,15,22,28,35.27,43,52.6,60,68,75.42]],
  ["shoulder",[4.5,11.5]],
  ["happy",[.12]],["rely",[1.92]],["flat",[1.44]],
]);
const closedFor=.124;
export const glintDuration=.36;

// The eyelid and the highlight share one clock. The catchlight starts on
// the first open frame, even after a seek or on a slower desktop WebP.
export function eyeFrame(p,id,seconds) {
  // A sustained expression (wiping tears, curling up) isn't a wink.
  if(p.blink>.56) return {closed:true};
  const beats=cues.get(id);
  let sinceOpen,side;
  if(beats) {
    const beatLength=60/MOVE.get(id).bpm;
    const i=beats.findIndex(b=>(p.beat-b)*beatLength-closedFor/2<glintDuration);
    if(i<0) return {closed:false};
    sinceOpen=(p.beat-beats[i])*beatLength-closedFor/2;
    side=i%2?-1:1;
  } else {
    const phase=seconds*.245+.15+closedFor*.245/2;
    sinceOpen=fract(phase)/.245-closedFor;
    side=Math.floor(phase)%2?1:-1;
  }
  if(sinceOpen<0) return {closed:sinceOpen>=-closedFor};
  if(sinceOpen>=glintDuration) return {closed:false};
  return {closed:false,age:sinceOpen,side};
}
