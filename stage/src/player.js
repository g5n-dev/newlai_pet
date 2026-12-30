import { MOVE, MOVES, PETS, fract, smooth } from "./program.js";
import { Theatre } from "./scene.js";
import { lightStage } from "./lights.js";
import { ORIGINAL, ORIGINALS, OriginalCast } from "./originals.js";

export const APRON = 2.02;

function nextId(id,delta) {
  const playlist = ORIGINAL.has(id) ? ORIGINALS : MOVES;
  const i = playlist.findIndex(m => m.id === id);
  return playlist[(i+delta+playlist.length)%playlist.length].id;
}

export function advance(s,dt) {
  if(s.paused) return false;
  const elapsed=dt*s.rate;
  const duration=id=>ORIGINAL.has(id) ? ORIGINAL.get(id).length/1000 : 240/MOVE.get(id).bpm;
  s.time+=elapsed;
  s.bar+=elapsed/duration(s.id);
  const cut = Math.max(3, MOVE.get(s.id)?.bars ?? 1);
  if(!s.mix || s.bar<cut) return false;
  const excess=(s.bar-cut)*duration(s.id);
  s.id=nextId(s.id,1);
  s.bar=excess/duration(s.id);
  return true;
}

// One clock drives the formation, floor, lights and pounce. Background tabs and
// stopped frames have no timers. Manual pounces also work on a paused frame.
export class Player {
  constructor(surface, { desktop=false, atlases, onError=()=>{}, onChange=()=>{}, onFrame=()=>{} }={}) {
    this.surface = surface;
    this.desktop = desktop;
    this.onChange = onChange;
    this.onFrame = onFrame;
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)");
    this.state = {index:0,id:"kemu3",bar:0,time:0,rate:1,group:false,mix:false,
      effects:true,auto:!this.reduced.matches,paused:this.reduced.matches};
    this.container = document.createElement("div");
    this.container.className = "nl-layers";
    this.container.style.width = this.container.style.height = (APRON*100)+"%";
    this.container.setAttribute("aria-hidden","true");
    const layers = ["lights","cast","sparks"].map(name => {
      const canvas=document.createElement("canvas");
      canvas.className="nl-"+name;
      this.container.append(canvas);
      return canvas;
    });
    this.back = layers[0].getContext("2d");
    this.front = layers[2].getContext("2d");
    this.theatre = new Theatre(layers[1]);
    if(atlases) this.originals=new OriginalCast(atlases,()=>this.refresh(),onError);
    surface.append(this.container);
    this.last=0;
    this.shot=null;
    this.active=true;
    this.redraw = now => this.frame(now);
    this.observe = new ResizeObserver(()=>this.resize());
    this.observe.observe(surface);
    this.visibility = () => {
      this.last=0;
      if(document.hidden) this.stop();
      else if(this.active) this.refresh();
    };
    this.motion = e => this.set({auto:false,paused:e.matches});
    document.addEventListener("visibilitychange",this.visibility);
    this.reduced.addEventListener("change",this.motion);
    layers[1].addEventListener("webglcontextlost",e=>{
      e.preventDefault(); this.lost=true; this.stop();
    });
    layers[1].addEventListener("webglcontextrestored",()=>{
      this.lost=false; this.refresh();
    });
    this.resize();
  }

  resize() {
    const width = this.surface.clientWidth, height=this.surface.clientHeight;
    if(!width || !height || !this.active) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.8);
    this.theatre.resize(width,height,dpr,APRON);
    const density = Math.min(dpr,1700/(width*APRON),1340/(height*APRON));
    for (const ctx of [this.front,this.back]) {
      ctx.canvas.width = Math.round(width*APRON*density);
      ctx.canvas.height = Math.round(height*APRON*density);
      ctx.setTransform(density,0,0,density,0,0);
    }
    this.refresh();
  }
  set(update) {
    const s = this.state;
    if (update.id!==undefined && !MOVE.has(update.id) && !(this.originals && ORIGINAL.has(update.id))) return;
    if (update.index!==undefined && !PETS[update.index]) return;
    if (update.id!==undefined || update.index!==undefined || update.paused!==undefined) {
      this.shot=null;
    }
    if (update.id!==undefined) s.bar=0;
    Object.assign(s,update);
    this.last=0;
    this.onChange(s);
    this.refresh();
  }
  step(delta) {
    this.set({id:nextId(this.state.id,delta)});
  }
  seek(beat) {
    const move=MOVE.get(this.state.id);
    if(!move || !Number.isFinite(beat) || beat<0 || beat>=move.bars*4) return;
    this.shot=null;
    this.set({bar:beat/4,time:beat*60/move.bpm});
  }
  jump(closeUp=false) {
    if (!this.active) return;
    this.closeUp=closeUp;
    this.shot=0;
    this.last=0;
    this.refresh();
  }
  stop() {
    cancelAnimationFrame(this.request);
    this.request=null;
  }
  frame(now, forced=false) {
    this.stop();
    if (!this.active || this.lost || document.hidden) return;
    const s=this.state;
    const gap=this.last ? now-this.last : 0;
    const interval=this.desktop && this.shot===null ? 1000/30 : 1000/60;
    if (!forced && gap>0 && gap<interval-.9) {
      this.request=requestAnimationFrame(this.redraw);
      return;
    }
    const dt=Math.min(Math.max(0,gap/1000),.085);
    this.last=now;
    if (advance(s,dt)) this.onChange(s);
    if(this.shot!==null) {
      this.shot+=dt/(this.closeUp ? 2.2 : ORIGINAL.has(s.id) ? .84 : 1.18);
      if(this.shot>=1) this.shot=null;
    }
    let pounce=this.shot??0, lift=0;
    if (this.shot!==null && this.closeUp) {
      lift=.95*smooth(this.shot/.19)*smooth((1-this.shot)/.23);
      pounce=0;
    } else if(s.auto && this.shot===null && !s.paused && s.id!=="ink-jumping") {
      ({pounce,lift}=cameraCue(s.id,s.bar));
    }
    const picture={...s,desktop:this.desktop,pounce,lift,effect:MOVE.get(s.id)?.effect};
    this.draw(picture);
    if(!s.paused || this.shot!==null) this.request=requestAnimationFrame(this.redraw);
  }
  draw(state) {
    const original=ORIGINAL.has(state.id);
    this.theatre.renderer.domElement.hidden=original;
    if(original) this.originals.draw(this.back,this.front,this.theatre,state);
    else {
      const items=this.theatre.render(state);
      lightStage(this.back,this.front,this.theatre,items,state);
    }
    const pop=state.pounce>0 || state.lift>.05 || state.id==="ink-jumping";
    this.surface.classList.toggle("nl-pop",pop);
    this.surface.classList.toggle("nl-dim",!state.effects);
    this.onFrame(fract(state.bar),pop,state);
  }
  refresh() { if (this.active) this.frame(performance.now(),true); }
  show(visible) {
    this.active = visible;
    this.last=0;
    if (visible) this.resize();
    else {this.shot=null; this.stop();}
  }
  dispose() {
    this.show(false);
    this.observe.disconnect();
    document.removeEventListener("visibilitychange",this.visibility);
    this.reduced.removeEventListener("change",this.motion);
    this.originals?.dispose();
    this.theatre.dispose();
    this.container.remove();
  }
}

// Keep both hands free during the extended phrases. A close-up only
// changes the camera. No automatic pounce can interrupt the arm taps.
export function cameraCue(id,bar) {
  const bars=MOVE.get(id)?.bars ?? 1;
  if(bars>1) {
    const beat=(bar%bars)*4;
    const peaks=id==="shoulder"?[8]:[6.5,35,59,75.4];
    const lift=peak=>.62*smooth((beat-peak+1)/.9)*smooth((peak+1.7-beat)/1.05);
    return {pounce:0,lift:Math.max(...peaks.map(lift))};
  }
  const phase=bar%3;
  return {
    pounce:phase>=2.13 && phase<2.81 ? (phase-2.13)/.68 : 0,
    lift:.88*smooth((phase-.82)/.22)*smooth((1.37-phase)/.26),
  };
}
