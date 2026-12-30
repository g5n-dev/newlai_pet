import { MOVES, smooth } from "../src/program.js";

// Each routine gets a complete four-beat phrase. The signature moves receive
// an encore, and the dives each have their own pickup instead of hiding a beat.
const repeats = new Set(["kemu3","flower","electric","shadow","shuffle","horse"]);
const fly = new Set(["flower","happy","shoulder","shimmy","island","shrimp","guoma"]);
const close = new Set(["kemu3","electric","caucasus","laser","seaweed","chick","xuka","taxi"]);
export const width = 192, height = 208, columns = 8, rows = 17;
export const slots = [4,4,4,4,4,4,4,4,4,8,8,4,4,4,4,4,4];
export const phases = [
  [0,1,2,4], [0,2,4,6], [0,2,4,6], [0,1,2,3],
  [0,1,2,4], [0,2,4,7], [0,2,3,5], [0,1,3,4], [0,1,3,4],
];
// V3 drag headings are clockwise from the top, positive z faces the user.
export const directions = new Map([[1,90],[2,270],[11,0],[12,180],[13,45],[14,315],[15,135],[16,225]]);
// The two lateral runs retain their own footwork. Four clean silhouettes
// are used on each of the six other native v3 drag headings.
export const drag=new Map([
  [11,["seaweed",[0,.25,.5,.75]]],
  [12,["electric",[0,.125,.25,.375]]],
  [13,["horse",[.54,.65,.78,.9]]],
  [14,["taxi",[.05,.26,.39,.62]]],
  [15,["shoulder",[1.875,2,2.15,2.375]]],
  [16,["laser",[.125,.25,.625,.75]]],
]);

export function score(fps=10) {
  let cursor=0;
  const frames=[], tracks=[];
  const cut=(seconds, n, sample) => {
    const start=cursor;
    for(let j=0;j<n;j++) {
      const ms = Math.round(seconds*1000*(j+1)/n) + start - cursor;
      frames.push({ms, at:cursor, ...sample(j/n)});
      cursor+=ms;
    }
  };
  const original=(row,columns,seconds,id,bar=0)=>cut(seconds,columns.length,t=>({
    id,bar:bar+t,original:[row,columns[Math.round(t*columns.length)]],pounce:0,lift:0,
  }));
  original(0,[0,1,2,3,4,5],1.35,"idle");
  for (const [k,m] of MOVES.entries()) {
    const {id,bpm,name,effect} = m;
    const start=cursor, first=frames.length, bars=repeats.has(id)?2:m.bars;
    const barSec=240/bpm;
    // Count in whole beats to keep the toe rolls and hand accents on the grid.
    const samples=Math.max(id==="flower"||id==="chick"?24:16,Math.round(fps*barSec/4)*4);
    const next=MOVES[(k+1)%MOVES.length].id;
    for(let i=0;i<bars;i++) {
      if(id==="kemu3" || id==="flower") {
        const cols=id==="flower"?[0,1,2,3,4,5,0,1,2,3,4,5]:[0,1,2,1,3,4,5,4];
        original(id==="kemu3"?8:7,cols,barSec,id,i);
        continue;
      }
      // Even subdivisions capture the ball's floor contacts, and each
      // touch and rebound in the two opening eight-counts of Love Options.
      const count=id==="shoulder" ? Math.max(i===0?32:24,samples) :
        id==="love-options" && i<4 ? Math.max(24,samples) : samples;
      cut(barSec,count,t=>({
        id,bar:i+t,effect,pounce:0,
        lift:close.has(id) && i===bars-1 ? .61*smooth((t-.39)/.24)*smooth((.98-t)/.23):0,
        next,transition:i===bars-1 && !fly.has(id) ? smooth((t-.915)/.14):0,
      }));
    }
    let dive=null;
    if(fly.has(id)) {
      dive=cursor;
      original(4,[0,1,2,3,1,4],1.04,id,bars);
    }
    tracks.push({id,name,bpm,start,end:cursor,first,endFrame:frames.length,bars,dive,effect});
  }
  return {tracks, frames, durationMs:cursor};
}
